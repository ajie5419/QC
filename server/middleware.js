
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const rateLimit = require('express-rate-limit');
const { pool, logger } = require('./database');

// Security Enforcer for Production
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    console.error("FATAL ERROR: JWT_SECRET must be defined in production environment.");
    process.exit(1);
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev_quality_guard_secret';

// API Rate Limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 1000,
    message: { error: "TOO_MANY_REQUESTS" }
});

// Auth Limiter
const strictLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, 
    max: 50,
    message: { error: "RATE_LIMIT_EXCEEDED" }
});

// File Uploads
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);

// Validate File Types
const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp|pdf|xlsx|xls|doc|docx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (extname && mimetype) {
        return cb(null, true);
    }
    cb(new Error('INVALID_FILE_TYPE'));
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage, 
    limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
    fileFilter
});

/**
 * Authentication Middleware
 * Uses pool.query for atomic connections, avoiding manual release leaks.
 */
const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    // Robust token extraction: supports "Bearer <token>" and "<token>"
    const token = authHeader && (authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : authHeader);
    
    if (!token) {
        return res.status(401).json({ error: "MISSING_TOKEN", msg: "Authentication required" });
    }

    jwt.verify(token, JWT_SECRET, async (err, decoded) => {
        if (err) {
            return res.status(403).json({ error: "INVALID_TOKEN", msg: err.message });
        }
        
        try {
            // Verify user exists in DB (Security: handles deleted/banned users)
            const users = await pool.query("SELECT username, role, department FROM `users` WHERE `username` = ?", [decoded.username]);
            
            if (!users || users.length === 0) {
                logger.warn(`Auth failed: User ${decoded.username} not found in DB`);
                return res.status(401).json({ error: "USER_REVOKED", msg: "User account no longer exists" });
            }
            
            req.user = users[0];
            next();
        } catch (e) {
            logger.error(`Auth DB Error for ${decoded.username}: ${e.message}`);
            res.status(500).json({ error: "AUTH_DB_ERROR" });
        }
    });
};

const jsonSanitizer = (req, res, next) => {
    const originalJson = res.json;
    res.json = function (data) {
        if (data && typeof data === 'object') {
            const sanitize = (obj) => {
                if (obj === null || obj === undefined) return obj;
                if (typeof obj === 'bigint') return Number(obj);
                if (Array.isArray(obj)) return obj.map(sanitize);
                if (typeof obj === 'object') {
                    const newObj = {};
                    for (const key in obj) newObj[key] = sanitize(obj[key]);
                    return newObj;
                }
                return obj;
            };
            data = sanitize(data);
        }
        originalJson.call(this, data);
    };
    next();
};

module.exports = { 
    authenticateToken, 
    upload, 
    jsonSanitizer, 
    uploadDir,
    backupDir, 
    JWT_SECRET, 
    apiLimiter, 
    strictLimiter 
};
