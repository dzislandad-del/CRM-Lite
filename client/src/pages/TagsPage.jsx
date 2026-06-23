import { useState, useEffect } from 'react';
import { api } from '../api/client';

const PRESET_COLORS = ['#0040DD', '#16A34A', '#DC2626', '#D97706', '#7C3AED', '#0891B2', '#DB2777', '#65A30D'];

export default function TagsPage() {
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({ name: '', color: '#0040DD' });
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', color: '' });

  const load = async () => {
    setLoading(true);
    try {
      setTags(await api.getTags());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createForm.name.trim()) return;
    setSaving(true);
    try {
      await api.createTag({ name: createForm.name.trim(), color: createForm.color });
      setCreateForm({ name: '', color: '#0040DD' });
      setShowCreate(false);
      load();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (tag) => {
    setEditingId(tag.id);
    setEditForm({ name: tag.name, color: tag.color });
  };

  const handleUpdate = async (id) => {
    if (!editForm.name.trim()) return;
    try {
      await api.updateTag(id, { name: editForm.name.trim(), color: editForm.color });
      setEditingId(null);
      load();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Удалить тег? Он будет снят со всех лидов.')) return;
    await api.deleteTag(id);
    load();
  };

  return (
    <>
      <div className="page-header">
        <h1 className="page-title">Теги</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCreate(v => !v)}>
          {showCreate ? 'Отмена' : '+ Создать тег'}
        </button>
      </div>

      <div className="page-body">
        {showCreate && (
          <div className="card" style={{ marginBottom: 20, maxWidth: 480 }}>
            <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 14 }}>Новый тег</div>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Название</label>
                <input
                  className="form-input"
                  value={createForm.name}
                  onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Например: VIP"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Цвет</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4 }}>
                  <input
                    type="color"
                    value={createForm.color}
                    onChange={e => setCreateForm(f => ({ ...f, color: e.target.value }))}
                    style={{ width: 40, height: 32, cursor: 'pointer', border: '1px solid var(--border)', borderRadius: 6, padding: 2 }}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    {PRESET_COLORS.map(c => (
                      <button
                        key={c} type="button"
                        onClick={() => setCreateForm(f => ({ ...f, color: c }))}
                        style={{
                          width: 22, height: 22, borderRadius: '50%', background: c, border: 'none', cursor: 'pointer',
                          outline: createForm.color === c ? `3px solid ${c}` : '3px solid transparent',
                          outlineOffset: 2,
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
                  {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : 'Создать'}
                </button>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setShowCreate(false)}>Отмена</button>
              </div>
            </form>
          </div>
        )}

        {loading ? (
          <div style={{ padding: 40, textAlign: 'center' }}><span className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : tags.length === 0 ? (
          <div className="empty-state"><h3>Нет тегов</h3><p>Создайте первый тег для категоризации лидов</p></div>
        ) : (
          <div className="table-wrap" style={{ maxWidth: 640 }}>
            <table>
              <thead>
                <tr>
                  <th style={{ width: 40 }}></th>
                  <th>Название</th>
                  <th style={{ width: 120 }}></th>
                </tr>
              </thead>
              <tbody>
                {tags.map(tag => (
                  <tr key={tag.id}>
                    <td>
                      <div style={{ width: 20, height: 20, borderRadius: '50%', background: tag.color, margin: '0 auto' }} />
                    </td>
                    <td>
                      {editingId === tag.id ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <input
                            className="form-input"
                            style={{ width: 160, padding: '4px 8px' }}
                            value={editForm.name}
                            onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                            onKeyDown={e => { if (e.key === 'Enter') handleUpdate(tag.id); if (e.key === 'Escape') setEditingId(null); }}
                            autoFocus
                          />
                          <input
                            type="color"
                            value={editForm.color}
                            onChange={e => setEditForm(f => ({ ...f, color: e.target.value }))}
                            style={{ width: 32, height: 28, cursor: 'pointer', border: '1px solid var(--border)', borderRadius: 4, padding: 1 }}
                          />
                          <button className="btn btn-primary btn-sm" onClick={() => handleUpdate(tag.id)}>Сохранить</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>✕</button>
                        </div>
                      ) : (
                        <span className="tag-chip" style={{ borderColor: tag.color, color: tag.color, fontSize: 13 }}>
                          {tag.name}
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                        {editingId !== tag.id && (
                          <button className="btn btn-ghost btn-sm" onClick={() => startEdit(tag)}>Изменить</button>
                        )}
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: '#DC2626' }}
                          onClick={() => handleDelete(tag.id)}
                        >Удалить</button>
                      </div>
                    </td>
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
