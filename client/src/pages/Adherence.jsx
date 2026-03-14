import { useState, useEffect } from 'react';
import { useTranslation } from '../i18n/useTranslation';
import API from '../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { FiTrendingUp, FiCheckCircle, FiXCircle, FiClock } from 'react-icons/fi';
import './Adherence.css';

const COLORS = ['#10B981', '#EF4444', '#94A3B8'];

export default function Adherence() {
    const { t } = useTranslation();
    const [data, setData] = useState({});
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [adhRes, histRes] = await Promise.all([API.get('/doses/adherence'), API.get('/doses/history')]);
                setData(adhRes.data);
                setHistory(histRes.data);
            } catch (err) { console.error(err); }
            setLoading(false);
        };
        fetchData();
    }, []);

    if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

    const score = data.adherenceScore ?? 100;
    const pieData = [
        { name: t('adherence.taken'), value: data.takenDoses || 0 },
        { name: t('adherence.missed'), value: data.missedDoses || 0 },
        { name: t('adherence.pending'), value: data.pendingDoses || 0 }
    ];

    const weeklyData = Object.entries(data.dailyBreakdown || {}).map(([date, val]) => ({
        date: new Date(date).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' }),
        [t('adherence.taken')]: val.taken,
        [t('adherence.missed')]: val.missed
    }));

    return (
        <div className="adherence-page fade-in">
            <div className="page-header"><h1>{t('adherence.title')}</h1><p>Track your medication adherence over time</p></div>

            <div className="adherence-stats">
                <div className="score-card card">
                    <div className="big-score-ring">
                        <svg viewBox="0 0 150 150">
                            <circle cx="75" cy="75" r="60" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                            <circle cx="75" cy="75" r="60" fill="none"
                                stroke={score >= 80 ? '#10B981' : score >= 50 ? '#F59E0B' : '#EF4444'}
                                strokeWidth="12" strokeLinecap="round"
                                strokeDasharray={`${score * 3.77} 377`}
                                transform="rotate(-90 75 75)" style={{ transition: 'stroke-dasharray 1.5s ease' }} />
                        </svg>
                        <div className="big-ring-value">
                            <span className="big-score-num">{score}%</span>
                            <span className="big-score-label">{t('adherence.score')}</span>
                        </div>
                    </div>
                </div>

                <div className="mini-stats">
                    <div className="mini-stat card"><FiCheckCircle className="mini-icon success" /><div><span className="mini-num">{data.takenDoses || 0}</span><span className="mini-label">{t('adherence.taken')}</span></div></div>
                    <div className="mini-stat card"><FiXCircle className="mini-icon danger" /><div><span className="mini-num">{data.missedDoses || 0}</span><span className="mini-label">{t('adherence.missed')}</span></div></div>
                    <div className="mini-stat card"><FiClock className="mini-icon primary" /><div><span className="mini-num">{data.pendingDoses || 0}</span><span className="mini-label">{t('adherence.pending')}</span></div></div>
                    <div className="mini-stat card"><FiTrendingUp className="mini-icon accent" /><div><span className="mini-num">{data.totalDoses || 0}</span><span className="mini-label">{t('adherence.total_doses')}</span></div></div>
                </div>
            </div>

            <div className="charts-row">
                {weeklyData.length > 0 && (
                    <div className="chart-card card">
                        <h3>{t('adherence.weekly')} Overview</h3>
                        <ResponsiveContainer width="100%" height={250}>
                            <BarChart data={weeklyData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                                <YAxis tick={{ fontSize: 12 }} />
                                <Tooltip />
                                <Bar dataKey={t('adherence.taken')} fill="#10B981" radius={[4, 4, 0, 0]} />
                                <Bar dataKey={t('adherence.missed')} fill="#EF4444" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )}

                <div className="chart-card card">
                    <h3>Dose Distribution</h3>
                    <ResponsiveContainer width="100%" height={250}>
                        <PieChart>
                            <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
                            </Pie>
                            <Tooltip />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {history.length > 0 && (
                <div className="history-section">
                    <h3>{t('adherence.history')}</h3>
                    <div className="history-list card">
                        <table>
                            <thead><tr><th>Medicine</th><th>Date</th><th>Time</th><th>Status</th></tr></thead>
                            <tbody>
                                {history.map(h => (
                                    <tr key={h._id}>
                                        <td><strong>{h.medicineName}</strong></td>
                                        <td>{new Date(h.scheduledDate).toLocaleDateString()}</td>
                                        <td className="capitalize">{h.scheduledTime}</td>
                                        <td><span className={`badge ${h.status === 'taken' ? 'badge-success' : 'badge-danger'}`}>{h.status}</span></td>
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
