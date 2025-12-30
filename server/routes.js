
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { pool, logger } = require('./database');
const { authenticateToken, strictLimiter, JWT_SECRET, upload, backupDir } = require('./middleware');
const { aiService, APIError } = require('./aiService');
const { Type } = require('@google/genai');
const fs = require('fs/promises');
const path = require('path');
const Joi = require('joi');

const CONSTANTS = {
    JWT_EXPIRY: '72h',
    BATCH_INSERT_SIZE: 50,
    PROMPTS: {
        ANALYZE: "You are a senior quality engineer. Analyze the provided part defect and return a JSON object with 'analysis' (root cause, in Chinese) and 'solution' (corrective action, in Chinese) fields. Ensure valid JSON.",
        SUMMARY: "You are a Quality Director. Analyze the provided search results. Return a JSON object with: 'summary' (concise executive summary in Chinese), 'riskLevel' ('Low', 'Medium', 'High'), and 'suggestion' (key strategic action in Chinese).",
        SEMANTIC: "Generate 5 semantic keywords or synonyms related to the user query for quality control search expansion. Return a JSON array of strings."
    },
    BACKUP_TABLES: [
        'users', 'orders', 'departments', 'suppliers', 'quality_records', 
        'after_sales', 'inspections', 'dfmea', 'quality_plans', 'sequences', 
        'system_settings', 'audit_logs', 'standard_documents'
    ],
    ALLOWED_CRUD_TABLES: [
        'users', 'orders', 'departments', 'suppliers', 'quality_records', 
        'after_sales', 'inspections', 'dfmea', 'quality_plans', 'audit_logs', 'standard_documents'
    ]
};

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const successResponse = (res, data, msg = "Success") => res.json({ code: 200, data, msg });

// --- Query Logic ---
const QueryBuilder = {
    buildSelect: (table, queryParams) => {
        const page = parseInt(queryParams.page) || 1;
        const pageSize = parseInt(queryParams.pageSize) || 20;
        const offset = (page - 1) * pageSize;
        let sortBy = queryParams.sortBy;
        let sortOrder = (queryParams.sortOrder || 'DESC').toUpperCase();
        
        if (!sortBy || sortBy === 'undefined' || sortBy === 'null') {
            sortBy = (table === 'users') ? 'username' : (table === 'audit_logs' ? 'timestamp' : 'createdAt');
        }
        if (!['ASC', 'DESC'].includes(sortOrder)) sortOrder = 'DESC';

        let where = " WHERE 1=1";
        const params = [];

        // Check if table has isDeleted column (most do now)
        if (['users', 'orders', 'departments', 'suppliers', 'quality_records', 'after_sales', 'inspections', 'dfmea', 'quality_plans', 'standard_documents'].includes(table)) {
            where += " AND `isDeleted` = 0";
        }

        if (queryParams.year) {
            const dateCol = ['quality_records', 'inspections'].includes(table) ? 'date' : (table === 'after_sales' ? 'occurDate' : 'createdAt');
            if (dateCol === 'date' || dateCol === 'occurDate') {
                where += ` AND YEAR(\`${dateCol}\`) = ?`;
            } else {
                // Fix: Add 8 hours (28800 seconds) to align with UTC+8 (CN) timezone for correct Year filtering
                where += ` AND YEAR(FROM_UNIXTIME((\`${dateCol}\`/1000) + 28800)) = ?`;
            }
            params.push(queryParams.year);
        }

        if (queryParams.query) {
            const q = `%${queryParams.query}%`;
            
            // Standard LIKE search for reliability with Chinese characters
            if (table === 'quality_records') { 
                where += " AND (`orderNumber` LIKE ? OR `partName` LIKE ? OR `description` LIKE ? OR `analysis` LIKE ? OR `solution` LIKE ? OR `responsibleDepartment` LIKE ?)"; 
                params.push(q, q, q, q, q, q); 
            }
            else if (table === 'after_sales') { 
                where += " AND (`orderNumber` LIKE ? OR `projectName` LIKE ? OR `issueDescription` LIKE ? OR `solution` LIKE ? OR `supplierBrand` LIKE ? OR `respDept` LIKE ?)"; 
                params.push(q, q, q, q, q, q); 
            }
            else if (table === 'inspections') { 
                where += " AND (`orderNumber` LIKE ? OR `partName` LIKE ? OR `supplierName` LIKE ? OR `remarks` LIKE ?)"; 
                params.push(q, q, q, q); 
            }
            else if (table === 'dfmea') { 
                where += " AND (`orderNumber` LIKE ? OR `project` LIKE ? OR `item` LIKE ? OR `failureMode` LIKE ?)"; 
                params.push(q, q, q, q); 
            }
            else if (table === 'users') { 
                where += " AND (`username` LIKE ? OR `department` LIKE ?)"; 
                params.push(q, q); 
            }
            else if (table === 'orders') {
                where += " AND (`orderNumber` LIKE ? OR `customerName` LIKE ? OR `productName` LIKE ?)";
                params.push(q, q, q);
            }
        }

        const ignoreKeys = ['page', 'pageSize', 'year', 'query', 'sortBy', 'sortOrder'];
        Object.keys(queryParams).forEach(key => {
            if (!ignoreKeys.includes(key) && queryParams[key] && queryParams[key] !== 'All' && queryParams[key] !== 'undefined') {
                if (/^[a-zA-Z0-9_]+$/.test(key)) {
                    if (key === 'highRisk' && table === 'dfmea') {
                        if (String(queryParams[key]) === 'true') {
                            where += " AND `rpn` >= 100";
                        }
                    } else if (key === 'claimStatus' && queryParams[key] === 'Open') {
                        // Special handling for After Sales "Open" status which actually means "Not Closed"
                        where += " AND `claimStatus` != 'Closed'";
                    } else if (['status', 'claimStatus', 'category', 'result', 'docStatus'].includes(key)) {
                        where += ` AND \`${key}\` = ?`;
                        params.push(queryParams[key]);
                    } else {
                        where += ` AND \`${key}\` LIKE ?`;
                        params.push(`%${queryParams[key]}%`);
                    }
                }
            }
        });

        return { where, params, limit: pageSize, offset, sortBy, sortOrder };
    },

    parseRows: (rows) => {
        const jsonFields = ['permissions', 'photos', 'documents', 'itpItems', 'details', 'packingListPhotos'];
        return rows.map(row => {
            const newRow = { ...row };
            jsonFields.forEach(field => {
                if (newRow[field]) {
                    try {
                        if (typeof newRow[field] === 'string') {
                            if (newRow[field].trim() === '') newRow[field] = null;
                            else newRow[field] = JSON.parse(newRow[field]);
                        }
                    } catch (e) { 
                        // Logger debug here if strict parsing required
                        newRow[field] = null; 
                    }
                }
            });
            return newRow;
        });
    }
};

