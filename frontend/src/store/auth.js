import { create } from 'zustand';

const tokenKey = 'nurse_app_token';
const userKey = 'nurse_app_user';

export const useAuth = create((set, get) => ({
  token: localStorage.getItem(tokenKey) || null,
  user: JSON.parse(localStorage.getItem(userKey) || 'null'),
  isAuthenticated: !!localStorage.getItem(tokenKey),

  login: (token, user) => {
    localStorage.setItem(tokenKey, token);
    localStorage.setItem(userKey, JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
    set({ token: null, user: null, isAuthenticated: false });
  },

  setUser: (user) => {
    localStorage.setItem(userKey, JSON.stringify(user));
    set({ user });
  }
}));
