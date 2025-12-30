
const mariadb = require('mariadb');
const bcrypt = require('bcryptjs'); 
const logger = require('./logger');

const pool = mariadb.createPool({
    host: process.env.DB_HOST || '127.0.0.1', 
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'root',
    database: process.env.DB_NAME || 'quality_guard',
    connectionLimit: 50, 
    // Production stability settings
    acquireTimeout: 10000,
    idleTimeout: 30, // Close idle connections after 30s
    minDelayValidation: 2000, // Check connection health if idle > 2s
    resetAfterUse: false, // Performance optimization
    
    bigIntAsNumber: true,
    insertIdAsNumber: true,
    dateStrings: true
});

const TABLE_SCHEMAS = {
    users: [
        "`username` VARCHAR(50) PRIMARY KEY", "`password` VARCHAR(255)", "`role` VARCHAR(20)", 
        "`department` VARCHAR(100)", "`permissions` JSON", "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0"
    ],
    sequences: [
        "`name` VARCHAR(50) PRIMARY KEY", "`current_value` INT DEFAULT 0", "`prefix` VARCHAR(20)"
    ],
    orders: [
        "`orderNumber` VARCHAR(50) PRIMARY KEY", "`customerName` VARCHAR(255)", "`productName` VARCHAR(255)", 
        "`quantity` INT", "`deliveryDate` DATE", "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_customer (`customerName`)", 
        "INDEX idx_date (`deliveryDate`)"
    ],
    departments: [
        "`id` VARCHAR(36) PRIMARY KEY", "`name` VARCHAR(100)", "`bu` VARCHAR(100)", "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0"
    ],
    suppliers: [
        "`id` VARCHAR(36) PRIMARY KEY", "`name` VARCHAR(100)", "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_name (`name`)" 
    ],
    quality_records: [
        "`id` VARCHAR(36) PRIMARY KEY", "`serialNumber` INT", "`date` DATE", "`status` VARCHAR(20)", 
        "`orderNumber` VARCHAR(50)", "`partName` VARCHAR(255)", "`description` TEXT", "`quantity` INT", 
        "`lossPersonnelCount` INT", "`lossHours` DECIMAL(10,2)", "`lossAmount` DECIMAL(10,2)", 
        "`responsibleDepartment` VARCHAR(100)", "`responsibleBU` VARCHAR(100)", "`inspector` VARCHAR(50)", 
        "`analysis` TEXT", "`solution` TEXT", "`issuePhoto` LONGTEXT", "`rectificationPhoto` LONGTEXT", 
        "`isClaim` BOOLEAN", "`nonConformanceNumber` VARCHAR(50)", "`lastEditor` VARCHAR(50)", 
        "`sourceAfterSalesId` VARCHAR(36)",
        "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_date (`date`)", 
        "INDEX idx_order (`orderNumber`)", 
        "INDEX idx_status (`status`)", 
        "INDEX idx_part (`partName`)",
        "FULLTEXT idx_ft_qr (`description`, `analysis`, `solution`)"
    ],
    after_sales: [
        "`id` VARCHAR(36) PRIMARY KEY", "`serialNumber` INT", "`occurDate` DATE", "`claimStatus` VARCHAR(20)", 
        "`orderNumber` VARCHAR(50)", "`projectName` VARCHAR(255)", "`productType` VARCHAR(100)", 
        "`shipDate` DATE", "`warrantyStatus` VARCHAR(50)", "`issueDescription` TEXT", "`quantity` INT", 
        "`feedbackDept` VARCHAR(100)", "`solution` TEXT", "`actualSolution` TEXT", 
        "`qualityLoss` DECIMAL(10,2)", "`actualClaim` DECIMAL(10,2)", "`respDept` VARCHAR(100)", 
        "`supplierBrand` VARCHAR(100)", "`photos` JSON", "`isClaim` BOOLEAN", "`remarks` TEXT", 
        "`failureType` VARCHAR(50)", "`failureCause` VARCHAR(50)", "`linkedEngineeringId` VARCHAR(36)",
        "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_occur (`occurDate`)", 
        "INDEX idx_order (`orderNumber`)", 
        "INDEX idx_status (`claimStatus`)", 
        "INDEX idx_brand (`supplierBrand`)",
        "FULLTEXT idx_ft_as (`issueDescription`, `solution`, `actualSolution`)"
    ],
    inspections: [
        "`id` VARCHAR(36) PRIMARY KEY", "`serialNumber` INT", "`date` DATE", "`category` VARCHAR(50)", 
        "`orderNumber` VARCHAR(50)", "`result` VARCHAR(20) DEFAULT 'Pass'", "`docStatus` VARCHAR(20)", 
        "`inspector` VARCHAR(50)", "`quantity` INT", "`details` JSON", "`remarks` TEXT", 
        "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`processName` VARCHAR(100)", "`firstLevelPartName` VARCHAR(255)", "`partName` VARCHAR(255)", 
        "`team` VARCHAR(50)", "`qualityRecordFilled` BOOLEAN", "`incomingType` VARCHAR(50)", 
        "`supplierName` VARCHAR(100)", "`itemName` VARCHAR(255)", "`projectName` VARCHAR(255)", 
        "`shippingDocs` VARCHAR(255)", "`packingList` VARCHAR(255)", "`packingListPhotos` JSON",
        "`reporter` VARCHAR(50)",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_date (`date`)", 
        "INDEX idx_order (`orderNumber`)", 
        "INDEX idx_cat (`category`)", 
        "INDEX idx_supplier (`supplierName`)", 
        "INDEX idx_result (`result`)",
        "INDEX idx_part (`partName`)"
    ],
    dfmea: [
        "`id` VARCHAR(36) PRIMARY KEY", "`serialNumber` INT", "`project` VARCHAR(255)", "`orderNumber` VARCHAR(50)", 
        "`item` VARCHAR(255)", "`failureMode` VARCHAR(255)", "`effect` TEXT", "`severity` INT", "`cause` TEXT", 
        "`occurrence` INT", "`detection` INT", "`rpn` INT", "`preventionControl` TEXT", "`detectionControl` TEXT", 
        "`recommendedAction` TEXT", "`status` VARCHAR(20)", "`responsibility` VARCHAR(100)", 
        "`targetDate` VARCHAR(20)", "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_proj (`project`)", 
        "INDEX idx_rpn (`rpn`)", 
        "INDEX idx_item (`item`)",
        "INDEX idx_order (`orderNumber`)"
    ],
    quality_plans: [
        "`id` VARCHAR(36) PRIMARY KEY", "`orderNumber` VARCHAR(50)", "`projectName` VARCHAR(255)", 
        "`customer` VARCHAR(255)", "`documents` JSON", "`itpItems` JSON", "`planStatus` VARCHAR(20)", 
        "`preparedBy` VARCHAR(100)", "`createdAt` BIGINT", "`updatedAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_order (`orderNumber`)", 
        "INDEX idx_status (`planStatus`)"
    ],
    audit_logs: [
        "`id` VARCHAR(36) PRIMARY KEY", "`user` VARCHAR(50)", "`action` VARCHAR(20)", "`targetType` VARCHAR(50)", 
        "`targetId` VARCHAR(50)", "`details` TEXT", "`timestamp` BIGINT", "`version` INT DEFAULT 1",
        "INDEX idx_time (`timestamp`)", 
        "INDEX idx_user (`user`)"
    ],
    system_settings: [
        "`key` VARCHAR(50) PRIMARY KEY", "`value` TEXT", "`updatedAt` BIGINT"
    ],
    standard_documents: [
        "`id` VARCHAR(36) PRIMARY KEY", "`name` VARCHAR(255)", "`category` VARCHAR(100)", 
        "`path` VARCHAR(255)", "`size` INT", "`uploadedBy` VARCHAR(50)", 
        "`createdAt` BIGINT", "`version` INT DEFAULT 1",
        "`isDeleted` BOOLEAN DEFAULT 0",
        "INDEX idx_cat (`category`)", "INDEX idx_name (`name`)"
    ]
};

