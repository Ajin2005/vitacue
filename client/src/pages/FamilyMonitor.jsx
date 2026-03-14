import { useState, useEffect } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { FiUserPlus, FiTrash2, FiUsers } from 'react-icons/fi';
import { toast } from 'react-toastify';
import './Pages.css';

export default function FamilyMonitor() {
    const { t } = useTranslation();
    const [contacts, setContacts] = useState([]);
    const [form, setForm] = useState({ name: '', email: '', phone: '', relationship: '' });
    const [showForm, setShowForm] = useState(false);

    useEffect(() => {
        API.get('/family').then(r => setContacts(r.data)).catch(console.error);
    }, []);

    const handleAdd = async (e) => {
        e.preventDefault();
        try {
            const res = await API.post('/family/add', form);
            setContacts(res.data);
            setForm({ name: '', email: '', phone: '', relationship: '' });
            setShowForm(false);
            toast.success('Caregiver added!');
        } catch (err) { toast.error('Failed to add'); }
    };

    const handleDelete = async (id) => {
        if (!window.confirm(t('common.confirm'))) return;
        try {
            const res = await API.delete(`/family/${id}`);
            setContacts(res.data);
            toast.success('Contact removed');
        } catch (err) { toast.error('Failed to remove'); }
    };

    return (
        <div className="page-content fade-in">
            <div className="page-header">
                <h1>{t('family.title')}</h1>
                <p>Add family members or caregivers to get notified about missed doses</p>
            </div>

            <button className="btn btn-primary" onClick={() => setShowForm(!showForm)} style={{ marginBottom: '1.5rem' }}>
                <FiUserPlus /> {t('family.add_contact')}
            </button>

            {showForm && (
                <form className="card form-card" onSubmit={handleAdd} style={{ marginBottom: '1.5rem' }}>
                    <div className="form-grid-2">
                        <div className="form-group"><label>{t('family.name')}</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required /></div>
                        <div className="form-group"><label>{t('family.relationship')}</label>
                            <select value={form.relationship} onChange={e => setForm({ ...form, relationship: e.target.value })}>
                                <option value="">Select</option><option>Spouse</option><option>Parent</option><option>Child</option><option>Sibling</option><option>Caregiver</option><option>Friend</option>
                            </select>
                        </div>
                        <div className="form-group"><label>{t('family.email')}</label><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
                        <div className="form-group"><label>{t('family.phone')}</label><input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                        <button type="submit" className="btn btn-success">{t('common.save')}</button>
                        <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>{t('common.cancel')}</button>
                    </div>
                </form>
            )}

            {contacts.length === 0 ? (
                <div className="empty-state card"><FiUsers style={{ fontSize: '2.5rem' }} /><h3>{t('family.no_contacts')}</h3><p>Add a caregiver to enable missed dose notifications</p></div>
            ) : (
                <div className="contacts-grid">
                    {contacts.map(c => (
                        <div key={c._id} className="contact-card card">
                            <div className="contact-avatar">{c.name?.[0]?.toUpperCase()}</div>
                            <div className="contact-info">
                                <h4>{c.name}</h4>
                                <span className="badge badge-primary">{c.relationship || 'Family'}</span>
                                {c.email && <p>{c.email}</p>}
                                {c.phone && <p>{c.phone}</p>}
                            </div>
                            <button className="btn btn-sm btn-outline" onClick={() => handleDelete(c._id)} style={{ color: 'var(--danger)' }}><FiTrash2 /></button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
