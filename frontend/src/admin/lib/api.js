import axios from 'axios';
import { getApiUrl } from '../../utils/api';

// All admin calls go through here. The Bearer token is added by the global axios interceptor.
const cfg = { withCredentials: true };
const url = (path) => `${getApiUrl()}${path}`;
const data = (p) => p.then((r) => r.data);

export const adminApi = {
  me: () => data(axios.get(url('/auth/current_user'), cfg)),
  stats: (days = 30) => data(axios.get(url(`/admin/stats?days=${days}`), cfg)),
  orders: () => data(axios.get(url('/admin/orders'), cfg)),
  updateOrderStatus: (id, status) => data(axios.put(url(`/admin/orders/${id}/status`), { status }, cfg)),
  products: () => data(axios.get(url('/admin/products'), cfg)),
  reorderProducts: (ids) => data(axios.put(url('/admin/products/reorder'), { ids }, cfg)),
  media: () => data(axios.get(url('/admin/media'), cfg)),
  uploadImage: (name, dataUrl) => data(axios.post(url('/admin/media'), { name, dataUrl }, cfg)),
  createProduct: (body) => data(axios.post(url('/admin/products'), body, cfg)),
  updateProduct: (id, body) => data(axios.put(url(`/admin/products/${id}`), body, cfg)),
  deleteProduct: (id) => data(axios.delete(url(`/admin/products/${id}`), cfg)),
  coupons: () => data(axios.get(url('/admin/coupons'), cfg)),
  createCoupon: (body) => data(axios.post(url('/admin/coupons'), body, cfg)),
  updateCoupon: (id, body) => data(axios.put(url(`/admin/coupons/${id}`), body, cfg)),
  deleteCoupon: (id) => data(axios.delete(url(`/admin/coupons/${id}`), cfg)),
  reviews: () => data(axios.get(url('/admin/reviews'), cfg)),
  updateReview: (id, status) => data(axios.put(url(`/admin/reviews/${id}`), { status }, cfg)),
  deleteReview: (id) => data(axios.delete(url(`/admin/reviews/${id}`), cfg)),
  settings: () => data(axios.get(url('/admin/settings'), cfg)),
  updateSettings: (body) => data(axios.put(url('/admin/settings'), body, cfg)),
  users: () => data(axios.get(url('/admin/users'), cfg)),
};

export const errorMessage = (err) =>
  err?.response?.data?.message || err?.message || 'Something went wrong. Please try again.';

export const statusCode = (err) => err?.response?.status;
