import api from "./client";

// Accounts client — mirrors /api/accounts (superAdmin, one selected school; see schoolScope.js).
const P = "/accounts";

export const listEntries = (params) => api.get(`${P}/entries`, { params });
export const getCategories = () => api.get(`${P}/categories`);
export const createEntry = (data) => api.post(`${P}/entries`, data);
export const updateEntry = (id, data) => api.put(`${P}/entries/${id}`, data);
export const deleteEntry = (id) => api.delete(`${P}/entries/${id}`);
export const getFinancialReport = (params) => api.get(`${P}/report`, { params });
