
import { dbService, safeUUID } from '../services/db';
import { QualityRecord, Order, AfterSalesRecord, DFMEARecord } from '../types';

export const generateEngineeringTestData = async (currentUser: string, targetYear: number) => {
    const sampleCustomers = ['特斯拉', '波音', '卡特彼勒', 'SpaceX', '空客', '福特', '丰田'];
    const sampleProducts = ['电池外壳', '机翼支柱', '液压活塞', '起落架', '发动机支架', '机身面板', '控制臂'];
    const randomOrders: Order[] = [];
    
    // Create Orders
    for(let i=0; i<3; i++) {
            const randNum = Math.floor(Math.random() * 1000);
            // Ensure delivery date is within the target year
            const deliveryMonth = Math.floor(Math.random() * 12) + 1;
            const deliveryDay = Math.floor(Math.random() * 28) + 1;
            const deliveryDate = `${targetYear}-${deliveryMonth.toString().padStart(2, '0')}-${deliveryDay.toString().padStart(2, '0')}`;

            randomOrders.push({ 
                orderNumber: `${targetYear.toString().slice(-2)}-Test-${randNum}`, 
                customerName: sampleCustomers[Math.floor(Math.random() * sampleCustomers.length)], 
                productName: sampleProducts[Math.floor(Math.random() * sampleProducts.length)], 
                quantity: Math.floor(Math.random() * 500) + 10, 
                deliveryDate: deliveryDate
            });
    }
    for (const o of randomOrders) await dbService.saveOrder(o);
    
    // Create Records
    let serial = await dbService.getNextSerialNumber();
    const sampleDescriptions = ['外壳表面检测到油漆剥落', '支架孔径尺寸超差 (+0.5mm)', '终检时发现表面划痕', '焊接边缘检测到裂纹', '子组件缺少螺栓孔', '装配测试时对中偏差', '颜色偏差 > 2.0 Delta E', '检测到材料厚度不符合要求'];
    const sampleDepts = ['生产部', '技术', '检验科', '外协结构-吉兴', '外协结构-祥腾', '外协喷涂-弘旺'];
    const sampleInspectors = ['张工', '李工', '王工', '赵工', 'admin'];
    const sampleBUs = ['制造BU', '车辆OBU', '质量部'];
    
    for(let i=0; i < 5; i++) {
        const randomOrder = randomOrders[Math.floor(Math.random() * randomOrders.length)];
        const isClosed = Math.random() > 0.4;
        
        // Generate a date within the target year
        const month = Math.floor(Math.random() * 12);
        const day = Math.floor(Math.random() * 28) + 1;
        const dateObj = new Date(targetYear, month, day);
        const rDate = dateObj.toISOString().split('T')[0];
        
        const newRecord: QualityRecord = { 
            id: safeUUID(), 
            serialNumber: serial++, 
            date: rDate, 
            orderNumber: randomOrder.orderNumber, 
            partName: randomOrder.productName, 
            description: sampleDescriptions[Math.floor(Math.random() * sampleDescriptions.length)], 
            quantity: Math.floor(Math.random() * 15) + 1, 
            analysis: isClosed ? '根本原因确认为步骤 3 中的工艺偏差。' : '等待分析中...', 
            solution: isClosed ? '调整了工装参数并对操作员进行了再培训。' : '正在调查中。', 
            lossPersonnelCount: Math.floor(Math.random() * 5), 
            lossHours: Math.floor(Math.random() * 10), 
            lossAmount: Math.floor(Math.random() * 1000), 
            responsibleBU: sampleBUs[Math.floor(Math.random() * sampleBUs.length)], 
            responsibleDepartment: sampleDepts[Math.floor(Math.random() * sampleDepts.length)], 
            inspector: sampleInspectors[Math.floor(Math.random() * sampleInspectors.length)], 
            status: isClosed ? 'Closed' : 'Open', 
            nonConformanceNumber: isClosed ? `${targetYear.toString().slice(-2)}KJ-${Math.floor(Math.random() * 999).toString().padStart(3, '0')}` : '', 
            isClaim: Math.random() > 0.8,
            lastEditor: currentUser || 'System', 
            createdAt: Date.now() 
        };
        await dbService.saveRecord(newRecord);
    }
};

