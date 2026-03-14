import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { useTranslation } from '../i18n/useTranslation';
import { FiGlobe } from 'react-icons/fi';
import './Navbar.css';
import logoUrl from '../assets/logo.png';

export default function Navbar() {
    const { changeLanguage, language } = useContext(AuthContext);
    const { t } = useTranslation();

    return (
        <header className="top-navbar">
            <div className="navbar-left">
                <div className="navbar-brand-mobile">
                    <img src={logoUrl} alt="VitaCue Logo" className="navbar-logo" />
                    <h2>VitaCue</h2>
                </div>
            </div>
            <div className="navbar-right">
                <div className="language-selector">
                    <FiGlobe />
                    <select value={language} onChange={(e) => changeLanguage(e.target.value)}>
                        <option value="en">English</option>
                        <option value="hi">हिन्दी</option>
                        <option value="ml">മലയാളം</option>
                    </select>
                </div>
            </div>
        </header>
    );
}
