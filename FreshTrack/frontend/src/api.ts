import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 10000,
});

// Attach JWT token to every request automatically
API.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('ft_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// --- Auth ---
export const login = (username: string, password: string) => {
  const form = new URLSearchParams();
  form.append('username', username);
  form.append('password', password);
  return API.post('/login', form, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
};

// --- Invoices (Hub user — data-isolated) ---
export const getMyInvoices = () => API.get('/hub/my-invoices');
export const getInvoiceLines = (invId: string) => API.get(`/hub/invoices/${invId}/lines`);

// --- Scan ---
export const scanItem = (sku: string, invId: string) =>
  API.post(`/hub/scan?sku=${encodeURIComponent(sku)}&invoice_id=${encodeURIComponent(invId)}`);

// --- Admin ---
export const uploadInvoice = (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return API.post('/admin/ingest-invoice', form);
};
export const getReport = (invId: string) => API.get(`/admin/reconciliation-report/${invId}`);

export const downloadReportCsv = (params?: {
  warehouse_id?: string;
  vendor_name?: string;
  start_date?: string;
  end_date?: string;
}) => API.get('/admin/export-reconciliation', { params, responseType: 'blob' });
export const seedDemoData = () => API.post('/admin/seed');