export const generateAfterSalesTestData = async (targetYear: number) => {
    // 1. Get existing orders or create new ones if empty
    let orders = await dbService.getAllOrders();
    let suppliers = await dbService.getAllSuppliers();
    if (suppliers.length === 0) {
        const newSuppliers = [{id:safeUUID(), name:'Siemens'}, {id:safeUUID(), name:'Bosch'}, {id:safeUUID(), name:'Baosteel'}];
        for(const s of newSuppliers) await dbService.saveSupplier(s);
        suppliers = await dbService.getAllSuppliers();
    }
    
    // Always ensure we have some orders for the TARGET year to link to
    const targetYearPrefix = targetYear.toString().slice(-2);
    const hasOrdersForYear = orders.some(o => o.orderNumber.startsWith(`${targetYearPrefix}-`));

    if (!hasOrdersForYear) {
        const newOrders: Order[] = [
            { orderNumber: `${targetYearPrefix}-AS-001`, customerName: '菲律宾地铁项目', productName: '710t 架桥机', quantity: 2, deliveryDate: `${targetYear}-06-15` },
            { orderNumber: `${targetYearPrefix}-AS-002`, customerName: '印尼雅加达铁路', productName: '50t 龙门吊', quantity: 4, deliveryDate: `${targetYear}-08-20` },
            { orderNumber: `${targetYearPrefix}-AS-003`, customerName: '越南港务局', productName: '跨运车', quantity: 10, deliveryDate: `${targetYear}-11-01` },
            { orderNumber: `${targetYearPrefix}-AS-004`, customerName: '马来西亚塔吊', productName: '塔吊 L500', quantity: 6, deliveryDate: `${targetYear}-09-10` }
        ];
        for (const o of newOrders) await dbService.saveOrder(o);
        // Refresh orders list
        orders = await dbService.getAllOrders();
    }
    
    // Filter to use orders relevant to the timeframe ideally, or just pick any
    const yearOrders = orders.filter(o => o.deliveryDate.startsWith(targetYear.toString()));
    const orderPool = yearOrders.length > 0 ? yearOrders : orders;

    const currentRecords = await dbService.getAllAfterSalesRecords();
    let serial = currentRecords.length > 0 ? Math.max(...currentRecords.map(r => r.serialNumber)) + 1 : 1;

    const parts = ['主遥控器', '液压泵站', '行走台车', '电气柜', '卷扬电机', '制动系统'];
    const issues = ['信号连接断断续续', '主阀检测到漏油', '运行噪音超标', '急停按钮无反应', '油漆因潮湿剥落', '负载测试时电机过热'];
    const depts = ['采购BU', '制造BU', '车辆OBU', '质量部', '设计院'];
    
    for (let i = 0; i < 5; i++) {
        const order = orderPool[Math.floor(Math.random() * orderPool.length)];
        const part = parts[Math.floor(Math.random() * parts.length)];
        const issue = issues[Math.floor(Math.random() * issues.length)];
        
        // Ensure dates fall within the target year
        const month = Math.floor(Math.random() * 12);
        const day = Math.floor(Math.random() * 28) + 1;
        const occurDateStr = `${targetYear}-${(month+1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
        
        // Ship date strictly before or equal to occur date
        const shipDateStr = order.deliveryDate || occurDateStr;

        const isWarranty = Math.random() > 0.2;
        const isClosed = Math.random() > 0.3;
        const resp = depts[Math.floor(Math.random() * depts.length)];
        let supplierBrand = '';
        if (resp.includes('采购')) {
            const s = suppliers[Math.floor(Math.random() * suppliers.length)];
            supplierBrand = s ? s.name : '';
        }

        const newRecord: AfterSalesRecord = {
            id: safeUUID(),
            serialNumber: serial++,
            orderNumber: order.orderNumber,
            projectName: order.customerName,
            productType: order.productName,
            shipDate: shipDateStr,
            occurDate: occurDateStr,
            warrantyStatus: isWarranty ? 'In Warranty' : 'Expired',
            issueDescription: `[${part}] ${issue}`,
            quantity: 1,
            feedbackDept: '海外售后',
            solution: '更换了组件并测试通过。',
            actualSolution: '通过空运发送了备件。',
            respDept: resp,
            qualityLoss: Math.floor(Math.random() * 5000),
            actualClaim: Math.floor(Math.random() * 2000),
            claimStatus: isClosed ? 'Closed' : 'Open',
            remarks: '生成测试数据',
            supplierBrand: supplierBrand,
            photos: [],
            isClaim: Math.random() > 0.7,
            createdAt: Date.now()
        };
        await dbService.saveAfterSalesRecord(newRecord);
    }
};

export const generateDFMEATestData = async (targetYear: number) => {
    let orders = await dbService.getAllOrders();
    const targetYearPrefix = targetYear.toString().slice(-2);
    
    // Ensure orders exist
    if (orders.length === 0 || !orders.some(o => o.orderNumber.startsWith(targetYearPrefix))) {
        const newOrders: Order[] = [
            { orderNumber: `${targetYearPrefix}-PROJ-A`, customerName: `${targetYearPrefix}-高铁项目-G305`, productName: '高铁转向架', quantity: 20, deliveryDate: `${targetYear}-10-01` },
            { orderNumber: `${targetYearPrefix}-PROJ-B`, customerName: `${targetYearPrefix}-地铁项目-M12`, productName: '地铁门系统', quantity: 50, deliveryDate: `${targetYear}-11-15` },
            { orderNumber: `${targetYearPrefix}-PROJ-C`, customerName: `${targetYearPrefix}-风电项目-W500`, productName: '风力发电机主轴', quantity: 5, deliveryDate: `${targetYear}-12-01` }
        ];
        for (const o of newOrders) await dbService.saveOrder(o);
        orders = await dbService.getAllOrders();
    }

    const items = ['转向架焊接总成', '制动盘安装座', '牵引电机支架', '车门锁闭机构', '液压系统管路', '主梁腹板', '回转支承'];
    const failures = ['焊缝存在冷裂纹', '安装孔位置超差', '表面油漆附着力差', '螺栓扭矩未达标', '密封圈破损漏油', '齿轮啮合异响', '轴承温度过高'];
    const effects = ['结构强度不足导致断裂', '无法装配或装配困难', '外观不合格客户拒收', '连接松动导致异响', '液压油泄漏污染环境', '传动效率下降', '设备停机'];
    const causes = ['焊接电流参数波动', '加工中心刀具磨损', '前处理除油不彻底', '定扭扳手未校准', '装配时操作不当划伤', '润滑脂加注不足', '热处理工艺偏差'];
    const controls = ['100% 磁粉探伤', '三坐标抽检 (5件/批)', '划格法附着力测试', '扭矩扳手定期校验', '目视检查 + 压力测试', '振动频谱分析', '红外热成像检测'];

    const records = await dbService.getAllDFMEARecords();
    let serial = records.length > 0 ? Math.max(...records.map(r => r.serialNumber)) + 1 : 1;
    
    // Select a date within target year
    const createdDate = new Date(targetYear, Math.floor(Math.random() * 11), Math.floor(Math.random() * 28) + 1).getTime();

    for (let i = 0; i < 6; i++) {
        const order = orders[Math.floor(Math.random() * orders.length)];
        const s = Math.floor(Math.random() * 8) + 2; 
        const o = Math.floor(Math.random() * 6) + 1; 
        const d = Math.floor(Math.random() * 6) + 1; 
        const rpn = s * o * d;

        const rec: DFMEARecord = {
            id: safeUUID(),
            serialNumber: serial++,
            project: order.customerName,
            orderNumber: order.orderNumber,
            item: items[Math.floor(Math.random() * items.length)],
            failureMode: failures[Math.floor(Math.random() * failures.length)],
            effect: effects[Math.floor(Math.random() * effects.length)],
            severity: s,
            cause: causes[Math.floor(Math.random() * causes.length)],
            occurrence: o,
            preventionControl: '作业指导书 SOP',
            detectionControl: controls[Math.floor(Math.random() * controls.length)],
            detection: d,
            rpn: rpn,
            recommendedAction: rpn > 40 ? '优化工艺参数，增加自动化检测' : '维持现有控制',
            status: 'Open',
            createdAt: createdDate, // Use the target year date
            responsibility: '张工',
            targetDate: `${targetYear}-12-31`
        };
        await dbService.saveDFMEARecord(rec);
    }
};
