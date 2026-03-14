import { useState, useEffect, useRef } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import './LiveAlarm.css';
import { FiClock, FiCheck, FiBellOff, FiAlertCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';

// Always returns current time in IST (UTC+5:30) as "HH:MM"
const getISTTimeHHMM = () => {
    const now = new Date();
    // Convert to IST by using Intl formatter
    const istStr = now.toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
    });
    return istStr; // "HH:MM"
};

// Returns IST hours and minutes as numbers
const getISTHoursMinutes = () => {
    const hhmm = getISTTimeHHMM();
    const [h, m] = hhmm.split(':').map(Number);
    return { hours: h, minutes: m };
};

// Convert HH:MM to total minutes for easy comparison
const timeToMinutes = (hhmm) => {
    if (!hhmm) return -1;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
};

// Format HH:MM (24h) to 12h AM/PM display using IST
const formatTimeIST = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayHours = h % 12 || 12;
    return `${displayHours}:${minutes} ${ampm}`;
};

export default function LiveAlarm() {
    const { t } = useTranslation();
    const [pendingDoses, setPendingDoses] = useState([]);
    const [activeAlarm, setActiveAlarm] = useState(null);
    const [snoozed, setSnoozed] = useState({}); // { doseId: "HH:MM" }
    const triggeredRef = useRef(new Set()); // Track already-triggered dose IDs
    const audioCtx = useRef(null);
    const oscillatorInfo = useRef(null);

    // Fetch today's pending doses every 20 seconds
    useEffect(() => {
        fetchDoses();
        const interval = setInterval(fetchDoses, 20 * 1000);
        return () => clearInterval(interval);
    }, []);

    const fetchDoses = async () => {
        try {
            const res = await API.get('/doses/today');
            setPendingDoses(res.data.filter(d => d.status === 'pending'));
        } catch (err) { console.error('Failed to fetch doses for alarm', err); }
    };

    // Reset triggered set at midnight IST
    useEffect(() => {
        const midnightCheck = setInterval(() => {
            const { hours, minutes } = getISTHoursMinutes();
            if (hours === 0 && minutes === 0) {
                triggeredRef.current.clear();
            }
        }, 60000);
        return () => clearInterval(midnightCheck);
    }, []);

    // The polling loop: runs every 5 seconds to check if it's time
    useEffect(() => {
        const timer = setInterval(() => {
            if (activeAlarm) return;

            const currentHHMM = getISTTimeHHMM();
            const currentMinutes = timeToMinutes(currentHHMM);

            const timeMap = {
                'morning': '08:00',
                'afternoon': '13:00',
                'evening': '18:00',
                'night': '22:00'
            };

            for (const dose of pendingDoses) {
                // Skip already triggered doses
                if (triggeredRef.current.has(dose._id)) continue;

                // Check if snoozed
                if (snoozed[dose._id]) {
                    const snoozeMinutes = timeToMinutes(snoozed[dose._id]);
                    if (currentMinutes >= snoozeMinutes) {
                        console.log(`[Alarm] Snooze period over for ${dose.medicineName}`);
                        triggeredRef.current.add(dose._id);
                        triggerAlarm(dose);
                        break;
                    }
                    continue;
                }

                // Determine target time
                let targetTime = null;
                if (dose.specificTime) {
                    targetTime = dose.specificTime;
                } else if (dose.scheduledTime && timeMap[dose.scheduledTime]) {
                    targetTime = timeMap[dose.scheduledTime];
                }

                if (!targetTime) continue;

                const targetMinutes = timeToMinutes(targetTime);

                // Trigger if current time is within a 2-minute window of target time
                // (targetMinutes <= currentMinutes <= targetMinutes + 2)
                if (currentMinutes >= targetMinutes && currentMinutes <= targetMinutes + 2) {
                    console.log(`[Alarm] Triggering alarm for ${dose.medicineName} at ${currentHHMM} (target: ${targetTime} IST)`);
                    triggeredRef.current.add(dose._id);
                    triggerAlarm(dose);
                    break;
                }
            }
        }, 5000); // Check every 5 seconds

        return () => clearInterval(timer);
    }, [pendingDoses, snoozed, activeAlarm]);

    const playBeep = () => {
        if (!audioCtx.current) {
            audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
        }

        const playOscillator = () => {
            if (!audioCtx.current) return;
            const osc = audioCtx.current.createOscillator();
            const gain = audioCtx.current.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.current.destination);

            osc.type = 'square';
            osc.frequency.setValueAtTime(800, audioCtx.current.currentTime);
            osc.frequency.setValueAtTime(1000, audioCtx.current.currentTime + 0.1);

            gain.gain.setValueAtTime(0, audioCtx.current.currentTime);
            gain.gain.linearRampToValueAtTime(0.5, audioCtx.current.currentTime + 0.05);
            gain.gain.linearRampToValueAtTime(0, audioCtx.current.currentTime + 0.3);

            osc.start(audioCtx.current.currentTime);
            osc.stop(audioCtx.current.currentTime + 0.3);
        };

        playOscillator();
        oscillatorInfo.current = setInterval(playOscillator, 800);
    };

    const stopBeep = () => {
        if (oscillatorInfo.current) {
            clearInterval(oscillatorInfo.current);
            oscillatorInfo.current = null;
        }
    };

    const triggerAlarm = (dose) => {
        setActiveAlarm(dose);
        
        // Step 1: Beep first
        playBeep();

        // Step 2: After 1.5 seconds, speak the medicine details aloud
        setTimeout(() => {
            // Build a detailed voice message with medicine name AND dosage
            const voiceTemplate = t('schedule.alarm_voice_full');
            let message;
            if (voiceTemplate && voiceTemplate !== 'schedule.alarm_voice_full') {
                // Use template with placeholders
                message = voiceTemplate
                    .replace('{name}', dose.medicineName)
                    .replace('{dosage}', dose.dosage || '');
            } else {
                // Fallback
                message = `${t('schedule.alarm_voice')} ${dose.medicineName}, ${dose.dosage || ''}. Take it now.`;
            }
            speak(message);
        }, 1500);
    };

    const speak = (text) => {
        if ('speechSynthesis' in window) {
            speechSynthesis.cancel();

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 0.85;
            utterance.pitch = 1;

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

    // "I took the medicine" button — logs dose, sends caregiver notification, dismisses modal
    const handleTake = async () => {
        stopBeep();
        if ('speechSynthesis' in window) speechSynthesis.cancel();
        try {
            // This POST triggers FCM notification to caregiver on the server side
            await API.post('/doses/log', { doseLogId: activeAlarm._id, status: 'taken' });
            setPendingDoses(prev => prev.filter(d => d._id !== activeAlarm._id));
            toast.success(`✅ ${activeAlarm.medicineName} marked as taken! Caregiver has been notified.`);
            speak(`${activeAlarm.medicineName} marked as taken. Good job!`);
        } catch (err) {
            console.error(err);
            toast.error('Failed to log dose.');
        }
        setActiveAlarm(null);
    };

    const handleSnooze = () => {
        stopBeep();
        if ('speechSynthesis' in window) speechSynthesis.cancel();

        // Calculate snooze time in IST
        const { hours, minutes } = getISTHoursMinutes();
        let snoozeMin = minutes + 3;
        let snoozeHr = hours;
        if (snoozeMin >= 60) {
            snoozeMin -= 60;
            snoozeHr = (snoozeHr + 1) % 24;
        }
        const snoozedTime = `${String(snoozeHr).padStart(2, '0')}:${String(snoozeMin).padStart(2, '0')}`;

        // Remove from triggered set so snooze re-trigger works
        triggeredRef.current.delete(activeAlarm._id);
        setSnoozed(prev => ({ ...prev, [activeAlarm._id]: snoozedTime }));
        setActiveAlarm(null);
        toast.info(`⏰ Alarm snoozed until ${formatTimeIST(snoozedTime)} IST`);
    };

    if (!activeAlarm) return null;

    return (
        <div className="alarm-overlay">
            <div className="alarm-modal pulse-ring">
                <div className="alarm-header">
                    <FiAlertCircle className="alarm-icon pulse-icon" />
                    <h2>{t('schedule.time_to_take')}</h2>
                </div>

                <div className="alarm-body">
                    <div className="alarm-med-image-container">
                        <img
                            src={activeAlarm.drugImages?.tablet || activeAlarm.imageUrl || 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png'}
                            alt={activeAlarm.medicineName}
                            className="alarm-med-image"
                        />
                    </div>
                    <div className="alarm-details">
                        <h3 className="alarm-med-name">{activeAlarm.medicineName}</h3>
                        <p className="alarm-dosage">{activeAlarm.dosage}</p>
                        <p className="alarm-time">
                            <FiClock /> Scheduled for: <strong>
                                {formatTimeIST(activeAlarm.specificTime || activeAlarm.scheduledTime)} IST
                            </strong>
                        </p>
                    </div>
                </div>

                <div className="alarm-actions">
                    <button className="btn btn-primary btn-lg btn-take-now" onClick={handleTake}>
                        <FiCheck style={{ marginRight: 8 }} /> {t('schedule.alarm_took') || t('schedule.mark_taken')}
                    </button>
                    <button className="btn btn-outline btn-snooze" onClick={handleSnooze}>
                        <FiBellOff style={{ marginRight: 8 }} /> Snooze (3 Min)
                    </button>
                </div>
            </div>
        </div>
    );
}
