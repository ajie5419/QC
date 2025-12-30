const { pool } = require('./database');
const crypto = require('crypto');

// 配置
const TARGET_RECORDS = 20000;
const BATCH_SIZE = 500;
const TOTAL_ORDERS = 500;

// 模拟数据源
const PART_NAMES = ['支架', 'Bracket', 'Housing', '外壳', 'Piston', '活塞', 'Sensor', '传感器', 'Cable', '线束', 'PCBA', '主板', 'Valve', '阀门', 'Gear', '齿轮'];
const DESCRIPTIONS = [
    'Surface scratch detected during inspection', '表面划痕', 
    'Dimension out of tolerance', '尺寸超差', 
    'Functional test failed', '功能测试失败', 
    'Packaging damaged', '包装破损', 
    'Label missing', '标签缺失', 
    'Rust observed on surface', '表面生锈', 
    'Wrong material used', '材料错误', 
    'Assembly issue', '组装问题'
];
const DEPARTMENTS = ['Machining', 'Assembly', 'Quality', 'Supplier', 'Engineering'];
const STATUSES = ['Open', 'Closed', 'Pending', 'Draft'];

// 辅助函数：生成随机整数
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
// 辅助函数：随机数组元素
const randomItem = (arr) => arr[randomInt(0, arr.length - 1)];
// 辅助函数：生成随机日期（最近 2 年）
const randomDate = () => {
    const start = new Date(2023, 0, 1).getTime();
    const end = new Date().getTime();
    return new Date(start + Math.random() * (end - start)).toISOString().split('T')[0]; // YYYY-MM-DD
};

async function seedData() {
    console.log(`🚀 开始生成测试数据...`);
    console.log(`目标: ${TOTAL_ORDERS} 个订单, ${TARGET_RECORDS} 条质量记录`);

    let conn;
    try {
        conn = await pool.getConnection();
        await conn.beginTransaction();

        // 1. 生成 Orders
        console.log(`\n📦 生成 ${TOTAL_ORDERS} 个随机订单...`);
        const orders = [];
        for (let i = 0; i < TOTAL_ORDERS; i++) {
            orders.push([
                `ORD-TEST-${20250000 + i}`, // orderNumber
                `Customer ${String.fromCharCode(65 + (i % 26))}`, // customerName
                `Product ${i % 100}`, // productName
                randomInt(100, 5000), // quantity
                Date.now(), // createdAt
                1, // version
                0 // isDeleted
            ]);
        }

        // 批量插入 Orders
        // 注意：这里使用 IGNORE 以防重复运行
        for (let i = 0; i < orders.length; i += BATCH_SIZE) {
            const batch = orders.slice(i, i + BATCH_SIZE);
            const placeholders = batch.map(() => '(?, ?, ?, ?, ?, ?, ?)').join(',');
            await conn.query(
                `INSERT IGNORE INTO 
orders
 (
orderNumber
, 
customerName
, 
productName
, 
quantity
, 
createdAt
, 
version
, 
isDeleted
) VALUES ${placeholders}`,
                batch.flat()
            );
        }
        console.log(`✅ 订单生成完毕`);

        // 2. 生成 Quality Records
        console.log(`\n📋 生成 ${TARGET_RECORDS} 条质量记录...`);
        let recordsInserted = 0;
        
        while (recordsInserted < TARGET_RECORDS) {
            const batch = [];
            const currentBatchSize = Math.min(BATCH_SIZE, TARGET_RECORDS - recordsInserted);

            for (let j = 0; j < currentBatchSize; j++) {
                const orderNum = `ORD-TEST-${20250000 + randomInt(0, TOTAL_ORDERS - 1)}`;
                const part = randomItem(PART_NAMES);
                const desc = `${randomItem(DESCRIPTIONS)} - ${crypto.randomBytes(4).toString('hex')}`; // 加点随机后缀避免完全重复

                batch.push([
                    crypto.randomUUID(), // id
                    randomDate(), // date
                    orderNum, // orderNumber
                    part, // partName
                    desc, // description
                    randomInt(1, 100), // quantity
                    randomItem(STATUSES), // status
                    randomItem(DEPARTMENTS), // responsibleDepartment
                    1, // version
                    0, // isDeleted
                    Date.now() // createdAt (for sorting)
                ]);
            }

            const placeholders = batch.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(',');
            await conn.query(
                `INSERT INTO 
quality_records
 (
id
, 
date
, 
orderNumber
, 
partName
, 
description
, 
quantity
, 
status
, 
responsibleDepartment
, 
version
, 
isDeleted
, 
createdAt
) VALUES ${placeholders}`,
                batch.flat()
            );

            recordsInserted += currentBatchSize;
            process.stdout.write(`\r进度: ${recordsInserted} / ${TARGET_RECORDS}`);
        }

        await conn.commit();
        console.log(`\n\n🎉 成功！所有数据已注入数据库。`);
        
    } catch (e) {
        if (conn) await conn.rollback();
        console.error('❌ 发生错误:', e);
    } finally {
        if (conn) conn.release();
        // 强制退出进程，因为数据库连接池可能会保持活跃
        process.exit(0);
    }
}

seedData();