const castToDB = (data) => {
    const cleaned = {};
    Object.keys(data).forEach(key => {
        let val = data[key];
        if (val === undefined || val === '') { cleaned[key] = null; return; }
        if (['permissions', 'photos', 'documents', 'itpItems', 'details', 'packingListPhotos'].includes(key)) {
            cleaned[key] = (typeof val === 'object') ? JSON.stringify(val) : val;
            return;
        }
        cleaned[key] = val;
    });
    return cleaned;
};

const createAuditLog = async (conn, user, action, targetType, targetId, details) => {
    await conn.query(
        "INSERT INTO `audit_logs` (`id`, `user`, `action`, `targetType`, `targetId`, `details`, `timestamp`) VALUES (UUID(), ?, ?, ?, ?, ?, ?)",
        [user, action, targetType, targetId, details, Date.now()]
    );
};

async function getNextSerialInTransaction(conn, tableName) {
    await conn.query("UPDATE `sequences` SET `current_value` = `current_value` + 1 WHERE `name` = ?", [tableName]);
    const rows = await conn.query("SELECT `current_value`, `prefix` FROM `sequences` WHERE `name` = ?", [tableName]);
    return { val: Number(rows[0].current_value), prefix: rows[0].prefix || '' };
}

async function getAISettings(conn) {
    const rows = await conn.query("SELECT `key`, `value` FROM `system_settings` WHERE `key` IN ('ai_provider', 'gemini_api_key', 'deepseek_api_key')");
    const settings = { provider: 'gemini', gemini_key: process.env.API_KEY || '', deepseek_key: '' };
    rows.forEach(r => {
        if (r.key === 'ai_provider') settings.provider = r.value;
        if (r.key === 'gemini_api_key' && r.value) settings.gemini_key = r.value;
        if (r.key === 'deepseek_api_key' && r.value) settings.deepseek_key = r.value;
    });
    return settings;
}

// --- Public Routes ---

