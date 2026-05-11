import axios from 'axios';

const api = axios.create({ baseURL: '/api', withCredentials: true });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  register: (email: string, password: string, name: string) => api.post('/auth/register', { email, password, name }),
  me: () => api.get('/auth/me'),
};

export const suppliersApi = {
  list: () => api.get('/suppliers'),
  get: (id: string) => api.get(`/suppliers/${id}`),
  create: (data: object) => api.post('/suppliers', data),
  update: (id: string, data: object) => api.put(`/suppliers/${id}`, data),
  delete: (id: string) => api.delete(`/suppliers/${id}`),
  testConnection: (id: string) => api.post(`/suppliers/${id}/test-connection`),
  sync: (id: string) => api.post(`/suppliers/${id}/sync`),
};

export const productsApi = {
  list: (params?: object) => api.get('/products', { params }),
  get: (id: string) => api.get(`/products/${id}`),
  create: (data: object) => api.post('/products', data),
  update: (id: string, data: object) => api.put(`/products/${id}`, data),
  delete: (id: string) => api.delete(`/products/${id}`),
  reprice: (id: string, margin: number) => api.post(`/products/${id}/reprice`, { margin }),
  bulkReprice: (productIds: string[], margin: number) => api.post('/products/bulk/reprice', { productIds, margin }),
  priceHistory: (id: string) => api.get(`/products/${id}/price-history`),
  categories: () => api.get('/products/categories'),
};

export const ordersApi = {
  list: (params?: object) => api.get('/orders', { params }),
  get: (id: string) => api.get(`/orders/${id}`),
  create: (data: object) => api.post('/orders', data),
  update: (id: string, data: object) => api.put(`/orders/${id}`, data),
  fulfill: (id: string) => api.post(`/orders/${id}/fulfill`),
  cancel: (id: string, reason?: string) => api.post(`/orders/${id}/cancel`, { reason }),
  stats: () => api.get('/orders/stats'),
};

export const analyticsApi = {
  overview: (days?: number) => api.get('/analytics/overview', { params: { days } }),
  revenueChart: (days?: number) => api.get('/analytics/revenue-chart', { params: { days } }),
  topProducts: (limit?: number, days?: number) => api.get('/analytics/top-products', { params: { limit, days } }),
  supplierPerformance: () => api.get('/analytics/supplier-performance'),
  inventoryAlerts: () => api.get('/analytics/inventory-alerts'),
  orderStatusBreakdown: () => api.get('/analytics/order-status-breakdown'),
};

export const settingsApi = {
  system: () => api.get('/settings/system'),
  runJob: (job: string) => api.post('/settings/jobs/run', { job }),
};

export default api;
