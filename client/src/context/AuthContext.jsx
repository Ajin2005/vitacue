import { createContext, useState, useEffect } from 'react';
import API from '../api';

export const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(localStorage.getItem('vitacue_token'));
    const [language, setLanguage] = useState(localStorage.getItem('vitacue_lang') || 'en');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (token) {
            API.get('/auth/me')
                .then(res => { setUser(res.data); setLanguage(res.data.language || 'en'); })
                .catch(() => { logout(); })
                .finally(() => setLoading(false));
        } else {
            setLoading(false);
        }
    }, [token]);

    const login = async (email, password) => {
        const res = await API.post('/auth/login', { email, password });
        localStorage.setItem('vitacue_token', res.data.token);
        setToken(res.data.token);
        setUser(res.data.user);
        setLanguage(res.data.user.language || 'en');
        return res.data;
    };

    const register = async (name, email, password, phone) => {
        const res = await API.post('/auth/register', { name, email, password, phone });
        localStorage.setItem('vitacue_token', res.data.token);
        setToken(res.data.token);
        setUser(res.data.user);
        return res.data;
    };

    const logout = () => {
        localStorage.removeItem('vitacue_token');
        setToken(null);
        setUser(null);
    };

    const changeLanguage = async (lang) => {
        setLanguage(lang);
        localStorage.setItem('vitacue_lang', lang);
        if (token) {
            try { await API.patch('/auth/language', { language: lang }); } catch (e) { }
        }
    };

    return (
        <AuthContext.Provider value={{ user, token, language, loading, login, register, logout, changeLanguage }}>
            {children}
        </AuthContext.Provider>
    );
}