router.get('/health', asyncHandler(async (req, res) => {
    successResponse(res, { status: 'ok', time: Date.now(), db: 'MariaDB' });
}));

router.post('/auth/register', asyncHandler(async (req, res) => {
    const { username, password, department } = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        const hashedPassword = await bcrypt.hash(password, 10);
        await conn.query(
            "INSERT INTO `users` (`username`, `password`, `role`, `department`, `permissions`, `createdAt`, `version`) VALUES (?, ?, 'User', ?, '[]', ?, 1)",
            [username, hashedPassword, department, Date.now()]
        );
        logger.info(`User registered: ${username}`);
        successResponse(res, { success: true });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY') throw new APIError("USER_EXISTS", 400);
        throw e;
    } finally { if (conn) conn.release(); }
}));

router.post('/auth/login', strictLimiter, asyncHandler(async (req, res) => {
    const { username, password } = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        const rows = await conn.query("SELECT * FROM `users` WHERE `username` = ?", [username]);
        if (rows.length === 0) throw new APIError("USER_NOT_FOUND", 404);
        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) throw new APIError("INCORRECT_PASSWORD", 401);
        
        const token = jwt.sign({ username: user.username, role: user.role }, JWT_SECRET, { expiresIn: CONSTANTS.JWT_EXPIRY });
        delete user.password;
        
        try {
            if (typeof user.permissions === 'string') {
                user.permissions = user.permissions.trim() ? JSON.parse(user.permissions) : [];
            } else if (!user.permissions) {
                user.permissions = [];
            }
        } catch (e) {
            logger.warn(`Failed to parse permissions for user ${username}: ${e.message}`);
            user.permissions = [];
        }
        
        logger.info(`User login: ${username}`);
        successResponse(res, { ...user, token });
    } finally { if (conn) conn.release(); }
}));

router.get('/auth/departments', asyncHandler(async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const rows = await conn.query("SELECT `name` FROM `departments` ORDER BY `bu`, `name`");
        successResponse(res, rows);
    } finally { if (conn) conn.release(); }
}));

// --- Protected Routes Middleware ---
router.use(authenticateToken);

// --- File Upload ---
router.post('/upload', upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) throw new APIError('NO_FILE_UPLOADED', 400);
    logger.info(`File uploaded: ${req.file.filename} by ${req.user.username}`);
    successResponse(res, { url: `/uploads/${req.file.filename}` });
}));

// --- AI Endpoints (Optimized & Decoupled) ---
router.post('/ai/analyze', asyncHandler(async (req, res) => {
    const { description, partName } = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        const settings = await getAISettings(conn);
        const userPrompt = `Part: ${partName}, Defect: ${description}`;
        
        // Gemini Schema definition
        const geminiSchema = {
            type: Type.OBJECT,
            properties: { analysis: { type: Type.STRING }, solution: { type: Type.STRING } },
            required: ['analysis', 'solution']
        };

        const resultText = await aiService.generate(settings, {
            systemPrompt: CONSTANTS.PROMPTS.ANALYZE,
            userPrompt: userPrompt,
            jsonMode: true,
            schema: geminiSchema
        });
        
        let cleaned = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
        successResponse(res, JSON.parse(cleaned));
    } finally { if(conn) conn.release(); }
}));

router.post('/ai/summary', asyncHandler(async (req, res) => {
    const { content } = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        const settings = await getAISettings(conn);
        
        const geminiSchema = {
            type: Type.OBJECT,
            properties: { 
                summary: { type: Type.STRING },
                riskLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
                suggestion: { type: Type.STRING }
            },
            required: ['summary', 'riskLevel', 'suggestion']
        };

        const resultText = await aiService.generate(settings, {
            systemPrompt: CONSTANTS.PROMPTS.SUMMARY,
            userPrompt: content,
            jsonMode: true,
            schema: geminiSchema
        });

        let cleaned = resultText.replace(/```json/g, '').replace(/```/g, '').trim();
        successResponse(res, JSON.parse(cleaned));
    } finally { if(conn) conn.release(); }
}));

