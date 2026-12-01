import api from "./client";

// HR & Payroll client — mirrors /api/payroll. superAdmin calls are stamped with the selected
// school by client.js; teacher / staff only use the read-only "my" helpers.
const P = "/payroll";

export const listPayrollPeople = (params) => api.get(`${P}/people`, { params });
export const createSalaryStructure = (data) => api.post(`${P}/structures`, data);
export const updateSalaryStructure = (id, data) => api.put(`${P}/structures/${id}`, data);
export const deleteSalaryStructure = (id) => api.delete(`${P}/structures/${id}`);

export const generatePayroll = (data) => api.post(`${P}/generate`, data);
export const listPayroll = (params) => api.get(P, { params });
export const getPayslip = (id) => api.get(`${P}/${id}`);
export const setPayslipStatus = (id, data) => api.patch(`${P}/${id}/status`, data);
export const adjustPayslip = (id, data) => api.patch(`${P}/${id}/adjust`, data);
export const bulkPayPayroll = (data) => api.post(`${P}/bulk-pay`, data);
export const deletePayslip = (id) => api.delete(`${P}/${id}`);

// Teacher / staff — read-only
export const listMyPayslips = (params) => api.get(`${P}/my`, { params });
export const getMyPayslip = (id) => api.get(`${P}/my/${id}`);
