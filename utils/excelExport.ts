
import ExcelJS from 'exceljs';
import { QualityRecord, AfterSalesRecord, InspectionRecord } from '../types';
import { safeDate } from './dateUtils';

// --- Types & Interfaces ---

export interface ExcelColumnConfig {
    header: string;
    key: string;
    width: number;
    style?: Partial<ExcelJS.Style>;
}

export interface ExcelImageConfig {
    sourceKey: string; // Key in the flat data object containing base64
    colIndex: number;  // 1-based column index
}

export interface ExcelSheetConfig<T> {
    name: string;
    headerColor: string; // ARGB hex (e.g., 'FF1E293B')
    columns: ExcelColumnConfig[];
    data: T[];
    mapper: (item: T, index: number) => Record<string, any>;
    images?: ExcelImageConfig[];
    rowHeight?: number;
}

export interface ExportOptions {
    fileName?: string;
    defaultRowHeight?: number;
    defaultFont?: string;
}

// --- Constants ---

const DEFAULT_STYLES = {
    font: { name: 'Arial', size: 10 },
    headerFont: { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
    alignment: { vertical: 'middle' as const, horizontal: 'left' as const, wrapText: true },
    centerAlignment: { vertical: 'middle' as const, horizontal: 'center' as const, wrapText: true },
    rowHeight: 60
};

// --- Helpers ---

const getImageInfo = (base64String: string | null | undefined): { extension: 'png' | 'jpeg' | 'gif', data: string } | null => {
    if (!base64String || typeof base64String !== 'string' || base64String.length < 50) return null;
    
    // Strict pattern matching
    const matches = base64String.match(/^data:image\/([a-zA-Z]+);base64,(.+)$/);
    if (matches && matches.length === 3) {
        const type = matches[1].toLowerCase();
        const extension = (type === 'jpg' ? 'jpeg' : type) as 'png' | 'jpeg' | 'gif';
        if (['png', 'jpeg', 'gif'].includes(extension)) {
            return { extension, data: matches[2] };
        }
    }
    
    // Legacy support for raw base64 (assume jpeg if valid base64 chars)
    if (!base64String.startsWith('data:') && /^[A-Za-z0-9+/=]+$/.test(base64String)) {
        return { extension: 'jpeg', data: base64String };
    }

    return null;
};

// --- Core Engine ---

/**
 * Generic Excel Generator Engine
 * Optimizes performance by using column-level styles and bulk row insertion.
 */
export const executeExcelExport = async (
    sheets: ExcelSheetConfig<any>[],
    options: ExportOptions = {}
): Promise<void> => {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'QualityGuard Pro';
    workbook.created = new Date();

    for (const sheetConfig of sheets) {
        const worksheet = workbook.addWorksheet(sheetConfig.name, {
            properties: { defaultRowHeight: sheetConfig.rowHeight || options.defaultRowHeight || DEFAULT_STYLES.rowHeight }
        });

        // 1. Setup Columns & Default Styles (Performance: Apply style to column, not cells)
        worksheet.columns = sheetConfig.columns.map(col => ({
            header: col.header,
            key: col.key,
            width: col.width,
            style: col.style || { alignment: DEFAULT_STYLES.alignment } // Fix: Wrap alignment in style object
        }));

        // 2. Prepare Data (Map all at once)
        const rows = sheetConfig.data.map((item, idx) => {
            try {
                return sheetConfig.mapper(item, idx + 1);
            } catch (e) {
                return { serial: idx + 1, error: "MAP_ERR" };
            }
        });

        // 3. Bulk Insert (Performance: Single operation)
        if (rows.length > 0) {
            worksheet.addRows(rows);
        }

        // 4. Style Header Row (Explicit override)
        const headerRow = worksheet.getRow(1);
        headerRow.height = 30;
        headerRow.font = DEFAULT_STYLES.headerFont;
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: sheetConfig.headerColor }
        };
        headerRow.alignment = DEFAULT_STYLES.centerAlignment;
        // Fix: Ensure header border/commit not needed for simple export

        // 5. Image Embedding (Performance: Calculate coords, avoid getRow loop)
        if (sheetConfig.images && sheetConfig.images.length > 0) {
            rows.forEach((row, idx) => {
                const excelRowIndex = idx + 1; // For tl.row. Header is 0. Item 0 is at 1.

                sheetConfig.images!.forEach(imgConfig => {
                    const base64 = row[imgConfig.sourceKey];
                    const imgInfo = getImageInfo(base64);

                    if (imgInfo) {
                        try {
                            const imageId = workbook.addImage({
                                base64: imgInfo.data,
                                extension: imgInfo.extension,
                            });

                            // Col index in config is 1-based. Anchor needs 0-based.
                            const colBase = imgConfig.colIndex - 1; 
                            
                            worksheet.addImage(imageId, {
                                tl: { col: colBase, row: excelRowIndex } as any, // Fix: Cast to any to satisfy Anchor type
                                br: { col: colBase + 1, row: excelRowIndex + 1 } as any,
                                editAs: 'oneCell'
                            });
                        } catch (e) {
                            console.warn(`Failed to embed image at row ${excelRowIndex + 1}`);
                        }
                    }
                });
            });
        }
    }

    // 6. Write & Download
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = options.fileName || `Export_${new Date().toISOString().split('T')[0]}.xlsx`;
    document.body.appendChild(anchor);
    anchor.click();
    
    setTimeout(() => {
        document.body.removeChild(anchor);
        window.URL.revokeObjectURL(url);
    }, 100);
};

// --- Configurations (Externalized) ---

