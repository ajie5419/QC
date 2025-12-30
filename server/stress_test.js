
const { performance } = require('perf_hooks');

// Configuration
const BASE_URL = 'http://localhost:3001/api';
const CONCURRENT_USERS = 50;
const USERNAME = 'admin';
const PASSWORD = '123456';

async function stressTest() {
    console.log(`🔥 Starting Stress Test: ${CONCURRENT_USERS} Concurrent Users on ${BASE_URL}\n`);

    // --- Phase 1: Login Storm ---
    console.log(`[Phase 1] Simulating ${CONCURRENT_USERS} users logging in simultaneously...`);
    
    const loginStart = performance.now();
    const loginPromises = Array.from({ length: CONCURRENT_USERS }).map((_, i) => loginUser(i));
    const loginResults = await Promise.all(loginPromises);
    const loginEnd = performance.now();

    const successLogins = loginResults.filter(r => r.success);
    const failedLogins = loginResults.filter(r => !r.success);
    const tokens = successLogins.map(r => r.token);

    console.log(`   ✅ Success: ${successLogins.length}`);
    console.log(`   ❌ Failed:  ${failedLogins.length}`);
    console.log(`   ⏱️  Total Time: ${(loginEnd - loginStart).toFixed(2)}ms`);
    console.log(`   ⏱️  Avg per Login: ${((loginEnd - loginStart) / CONCURRENT_USERS).toFixed(2)}ms\n`);

    if (tokens.length === 0) {
        console.error("❌ Critical: No successful logins. Aborting.");
        process.exit(1);
    }

    // --- Phase 2: Search Storm ---
    console.log(`[Phase 2] Simulating ${tokens.length} users searching simultaneously...`);
    
    // Mix of queries to prevent DB caching from making it too easy
    const queries = ['Bracket', 'Valve', 'Housing', 'ORD-TEST', 'Fail', 'Closed', 'Pass'];
    
    const searchStart = performance.now();
    const searchPromises = tokens.map((token, i) => {
        const query = queries[i % queries.length];
        return searchUser(token, query, i);
    });
    
    const searchResults = await Promise.all(searchPromises);
    const searchEnd = performance.now();

    const successSearches = searchResults.filter(r => r.success);
    const failedSearches = searchResults.filter(r => !r.success);
    
    // Calculate Stats
    const times = successSearches.map(r => r.duration).sort((a, b) => a - b);
    const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
    const p95 = times[Math.floor(times.length * 0.95)] || 0;
    const maxTime = times[times.length - 1] || 0;

    console.log(`   ✅ Success: ${successSearches.length}`);
    console.log(`   ❌ Failed:  ${failedSearches.length}`);
    console.log(`   ⏱️  Total Wall Time: ${(searchEnd - searchStart).toFixed(2)}ms`);
    console.log(`   📊 Stats (Latency):`);
    console.log(`      • Average: ${avgTime.toFixed(2)}ms`);
    console.log(`      • P95 (Slowest 5%): ${p95.toFixed(2)}ms`);
    console.log(`      • Max: ${maxTime.toFixed(2)}ms\n`);

    if (failedSearches.length > 0) {
        console.log("Example Errors:");
        failedSearches.slice(0, 3).forEach(e => console.log(`   - User ${e.id}: ${e.error}`));
    }
}

// --- Helpers ---

async function loginUser(id) {
    try {
        const res = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: USERNAME, password: PASSWORD })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        return { id, success: true, token: data.data.token };
    } catch (e) {
        return { id, success: false, error: e.message };
    }
}

async function searchUser(token, query, id) {
    const t0 = performance.now();
    try {
        const res = await fetch(`${BASE_URL}/search/global?q=${query}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        // Ensure we consume the body
        await res.json(); 
        const t1 = performance.now();
        return { id, success: true, duration: t1 - t0 };
    } catch (e) {
        return { id, success: false, error: e.message };
    }
}

stressTest();
