
const fs = require('fs');
const path = require('path');
const { logger } = require('./database');
const { backupDir } = require('./middleware');

// List of tables to backup
const BACKUP_TABLES = [
    'users', 'orders', 'departments', 'suppliers', 'quality_records', 
    'after_sales', 'inspections', 'dfmea', 'quality_plans', 'sequences', 
    'system_settings', 'audit_logs'
];

async function performBackup(pool, type = 'auto') {
    let conn;
    try {
        conn = await pool.getConnection();
        const backupData = {
            meta: {
                timestamp: Date.now(),
                version: '2.0',
                type: type,
                exportedBy: 'System Scheduler'
            },
            data: {}
        };

        for (const table of BACKUP_TABLES) {
            const rows = await conn.query(`SELECT * FROM \`${table}\``);
            backupData.data[table] = rows;
        }

        const dateStr = new Date().toISOString().split('T')[0];
        const timeStr = new Date().toISOString().split('T')[1].slice(0, 5).replace(':', '');
        const fileName = `auto_backup_${dateStr}_${timeStr}.json`;
        const filePath = path.join(backupDir, fileName);

        fs.writeFileSync(filePath, JSON.stringify(backupData, null, 2));
        logger.info(`[Scheduler] Backup created: ${fileName}`);
        
        return fileName;
    } catch (e) {
        logger.error(`[Scheduler] Backup failed: ${e.message}`);
        throw e;
    } finally {
        if (conn) conn.release();
    }
}

async function cleanOldBackups(retentionDays) {
    if (!retentionDays || retentionDays <= 0) return;
    
    try {
        const files = fs.readdirSync(backupDir);
        const now = Date.now();
        const maxAge = retentionDays * 24 * 60 * 60 * 1000;

        files.forEach(file => {
            if (file.startsWith('auto_backup_') && file.endsWith('.json')) {
                const filePath = path.join(backupDir, file);
                const stats = fs.statSync(filePath);
                if (now - stats.mtimeMs > maxAge) {
                    fs.unlinkSync(filePath);
                    logger.info(`[Scheduler] Deleted old backup: ${file}`);
                }
            }
        });
    } catch (e) {
        logger.error(`[Scheduler] Cleanup failed: ${e.message}`);
    }
}

async function checkSchedule(pool) {
    let conn;
    try {
        conn = await pool.getConnection();
        const rows = await conn.query("SELECT `value` FROM `system_settings` WHERE `key` = 'backup_schedule'");
        
        if (rows.length === 0) return;
        
        const config = JSON.parse(rows[0].value);
        if (!config.enabled) return;

        const now = new Date();
        // Adjust to local time string for HH:MM comparison if needed, 
        // assuming config.time is 24h format "HH:MM"
        const currentHours = String(now.getHours()).padStart(2, '0');
        const currentMinutes = String(now.getMinutes()).padStart(2, '0');
        const currentTime = `${currentHours}:${currentMinutes}`;
        const todayStr = now.toISOString().split('T')[0];

        // Check if backup time matches current minute
        if (currentTime === config.time) {
            // Check if already ran today
            if (config.lastRunDate === todayStr) return;

            logger.info(`[Scheduler] Starting scheduled backup at ${currentTime}`);
            
            await performBackup(pool, 'auto');
            await cleanOldBackups(config.retentionDays);

            // Update last run date
            config.lastRunDate = todayStr;
            await conn.query(
                "INSERT INTO `system_settings` (`key`, `value`, `updatedAt`) VALUES ('backup_schedule', ?, ?) ON DUPLICATE KEY UPDATE `value` = ?, `updatedAt` = ?", 
                [JSON.stringify(config), Date.now(), JSON.stringify(config), Date.now()]
            );
        }
    } catch (e) {
        logger.error(`[Scheduler] Check failed: ${e.message}`);
    } finally {
        if (conn) conn.release();
    }
}

function initScheduler(pool) {
    logger.info("[Scheduler] Backup scheduler initialized");
    // Check every minute
    setInterval(() => checkSchedule(pool), 60000);
    // Run an initial check after 10 seconds startup
    setTimeout(() => checkSchedule(pool), 10000);
}

module.exports = { initScheduler };
