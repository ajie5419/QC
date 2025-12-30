
const path = require('path');
const envPath = path.resolve(__dirname, '.env');

// Enhanced Env Loading
if (process.loadEnvFile) {
    try {
        process.loadEnvFile(envPath);
    } catch (err) {
        if (err.code !== 'ENOENT') console.warn('Native .env load warning:', err.message);
    }
} else {
    try {
        require('dotenv').config({ path: envPath });
    } catch (err) {
        // Silently fail in production if using real env vars, only warn if module missing
        if (err.code === 'MODULE_NOT_FOUND') console.warn("dotenv missing, using process.env");
    }
}

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const morgan = require('morgan');
const helmet = require('helmet');
const compression = require('compression');

// Import MariaDB Modules
const { initDB, pool } = require('./database');
const logger = require('./logger'); 
const { jsonSanitizer, uploadDir } = require('./middleware');
const { initScheduler } = require('./scheduler'); 
const apiRoutes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3001;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// --- Security Middlewares ---
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.tailwindcss.com", "https://esm.sh", "https://unpkg.com", "blob:"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "blob:", "http:", "https:"], // Allowed external images if needed
            connectSrc: ["'self'", "https://esm.sh", "https://generativelanguage.googleapis.com"],
            fontSrc: ["'self'", "data:"],
            objectSrc: ["'none'"],
            upgradeInsecureRequests: null, 
        },
    },
    hsts: false,
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// CORS Configuration
// In production with Nginx reverse proxy on same domain, CORS is often not needed for browser clients.
// However, if accessing API from different domains, configure allowlist.
const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*';
app.use(cors({ 
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(compression());
app.use(bodyParser.json({ limit: '50mb' }));

// Use Morgan with Winston Stream
app.use(morgan(IS_PRODUCTION ? 'combined' : 'dev', { stream: logger.stream }));

app.use(jsonSanitizer);

// --- Static Files (Uploads) ---
// Served by Nginx in production, but kept here for fallback or direct API access
app.use('/uploads', express.static(uploadDir));

// --- Database Initialization ---
initDB().then(() => {
    logger.info('Database initialized (MariaDB)');
    initScheduler(pool); // Start Scheduler
}).catch(err => {
    logger.error('Failed to initialize database:', err);
});

// --- API Routes ---
app.use('/api', apiRoutes);

// --- Root Handling ---
// In production, Nginx serves the frontend. The backend only handles /api and /uploads.
// We return 404 for unknown routes to let Nginx handle fallback or show error.
app.get('/', (req, res) => {
    res.status(200).json({ status: 'QualityGuard API Online', version: '2.2.1' });
});

// 404 Handler for API
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// --- Start Server ---
const server = app.listen(PORT, '0.0.0.0', () => {
    logger.info(`QualityGuard API Server running on port ${PORT}`);
    if (!IS_PRODUCTION) logger.info(`> Development Mode: CORS=*`);
    else logger.info(`> Production Mode: CORS=${process.env.CORS_ORIGIN || 'Disabled/Proxy'}`);
});

// Graceful Shutdown
const shutdown = async (signal) => {
    logger.info(`Received ${signal}. Shutting down...`);
    server.close(() => {
        pool.end().then(() => {
            logger.info('Database connections closed.');
            process.exit(0);
        }).catch(err => {
            logger.error('Error closing DB:', err);
            process.exit(1);
        });
    });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
console.log('=== 后端热重载测试 ' + new Date().toLocaleString() + ' ===');
console.log('=== 第二次热重载测试 ' + new Date().toLocaleString() + ' ===');
