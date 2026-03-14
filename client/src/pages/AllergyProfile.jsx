import { useState, useEffect } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { FiPlus, FiTrash2, FiShield, FiAlertTriangle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import './Pages.css';

export default function AllergyProfile() {
    const { t } = useTranslation();
    const [allergies, setAllergies] = useState([]);
    const [newAllergy, setNewAllergy] = useState('');

    useEffect(() => {
        API.get('/allergies').then(r => setAllergies(r.data.allergies || [])).catch(console.error);
    }, []);

    const handleAdd = async () => {
        if (!newAllergy.trim()) return;
        const updated = [...allergies, newAllergy.trim().toLowerCase()];
        try {
            await API.post('/allergies', { allergies: updated });
            setAllergies(updated);
            setNewAllergy('');
            toast.success('Allergy added!');
        } catch (err) { toast.error('Failed to save'); }
    };

    const handleRemove = async (index) => {
        const updated = allergies.filter((_, i) => i !== index);
        try {
            await API.post('/allergies', { allergies: updated });
            setAllergies(updated);
            toast.success('Allergy removed');
        } catch (err) { toast.error('Failed to save'); }
    };

    return (
        <div className="page-content fade-in">
            <div className="page-header">
                <h1>{t('allergies.title')}</h1>
                <p>Record any drug allergies to get automatic warnings when adding prescriptions</p>
            </div>

            <div className="alert alert-warning" style={{ marginBottom: '1.5rem' }}>
                <FiAlertTriangle />
                <span>Any prescribed medicine matching your allergies will trigger a <strong>red warning</strong> before saving.</span>
            </div>

            <div className="add-allergy-row">
                <input value={newAllergy} onChange={e => setNewAllergy(e.target.value)} placeholder={t('allergies.placeholder')}
                    onKeyDown={e => e.key === 'Enter' && handleAdd()} style={{ maxWidth: 400 }} />
                <button className="btn btn-primary" onClick={handleAdd}><FiPlus /> {t('allergies.add')}</button>
            </div>

            {allergies.length === 0 ? (
                <div className="empty-state card" style={{ marginTop: '1.5rem' }}><FiShield style={{ fontSize: '2.5rem' }} /><h3>{t('allergies.no_allergies')}</h3><p>Add any known drug allergies for safety</p></div>
            ) : (
                <div className="allergy-list">
                    {allergies.map((allergy, i) => (
                        <div key={i} className="allergy-chip">
                            <FiAlertTriangle className="chip-icon" />
                            <span>{allergy}</span>
                            <button onClick={() => handleRemove(i)} className="chip-delete"><FiTrash2 /></button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
