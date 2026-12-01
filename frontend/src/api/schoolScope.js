// ---------------------------------------------------------------------------
// Selected-school scope for the centralised finance consoles (superAdmin only).
//
// The HR & Payroll, Accounts and Fees consoles all work on ONE school at a time.
// The superAdmin picks it with <SchoolSelector/>; this module remembers it for the
// tab and client.js stamps `schoolId` onto every finance request (query + JSON
// body), which the backend then validates and pins as the tenant context.
// Other roles never set it, and the server ignores a client schoolId from them.
// ---------------------------------------------------------------------------
const KEY = "finance.schoolId";
const listeners = new Set();

export const FINANCE_URL = /^\/?(fees-dues|payroll|accounts|invoices|fees|pdf\/mpo-staff-report)(\/|\?|$)/;

export const getFinanceSchool = () => {
  try { return sessionStorage.getItem(KEY) || ""; } catch { return ""; }
};

export const setFinanceSchool = (id) => {
  try { id ? sessionStorage.setItem(KEY, id) : sessionStorage.removeItem(KEY); } catch { /* private mode */ }
  listeners.forEach((fn) => fn(id || ""));
};

export const subscribeFinanceSchool = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
