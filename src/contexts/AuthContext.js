import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosInstance from '../axios/axiosInstance';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = localStorage.getItem('admin_token');
        const saved = localStorage.getItem('admin_user');
        if (token && saved) {
            try { setUser(JSON.parse(saved)); } catch { localStorage.removeItem('admin_user'); }
        }
        setLoading(false);
    }, []);

    const login = useCallback(async (email, password) => {
        const res = await axiosInstance.post('/auth/login', { email, password });
        const { token, ...userData } = res.data.data;

        if (userData.role !== 'admin') throw new Error('Tài khoản không có quyền admin.');

        localStorage.setItem('admin_token', token);
        localStorage.setItem('admin_user', JSON.stringify(userData));
        setUser(userData);
        return userData;
    }, []);

    const logout = useCallback(() => {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, isLoggedIn: !!user, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth phải dùng trong AuthProvider');
    return ctx;
};
