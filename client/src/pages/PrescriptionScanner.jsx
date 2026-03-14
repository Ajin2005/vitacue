import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { toast } from 'react-toastify';
import { FiCamera, FiEdit3, FiCheckCircle, FiPackage, FiClock, FiCalendar, FiAlertTriangle, FiTrash2, FiPlus, FiSave } from 'react-icons/fi';
import MedicineImageCard from '../components/MedicineImageCard';
import './Prescription.css';

const emptyMedicine = () => ({ 
    name: '', 
    dosage: '', 
    frequency: 'Once daily', 
    times: ['morning'], 
    slotTimes: { morning: '08:00', afternoon: '13:00', evening: '18:00', night: '22:00' },
    scheduledTimes: [], 
    duration: 7, 
    instructions: '' 
});

const formatTime12h = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayHours = h % 12 || 12;
    return `${displayHours}:${minutes} ${ampm}`;
};

const frequencyToTimesPerDay = (freq) => {
    if (!freq) return 1;
    const f = freq.toLowerCase();
    if (f.includes('twice') || f.includes('two')) return 2;
    if (f.includes('three') || f.includes('thrice')) return 3;
    if (f.includes('four')) return 4;
    return 1;
};

const frequencyToTimes = (freq) => {
    if (!freq) return ['morning'];
    const f = freq.toLowerCase();
    if (f.includes('twice')) return ['morning', 'night'];
    if (f.includes('three')) return ['morning', 'afternoon', 'night'];
    return ['morning'];
};