router.post('/ai/semantic-search', asyncHandler(async (req, res) => {
    const { query } = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        const settings = await getAISettings(conn);
        
        const dsPrompt = CONSTANTS.PROMPTS.SEMANTIC + " Return a JSON object with a 'keywords' field.";
        const geminiSchema = { type: Type.ARRAY, items: { type: Type.STRING } };

        const resultText = await aiService.generate(settings, {
            systemPrompt: settings.provider === 'deepseek' ? dsPrompt : CONSTANTS.PROMPTS.SEMANTIC,
            userPrompt: query,
            jsonMode: true,
            schema: geminiSchema
        });

        if (settings.provider === 'deepseek') {
            const parsed = JSON.parse(resultText.replace(/```json/g, '').replace(/```/g, '').trim());
            successResponse(res, parsed.keywords || []);
        } else {
            successResponse(res, JSON.parse(resultText));
        }
    } catch(e) {
        // Fallback
        logger.warn(`AI Semantic Search failed: ${e.message}, falling back to exact match.`);
        successResponse(res, [query]);
    } finally { if(conn) conn.release(); }
}));

// --- Settings & Backups ---
router.get('/settings/ai', asyncHandler(async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const settings = await getAISettings(conn);
        successResponse(res, { 
            provider: settings.provider,
            geminiConfigured: !!settings.gemini_key,
            deepseekConfigured: !!settings.deepseek_key
        });
    } finally { if(conn) conn.release(); }
}));

router.post('/settings/ai', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    const { provider, geminiKey, deepseekKey } = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        await conn.beginTransaction();
        if (provider) await conn.query("INSERT INTO `system_settings` (`key`, `value`, `updatedAt`) VALUES ('ai_provider', ?, ?) ON DUPLICATE KEY UPDATE `value` = ?, `updatedAt` = ?", [provider, Date.now(), provider, Date.now()]);
        if (geminiKey) await conn.query("INSERT INTO `system_settings` (`key`, `value`, `updatedAt`) VALUES ('gemini_api_key', ?, ?) ON DUPLICATE KEY UPDATE `value` = ?, `updatedAt` = ?", [geminiKey, Date.now(), geminiKey, Date.now()]);
        if (deepseekKey) await conn.query("INSERT INTO `system_settings` (`key`, `value`, `updatedAt`) VALUES ('deepseek_api_key', ?, ?) ON DUPLICATE KEY UPDATE `value` = ?, `updatedAt` = ?", [deepseekKey, Date.now(), deepseekKey, Date.now()]);
        await createAuditLog(conn, req.user.username, 'UPDATE', 'System', 'AI_SETTINGS', `Updated AI Settings`);
        await conn.commit();
        logger.info(`AI Settings updated by ${req.user.username}`);
        successResponse(res, { success: true });
    } catch (e) {
        if(conn) await conn.rollback();
        throw e;
    } finally { if(conn) conn.release(); }
}));

router.get('/system/backup', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    let conn;
    try {
        conn = await pool.getConnection();
        const backupData = { meta: { timestamp: Date.now(), version: '2.0', exportedBy: req.user.username }, data: {} };
        for (const table of CONSTANTS.BACKUP_TABLES) {
            const rows = await conn.query(`SELECT * FROM \`${table}\``);
            backupData.data[table] = rows;
        }
        const fileName = `manual_backup_${new Date().toISOString().split('T')[0]}_${Date.now()}.json`;
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
        res.send(JSON.stringify(backupData, null, 2));
        await createAuditLog(conn, req.user.username, 'BACKUP', 'System', 'DB', 'Downloaded manual backup');
    } finally { if (conn) conn.release(); }
}));

router.get('/system/backup-config', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    let conn;
    try {
        conn = await pool.getConnection();
        const rows = await conn.query("SELECT `value` FROM `system_settings` WHERE `key` = 'backup_schedule'");
        const data = rows.length > 0 ? JSON.parse(rows[0].value) : { enabled: false, time: '02:00', retentionDays: 30 };
        successResponse(res, data);
    } finally { if (conn) conn.release(); }
}));

router.post('/system/backup-config', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    const config = req.body;
    let conn;
    try {
        conn = await pool.getConnection();
        await conn.query(
            "INSERT INTO `system_settings` (`key`, `value`, `updatedAt`) VALUES ('backup_schedule', ?, ?) ON DUPLICATE KEY UPDATE `value` = ?, `updatedAt` = ?", 
            [JSON.stringify(config), Date.now(), JSON.stringify(config), Date.now()]
        );
        successResponse(res, { success: true });
        await createAuditLog(conn, req.user.username, 'UPDATE', 'System', 'BACKUP_SCHED', `Updated backup schedule`);
    } finally { if (conn) conn.release(); }
}));