const COMMON_COLS = {
    serial: { header: '序号 No', key: 'serial', width: 8, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    date: { header: '日期 Date', key: 'date', width: 12, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    order: { header: '工单 Order', key: 'order', width: 15 },
    part: { header: '部件 Part', key: 'part', width: 20 },
    qty: { header: '数量 Qty', key: 'qty', width: 8, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    loss: { header: '损失 Loss', key: 'loss', width: 12, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    status: { header: '状态 Status', key: 'status', width: 10, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    photo: { header: '图片 Photo', key: 'imgPlaceholder', width: 15, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    remarks: { header: '备注 Remarks', key: 'remarks', width: 25 },
    // Specifics
    desc: { header: '描述 Description', key: 'desc', width: 35 },
    analysis: { header: '分析 Analysis', key: 'analysis', width: 35 },
    solution: { header: '方案 Solution', key: 'solution', width: 35 },
    fixPhoto: { header: '整改 Fix', key: 'fixImgPlaceholder', width: 15, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    dept: { header: '部门 Dept', key: 'dept', width: 15 },
    project: { header: '项目 Project', key: 'project', width: 20 },
    issue: { header: '问题 Issue', key: 'issue', width: 40 },
    occur: { header: '发生日期 Occur', key: 'occur', width: 12, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    resp: { header: '责任 Resp', key: 'resp', width: 15 },
    totalLoss: { header: '总损失 Total', key: 'loss', width: 15, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    category: { header: '类别 Type', key: 'category', width: 12, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    source: { header: '来源 Source', key: 'source', width: 20 },
    item: { header: '项目 Item', key: 'item', width: 25 },
    result: { header: '结果 Result', key: 'result', width: 10, style: { alignment: DEFAULT_STYLES.centerAlignment } },
    docs: { header: '资料 Docs', key: 'docs', width: 20 },
};

// --- Legacy Adapter ---

export const generateExcelReport = async (
    engineeringRecords: QualityRecord[],
    afterSalesRecords: AfterSalesRecord[],
    inspectionRecords: InspectionRecord[]
): Promise<void> => {
    if (!engineeringRecords.length && !afterSalesRecords.length && !inspectionRecords.length) {
        return;
    }

    const sheets: ExcelSheetConfig<any>[] = [];

    // 1. Engineering Sheet
    if (engineeringRecords.length > 0) {
        sheets.push({
            name: 'Engineering 工程',
            headerColor: 'FF1E293B', // Slate 800
            data: engineeringRecords,
            columns: [
                COMMON_COLS.serial, COMMON_COLS.date, COMMON_COLS.order, COMMON_COLS.part, COMMON_COLS.photo,
                COMMON_COLS.desc, COMMON_COLS.qty, COMMON_COLS.analysis, COMMON_COLS.solution,
                COMMON_COLS.fixPhoto, COMMON_COLS.loss, COMMON_COLS.dept, COMMON_COLS.status
            ],
            mapper: (r) => ({
                serial: r.serialNumber,
                date: safeDate(r.date),
                order: r.orderNumber,
                part: r.partName,
                desc: r.description,
                qty: r.quantity,
                analysis: r.analysis || '',
                solution: r.solution || '',
                loss: Number(r.lossAmount) || 0,
                dept: r.responsibleDepartment || '',
                status: r.status,
                // Hidden fields for images
                _issuePhoto: r.issuePhoto || null,
                _fixPhoto: r.rectificationPhoto || null
            }),
            images: [
                { sourceKey: '_issuePhoto', colIndex: 5 },
                { sourceKey: '_fixPhoto', colIndex: 10 }
            ]
        });
    }

    // 2. AfterSales Sheet
    if (afterSalesRecords.length > 0) {
        sheets.push({
            name: 'AfterSales 售后',
            headerColor: 'FF059669', // Emerald 600
            data: afterSalesRecords,
            columns: [
                COMMON_COLS.serial, COMMON_COLS.order, COMMON_COLS.project, COMMON_COLS.photo,
                COMMON_COLS.issue, COMMON_COLS.occur, COMMON_COLS.resp, COMMON_COLS.totalLoss, COMMON_COLS.status
            ],
            mapper: (r) => ({
                serial: r.serialNumber,
                order: r.orderNumber,
                project: r.projectName,
                issue: r.issueDescription,
                occur: safeDate(r.occurDate || r.createdAt),
                resp: r.respDept || '',
                loss: (Number(r.qualityLoss) || 0) + (Number(r.actualClaim) || 0),
                status: r.claimStatus,
                _photo: r.photos && r.photos.length > 0 ? r.photos[0] : null
            }),
            images: [
                { sourceKey: '_photo', colIndex: 4 }
            ]
        });
    }

    // 3. Inspection Sheet
    if (inspectionRecords.length > 0) {
        sheets.push({
            name: 'Inspection 报检',
            headerColor: 'FFD97706', // Amber 600
            data: inspectionRecords,
            columns: [
                COMMON_COLS.serial, COMMON_COLS.date, COMMON_COLS.category, COMMON_COLS.source,
                COMMON_COLS.item, COMMON_COLS.result, COMMON_COLS.photo, COMMON_COLS.docs, COMMON_COLS.remarks
            ],
            mapper: (r) => ({
                serial: r.serialNumber,
                date: safeDate(r.date),
                category: r.category,
                source: r.category === 'Incoming' ? (r.supplierName || '-') : (r.processName || '-'),
                item: r.category === 'Incoming' ? (r.itemName || '-') : (r.partName || '-'),
                result: r.result,
                docs: r.docStatus || r.shippingDocs || '',
                remarks: r.remarks || '',
                _photo: r.packingListPhotos && r.packingListPhotos.length > 0 ? r.packingListPhotos[0] : null
            }),
            images: [
                { sourceKey: '_photo', colIndex: 7 }
            ]
        });
    }

    await executeExcelExport(sheets, {
        fileName: `Quality_Report_${new Date().toISOString().split('T')[0]}.xlsx`
    });
};
