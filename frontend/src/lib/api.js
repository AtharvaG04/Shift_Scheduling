import axios from 'axios';
import { useAuth } from '../store/auth';

const api = axios.create({
  baseURL: '/api',
});

// Request interceptor to attach token
api.interceptors.request.use((config) => {
  try {
    const { token } = useAuth.getState();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (e) {}
  return config;
});

// Response interceptor for auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const { logout } = useAuth.getState();
      logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