router.get('/system/backups', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    const files = await fs.readdir(backupDir);
    const fileStats = await Promise.all(files.filter(f => f.endsWith('.json')).map(async f => {
        const stats = await fs.stat(path.join(backupDir, f));
        return { name: f, size: stats.size, date: stats.mtime };
    }));
    successResponse(res, fileStats.sort((a, b) => b.date - a.date));
}));

router.get('/system/backups/:filename', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    const filePath = path.join(backupDir, req.params.filename);
    try { await fs.access(filePath); res.download(filePath); } catch { throw new APIError("FILE_NOT_FOUND", 404); }
}));

router.delete('/system/backups/:filename', asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    const filePath = path.join(backupDir, req.params.filename);
    try { await fs.unlink(filePath); successResponse(res, { success: true }); } catch { throw new APIError("FILE_NOT_FOUND", 404); }
}));

router.post('/system/restore', upload.single('file'), asyncHandler(async (req, res) => {
    if (req.user.role !== 'Admin') throw new APIError("ACCESS_DENIED", 403);
    if (!req.file) throw new APIError("NO_FILE", 400);
    let conn;
    try {
        const fileContent = await fs.readFile(req.file.path, 'utf8');
        const backup = JSON.parse(fileContent);
        if (!backup.data || !backup.data.users) throw new APIError("INVALID_BACKUP_FORMAT", 400);
        
        conn = await pool.getConnection();
        await conn.beginTransaction();
        await conn.query("SET FOREIGN_KEY_CHECKS = 0");
        for (const table of CONSTANTS.BACKUP_TABLES) {
            if (backup.data[table]) {
                await conn.query(`TRUNCATE TABLE \`${table}\``);
                const rows = backup.data[table];
                if (rows.length > 0) {
                    const keys = Object.keys(rows[0]);
                    const cols = keys.map(k => `\`${k}\``).join(',');
                    for (let i = 0; i < rows.length; i += CONSTANTS.BATCH_INSERT_SIZE) {
                        const batch = rows.slice(i, i + CONSTANTS.BATCH_INSERT_SIZE);
                        const placeholders = batch.map(() => `(${keys.map(() => '?').join(',')})`).join(',');
                        const flatValues = batch.flatMap(row => keys.map(k => {
                            const val = row[k];
                            if (typeof val === 'object' && val !== null) return JSON.stringify(val);
                            return val;
                        }));
                        await conn.query(`INSERT INTO \`${table}\` (${cols}) VALUES ${placeholders}`, flatValues);
                    }
                }
            }
        }
        await conn.query("SET FOREIGN_KEY_CHECKS = 1");
        await createAuditLog(conn, req.user.username, 'RESTORE', 'System', 'DB', `Restored system from backup`);
        await conn.commit();
        logger.warn(`System restore performed by ${req.user.username}`);
        successResponse(res, { success: true, message: "System restored successfully." });
    } catch (e) {
        if (conn) await conn.rollback();
        throw e;
    } finally {
        if (conn) conn.release();
        if (req.file) await fs.unlink(req.file.path).catch(() => {});
    }
}));

// --- Data Routes ---

router.get('/sequences/next-nc', asyncHandler(async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const { val, prefix } = await getNextSerialInTransaction(conn, 'NC_NUMBER');
        const year = new Date().getFullYear().toString().slice(-2);
        successResponse(res, { nc: `${year}${prefix}${val.toString().padStart(3, '0')}` });
    } finally { if(conn) conn.release(); }
}));

router.get('/sequences/next/:name', asyncHandler(async (req, res) => {
    let conn;
    try {
        conn = await pool.getConnection();
        const { val } = await getNextSerialInTransaction(conn, req.params.name);
        successResponse(res, { next: val });
    } finally { if(conn) conn.release(); }
}));

