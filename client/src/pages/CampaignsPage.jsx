import { useState, useEffect } from 'react';
import { api } from '../api/client';

const STATUS_MAP = {
  DRAFT: { label: 'Черновик', cls: 'badge-new' },
  SCHEDULED: { label: 'Запланирована', cls: 'badge-contacted' },
  SENDING: { label: 'Отправляется', cls: 'badge-contacted' },
  COMPLETED: { label: 'Завершена', cls: 'badge-opened' },
  PAUSED: { label: 'Пауза', cls: 'badge-bounced' },
  CANCELLED: { label: 'Отменена', cls: 'badge-unsubscribed' },
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [segments, setSegments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', templateId: '', segmentId: '', fromName: '', fromEmail: '' });
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [c, t, s] = await Promise.all([api.getCampaigns(), api.getTemplates(), api.getSegments()]);
      setCampaigns(c);
      setTemplates(t);
      setSegments(s);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createCampaign(form);
      setShowCreate(false);
      setForm({ name: '', templateId: '', segmentId: '', fromName: '', fromEmail: '' });
      load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSend = async (id) => {
    if (!confirm('Начать отправку кампании?')) return;
    setSendingId(id);
    try {
      const res = await api.sendCampaign(id);
      alert(`В очередь добавлено ${res.enqueued} писем`);
      load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSendingId(null);
    }
  };

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Кампании</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>+ Создать</button>
      </div>
      <div className="page-body">
        {showCreate && (
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 16 }}>Новая кампания</div>
            <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">Название</label>
                <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Шаблон письма</label>
                <select className="form-input" value={form.templateId} onChange={e => setForm(f => ({ ...f, templateId: e.target.value }))} required>
                  <option value="">Выберите шаблон</option>
                  {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Сегмент лидов</label>
                <select className="form-input" value={form.segmentId} onChange={e => setForm(f => ({ ...f, segmentId: e.target.value }))}>
                  <option value="">Все лиды</option>
                  {segments.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Имя отправителя</label>
                <input className="form-input" value={form.fromName} onChange={e => setForm(f => ({ ...f, fromName: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Email отправителя</label>
                <input className="form-input" type="email" value={form.fromEmail} onChange={e => setForm(f => ({ ...f, fromEmail: e.target.value }))} required />
              </div>
              <div style={{ gridColumn: '1/-1', display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
                  {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Создать'}
                </button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setShowCreate(false)}>Отмена</button>
              </div>
            </form>
          </div>
        )}

        <div className="table-wrap">
          {loading ? (
            <div style={{ padding: 40, textAlign: 'center' }}><span className="spinner" style={{ margin: '0 auto' }} /></div>
          ) : campaigns.length === 0 ? (
            <div className="empty-state"><h3>Нет кампаний</h3><p>Создайте первую кампанию</p></div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Название</th>
                  <th>Шаблон</th>
                  <th>Сегмент</th>
                  <th>Прогресс</th>
                  <th>Статус</th>
                  <th>Создана</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map(c => {
                  const { label, cls } = STATUS_MAP[c.status] || { label: c.status, cls: 'badge-new' };
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 500 }}>{c.name}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{c.template?.name || '—'}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{c.segment?.name || 'Все'}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>
                        {c.sentCount} / {c.totalLeads || '?'}
                      </td>
                      <td><span className={`badge ${cls}`}>{label}</span></td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                        {new Date(c.createdAt).toLocaleDateString('ru-RU')}
                      </td>
                      <td>
                        {c.status === 'DRAFT' && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handleSend(c.id)}
                            disabled={sendingId === c.id}
                          >
                            {sendingId === c.id ? <span className="spinner" style={{ width: 12, height: 12 }} /> : 'Запустить'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
