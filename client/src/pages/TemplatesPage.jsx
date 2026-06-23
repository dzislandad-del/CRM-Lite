import { useState, useEffect } from 'react';
import { api } from '../api/client';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', subject: '', bodyHtml: '', bodyText: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getTemplates();
      setTemplates(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing('new');
    setForm({ name: '', subject: '', bodyHtml: '', bodyText: '' });
  };

  const openEdit = (t) => {
    setEditing(t.id);
    setForm({ name: t.name, subject: t.subject, bodyHtml: t.bodyHtml, bodyText: t.bodyText || '' });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing === 'new') {
        await api.createTemplate(form);
      } else {
        await api.updateTemplate(editing, form);
      }
      setEditing(null);
      load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Удалить шаблон?')) return;
    try {
      await api.deleteTemplate(id);
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  if (editing) {
    return (
      <>
        <div className="page-header">
          <h1 className="page-title">{editing === 'new' ? 'Новый шаблон' : 'Редактировать шаблон'}</h1>
          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>← Назад</button>
        </div>
        <div className="page-body">
          <div className="card" style={{ maxWidth: 800 }}>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Название шаблона</label>
                <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Тема письма</label>
                <input className="form-input" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} required placeholder="Привет, {firstName}! Предложение для {company}" />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Тело письма (HTML)
                  <span style={{ marginLeft: 8, fontWeight: 400, color: 'var(--text-secondary)' }}>
                    Переменные: {'{firstName}'} {'{lastName}'} {'{company}'} {'{industry}'} {'{position}'}
                  </span>
                </label>
                <textarea
                  className="form-textarea"
                  style={{ minHeight: 240, fontFamily: 'monospace', fontSize: 13 }}
                  value={form.bodyHtml}
                  onChange={e => setForm(f => ({ ...f, bodyHtml: e.target.value }))}
                  required
                  placeholder="<p>Добрый день, {firstName}!</p>"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Текстовая версия (необязательно)</label>
                <textarea
                  className="form-textarea"
                  value={form.bodyText}
                  onChange={e => setForm(f => ({ ...f, bodyText: e.target.value }))}
                  placeholder="Добрый день, {firstName}! ..."
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
                  {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Сохранить'}
                </button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing(null)}>Отмена</button>
              </div>
            </form>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Шаблоны</h1>
        <button className="btn btn-primary btn-sm" onClick={openCreate}>+ Создать</button>
      </div>
      <div className="page-body">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40 }}><span className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : templates.length === 0 ? (
          <div className="empty-state card"><h3>Нет шаблонов</h3><p>Создайте шаблон письма для рассылки</p></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
            {templates.map(t => (
              <div key={t.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 500 }}>{t.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Тема: {t.subject}</div>
                {t.variables.length > 0 && (
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {t.variables.map(v => (
                      <span key={v} style={{ fontSize: 11, background: 'rgba(0,64,221,0.08)', color: 'var(--primary)', padding: '2px 7px', borderRadius: 4 }}>{'{' + v + '}'}</span>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  <button className="btn btn-outline btn-sm" onClick={() => openEdit(t)}>Изменить</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(t.id)}>Удалить</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
