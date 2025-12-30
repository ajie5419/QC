
const start = performance.now();

// Configuration
const BASE_URL = 'http://localhost:3001/api';
// Use the credentials defined in database.js initDB or default
const USERNAME = 'admin'; 
const PASSWORD = '123456'; // Default init password

const THRESHOLDS = {
    pass: 200, // ms
    warn: 1000 // ms
};

async function runTests() {
    console.log(`🚀 Starting Performance Test on ${BASE_URL}\n`);
    
    // 1. Login
    let token = '';
    try {
        const loginTime = await measureRequest('Login', async () => {
            const res = await fetch(`${BASE_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: USERNAME, password: PASSWORD })
            });
            if (!res.ok) throw new Error(`Login failed: ${res.status}`);
            const data = await res.json();
            token = data.data.token;
            return res;
        });
    } catch (e) {
        console.error("❌ Critical: Login failed. Cannot proceed.", e.message);
        process.exit(1);
    }

    const headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
    };

    // 2. Pagination Tests
    await measureRequest('List: Page 1 (Shallow)', async () => {
        return fetch(`${BASE_URL}/quality_records?page=1&pageSize=20`, { headers });
    });

    await measureRequest('List: Page 500 (Deep Offset)', async () => {
        // Offset = 500 * 20 = 10,000 records deep
        return fetch(`${BASE_URL}/quality_records?page=500&pageSize=20`, { headers });
    });

    // 3. Search Tests
    await measureRequest('Search: Keyword "Bracket"', async () => {
        return fetch(`${BASE_URL}/search/global?q=Bracket`, { headers });
    });
    
    // Search for a specific Order ID (likely to exist from seed)
    await measureRequest('Search: Order "ORD-TEST-20250100"', async () => {
        return fetch(`${BASE_URL}/search/global?q=ORD-TEST-20250100`, { headers });
    });

    // 4. Filtering
    await measureRequest('Filter: Status "Closed"', async () => {
        return fetch(`${BASE_URL}/quality_records/search?status=Closed&page=1`, { headers });
    });

    console.log('\n✅ Test Suite Completed');
}

async function measureRequest(label, requestFn) {
    const t0 = performance.now();
    try {
        const res = await requestFn();
        const t1 = performance.now();
        const duration = (t1 - t0).toFixed(2);
        
        let status = '✅ PASS';
        if (duration > THRESHOLDS.warn) status = '❌ FAIL';
        else if (duration > THRESHOLDS.pass) status = '⚠️ WARN';

        if (!res.ok) {
            console.log(`${label.padEnd(30)} | ${duration.padStart(8)}ms | ❌ HTTP ${res.status}`);
        } else {
            console.log(`${label.padEnd(30)} | ${duration.padStart(8)}ms | ${status}`);
        }
        return duration;
    } catch (e) {
        const t1 = performance.now();
        console.log(`${label.padEnd(30)} | ${(t1 - t0).toFixed(2).padStart(8)}ms | ❌ ERROR: ${e.message}`);
        return 0;
    }
}

runTests();
