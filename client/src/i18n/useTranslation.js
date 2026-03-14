import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import en from './en.json';
import hi from './hi.json';
import ml from './ml.json';

const translations = { en, hi, ml };

export function useTranslation() {
    const { language } = useContext(AuthContext);
    const t = (key) => {
        const keys = key.split('.');
        let value = translations[language] || translations.en;
        for (const k of keys) {
            value = value?.[k];
        }
        return value || key;
    };
    return { t, language };
}
