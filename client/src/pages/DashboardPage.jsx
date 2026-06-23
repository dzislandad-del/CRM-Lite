import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../api/client';

function StatCard({ label, value, sub, color }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className={`stat-value${color ? ` ${color}` : ''}`}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.getOverview(), api.getCampaignStats2()])
      .then(([ov, c]) => { setOverview(ov); setCampaigns(c); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const chartData = campaigns.map(c => ({
    name: c.name.length > 14 ? c.name.slice(0, 14) + '…' : c.name,
    sent: c.sent,
    opened: c.opened,
    clicked: c.clicked,
  }));

  if (loading) return (
    <>
      <div className="page-header"><h1 className="page-title">Дашборд</h1></div>
      <div className="page-body" style={{ textAlign: 'center', paddingTop: 60 }}>
        <span className="spinner" style={{ margin: '0 auto' }} />
      </div>
    </>
  );

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Дашборд</h1>
      </div>
      <div className="page-body">
        <div className="stats-grid">
          <StatCard label="Всего лидов" value={(overview?.totalLeads || 0).toLocaleString()} />
          <StatCard label="Писем отправлено" value={(overview?.totalSent || 0).toLocaleString()} />
          <StatCard label="Open rate" value={`${overview?.openRate || 0}%`} color="blue"
            sub={`${overview?.totalOpened || 0} открыто`} />
          <StatCard label="Click rate" value={`${overview?.clickRate || 0}%`} color="magenta"
            sub={`${overview?.totalClicked || 0} кликов`} />
          <StatCard label="Кампании" value={overview?.totalCampaigns || 0} />
          <StatCard label="Отписок" value={overview?.totalUnsubscribed || 0} />
        </div>

        {chartData.length > 0 ? (
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>Статистика по кампаниям</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Последние {chartData.length} кампаний
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} barGap={2} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--gray-100)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--gray-dark)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--gray-dark)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, border: '1px solid var(--gray-100)', borderRadius: 8, boxShadow: 'none' }}
                  cursor={{ fill: 'var(--gray-50)' }}
                />
                <Bar dataKey="sent" fill="#0040DD" radius={[3, 3, 0, 0]} name="Отправлено" />
                <Bar dataKey="opened" fill="#16A34A" radius={[3, 3, 0, 0]} name="Открыли" />
                <Bar dataKey="clicked" fill="#D9017A" radius={[3, 3, 0, 0]} name="Кликнули" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="empty-state" style={{ padding: '30px 0' }}>
              <h3>Нет данных для графика</h3>
              <p>Запустите первую кампанию, чтобы увидеть статистику</p>
            </div>
          </div>
        )}

        {campaigns.length > 0 && (
          <div className="card">
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 16 }}>Детали кампаний</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Кампания', 'Отправлено', 'Открыли', 'Кликнули', 'Open rate', 'Click rate'].map(h => (
                    <th key={h} style={{ textAlign: h === 'Кампания' ? 'left' : 'right', padding: '6px 10px', fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, borderBottom: '1px solid var(--gray-100)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {campaigns.map(c => (
                  <tr key={c.id}>
                    <td style={{ padding: '9px 10px', fontSize: 13, borderBottom: '1px solid var(--gray-50)' }}>{c.name}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontSize: 13, fontFamily: 'monospace', borderBottom: '1px solid var(--gray-50)' }}>{c.sent}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontSize: 13, fontFamily: 'monospace', borderBottom: '1px solid var(--gray-50)', color: '#16A34A' }}>{c.opened}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontSize: 13, fontFamily: 'monospace', borderBottom: '1px solid var(--gray-50)', color: 'var(--magenta)' }}>{c.clicked}</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontSize: 13, fontWeight: 500, borderBottom: '1px solid var(--gray-50)', color: 'var(--primary)' }}>{c.openRate}%</td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontSize: 13, fontWeight: 500, borderBottom: '1px solid var(--gray-50)', color: 'var(--magenta)' }}>{c.clickRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
