
/**
 * Safely parses any input into a valid number, returning 0 if invalid.
 */
export const safeNumber = (input?: string | number | null): number => {
    if (input === undefined || input === null || input === '') return 0;
    const num = typeof input === 'string' ? parseFloat(input) : input;
    return isNaN(num) ? 0 : num;
};

/**
 * Formats a number as a consistent currency string with 2 decimal places.
 * Uses zh-CN locale to ensure standard comma separators and dot decimals.
 */
export const formatCurrency = (amount?: number | string | null): string => {
    const num = safeNumber(amount);
    return new Intl.NumberFormat('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: true
    }).format(num);
};

/**
 * Formats a number as a percentage (e.g. 0.85 -> 85%)
 * Solves floating point precision issues (e.g. 0.29 * 100 = 28.999999999999996)
 */
export const formatPercent = (value?: number | string | null, decimals = 0): string => {
    const num = safeNumber(value);
    // Use toPrecision to strip floating point artifacts before formatting
    const percent = Number((num * 100).toPrecision(12));
    return `${percent.toFixed(decimals)}%`;
};

/**
 * Formats a number for input fields (raw string with 2 decimals, no commas).
 * Returns empty string for null/undefined to allow clearing inputs.
 */
export const formatForInput = (amount?: number | string | null): string => {
    if (amount === undefined || amount === null || amount === '') return '';
    // Reuses safeNumber logic for consistent parsing behavior
    return safeNumber(amount).toFixed(2);
};

/**
 * Formats file size in bytes to human readable string (KB, MB, GB)
 */
export const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};
