import { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { generateFCMToken, onMessageListener } from '../firebase';
import { FiPlus, FiClock, FiCheckCircle, FiXCircle, FiAlertTriangle, FiArrowRight, FiArchive, FiStopCircle, FiBell } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { GalleryCard } from '../components/MedicineImageCard';
import './Dashboard.css';

const timeLabels = { morning: '🌅 Morning', afternoon: '☀️ Afternoon', evening: '🌇 Evening', night: '🌙 Night' };
const timeOrder = ['morning', 'afternoon', 'evening', 'night'];

export default function Dashboard() {
    const { user } = useContext(AuthContext);
    const { t } = useTranslation();
    const [todayDoses, setTodayDoses] = useState([]);
    const [adherence, setAdherence] = useState({});
    const [schedules, setSchedules] = useState([]);
    const [history, setHistory] = useState([]);
    const [allergyWarnings, setAllergyWarnings] = useState([]);
    const [interactionWarnings, setInteractionWarnings] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => { 
        fetchData(); 
        
        // Listen for foreground FCM messages if enabled
        const unsubscribe = onMessageListener((payload) => {
            console.log('Foreground Message Received:', payload);
            const title = payload.notification?.title || 'Notification';
            const body = payload.notification?.body || '';
            
            toast.info(`🔔 ${title}: ${body}`, {
                position: "top-center",
                autoClose: 5000
            });

            // Say aloud the notification
            if (body) speak(body);
        });

        return () => {
            if (typeof unsubscribe === 'function') unsubscribe();
        };
    }, []);

    const fetchData = async () => {
        try {
            const [dosesRes, adhRes, schedRes, histRes] = await Promise.all([
                API.get('/doses/today'),
                API.get('/doses/adherence'),
                API.get('/schedule'),
                API.get('/prescriptions/history/all')
            ]);
            setTodayDoses(dosesRes.data);
            setAdherence(adhRes.data);
            setSchedules(schedRes.data);
            setHistory(histRes.data);

            // Auto-check allergies & interactions for all active medicines
            const activeScheds = schedRes.data.filter(s => s.isActive);
            const medNames = [...new Set(activeScheds.map(s => s.medicineName))];
            if (medNames.length > 0) {
                try {
                    const [allRes, intRes] = await Promise.all([
                        API.post('/allergies/check', { medicines: medNames }),
                        medNames.length >= 2 ? API.post('/interactions/check', { medicines: medNames }) : Promise.resolve({ data: { warnings: [] } })
                    ]);
                    setAllergyWarnings(allRes.data.warnings || []);
                    setInteractionWarnings(intRes.data.warnings || []);
                } catch (chkErr) { console.error('Warning check error:', chkErr); }
            }
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const formatTime = (timeStr) => {
        if (!timeStr) return '';
        const slotLabels = { morning: '8:00 AM', afternoon: '1:00 PM', evening: '6:00 PM', night: '10:00 PM' };
        if (slotLabels[timeStr]) return slotLabels[timeStr];
        const [hours, minutes] = timeStr.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const displayHours = h % 12 || 12;
        return `${displayHours}:${minutes} ${ampm} IST`;
    };

    const handleDose = async (doseId, status) => {
        try {
            await API.post('/doses/log', { doseLogId: doseId, status });
            fetchData();
            if (status === 'taken') speak(`Great! You have taken your medicine.`);
        } catch (err) { console.error(err); }
    };

    const speak = (text) => {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 0.9;
            utterance.pitch = 1;
            speechSynthesis.speak(utterance);
        }
    };

    const handleStopMedicine = async (schedule) => {
        if (!window.confirm(`Are you sure you want to stop taking ${schedule.medicineName}? Future doses will be cancelled.`)) return;
        try {
            await API.put(`/prescriptions/${schedule.prescriptionId}/medicines/${encodeURIComponent(schedule.medicineName)}/stop`);
            toast.success(`${schedule.medicineName} has been stopped.`);
            fetchData();
        } catch (err) {
            console.error(err);
            toast.error('Failed to stop medicine.');
        }
    };

    const handleEnableNotifications = async () => {
        try {
            toast.info('Requesting notification permission...');
            const token = await generateFCMToken();
            if (token) {
                // Save it to the backend patient profile
                await API.post('/auth/caregiver-token', { token });
                toast.success('✅ Caregiver push notifications enabled for this device!');
            } else {
                toast.error('Permission denied or failed to get token. Please check browser settings.');
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to enable notifications.');
        }
    };

    const groupedDoses = timeOrder.reduce((acc, time) => {
        acc[time] = todayDoses.filter(d => {
            if (d.scheduledTime === time) return true;
            // Map specific times to slots for grouping
            if (d.specificTime) {
                const hour = parseInt(d.specificTime.split(':')[0]);
                if (time === 'morning' && (hour >= 5 && hour < 12)) return true;
                if (time === 'afternoon' && (hour >= 12 && hour < 17)) return true;
                if (time === 'evening' && (hour >= 17 && hour < 21)) return true;
                if (time === 'night' && (hour >= 21 || hour < 5)) return true;
            }
            return false;
        });
        return acc;
    }, {});

    const refillAlerts = schedules.filter(s => s.remainingDoses <= 5 && s.remainingDoses > 0);
    const score = adherence.adherenceScore ?? 100;

    if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

    return (
        <div className="dashboard fade-in">
            <div className="page-header">
                <div>
                    <h1>{t('dashboard.welcome')}, {user?.name?.split(' ')[0]} 👋</h1>
                    <p>Your personal medicine assistant</p>
                </div>
                <button className="btn btn-secondary" onClick={handleEnableNotifications}>
                    <FiBell /> Enable Caregiver Notifications
                </button>
            </div>

            {/* Allergy & Interaction Warning Banners */}
            {allergyWarnings.length > 0 && (
                <div className="dashboard-warnings">
                    <h3 className="dash-warn-title">🚨 Allergy Alerts</h3>
                    {allergyWarnings.map((w, i) => (
                        <div key={`a-${i}`} className="alert alert-danger"><FiAlertTriangle /> <span>{w.message}</span></div>
                    ))}
                </div>
            )}
            {interactionWarnings.length > 0 && (
                <div className="dashboard-warnings">
                    <h3 className="dash-warn-title">⚠️ Drug Interaction Warnings</h3>
                    {interactionWarnings.map((w, i) => (
                        <div key={`i-${i}`} className="alert alert-warning"><FiAlertTriangle /> <span><strong>{w.drug1}</strong> + <strong>{w.drug2}</strong>: {w.description} (Severity: {w.severity})</span></div>
                    ))}
                </div>
            )}

            {/* Stats Row */}
            <div className="stats-row">
                <div className="stat-card stat-score">
                    <div className="stat-ring">
                        <svg viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r="50" fill="none" stroke="#E2E8F0" strokeWidth="10" />
                            <circle cx="60" cy="60" r="50" fill="none" stroke={score >= 80 ? '#10B981' : score >= 50 ? '#F59E0B' : '#EF4444'}
                                strokeWidth="10" strokeLinecap="round" strokeDasharray={`${score * 3.14} 314`}
                                transform="rotate(-90 60 60)" style={{ transition: 'stroke-dasharray 1s ease' }} />
                        </svg>
                        <span className="ring-value">{score}%</span>
                    </div>
                    <div className="stat-label">{t('dashboard.adherence_score')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-number" style={{ color: 'var(--success)' }}>{adherence.takenDoses || 0}</div>
                    <div className="stat-label"><FiCheckCircle /> {t('adherence.taken')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-number" style={{ color: 'var(--danger)' }}>{adherence.missedDoses || 0}</div>
                    <div className="stat-label"><FiXCircle /> {t('adherence.missed')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-number" style={{ color: 'var(--primary)' }}>{adherence.pendingDoses || 0}</div>
                    <div className="stat-label"><FiClock /> {t('adherence.pending')}</div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="quick-actions">
                <Link to="/prescriptions" className="action-card">
                    <FiPlus className="action-icon" />
                    <span>{t('dashboard.add_prescription')}</span>
                </Link>
                <Link to="/adherence" className="action-card">
                    <FiArrowRight className="action-icon" />
                    <span>{t('dashboard.view_history')}</span>
                </Link>
            </div>

            {/* Active Medicines with Stop Button */}
            {schedules.filter(s => s.isActive).length > 0 && (
                <div className="active-meds-section">
                    <h2>💊 Active Medicines</h2>
                    <div className="active-meds-cards">
                        {schedules.filter(s => s.isActive).map(s => (
                            <div key={s._id} className="active-med-card card">
                                <div className="active-med-image-wrapper">
                                    <img src={s.imageUrl || 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png'} alt={s.medicineName} className="active-med-image" />
                                </div>
                                <div className="active-med-info">
                                    <h4>{s.medicineName}</h4>
                                    <p className="dose-detail">
                                        {s.dosage} &bull; {s.scheduledTimes?.length > 0 
                                            ? s.scheduledTimes.map(t => formatTime(t)).join(', ') 
                                            : s.times?.join(', ')}
                                    </p>
                                    <p className="dose-detail">
                                        {new Date(s.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                        {' → '}
                                        {new Date(s.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                        {' • '}{s.remainingDoses} doses left
                                    </p>
                                </div>
                                <button className="btn btn-sm btn-stop" onClick={() => handleStopMedicine(s)}>
                                    <FiStopCircle /> Stop
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Medicine Image Gallery */}
            {schedules.filter(s => s.isActive && s.drugImages && (s.drugImages.tablet || s.drugImages.strip || s.drugImages.packaging)).length > 0 && (
                <div className="medicine-gallery-section">
                    <h2>🖼️ Medicine Gallery</h2>
                    <p className="gallery-subtitle" style={{ fontSize: '0.9rem', color: 'var(--gray-500)', marginBottom: '1rem' }}>
                        Visual reference for your active medicines
                    </p>
                    <div className="gallery-grid">
                        {schedules
                            .filter(s => s.isActive && s.drugImages && (s.drugImages.tablet || s.drugImages.strip || s.drugImages.packaging))
                            .map(s => (
                                <GalleryCard key={`gal-${s._id}`} schedule={s} />
                            ))}
                    </div>
                </div>
            )}

            {/* Refill Alerts */}
            {refillAlerts.length > 0 && (
                <div className="refill-alert-section">
                    {refillAlerts.map(s => (
                        <div key={s._id} className="alert alert-warning">
                            <FiAlertTriangle />
                            <span><strong>{s.medicineName}</strong> — {s.remainingDoses} {t('dashboard.doses_remaining')}. Consider refilling soon!</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Today's Schedule */}
            <div className="today-section">
                <h2>{t('dashboard.today_schedule')}</h2>
                {todayDoses.length === 0 ? (
                    <div className="empty-state card"><h3>{t('dashboard.no_medicines')}</h3><p>Add a prescription to get started</p></div>
                ) : (
                    <div className="time-slots">
                        {timeOrder.map(time => groupedDoses[time].length > 0 && (
                            <div key={time} className="time-slot">
                                <h3 className="time-label">{timeLabels[time]}</h3>
                                <div className="dose-cards">
                                    {groupedDoses[time].map(dose => (
                                        <div key={dose._id} className={`dose-card card ${dose.status}`}>
                                            <div className="dose-image-wrapper">
                                                <img src={dose.imageUrl || 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png'} alt={dose.medicineName} className="dose-card-image" />
                                            </div>
                                            <div className="dose-info">
                                                <h4>{dose.medicineName}</h4>
                                                <div className="dose-meta">
                                                    <span className="dose-detail">{dose.dosage}</span>
                                                    {(dose.specificTime || dose.scheduledTime) && (
                                                        <span className="dose-time-tag">
                                                            <FiClock /> {formatTime(dose.specificTime || dose.scheduledTime)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="dose-actions">
                                                {dose.status === 'pending' ? (
                                                    <>
                                                        <button className="btn btn-success btn-sm" onClick={() => handleDose(dose._id, 'taken')}><FiCheckCircle /> {t('schedule.take')}</button>
                                                        <button className="btn btn-danger btn-sm" onClick={() => handleDose(dose._id, 'missed')}><FiXCircle /> {t('schedule.missed')}</button>
                                                    </>
                                                ) : (
                                                    <span className={`badge ${dose.status === 'taken' ? 'badge-success' : 'badge-danger'}`}>
                                                        {dose.status === 'taken' ? t('schedule.taken') : t('schedule.missed')}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Previous Medicines History */}
            {history.length > 0 && (
                <div className="history-section">
                    <h2><FiArchive style={{ marginRight: 8, verticalAlign: 'middle' }} />Previous Medicines</h2>
                    <p className="history-subtitle">Medicines you have completed or stopped taking</p>
                    <div className="history-cards">
                        {history.map(item => (
                            <div key={item._id} className="history-card card">
                                <div className="history-card-left">
                                    <span className="history-pill-icon">💊</span>
                                    <div>
                                        <h4 className="history-med-name">{item.medicineName}</h4>
                                        <p className="history-dosage">{item.dosage}</p>
                                    </div>
                                </div>
                                <div className="history-card-right">
                                    <div className="history-dates">
                                        <span className="history-date-range">
                                            {new Date(item.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            {' → '}
                                            {new Date(item.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                        </span>
                                        <span className="history-duration">{item.durationDays} day{item.durationDays !== 1 ? 's' : ''}</span>
                                    </div>
                                    <span className={`badge ${item.wasStopped ? 'badge-warning' : 'badge-success'}`}>
                                        {item.wasStopped ? 'Stopped' : 'Completed'}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
