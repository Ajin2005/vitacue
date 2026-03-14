import { useState, useEffect } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { FiShoppingBag, FiAlertTriangle, FiSend } from 'react-icons/fi';
import { toast } from 'react-toastify';
import './Pages.css';

export default function Pharmacy() {
    const { t } = useTranslation();
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        API.get('/schedule').then(r => { setSchedules(r.data); setLoading(false); }).catch(() => setLoading(false));
    }, []);

    const requestRefill = (medicineName) => {
        toast.success(`Refill request sent for ${medicineName}! (Demo — in production this would contact a pharmacy)`);
    };

    if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

    const lowStock = schedules.filter(s => s.remainingDoses <= 10);
    const allMeds = schedules.filter(s => s.isActive);

    return (
        <div className="page-content fade-in">
            <div className="page-header"><h1>{t('pharmacy.title')}</h1><p>Manage your medicine refills and pharmacy orders</p></div>

            {lowStock.length > 0 && (
                <div className="low-stock-section">
                    <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><FiAlertTriangle style={{ color: 'var(--warning)' }} /> {t('pharmacy.running_low')}</h3>
                    <div className="refill-cards">
                        {lowStock.map(s => (
                            <div key={s._id} className="refill-card card">
                                <div className="refill-info">
                                    <h4>{s.medicineName}</h4>
                                    <p>{s.dosage}</p>
                                    <span className={`badge ${s.remainingDoses <= 3 ? 'badge-danger' : 'badge-warning'}`}>{s.remainingDoses} {t('pharmacy.remaining')}</span>
                                </div>
                                <button className="btn btn-primary btn-sm" onClick={() => requestRefill(s.medicineName)}><FiSend /> {t('pharmacy.refill')}</button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <h3 style={{ marginTop: '2rem', marginBottom: '1rem' }}>All Medicines</h3>
            {allMeds.length === 0 ? (
                <div className="empty-state card"><FiShoppingBag style={{ fontSize: '2.5rem' }} /><h3>No active medicines</h3><p>Add a prescription to see your medicine inventory</p></div>
            ) : (
                <div className="pharmacy-table card">
                    <table>
                        <thead><tr><th>Medicine</th><th>Dosage</th><th>Remaining</th><th>End Date</th><th>Action</th></tr></thead>
                        <tbody>
                            {allMeds.map(s => (
                                <tr key={s._id}>
                                    <td><strong>{s.medicineName}</strong></td>
                                    <td>{s.dosage}</td>
                                    <td><span className={`badge ${s.remainingDoses <= 5 ? 'badge-danger' : s.remainingDoses <= 10 ? 'badge-warning' : 'badge-success'}`}>{s.remainingDoses} doses</span></td>
                                    <td>{new Date(s.endDate).toLocaleDateString()}</td>
                                    <td><button className="btn btn-sm btn-outline" onClick={() => requestRefill(s.medicineName)}><FiSend /> {t('pharmacy.refill')}</button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
