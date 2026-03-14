import { useContext } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useTranslation } from '../i18n/useTranslation';
import { FiHome, FiFileText, FiCalendar, FiBarChart2, FiUsers, FiShield, FiShoppingBag, FiLogOut, FiHeart, FiActivity } from 'react-icons/fi';
import './Sidebar.css';
import logoUrl from '../assets/logo.png';

export default function Sidebar() {
    const { logout, user } = useContext(AuthContext);
    const { t } = useTranslation();
    const navigate = useNavigate();

    const handleLogout = () => { logout(); navigate('/login'); };

    const links = [
        { to: '/', icon: <FiHome />, label: t('nav.dashboard') },
        { to: '/prescriptions', icon: <FiFileText />, label: t('nav.prescriptions') },
        { to: '/schedule', icon: <FiCalendar />, label: t('nav.schedule') },
        { to: '/adherence', icon: <FiBarChart2 />, label: t('nav.adherence') },
        { to: '/family', icon: <FiUsers />, label: t('nav.family') },
        { to: '/allergies', icon: <FiShield />, label: t('nav.allergies') },
        { to: '/pharmacy', icon: <FiShoppingBag />, label: t('nav.pharmacy') },
    ];

    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <div className="brand-logo-container">
                    <img src={logoUrl} alt="VitaCue Logo" className="brand-logo-img" />
                </div>
                <div>
                    <h2>VitaCue</h2>
                    <span className="brand-tagline">Cue the Cure</span>
                </div>
            </div>
            <nav className="sidebar-nav">
                {links.map(link => (
                    <NavLink key={link.to} to={link.to} end={link.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                        {link.icon}
                        <span>{link.label}</span>
                    </NavLink>
                ))}
            </nav>
            <div className="sidebar-footer">
                {user && <div className="user-info"><span className="user-avatar">{user.name?.[0]?.toUpperCase()}</span><span className="user-name">{user.name}</span></div>}
                <button className="nav-link logout-btn" onClick={handleLogout}>
                    <FiLogOut /><span>{t('nav.logout')}</span>
                </button>
            </div>
        </aside>
    );
}