// Improved Global Search with Weighted Scoring
router.get('/search/global', asyncHandler(async (req, res) => {
    const { q, type, keywords } = req.query;
    if (!q) return successResponse(res, []);
    
    let conn;
    try {
        conn = await pool.getConnection();
        
        if (type === 'order_aggregate') {
            const orderRows = await conn.query("SELECT * FROM `orders` WHERE `orderNumber` = ?", [q]);
            const orderData = orderRows[0] || { orderNumber: q, customerName: 'Unknown', productName: 'Unknown' };
            const [eng, as, insp, dfmea, plans] = await Promise.all([
                conn.query("SELECT * FROM `quality_records` WHERE `orderNumber` = ? ORDER BY `date` DESC", [q]),
                conn.query("SELECT * FROM `after_sales` WHERE `orderNumber` = ? ORDER BY `occurDate` DESC", [q]),
                conn.query("SELECT * FROM `inspections` WHERE `orderNumber` = ? ORDER BY `date` DESC", [q]),
                conn.query("SELECT * FROM `dfmea` WHERE `orderNumber` = ? ORDER BY `createdAt` DESC", [q]),
                conn.query("SELECT * FROM `quality_plans` WHERE `orderNumber` = ? ORDER BY `createdAt` DESC", [q])
            ]);
            return successResponse(res, {
                order: orderData,
                engineering: QueryBuilder.parseRows(eng),
                afterSales: QueryBuilder.parseRows(as),
                inspection: QueryBuilder.parseRows(insp),
                dfmea: QueryBuilder.parseRows(dfmea),
                plans: QueryBuilder.parseRows(plans)
            });
        }
        
        // --- Smart Search Logic ---
        let keywordsList = [];
        if (keywords) {
            try {
                keywordsList = JSON.parse(keywords);
            } catch(e) { /* ignore */ }
        }
        
        // Main user query gets highest weight
        const term = `%${q}%`;
        const params = [term, term, term, term, term, term]; // Initial for exact match checks (6 placeholders)
        
        // Helper to build dynamic scoring CASE statements
        const buildScoreCase = (col, weight) => {
            let sql = `(CASE WHEN \`${col}\` LIKE ? THEN ${weight} ELSE 0 END)`;
            // params are pushed in the main loop to keep order correct
            return sql;
        };

        // We will construct SQL for each table and UNION them
        // For simplicity and safety, we run separate queries and merge in memory (dataset < 10k usually)
        // OR we use Javascript filtering for complex scoring to avoid complex SQL injection risks with dynamic columns
        
        // Actually, pure SQL scoring is faster. Let's do a simplified version:
        // We select based on OR logic first (broad recall), then score.
        
        // Base Condition: Matches Q or any Keyword
        const conditions = [`(\`orderNumber\` LIKE ? OR \`partName\` LIKE ? OR \`description\` LIKE ?)`]; 
        // Note: Field names differ slightly per table, handled below
        
        const terms = [q]; // Start with main query
        if (keywordsList.length > 0) {
            keywordsList.forEach(k => terms.push(k));
        }
        
        // Function to execute scored search on a table
        const searchTable = async (table, typeLabel, idCol, titleCol, descCol) => {
            // Build Where Clause: (col1 LIKE q OR col1 LIKE k1 OR ...)
            // We use parameters for safety
            let whereClause = "";
            const queryParams = [];
            
            // Searchable columns
            const cols = [titleCol, descCol, 'orderNumber'];
            
            // Construct OR conditions for ALL terms across ALL columns
            const orConditions = [];
            terms.forEach(t => {
                const tParam = `%${t}%`;
                cols.forEach(c => {
                    if(c) {
                        orConditions.push(`\`${c}\` LIKE ?`);
                        queryParams.push(tParam);
                    }
                });
            });
            whereClause = orConditions.join(' OR ');
            
            if (!whereClause) return [];

            // Scoring Logic in SQL
            // Score = (Title Exact Match * 50) + (Desc Exact Match * 20) + (Title Keyword Match * 10) + (Desc Keyword Match * 5)
            // We simplify: Main Query Q matches Title (50), Desc (20). Any keyword matches Title (5), Desc (2).
            let scoreSql = `(
                (CASE WHEN \`${titleCol}\` LIKE ? THEN 50 ELSE 0 END) + 
                (CASE WHEN \`${descCol}\` LIKE ? THEN 20 ELSE 0 END) + 
                (CASE WHEN \`orderNumber\` LIKE ? THEN 50 ELSE 0 END)
            )`;
            const scoreParams = [`%${q}%`, `%${q}%`, `%${q}%`];
            
            if (keywordsList.length > 0) {
                // Add keyword scores (cumulative)
                const keywordScoreSqls = keywordsList.map(k => {
                    scoreParams.push(`%${k}%`, `%${k}%`);
                    return `(CASE WHEN \`${titleCol}\` LIKE ? THEN 5 ELSE 0 END) + (CASE WHEN \`${descCol}\` LIKE ? THEN 2 ELSE 0 END)`;
                });
                scoreSql += " + " + keywordScoreSqls.join(" + ");
            }

            const sql = `
                SELECT *, '${typeLabel}' as _sourceType, 
                ${scoreSql} as _score 
                FROM \`${table}\` 
                WHERE ${whereClause} 
                HAVING _score > 0 
                ORDER BY _score DESC 
                LIMIT 20
            `;
            
            // Params order: Score Params -> Where Params
            return conn.query(sql, [...scoreParams, ...queryParams]);
        };

        const [eng, as, dfmea, insp] = await Promise.all([
            searchTable('quality_records', 'Engineering', 'id', 'partName', 'description'),
            searchTable('after_sales', 'AfterSales', 'id', 'issueDescription', 'solution'), // using solution as secondary desc
            searchTable('dfmea', 'DFMEA', 'id', 'item', 'failureMode'),
            searchTable('inspections', 'Inspection', 'id', 'partName', 'remarks') // using remarks as secondary
        ]);

        // Merge and Global Sort
        const allResults = [...eng, ...as, ...dfmea, ...insp]
            .sort((a, b) => b._score - a._score)
            .slice(0, 50); // Hard limit for global result

        successResponse(res, QueryBuilder.parseRows(allResults));

    } finally { if(conn) conn.release(); }
}));