export default function PrescriptionScanner() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [tab, setTab] = useState('manual');
    const [doctorName, setDoctorName] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [medicines, setMedicines] = useState([emptyMedicine()]);
    const [ocrProcessing, setOcrProcessing] = useState(false);
    const [allergyWarnings, setAllergyWarnings] = useState([]);
    const [interactionWarnings, setInteractionWarnings] = useState([]);
    const [saving, setSaving] = useState(false);
    const [ocrSummary, setOcrSummary] = useState(null); // <-- new: stores OCR results for summary view
    const initialLoad = useRef(true);

    // Auto-check interactions & allergies when medicines change (with a small debounce)
    useEffect(() => {
        if (initialLoad.current) {
            initialLoad.current = false;
            return;
        }
        const timer = setTimeout(() => {
            const medNames = medicines.map(m => m.name).filter(n => n.length > 2);
            if (medNames.length > 0) {
                checkInteractions(medNames, false);
            } else {
                setAllergyWarnings([]);
                setInteractionWarnings([]);
            }
        }, 800); // 800ms debounce
        return () => clearTimeout(timer);
    }, [medicines]);

    const toggleTime = (index, time) => {
        setMedicines(prev => prev.map((m, i) => {
            if (i !== index) return m;
            const updatedTimes = m.times.includes(time)
                ? m.times.filter(t => t !== time)
                : [...m.times, time];
            
            const defaultSlotTimes = { morning: '08:00', afternoon: '13:00', evening: '18:00', night: '22:00' };
            const updatedSlotTimes = { ...m.slotTimes };
            if (!updatedSlotTimes[time]) {
                updatedSlotTimes[time] = defaultSlotTimes[time];
            }

            return { ...m, times: updatedTimes, slotTimes: updatedSlotTimes };
        }));
    };

    const updateSlotTime = (index, slot, value) => {
        setMedicines(prev => prev.map((m, i) => {
            if (i !== index) return m;
            return {
                ...m,
                slotTimes: { ...m.slotTimes, [slot]: value }
            };
        }));
    };

    const updateMedicine = (index, field, value) => {
        setMedicines(prev => prev.map((m, i) => {
            if (i !== index) return m;
            return { ...m, [field]: value };
        }));
    };

    const addMedicine = () => setMedicines([...medicines, emptyMedicine()]);
    const removeMedicine = (index) => setMedicines(medicines.filter((_, i) => i !== index));

    const addScheduledTime = (index) => {
        const updated = [...medicines];
        updated[index] = { ...updated[index], scheduledTimes: [...(updated[index].scheduledTimes || []), '08:00'] };
        setMedicines(updated);
    };

    const removeScheduledTime = (medIdx, timeIdx) => {
        const updated = [...medicines];
        const times = [...(updated[medIdx].scheduledTimes || [])];
        times.splice(timeIdx, 1);
        updated[medIdx] = { ...updated[medIdx], scheduledTimes: times };
        setMedicines(updated);
    };

    const updateScheduledTime = (medIdx, timeIdx, value) => {
        const updated = [...medicines];
        const times = [...(updated[medIdx].scheduledTimes || [])];
        times[timeIdx] = value;
        updated[medIdx] = { ...updated[medIdx], scheduledTimes: times };
        setMedicines(updated);
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setOcrProcessing(true);
        setOcrSummary(null);
        setAllergyWarnings([]);
        setInteractionWarnings([]);
        try {
            const formData = new FormData();
            formData.append('image', file);

            const res = await API.post('/ocr/analyze', formData);

            if (res.data.medicines && res.data.medicines.length > 0) {
                // Normalise times array based on frequency and initialize slotTimes
                const defaultSlotTimes = { morning: '08:00', afternoon: '13:00', evening: '18:00', night: '22:00' };
                const normalised = res.data.medicines.map(m => ({
                    ...m,
                    times: m.times?.length > 0 ? m.times : frequencyToTimes(m.frequency),
                    slotTimes: { ...defaultSlotTimes, ...(m.slotTimes || {}) },
                    duration: Number(m.duration) || 7
                }));
                setMedicines(normalised);
                setOcrSummary(normalised);   // show summary panel
                setTab('manual');
                toast.success(`Prescription scanned! Found ${normalised.length} medicine(s).`);

                // Auto-check interactions & allergies
                const medNames = normalised.map(m => m.name).filter(n => n);
                if (medNames.length > 0) {
                    try {
                        const [intRes, allRes] = await Promise.all([
                            medNames.length >= 2 ? API.post('/interactions/check', { medicines: medNames }) : Promise.resolve({ data: { warnings: [] } }),
                            API.post('/allergies/check', { medicines: medNames })
                        ]);
                        setInteractionWarnings(intRes.data.warnings || []);
                        setAllergyWarnings(allRes.data.warnings || []);
                        if ((allRes.data.warnings || []).length > 0) toast.warn('⚠️ Allergy alert! Please review warnings below.');
                        if ((intRes.data.warnings || []).length > 0) toast.warn('⚠️ Drug interaction detected!');
                    } catch (chkErr) { console.error('Warning check error:', chkErr); }
                }
            } else {
                toast.info('Could not extract medicines automatically. Please enter manually.');
            }
        } catch (err) {
            console.error('OCR Error:', err);
            toast.error(err.response?.data?.message || 'Could not scan prescription. Please try manual entry.');
        }
        setOcrProcessing(false);
    };

    const checkInteractions = async (namesToCheck = null, showToasts = true) => {
        const medNames = namesToCheck || medicines.map(m => m.name).filter(n => n);
        if (medNames.length < 1) return;
        try {
            const [intRes, allRes] = await Promise.all([
                medNames.length >= 2 ? API.post('/interactions/check', { medicines: medNames }) : Promise.resolve({ data: { warnings: [] } }),
                API.post('/allergies/check', { medicines: medNames })
            ]);
            setInteractionWarnings(intRes.data.warnings || []);
            setAllergyWarnings(allRes.data.warnings || []);
            
            if (showToasts) {
                if ((intRes.data.warnings || []).length === 0 && (allRes.data.warnings || []).length === 0) {
                    toast.info('Interaction & allergy check complete. No issues found.');
                } else {
                    if ((allRes.data.warnings || []).length > 0) toast.warn('⚠️ Allergy alerts found!');
                    if ((intRes.data.warnings || []).length > 0) toast.warn('⚠️ Drug interactions detected!');
                }
            }
        } catch (err) { console.error(err); }
    };

    const handleSave = async () => {
        const validMedicines = medicines.filter(m => m.name && m.dosage);
        if (validMedicines.length === 0) { toast.error('Please add at least one medicine with name and dosage'); return; }
        setSaving(true);
        try {
            const processedMedicines = validMedicines.map(m => {
                // Combine toggled slots with their specific times
                const gatheredTimes = m.times.map(t => m.slotTimes[t]);
                // Merge with manual scheduledTimes and remove duplicates
                const finalScheduledTimes = [...new Set([...gatheredTimes, ...(m.scheduledTimes || [])])].sort();
                
                return { ...m, scheduledTimes: finalScheduledTimes };
            });

            // Auto-fetch medicine images from DailyMed/OpenFDA for medicines that don't have images yet
            const medsNeedingImages = processedMedicines.filter(m => !m.drugImages || (!m.drugImages.tablet && !m.drugImages.strip && !m.drugImages.packaging));
            if (medsNeedingImages.length > 0) {
                try {
                    const imgRes = await API.post('/medicine-images/batch', {
                        medicines: medsNeedingImages.map(m => ({ name: m.name, dosage: m.dosage }))
                    });
                    if (imgRes.data?.results) {
                        for (const imgData of imgRes.data.results) {
                            const med = processedMedicines.find(m => m.name.toLowerCase() === imgData.medicineName.toLowerCase());
                            if (med && imgData.images) {
                                med.drugImages = {
                                    tablet: imgData.images.tablet,
                                    strip: imgData.images.strip,
                                    packaging: imgData.images.packaging,
                                    source: imgData.source
                                };
                                if (imgData.images.tablet) {
                                    med.imageUrl = imgData.images.tablet;
                                }
                            }
                        }
                    }
                } catch (imgErr) {
                    console.warn('Medicine image fetch failed (non-fatal):', imgErr.message);
                }
            }

            const res = await API.post('/prescriptions', {
                doctorName, diagnosis, medicines: processedMedicines, entryMethod: tab
            });
            if (res.data.allergyWarnings?.length > 0) {
                setAllergyWarnings(res.data.allergyWarnings);
                toast.warn('Allergy warnings detected! Please review.');
            } else {
                toast.success('Prescription saved & schedule generated!');
                navigate('/');
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to save');
        }
        setSaving(false);
    };

    return (
        <div className="prescription-page fade-in">
            <div className="page-header">
                <h1>{t('prescription.title')}</h1>
                <p>Scan or manually enter your prescription details</p>
            </div>

            <div className="tabs">
                <button className={`tab-btn ${tab === 'scan' ? 'active' : ''}`} onClick={() => setTab('scan')}><FiCamera style={{ marginRight: 6 }} />{t('prescription.scan_tab')}</button>
                <button className={`tab-btn ${tab === 'manual' ? 'active' : ''}`} onClick={() => setTab('manual')}><FiEdit3 style={{ marginRight: 6 }} />{t('prescription.manual_tab')}</button>
            </div>

            {tab === 'scan' && (
                <div className="scan-section card">
                    <div className="upload-area">
                        <FiCamera className="upload-icon" />
                        <h3>{t('prescription.upload_image')}</h3>
                        <p>Take a photo or upload an image of your prescription</p>
                        <input type="file" accept="image/*" capture="environment" onChange={handleImageUpload} id="prescriptionImage" style={{ display: 'none' }} />
                        <label htmlFor="prescriptionImage" className="btn btn-primary" style={{ cursor: 'pointer', marginTop: '1rem' }}>
                            {ocrProcessing ? t('prescription.processing') : 'Choose Image'}
                        </label>
                    </div>
                    {ocrProcessing && <div className="ocr-loader"><div className="spinner"></div><p>🤖 AI is analysing your prescription...</p></div>}
                </div>
            )}

            {/* ── OCR SUMMARY PANEL ── */}
            {ocrSummary && ocrSummary.length > 0 && (
                <div className="ocr-summary fade-in">
                    <div className="ocr-summary-header">
                        <FiCheckCircle className="summary-icon-ok" />
                        <div>
                            <h2>AI Extracted Medicines</h2>
                            <p>{ocrSummary.length} medicine{ocrSummary.length > 1 ? 's' : ''} identified from your prescription</p>
                        </div>
                    </div>
                    <div className="summary-cards" style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
                        {ocrSummary.map((med, idx) => (
                            <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <MedicineImageCard medicine={med} />
                                <div className="summary-med-card" style={{ marginTop: 0 }}>
                                    <div className="summary-med-icon">💊</div>
                                    <div className="summary-med-details">
                                        <h3 className="summary-med-name">{med.name}</h3>
                                        <div className="summary-meta">
                                            <span className="meta-pill meta-dosage"><FiPackage /> {med.dosage || 'N/A'}</span>
                                            <span className="meta-pill meta-freq"><FiClock /> {med.frequency || 'Once daily'} ({frequencyToTimesPerDay(med.frequency)}x/day)</span>
                                            <span className="meta-pill meta-days"><FiCalendar /> {med.duration || 7} days</span>
                                        </div>
                                        {med.instructions && <p className="summary-instructions">📝 {med.instructions}</p>}
                                        <p className="summary-times">
                                            ⏰ Take at: {(med.times || ['morning']).map(t => t.charAt(0).toUpperCase() + t.slice(1)).join(', ')}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Warnings */}
            {allergyWarnings.length > 0 && (
                <div className="warnings-section">
                    <h3 className="warnings-title">🚨 Allergy Alerts</h3>
                    {allergyWarnings.map((w, i) => (
                        <div key={i} className="alert alert-danger"><FiAlertTriangle /><span>{w.message}</span></div>
                    ))}
                </div>
            )}
            {interactionWarnings.length > 0 && (
                <div className="warnings-section">
                    <h3 className="warnings-title">⚠️ Drug Interaction Warnings</h3>
                    {interactionWarnings.map((w, i) => (
                        <div key={i} className="alert alert-warning">
                            <FiAlertTriangle />
                            <span><strong>{w.drug1}</strong> + <strong>{w.drug2}</strong>: {w.description} (Severity: {w.severity})</span>
                        </div>
                    ))}
                </div>
            )}

            {/* Medicine Form */}
            {(tab === 'manual' || medicines[0]?.name) && (
                <div className="medicine-form">
                    <div className="form-row">
                        <div className="form-group">
                            <label>{t('prescription.doctor_name')}</label>
                            <input value={doctorName} onChange={e => setDoctorName(e.target.value)} placeholder="Dr. Smith" />
                        </div>
                        <div className="form-group">
                            <label>{t('prescription.diagnosis')}</label>
                            <input value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="e.g. Hypertension" />
                        </div>
                    </div>

                    {medicines.map((med, idx) => (
                        <div key={idx} className="medicine-entry card">
                            <div className="medicine-header">
                                <h3>Medicine #{idx + 1}</h3>
                                {medicines.length > 1 && (
                                    <button className="btn btn-sm btn-danger" onClick={() => removeMedicine(idx)}><FiTrash2 /> {t('prescription.remove')}</button>
                                )}
                            </div>
                            <div className="form-grid">
                                <div className="form-group"><label>{t('prescription.medicine_name')}</label><input value={med.name} onChange={e => updateMedicine(idx, 'name', e.target.value)} placeholder="e.g. Amlodipine" required /></div>
                                <div className="form-group"><label>{t('prescription.dosage')}</label><input value={med.dosage} onChange={e => updateMedicine(idx, 'dosage', e.target.value)} placeholder="e.g. 5mg" required /></div>
                                <div className="form-group"><label>{t('prescription.frequency')}</label>
                                    <select value={med.frequency} onChange={e => updateMedicine(idx, 'frequency', e.target.value)}>
                                        <option>Once daily</option><option>Twice daily</option><option>Three times daily</option><option>As needed</option>
                                    </select>
                                </div>
                                <div className="form-group"><label>{t('prescription.duration')} (days)</label><input type="number" value={med.duration} onChange={e => updateMedicine(idx, 'duration', parseInt(e.target.value) || 7)} min={1} /></div>
                            </div>
                            <div className="form-group">
                                <label>{t('prescription.time_slots')}</label>
                                <div className="slot-times-grid">
                                    {['morning', 'afternoon', 'evening', 'night'].map(time => (
                                        <div key={time} className={`slot-item ${med.times.includes(time) ? 'active' : ''}`}>
                                            <button 
                                                className={`slot-toggle ${med.times.includes(time) ? 'on' : ''}`} 
                                                onClick={() => toggleTime(idx, time)} 
                                                type="button"
                                            >
                                                {time === 'morning' ? '🌅' : time === 'afternoon' ? '☀️' : time === 'evening' ? '🌇' : '🌙'} {t(`prescription.${time}`)}
                                            </button>
                                            {med.times.includes(time) && (
                                                <div className="slot-time-container">
                                                    <input 
                                                        type="time" 
                                                        value={med.slotTimes[time]} 
                                                        onChange={(e) => updateSlotTime(idx, time, e.target.value)}
                                                        className="slot-time-input"
                                                    />
                                                    <span className="time-preview-text">{formatTime12h(med.slotTimes[time])}</span>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="form-group"><label>{t('prescription.instructions')}</label><input value={med.instructions} onChange={e => updateMedicine(idx, 'instructions', e.target.value)} placeholder="e.g. Take after meals" /></div>
                            
                            {/* Custom Time Scheduling */}
                            <div className="form-group">
                                <label>⏰ Schedule Specific Times</label>
                                <div className="scheduled-times-list">
                                    {(med.scheduledTimes || []).map((st, stIdx) => (
                                        <div key={stIdx} className="scheduled-time-row">
                                            <div className="slot-time-container">
                                                <input
                                                    type="time"
                                                    value={st}
                                                    onChange={e => updateScheduledTime(idx, stIdx, e.target.value)}
                                                    className="slot-time-input"
                                                />
                                                <span className="time-preview-text">{formatTime12h(st)}</span>
                                            </div>
                                            <button type="button" className="btn btn-sm btn-danger" onClick={() => removeScheduledTime(idx, stIdx)}><FiTrash2 /></button>
                                        </div>
                                    ))}
                                    <button type="button" className="btn btn-sm btn-outline" onClick={() => addScheduledTime(idx)}>
                                        <FiPlus /> Add Time
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    <div className="form-actions">
                        <button className="btn btn-outline" onClick={addMedicine}><FiPlus /> {t('prescription.add_medicine')}</button>
                        <button className="btn btn-outline" onClick={checkInteractions}>🔍 Check Interactions & Allergies</button>
                        <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={saving}>
                            <FiSave /> {saving ? t('common.loading') : t('prescription.save')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
