import { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useTranslation } from '../i18n/useTranslation';
import { FiMail, FiLock } from 'react-icons/fi';
import './Auth.css';
import logoUrl from '../assets/logo.png';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useContext(AuthContext);
    const { t } = useTranslation();
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await login(email, password);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || 'Login failed');
        }
        setLoading(false);
    };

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
                        <div className="auth-feature"><span className="feature-dot"></span>Smart prescription scanning</div>
                        <div className="auth-feature"><span className="feature-dot"></span>Intelligent medicine reminders</div>
                        <div className="auth-feature"><span className="feature-dot"></span>Drug interaction detection</div>
                        <div className="auth-feature"><span className="feature-dot"></span>Adherence tracking & analytics</div>
                    </div>
                </div>
                <div className="auth-right">
                    <form className="auth-form" onSubmit={handleSubmit}>
                        <h2>{t('auth.login')}</h2>
                        <p className="auth-subtitle">Welcome back to your health companion</p>
                        {error && <div className="alert alert-danger">{error}</div>}
                        <div className="form-group">
                            <label>{t('auth.email')}</label>
                            <div className="input-icon">
                                <FiMail />
                                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
                            </div>
                        </div>
                        <div className="form-group">
                            <label>{t('auth.password')}</label>
                            <div className="input-icon">
                                <FiLock />
                                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required />
                            </div>
                        </div>
                        <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
                            {loading ? t('common.loading') : t('auth.sign_in')}
                        </button>
                        <p className="auth-switch">{t('auth.no_account')} <Link to="/register">{t('auth.sign_up')}</Link></p>
                    </form>
                </div>
            </div>
        </div>
    );
}
