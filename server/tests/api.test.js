const request = require('supertest');
const express = require('express');
const bodyParser = require('body-parser');

// Variable to control auth state dynamically
let mockUser = { username: 'test_admin', role: 'Admin' };

// Mock dependencies
jest.mock('../database', () => {
    return {
        pool: {
            getConnection: jest.fn().mockReturnValue({
                query: jest.fn(),
                release: jest.fn(),
                beginTransaction: jest.fn(),
                commit: jest.fn(),
                rollback: jest.fn()
            }),
            query: jest.fn()
        },
        logger: {
            info: jest.fn(),
            error: jest.fn(),
            warn: jest.fn()
        }
    };
});

// Mock middleware with dynamic user control
jest.mock('../middleware', () => {
    return {
        authenticateToken: (req, res, next) => {
            if (!mockUser) return res.status(401).json({ error: "MISSING_TOKEN" });
            if (mockUser.role === 'Banned') return res.status(403).json({ error: "ACCESS_DENIED" });
            req.user = mockUser;
            next();
        },
        strictLimiter: (req, res, next) => next(),
        upload: { single: () => (req, res, next) => next() },
        JWT_SECRET: 'test_secret',
        backupDir: '/tmp'
    };
});

const routes = require('../routes');
const { pool } = require('../database');

const app = express();
app.use(bodyParser.json());
app.use('/api', routes);

describe('API Endpoints', () => {
    
    beforeEach(() => {
        jest.clearAllMocks();
        // Reset to Admin by default
        mockUser = { username: 'test_admin', role: 'Admin' };
    });

    describe('GET /api/health', () => {
        it('should return 200 and status ok', async () => {
            const res = await request(app).get('/api/health');
            expect(res.statusCode).toEqual(200);
            expect(res.body.data.status).toEqual('ok');
        });
    });

    // --- Create (POST) ---
    describe('POST /api/quality_records', () => {
        it('should create a record successfully', async () => {
            const mockConn = pool.getConnection();
            mockConn.query
                .mockResolvedValueOnce([]) // Select existing check
                .mockResolvedValueOnce([]) // Update sequence
                .mockResolvedValueOnce([{ current_value: 101, prefix: '' }]) // Get next sequence
                .mockResolvedValueOnce([]); // Insert record

            const newRecord = {
                date: '2025-01-01',
                orderNumber: 'TEST-ORDER-001',
                partName: 'Test Part',
                quantity: 10
            };

            const res = await request(app).post('/api/quality_records').send(newRecord);
            expect(res.statusCode).toEqual(200);
            expect(res.body.data.success).toBe(true);
        });

        it('should fail validation if missing fields', async () => {
            const res = await request(app).post('/api/quality_records').send({});
            expect(res.statusCode).toEqual(400);
            expect(res.body.error).toMatch(/VALIDATION_ERROR/);
        });
    });

    // --- Update (POST - Generic CRUD also handles Update via ID check, but normally POST is Create/Update in this codebase logic) ---
    // Note: The generic route `router.post('/:table')` handles both Create and Update based on whether ID exists.
    describe('Update /api/quality_records', () => {
        it('should update an existing record', async () => {
            const mockConn = pool.getConnection();
            // 1. Select existing -> Returns record (triggering Update logic)
            mockConn.query.mockResolvedValueOnce([{ id: 'existing-id', version: 1 }]); 
            // 2. Update query
            mockConn.query.mockResolvedValueOnce({ affectedRows: 1 });
            // 3. Audit Log Insert
            mockConn.query.mockResolvedValueOnce({ affectedRows: 1 });

            const updateData = {
                id: 'existing-id',
                date: '2025-01-02',
                orderNumber: 'TEST-ORDER-001',
                partName: 'Updated Part',
                version: 1
            };

            const res = await request(app).post('/api/quality_records').send(updateData);
            
            expect(res.statusCode).toEqual(200);
            expect(mockConn.query).toHaveBeenCalledTimes(3); // Select + Update + Audit Log
            expect(res.body.data.success).toBe(true);
        });

        it('should detect concurrency conflict (version mismatch)', async () => {
            const mockConn = pool.getConnection();
            // 1. Select existing -> Returns version 2
            mockConn.query.mockResolvedValueOnce([{ id: 'existing-id', version: 2 }]); 

            const updateData = {
                id: 'existing-id',
                date: '2025-01-02',
                orderNumber: 'TEST-ORDER-001',
                partName: 'Updated Part',
                version: 1 // Sending outdated version
            };

            const res = await request(app).post('/api/quality_records').send(updateData);
            
            expect(res.statusCode).toEqual(409);
            expect(res.body.error).toMatch(/CONCURRENCY_CONFLICT/);
        });
    });

    // --- Delete (DELETE) ---
    describe('DELETE /api/quality_records/:id', () => {
        it('should soft delete a record', async () => {
            const mockConn = pool.getConnection();
            mockConn.query.mockResolvedValueOnce({ affectedRows: 1 });

            const res = await request(app).delete('/api/quality_records/rec-123');
            
            expect(res.statusCode).toEqual(200);
            // Verify soft delete SQL was used
            const deleteCall = mockConn.query.mock.calls[0];
            expect(deleteCall[0]).toContain('UPDATE `quality_records` SET `isDeleted` = 1');
        });
    });

    // --- Read (GET List & Search) ---
    describe('GET /api/quality_records', () => {
        it('should return paginated results', async () => {
            const mockConn = pool.getConnection();
            const mockRows = [{ id: '1' }, { id: '2' }];
            // 1. Count query
            mockConn.query.mockResolvedValueOnce([{ total: 50 }]);
            // 2. Data query
            mockConn.query.mockResolvedValueOnce(mockRows);

            const res = await request(app).get('/api/quality_records/search?page=1&pageSize=10');
            
            expect(res.statusCode).toEqual(200);
            expect(res.body.data.total).toBe(50);
            expect(res.body.data.data).toHaveLength(2);
        });

        it('should apply filters', async () => {
            const mockConn = pool.getConnection();
            mockConn.query.mockResolvedValueOnce([{ total: 1 }]);
            mockConn.query.mockResolvedValueOnce([{ id: '1', status: 'Closed' }]);

            await request(app).get('/api/quality_records/search?status=Closed');
            
            const queryCall = mockConn.query.mock.calls[0][0]; // SQL string
            const queryParams = mockConn.query.mock.calls[0][1]; // SQL params
            expect(queryCall).toContain('`status` = ?');
            expect(queryParams).toContain('Closed');
        });
    });

    // --- Permissions & Security ---
    describe('Access Control', () => {
        it('should reject unauthenticated requests', async () => {
            mockUser = null; // Simulate no token
            const res = await request(app).get('/api/quality_records');
            expect(res.statusCode).toEqual(401);
        });

        it('should reject access to unauthorized tables', async () => {
            // 'sequences' is not in ALLOWED_CRUD_TABLES for generic CRUD
            const res = await request(app).get('/api/sequences');
            expect(res.statusCode).toEqual(403);
        });
    });

    // --- Error Handling ---
    describe('Error Handling', () => {
        it('should handle database connection errors gracefully', async () => {
            const mockConn = pool.getConnection();
            mockConn.query.mockRejectedValue(new Error('DB Connection Failed'));

            const res = await request(app).get('/api/quality_records/search');
            
            expect(res.statusCode).toEqual(500);
            // In production it says "Internal Server Error", in dev/test it might show message
            // Our logger mock should have caught it
            // The route handler catches it and sends 500
        });
    });
});