// Generic CRUD - Search
router.get('/:table/search', asyncHandler(async (req, res) => {
    const { table } = req.params;
    if (!CONSTANTS.ALLOWED_CRUD_TABLES.includes(table)) throw new APIError("TABLE_NOT_ALLOWED", 403);
    let conn;
    try {
        const { where, params, limit, offset, sortBy, sortOrder } = QueryBuilder.buildSelect(table, req.query);
        conn = await pool.getConnection();
        const countRes = await conn.query(`SELECT COUNT(*) as total FROM \`${table}\` ${where}`, params);
        const rows = await conn.query(`SELECT * FROM \`${table}\` ${where} ORDER BY \`${sortBy}\` ${sortOrder} LIMIT ? OFFSET ?`, [...params, limit, offset]);
        successResponse(res, { 
            data: QueryBuilder.parseRows(rows), 
            total: Number(countRes[0].total), 
            page: (offset / limit) + 1, 
            pageSize: limit 
        });
    } finally { if (conn) conn.release(); }
}));

// Generic CRUD - Get Single by ID (NEW)
router.get('/:table/:id', asyncHandler(async (req, res, next) => {
    const { table, id } = req.params;
    // Basic protection against accidental matching if ID is not a UUID/String
    // But mostly rely on order. Search route is defined before this.
    if (!CONSTANTS.ALLOWED_CRUD_TABLES.includes(table)) throw new APIError("TABLE_NOT_ALLOWED", 403);
    
    let conn;
    try {
        conn = await pool.getConnection();
        const idCol = (table === 'users') ? 'username' : (table === 'orders' ? 'orderNumber' : 'id');
        const rows = await conn.query(`SELECT * FROM \`${table}\` WHERE \`${idCol}\` = ?`, [id]);
        if (rows.length === 0) throw new APIError("NOT_FOUND", 404);
        successResponse(res, QueryBuilder.parseRows(rows)[0]);
    } catch (e) {
        // Fallback to next handler if not found or error, in case it matches next route (though unlikely given structure)
        if (e.message === "NOT_FOUND") throw e;
        next(e);
    } finally { if(conn) conn.release(); }
}));

// Generic CRUD - List All
router.get('/:table', asyncHandler(async (req, res) => {
    const { table } = req.params;
    if (!CONSTANTS.ALLOWED_CRUD_TABLES.includes(table)) throw new APIError("TABLE_NOT_ALLOWED", 403);
    let conn;
    try {
        const { where, params, sortBy } = QueryBuilder.buildSelect(table, req.query);
        conn = await pool.getConnection();
        const rows = await conn.query(`SELECT * FROM \`${table}\` ${where} ORDER BY \`${sortBy}\` DESC LIMIT 2000`, params);
        successResponse(res, QueryBuilder.parseRows(rows));
    } finally { if (conn) conn.release(); }
}));

const SCHEMAS = {
    quality_records: Joi.object({
        date: Joi.string().required(),
        orderNumber: Joi.string().required(),
        partName: Joi.string().required(),
        description: Joi.string().allow('', null),
        quantity: Joi.number().integer().min(0)
    }).unknown(true),
    inspections: Joi.object({
        date: Joi.string().required(),
        orderNumber: Joi.string().required(),
        result: Joi.string().valid('Pass', 'Fail', 'Conditional').required(),
        inspector: Joi.string().required()
    }).unknown(true),
    users: Joi.object({
        username: Joi.string().min(3).required(),
        role: Joi.string().valid('Admin', 'User').required()
    }).unknown(true)
};

