import { useState, useEffect } from 'react';
import { api } from '../api/client';

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [form, setForm] = useState({});

  useEffect(() => {
    api.getSettings().then(s => {
      setSettings(s);
      setForm(s);
    }).finally(() => setLoading(false));
  }, []);

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateSettings(form);
      setSettings(updated);
      alert('Настройки сохранены');
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestSmtp = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testSmtp({
        host: form.smtpHost,
        port: form.smtpPort,
        secure: form.smtpSecure,
        user: form.smtpUser,
        pass: form.smtpPass,
      });
      setTestResult({ ok: true, message: res.message });
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <div style={{ padding: 40, textAlign: 'center' }}><span className="spinner" style={{ margin: '0 auto' }} /></div>;

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Настройки</h1>
        <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
          {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Сохранить'}
        </button>
      </div>
      <div className="page-body">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 640 }}>

          {/* SMTP */}
          <div className="card">
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 16 }}>SMTP — исходящая почта</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">SMTP хост</label>
                <input className="form-input" value={form.smtpHost || ''} onChange={e => set('smtpHost', e.target.value)} placeholder="smtp.gmail.com" />
              </div>
              <div className="form-group">
                <label className="form-label">Порт</label>
                <input className="form-input" type="number" value={form.smtpPort || 587} onChange={e => set('smtpPort', parseInt(e.target.value))} />
              </div>
              <div className="form-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 20 }}>
                <input type="checkbox" id="smtp-secure" checked={!!form.smtpSecure} onChange={e => set('smtpSecure', e.target.checked)} />
                <label htmlFor="smtp-secure" style={{ fontSize: 13, cursor: 'pointer' }}>SSL/TLS</label>
              </div>
              <div className="form-group">
                <label className="form-label">Логин (email)</label>
                <input className="form-input" value={form.smtpUser || ''} onChange={e => set('smtpUser', e.target.value)} placeholder="you@gmail.com" />
              </div>
              <div className="form-group">
                <label className="form-label">Пароль {settings?.smtpPassSet && <span style={{ color: 'var(--text-secondary)' }}>(сохранён)</span>}</label>
                <input className="form-input" type="password" value={form.smtpPass || ''} onChange={e => set('smtpPass', e.target.value)} placeholder="••••••••" />
              </div>
              <div className="form-group">
                <label className="form-label">Имя отправителя</label>
                <input className="form-input" value={form.fromName || ''} onChange={e => set('fromName', e.target.value)} placeholder="BiXBiT Team" />
              </div>
              <div className="form-group">
                <label className="form-label">Email отправителя</label>
                <input className="form-input" type="email" value={form.fromEmail || ''} onChange={e => set('fromEmail', e.target.value)} placeholder="noreply@bixbit.io" />
              </div>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">Подпись письма</label>
                <textarea className="form-textarea" value={form.emailSignature || ''} onChange={e => set('emailSignature', e.target.value)} placeholder="С уважением,&#10;BiXBiT Team" />
              </div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleTestSmtp} disabled={testing}>
                {testing ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Тест подключения'}
              </button>
              {testResult && (
                <span style={{ fontSize: 13, color: testResult.ok ? '#16A34A' : '#DC2626' }}>
                  {testResult.ok ? '✓' : '✗'} {testResult.message}
                </span>
              )}
            </div>
          </div>

          {/* Google Sheets */}
          <div className="card">
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 16 }}>
              Google Sheets
              {settings?.sheetsConnected && <span style={{ marginLeft: 8, fontSize: 12, color: '#16A34A' }}>✓ подключено</span>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">URL таблицы</label>
                <input className="form-input" value={form.sheetsUrl || ''} onChange={e => set('sheetsUrl', e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." />
              </div>
              <div className="form-group">
                <label className="form-label">Название листа</label>
                <input className="form-input" value={form.sheetsTabName || ''} onChange={e => set('sheetsTabName', e.target.value)} placeholder="Sheet1" />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Service Account JSON (base64)
                  {settings?.sheetsConnected && <span style={{ marginLeft: 6, color: 'var(--text-secondary)', fontWeight: 400 }}>(сохранён)</span>}
                </label>
                <textarea
                  className="form-textarea"
                  value={form.sheetsServiceAccountB64 || ''}
                  onChange={e => set('sheetsServiceAccountB64', e.target.value)}
                  placeholder="eyJ0eXBlIjoic2VydmljZV9hY2NvdW50IiwicHJvamVjdF9pZCI6..."
                />
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Конвертируй JSON: <code>base64 -w 0 service-account.json</code>
                </span>
              </div>
            </div>
          </div>

          {/* Limits */}
          <div className="card">
            <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 16 }}>Лимиты отправки</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Лимит в день</label>
                <input className="form-input" type="number" value={form.dailyLimit || 500} onChange={e => set('dailyLimit', parseInt(e.target.value))} />
              </div>
              <div className="form-group">
                <label className="form-label">Лимит в час</label>
                <input className="form-input" type="number" value={form.hourlyLimit || 100} onChange={e => set('hourlyLimit', parseInt(e.target.value))} />
              </div>
              <div className="form-group">
                <label className="form-label">Задержка между письмами (мс)</label>
                <input className="form-input" type="number" value={form.delayBetweenMs || 1000} onChange={e => set('delayBetweenMs', parseInt(e.target.value))} />
              </div>
              <div className="form-group">
                <label className="form-label">Часовой пояс</label>
                <input className="form-input" value={form.timezone || 'Europe/Moscow'} onChange={e => set('timezone', e.target.value)} />
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
              {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Сохранить настройки'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
