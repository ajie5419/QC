
/**
 * Common type for date inputs across the application
 */
export type DateInput = string | number | Date | null | undefined;

/**
 * Helper to pad numbers with leading zero
 */
const pad = (n: number): string => n.toString().padStart(2, '0');

/**
 * Returns today's date in YYYY-MM-DD format using local system time.
 */
export const getTodayDate = (): string => {
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/**
 * Safely parses a date input into YYYY-MM-DD format (Local Time).
 * - Handles YYYY-MM-DD strings strictly (validates calendar existence, e.g. rejects Feb 30).
 * - Converts Timestamps/Date objects to Local YYYY-MM-DD.
 * - Returns original string or empty string on failure.
 */
export const safeDate = (input: DateInput): string => {
    if (input === null || input === undefined || input === '') return '';

    // Optimization: If input is already a YYYY-MM-DD string, validate it strictly
    if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
        const [y, m, d] = input.split('-').map(Number);
        // Create date using Local Time constructor
        const dateObj = new Date(y, m - 1, d);
        // Check if date components match (handles rollovers like Feb 30 -> Mar 2)
        if (
            dateObj.getFullYear() === y && 
            dateObj.getMonth() === m - 1 && 
            dateObj.getDate() === d
        ) {
            return input;
        }
        // If invalid logic (e.g. 2023-02-30), we fall through to let Date try parsing or fail
    }

    const d = new Date(input);
    // Invalid Date check
    if (isNaN(d.getTime())) return String(input);

    // Extract Local Time components
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/**
 * Extracts the "YYYY-MM" key from a date for grouping/charting.
 * Reuses safeDate to ensure timezone consistency.
 */
export const getMonthKey = (input: DateInput): string | null => {
    const s = safeDate(input);
    // Ensure we have a valid YYYY-MM-DD structure before substring
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    return s.substring(0, 7);
};

/**
 * Checks if a record is from a previous year based on Local Time.
 */
export const isDateInPreviousYears = (input: DateInput): boolean => {
    // Reuse safeDate to handle parsing and normalization consistently
    const dateStr = safeDate(input);
    
    if (!dateStr || dateStr.length < 4) return false;
    
    const year = parseInt(dateStr.substring(0, 4));
    if (isNaN(year)) return false;
    
    return year < new Date().getFullYear();
};