async function initDB() {
    let conn;
    try {
        conn = await pool.getConnection();
        await conn.query("SET NAMES utf8mb4");

        for (const [tableName, definitions] of Object.entries(TABLE_SCHEMAS)) {
            await conn.query(`CREATE TABLE IF NOT EXISTS \`${tableName}\` (${definitions.join(', ')}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
        }

        // Migrations
        const auditCols = await conn.query("SHOW COLUMNS FROM `audit_logs` LIKE 'timestamp'");
        if (auditCols.length === 0) {
            logger.info("Migrating: audit_logs.timestamp");
            await conn.query("ALTER TABLE `audit_logs` ADD COLUMN `timestamp` BIGINT");
            await conn.query("UPDATE `audit_logs` SET `timestamp` = `createdAt` WHERE `timestamp` IS NULL");
        }

        // Fix for "Unknown column 'version' in 'SELECT'" error on audit_logs
        const auditVersionCols = await conn.query("SHOW COLUMNS FROM `audit_logs` LIKE 'version'");
        if (auditVersionCols.length === 0) {
            logger.info("Migrating: audit_logs.version");
            await conn.query("ALTER TABLE `audit_logs` ADD COLUMN `version` INT DEFAULT 1");
        }

        const asCols = await conn.query("SHOW COLUMNS FROM `after_sales` LIKE 'failureType'");
        if (asCols.length === 0) {
            logger.info("Migrating: after_sales columns");
            await conn.query("ALTER TABLE `after_sales` ADD COLUMN `failureType` VARCHAR(50), ADD COLUMN `failureCause` VARCHAR(50), ADD COLUMN `linkedEngineeringId` VARCHAR(36)");
        }

        const qrCols = await conn.query("SHOW COLUMNS FROM `quality_records` LIKE 'sourceAfterSalesId'");
        if (qrCols.length === 0) {
            logger.info("Migrating: quality_records columns");
            await conn.query("ALTER TABLE `quality_records` ADD COLUMN `sourceAfterSalesId` VARCHAR(36)");
        }

        // Soft Delete Migration
        const softDeleteTables = ['users', 'orders', 'departments', 'suppliers', 'quality_records', 'after_sales', 'inspections', 'dfmea', 'quality_plans', 'standard_documents'];
        for (const t of softDeleteTables) {
            try {
                const cols = await conn.query(`SHOW COLUMNS FROM \`${t}\` LIKE 'isDeleted'`);
                if (cols.length === 0) {
                    logger.info(`Migrating: Adding isDeleted to ${t}`);
                    await conn.query(`ALTER TABLE \`${t}\` ADD COLUMN \`isDeleted\` BOOLEAN DEFAULT 0`);
                }
            } catch(e) {
                // Table might not exist yet if fresh install, safe to ignore
            }
        }

        // Init Sequences
        const sequences = [
            { name: 'NC_NUMBER', prefix: 'KJ-' },
            { name: 'quality_records', prefix: '' },
            { name: 'after_sales', prefix: '' },
            { name: 'inspections', prefix: '' },
            { name: 'dfmea', prefix: '' }
        ];

        for (const seq of sequences) {
            await conn.query(`INSERT IGNORE INTO \`sequences\` (\`name\`, \`current_value\`, \`prefix\`) VALUES (?, 0, ?)`, [seq.name, seq.prefix]);
        }

        // Admin Init
        const initPassword = process.env.ADMIN_INIT_PASSWORD || '123456';
        const hashedPassword = await bcrypt.hash(initPassword, 10);
        
        const adminQuery = "INSERT INTO `users` (`username`, `password`, `role`, `department`, `permissions`, `createdAt`, `version`) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE `role` = 'Admin'";
        await conn.query(adminQuery, ['admin', hashedPassword, 'Admin', 'System', '[]', Date.now(), 1]);
        
        logger.info("DB Initialization Complete.");
    } catch (err) { 
        logger.error("DB Init Error: " + err.stack); 
    } finally { 
        if (conn) conn.release(); 
    }
}

module.exports = { pool, initDB, logger };
