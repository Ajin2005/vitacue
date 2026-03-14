import { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useTranslation } from '../i18n/useTranslation';
import { FiUser, FiMail, FiLock, FiPhone } from 'react-icons/fi';
import './Auth.css';
import logoUrl from '../assets/logo.png';

export default function Register() {
    const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { register } = useContext(AuthContext);
    const { t } = useTranslation();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await register(form.name, form.email, form.password, form.phone);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Registration failed');
        }
        setLoading(false);
    };

    const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-left">
                    <div className="auth-brand">
                        <div className="auth-brand-logo-container">
                            <img src={logoUrl} alt="VitaCue Logo" className="auth-brand-img" />
                        </div>
                        <h1>VitaCue</h1>
                        <p className="auth-tagline">Cue the Cure</p>
                    </div>
                    <div className="auth-features">
                        <div className="auth-feature"><span className="feature-dot"></span>Personalized medicine schedules</div>
                        <div className="auth-feature"><span className="feature-dot"></span>Family caregiver monitoring</div>
                        <div className="auth-feature"><span className="feature-dot"></span>Allergy & interaction warnings</div>
                        <div className="auth-feature"><span className="feature-dot"></span>Multi-language support</div>
                    </div>
                </div>
                <div className="auth-right">
                    <form className="auth-form" onSubmit={handleSubmit}>
                        <h2>{t('auth.register')}</h2>
                        <p className="auth-subtitle">Create your health companion account</p>
                        {error && <div className="alert alert-danger">{error}</div>}
                        <div className="form-group">
                            <label>{t('auth.name')}</label>
                            <div className="input-icon"><FiUser /><input type="text" value={form.name} onChange={update('name')} placeholder="John Doe" required /></div>
                        </div>
                        <div className="form-group">
                            <label>{t('auth.email')}</label>
                            <div className="input-icon"><FiMail /><input type="email" value={form.email} onChange={update('email')} placeholder="you@example.com" required /></div>
                        </div>
                        <div className="form-group">
                            <label>{t('auth.password')}</label>
                            <div className="input-icon"><FiLock /><input type="password" value={form.password} onChange={update('password')} placeholder="Min 6 characters" required minLength={6} /></div>
                        </div>
                        <div className="form-group">
                            <label>{t('auth.phone')}</label>
                            <div className="input-icon"><FiPhone /><input type="tel" value={form.phone} onChange={update('phone')} placeholder="+91 9876543210" /></div>
                        </div>
                        <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
                            {loading ? t('common.loading') : t('auth.sign_up')}
                        </button>
                        <p className="auth-switch">{t('auth.have_account')} <Link to="/login">{t('auth.sign_in')}</Link></p>
                    </form>
                </div>
            </div>
        </div>
    );
}