// Generic CRUD - Create/Update
router.post('/:table', asyncHandler(async (req, res) => {
    const { table } = req.params;
    if (!CONSTANTS.ALLOWED_CRUD_TABLES.includes(table)) throw new APIError("TABLE_NOT_ALLOWED", 403);
    
    // Validation
    if (SCHEMAS[table]) {
        const { error } = SCHEMAS[table].validate(req.body);
        if (error) throw new APIError(`VALIDATION_ERROR: ${error.details[0].message}`, 400);
    }

    let conn;
    try {
        const dbData = castToDB(req.body);
        const idCol = (table === 'users') ? 'username' : (table === 'orders' ? 'orderNumber' : 'id');
        const id = dbData[idCol];
        const hasSerial = ['quality_records', 'after_sales', 'inspections', 'dfmea'].includes(table);
        conn = await pool.getConnection();
        await conn.beginTransaction();
        const selectFields = hasSerial ? '`version`, `serialNumber`' : '`version`';
        const existing = await conn.query(`SELECT ${selectFields} FROM \`${table}\` WHERE \`${idCol}\` = ?`, [id]);
        
        if (existing.length > 0) {
            if (req.body.version && Number(req.body.version) !== Number(existing[0].version)) {
                await conn.rollback();
                throw new APIError("CONCURRENCY_CONFLICT", 409);
            }
            const keys = Object.keys(dbData).filter(k => k !== 'version');
            const setClause = keys.map(k => `\`${k}\`=?`).join(',');
            await conn.query(`UPDATE \`${table}\` SET ${setClause}, \`version\`=\`version\`+1 WHERE \`${idCol}\`=?`, [...keys.map(k => dbData[k]), id]);
            await createAuditLog(conn, req.user.username, 'UPDATE', table, id, `Updated record`);
        } else {
            if (hasSerial && !dbData.serialNumber) {
                const { val } = await getNextSerialInTransaction(conn, table);
                dbData.serialNumber = val;
            }
            const keys = Object.keys(dbData).filter(k => k !== 'version');
            const placeholders = keys.map(() => '?').join(',');
            await conn.query(`INSERT INTO \`${table}\` (${keys.map(k => `\`${k}\``).join(',')}, \`version\`) VALUES (${placeholders}, 1)`, keys.map(k => dbData[k]));
            await createAuditLog(conn, req.user.username, 'CREATE', table, id, `Created record`);
        }
        await conn.commit();
        successResponse(res, { success: true, id, serialNumber: dbData.serialNumber });
    } catch (e) {
        if (conn) await conn.rollback();
        throw e;
    } finally { if(conn) conn.release(); }
}));

// Generic CRUD - Delete
router.delete('/:table/:id', asyncHandler(async (req, res) => {
    const { table, id } = req.params;
    if (!CONSTANTS.ALLOWED_CRUD_TABLES.includes(table)) throw new APIError("TABLE_NOT_ALLOWED", 403);
    let conn;
    try {
        conn = await pool.getConnection();
        const idCol = (table === 'users') ? 'username' : (table === 'orders' ? 'orderNumber' : 'id');
        await conn.beginTransaction();
        
        // Soft Delete for supported tables
        if (['users', 'orders', 'departments', 'suppliers', 'quality_records', 'after_sales', 'inspections', 'dfmea', 'quality_plans', 'standard_documents'].includes(table)) {
             await conn.query(`UPDATE \`${table}\` SET \`isDeleted\` = 1 WHERE \`${idCol}\` = ?`, [id]);
        } else {
             await conn.query(`DELETE FROM \`${table}\` WHERE \`${idCol}\` = ?`, [id]);
        }
        
        await createAuditLog(conn, req.user.username, 'DELETE', table, id, `Deleted record`);
        await conn.commit();
        successResponse(res, { success: true });
    } catch (e) {
        if (conn) await conn.rollback();
        throw e;
    } finally { if(conn) conn.release(); }
}));

router.use((err, req, res, next) => {
    logger.error(`API Error: ${err.message}`, { stack: err.stack });
    const statusCode = err.statusCode || 500;
    const msg = err.message || 'Internal Server Error';
    const safeMsg = (process.env.NODE_ENV === 'production' && statusCode === 500) ? 'Internal Server Error' : msg;
    res.status(statusCode).json({ code: statusCode, error: safeMsg });
});

module.exports = router;
