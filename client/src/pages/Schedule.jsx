import { useState, useEffect } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { FiCheckCircle, FiXCircle, FiClock } from 'react-icons/fi';
import './Schedule.css';

const timeLabels = { morning: '🌅 Morning', afternoon: '☀️ Afternoon', evening: '🌇 Evening', night: '🌙 Night' };
const timeOrder = ['morning', 'afternoon', 'evening', 'night'];

export default function Schedule() {
    const { t } = useTranslation();
    const [doses, setDoses] = useState([]);
    const [schedules, setSchedules] = useState([]);
    const [loading, setLoading] = useState(true);

    const formatTime = (timeStr) => {
        if (!timeStr) return '';
        // Handle slot names like 'morning', 'afternoon' etc.
        const slotLabels = { morning: '8:00 AM', afternoon: '1:00 PM', evening: '6:00 PM', night: '10:00 PM' };
        if (slotLabels[timeStr]) return slotLabels[timeStr];
        // Handle HH:MM format — convert to IST AM/PM
        const [hours, minutes] = timeStr.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const displayHours = h % 12 || 12;
        return `${displayHours}:${minutes} ${ampm} IST`;
    };

    const speak = (text) => {
        if ('speechSynthesis' in window) {
            speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 0.9;
            const voices = speechSynthesis.getVoices();
            const langMap = { 'en': 'en', 'hi': 'hi', 'ml': 'ml' };
            const currentLang = document.documentElement.lang || 'en';
            const targetLang = langMap[currentLang] || 'en';
            const voice = voices.find(v => v.lang.startsWith(targetLang) && (v.name.includes('Google') || v.name.includes('Premium'))) 
                       || voices.find(v => v.lang.startsWith(targetLang));
            if (voice) utterance.voice = voice;
            utterance.lang = targetLang;
            speechSynthesis.speak(utterance);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const fetchData = async () => {
        try {
            const [dosesRes, schedRes] = await Promise.all([API.get('/doses/today'), API.get('/schedule')]);
            setDoses(dosesRes.data);
            setSchedules(schedRes.data);
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const handleDose = async (doseId, status) => {
        try {
            await API.post('/doses/log', { doseLogId: doseId, status });
            fetchData();
            if (status === 'taken') {
                const dose = doses.find(d => d._id === doseId);
                speak(`${dose?.medicineName || 'Medicine'} marked as taken. Good job!`);
            }
        } catch (err) { console.error(err); }
    };

    const grouped = timeOrder.reduce((acc, time) => {
        acc[time] = doses.filter(d => {
            if (d.scheduledTime === time) return true;
            // If it has a specific time, map it back to a slot for grouping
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

    if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

    return (
        <div className="schedule-page fade-in">
            <div className="page-header"><h1>{t('schedule.title')}</h1><p>Your medicines for today</p></div>

            {doses.length === 0 ? (
                <div className="empty-state card"><FiClock /><h3>No medicines scheduled today</h3><p>Add a prescription to see your schedule</p></div>
            ) : (
                <div className="schedule-grid">
                    {timeOrder.map(time => grouped[time].length > 0 && (
                        <div key={time} className="time-block card">
                            <h3 className="time-block-label">{timeLabels[time]}</h3>
                            <div className="schedule-doses">
                                {grouped[time].map(dose => (
                                    <div key={dose._id} className={`schedule-dose-card ${dose.status}`}>
                                        <div className="sched-dose-left">
                                            <div className={`status-indicator ${dose.status}`}>
                                                {dose.status === 'taken' ? <FiCheckCircle /> : dose.status === 'missed' ? <FiXCircle /> : <FiClock />}
                                            </div>
                                            <div>
                                                <h4>{dose.medicineName}</h4>
                                                <div className="sched-meta">
                                                    <span className="sched-dosage">{dose.dosage}</span>
                                                    {(dose.specificTime || dose.scheduledTime) && (
                                                        <span className="sched-time-badge">
                                                            <FiClock /> {formatTime(dose.specificTime || dose.scheduledTime)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="sched-dose-right">
                                            {dose.status === 'pending' ? (
                                                <>
                                                    <button className="btn btn-success btn-sm" onClick={() => handleDose(dose._id, 'taken')}><FiCheckCircle /> {t('schedule.take')}</button>
                                                    <button className="btn btn-outline btn-sm" onClick={() => handleDose(dose._id, 'missed')} style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}><FiXCircle /></button>
                                                </>
                                            ) : (
                                                <span className={`badge ${dose.status === 'taken' ? 'badge-success' : 'badge-danger'}`}>{t(`schedule.${dose.status}`)}</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {schedules.length > 0 && (
                <div className="all-schedules">
                    <h2 style={{ marginTop: '2rem', marginBottom: '1rem' }}>All Active Medicines</h2>
                    <div className="schedule-table card">
                        <table>
                            <thead><tr><th>Medicine</th><th>Dosage</th><th>Times</th><th>Remaining</th><th>End Date</th></tr></thead>
                            <tbody>
                                {schedules.map(s => (
                                    <tr key={s._id}>
                                        <td><strong>{s.medicineName}</strong></td>
                                        <td>{s.dosage}</td>
                                        <td>
                                            {s.scheduledTimes?.length > 0 
                                                ? s.scheduledTimes.map(t => formatTime(t)).join(', ') 
                                                : s.times.map(t => timeLabels[t]).join(', ')}
                                        </td>
                                        <td><span className={`badge ${s.remainingDoses <= 5 ? 'badge-danger' : 'badge-primary'}`}>{s.remainingDoses} doses</span></td>
                                        <td>{new Date(s.endDate).toLocaleDateString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
