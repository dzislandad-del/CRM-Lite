import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../api/client';

const STATUS_LABELS = {
  NEW: 'Новый', CONTACTED: 'Отправлено', OPENED: 'Открыл',
  CLICKED: 'Кликнул', REPLIED: 'Ответил', UNSUBSCRIBED: 'Отписался', BOUNCED: 'Bounce',
};

function StatusBadge({ status }) {
  const cls = {
    NEW: 'badge-new', CONTACTED: 'badge-contacted', OPENED: 'badge-opened',
    CLICKED: 'badge-clicked', REPLIED: 'badge-replied',
    UNSUBSCRIBED: 'badge-unsubscribed', BOUNCED: 'badge-bounced',
  }[status] || 'badge-new';
  return <span className={`badge ${cls}`}>{STATUS_LABELS[status] || status}</span>;
}

function describeFilters(filters = {}) {
  const parts = [];
  if (filters.status?.length) parts.push(`Статус: ${filters.status.map(s => STATUS_LABELS[s] || s).join(', ')}`);
  if (filters.tags?.length) parts.push(`Тегов: ${filters.tags.length}`);
  if (filters.industry?.length) parts.push(`Отрасль: ${filters.industry.join(', ')}`);
  if (filters.createdDaysAgo != null) parts.push(`Добавлен: за ${filters.createdDaysAgo} дн.`);
  else if (filters.dateFrom || filters.dateTo) {
    const from = filters.dateFrom ? new Date(filters.dateFrom).toLocaleDateString('ru-RU') : '…';
    const to = filters.dateTo ? new Date(filters.dateTo).toLocaleDateString('ru-RU') : '…';
    parts.push(`Добавлен: ${from} – ${to}`);
  }
  const min = filters.lastContactedDaysAgoMin;
  const max = filters.lastContactedDaysAgoMax;
  if (min != null || max != null) {
    if (min != null && max != null) parts.push(`Контакт: ${min}–${max} дн. назад`);
    else if (min != null) parts.push(`Контакт: ≥${min} дн. назад`);
    else parts.push(`Контакт: ≤${max} дн. назад`);
  }
  return parts.length ? parts.join(' · ') : 'Все лиды';
}

const EMPTY_FORM = {
  name: '',
  filters: { status: [], tags: [], industry: '', createdDaysAgo: '', lastContactedDaysAgoMin: '', lastContactedDaysAgoMax: '' },
};

function buildFiltersPayload(raw) {
  const filters = { status: raw.status, tags: raw.tags };
  if (raw.industry.trim()) filters.industry = [raw.industry.trim()];
  if (raw.createdDaysAgo !== '') filters.createdDaysAgo = Number(raw.createdDaysAgo);
  if (raw.lastContactedDaysAgoMin !== '') filters.lastContactedDaysAgoMin = Number(raw.lastContactedDaysAgoMin);
  if (raw.lastContactedDaysAgoMax !== '') filters.lastContactedDaysAgoMax = Number(raw.lastContactedDaysAgoMax);
  return filters;
}

function segmentToForm(seg) {
  const f = seg.filters || {};
  return {
    name: seg.name,
    filters: {
      status: f.status || [],
      tags: f.tags || [],
      industry: f.industry?.[0] || '',
      createdDaysAgo: f.createdDaysAgo != null ? String(f.createdDaysAgo) : '',
      lastContactedDaysAgoMin: f.lastContactedDaysAgoMin != null ? String(f.lastContactedDaysAgoMin) : '',
      lastContactedDaysAgoMax: f.lastContactedDaysAgoMax != null ? String(f.lastContactedDaysAgoMax) : '',
    },
  };
}

function SegmentForm({ form, setForm, tags, onSubmit, onCancel, saving, submitLabel }) {
  const toggleStatus = (s) =>
    setForm(f => ({ ...f, filters: { ...f.filters, status: f.filters.status.includes(s) ? f.filters.status.filter(x => x !== s) : [...f.filters.status, s] } }));
  const toggleTag = (id) =>
    setForm(f => ({ ...f, filters: { ...f.filters, tags: f.filters.tags.includes(id) ? f.filters.tags.filter(x => x !== id) : [...f.filters.tags, id] } }));

  return (
    <form onSubmit={onSubmit}>
      <div className="form-group" style={{ marginBottom: 14 }}>
        <label className="form-label">Название</label>
        <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
        <div className="form-group">
          <label className="form-label">Статус лида</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            {Object.entries(STATUS_LABELS).map(([v, l]) => (
              <label key={v} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.filters.status.includes(v)} onChange={() => toggleStatus(v)} />{l}
              </label>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Теги</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
            {tags.length === 0 && <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Нет тегов</span>}
            {tags.map(t => (
              <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.filters.tags.includes(t.id)} onChange={() => toggleTag(t.id)} />
                <span style={{ borderBottom: `2px solid ${t.color}` }}>{t.name}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Отрасль</label>
          <input className="form-input" placeholder="Например: SaaS" value={form.filters.industry}
            onChange={e => setForm(f => ({ ...f, filters: { ...f.filters, industry: e.target.value } }))} />
        </div>
        <div className="form-group">
          <label className="form-label">Добавлен за последние N дней</label>
          <input className="form-input" type="number" min="1" placeholder="Любой" value={form.filters.createdDaysAgo}
            onChange={e => setForm(f => ({ ...f, filters: { ...f.filters, createdDaysAgo: e.target.value } }))} />
        </div>
        <div className="form-group" style={{ gridColumn: '1/-1' }}>
          <label className="form-label">Последний контакт (дней назад)</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>от</span>
            <input className="form-input" type="number" min="0" placeholder="—" style={{ width: 80 }}
              value={form.filters.lastContactedDaysAgoMin}
              onChange={e => setForm(f => ({ ...f, filters: { ...f.filters, lastContactedDaysAgoMin: e.target.value } }))} />
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>до</span>
            <input className="form-input" type="number" min="0" placeholder="—" style={{ width: 80 }}
              value={form.filters.lastContactedDaysAgoMax}
              onChange={e => setForm(f => ({ ...f, filters: { ...f.filters, lastContactedDaysAgoMax: e.target.value } }))} />
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>дн.</span>
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn btn-primary btn-sm" type="submit" disabled={saving}>
          {saving ? <span className="spinner" style={{ width: 14, height: 14 }} /> : submitLabel}
        </button>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onCancel}>Отмена</button>
      </div>
    </form>
  );
}

function SegmentsTab() {
  const [segments, setSegments] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editingSegment, setEditingSegment] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [segs, tgs] = await Promise.all([api.getSegments(), api.getTags()]);
      setSegments(segs);
      setTags(tgs);
      segs.forEach(s => {
        api.getSegmentCount(s.id).then(r => setCounts(c => ({ ...c, [s.id]: r.count }))).catch(() => {});
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createSegment({ name: createForm.name, filters: buildFiltersPayload(createForm.filters) });
      setShowCreate(false);
      setCreateForm(EMPTY_FORM);
      load();
    } catch (err) { alert(err.message); } finally { setSaving(false); }
  };

  const startEdit = (seg) => {
    setEditingSegment(seg);
    setEditForm(segmentToForm(seg));
    setShowCreate(false);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSegment(editingSegment.id, { name: editForm.name, filters: buildFiltersPayload(editForm.filters) });
      setEditingSegment(null);
      load();
    } catch (err) { alert(err.message); } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Удалить сегмент?')) return;
    await api.deleteSegment(id);
    if (editingSegment?.id === id) setEditingSegment(null);
    load();
  };

  return (
    <div className="page-body">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-primary btn-sm" onClick={() => { setShowCreate(v => !v); setEditingSegment(null); }}>
          {showCreate ? 'Отмена' : '+ Создать сегмент'}
        </button>
      </div>

      {showCreate && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 16 }}>Новый сегмент</div>
          <SegmentForm form={createForm} setForm={setCreateForm} tags={tags}
            onSubmit={handleCreate} onCancel={() => setShowCreate(false)} saving={saving} submitLabel="Создать" />
        </div>
      )}

      {editingSegment && (
        <div className="card" style={{ marginBottom: 20, borderLeft: '3px solid var(--primary, #0040DD)' }}>
          <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 16 }}>Редактировать: {editingSegment.name}</div>
          <SegmentForm form={editForm} setForm={setEditForm} tags={tags}
            onSubmit={handleUpdate} onCancel={() => setEditingSegment(null)} saving={saving} submitLabel="Сохранить" />
        </div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center' }}><span className="spinner" style={{ margin: '0 auto' }} /></div>
      ) : segments.length === 0 ? (
        <div className="empty-state"><h3>Нет сегментов</h3><p>Создайте первый сегмент для группировки лидов</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Название</th>
                <th>Фильтры</th>
                <th style={{ width: 80, textAlign: 'right' }}>Лидов</th>
                <th style={{ width: 120 }}></th>
              </tr>
            </thead>
            <tbody>
              {segments.map(s => (
                <tr key={s.id} className={editingSegment?.id === s.id ? 'selected' : ''}>
                  <td style={{ fontWeight: 500 }}>{s.name}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{describeFilters(s.filters)}</td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 12 }}>
                    {counts[s.id] ?? <span className="spinner" style={{ width: 12, height: 12, display: 'inline-block' }} />}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => startEdit(s)}>Изменить</button>
                      <button className="btn btn-ghost btn-sm" style={{ color: '#DC2626', padding: '2px 6px' }}
                        onClick={() => handleDelete(s.id)}>×</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Client-side interpolation for template preview
function interpolatePreview(tpl, lead) {
  if (!tpl || !lead) return tpl || '';
  const vars = {
    firstName: lead.firstName || '', lastName: lead.lastName || '',
    company: lead.company || '', industry: lead.industry || '',
    position: lead.position || '', email: lead.email || '', website: lead.website || '',
  };
  return tpl.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
}

function SendEmailModal({ lead, templates, onClose, onSent }) {
  const [mode, setMode] = useState('template');
  const [templateId, setTemplateId] = useState(templates[0]?.id || '');
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const selectedTpl = templates.find(t => t.id === templateId);
  const previewSubject = mode === 'template' && selectedTpl ? interpolatePreview(selectedTpl.subject, lead) : subject;

  const handleSend = async () => {
    setError('');
    setSending(true);
    try {
      const payload = mode === 'template' ? { templateId } : { subject, bodyHtml };
      await api.sendEmailToLead(lead.id, payload);
      onSent();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center',
    }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{
        background: 'var(--bg-primary, #fff)', borderRadius: 12, width: 560, maxWidth: '94vw',
        boxShadow: '0 8px 40px rgba(0,0,0,.18)', padding: 28, display: 'flex', flexDirection: 'column', gap: 18,
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Отправить письмо</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              {[lead.firstName, lead.lastName].filter(Boolean).join(' ') || lead.email}
              {(lead.firstName || lead.lastName) && <span style={{ marginLeft: 6, opacity: .6 }}>({lead.email})</span>}
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--text-secondary)', lineHeight: 1, padding: 4 }}>×</button>
        </div>

        {/* Mode tabs */}
        <div style={{ display: 'flex', gap: 2, background: 'var(--bg-secondary, #F3F4F6)', borderRadius: 8, padding: 3, width: 'fit-content' }}>
          {[['template', 'Шаблон'], ['manual', 'Вручную']].map(([m, l]) => (
            <button key={m} onClick={() => setMode(m)} style={{
              padding: '5px 16px', fontSize: 13, border: 'none', cursor: 'pointer', borderRadius: 6,
              background: mode === m ? 'var(--bg-primary, #fff)' : 'transparent',
              fontWeight: mode === m ? 500 : 400,
              boxShadow: mode === m ? '0 1px 3px rgba(0,0,0,.08)' : 'none',
            }}>{l}</button>
          ))}
        </div>

        {/* Template mode */}
        {mode === 'template' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {templates.length === 0 ? (
              <div style={{ padding: 16, background: 'var(--bg-secondary, #F3F4F6)', borderRadius: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
                Шаблонов нет — создайте в разделе «Шаблоны» или переключитесь на «Вручную»
              </div>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label">Шаблон</label>
                  <select className="form-input" value={templateId} onChange={e => setTemplateId(e.target.value)}>
                    {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                {selectedTpl && (
                  <div style={{ background: 'var(--bg-secondary, #F3F4F6)', borderRadius: 8, padding: 14, fontSize: 13 }}>
                    <div style={{ color: 'var(--text-secondary)', marginBottom: 4, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em' }}>Тема</div>
                    <div style={{ fontWeight: 500, marginBottom: 10 }}>{previewSubject}</div>
                    <div style={{ color: 'var(--text-secondary)', marginBottom: 4, fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em' }}>Тело</div>
                    <div style={{ maxHeight: 140, overflow: 'auto', lineHeight: 1.5, color: 'var(--text-primary)' }}
                      dangerouslySetInnerHTML={{ __html: interpolatePreview(selectedTpl.bodyHtml, lead) }} />
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Manual mode */}
        {mode === 'manual' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="form-group">
              <label className="form-label">Тема письма</label>
              <input className="form-input" placeholder="Тема..." value={subject} onChange={e => setSubject(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">
                Текст письма
                <span style={{ marginLeft: 6, fontSize: 11, fontWeight: 400, color: 'var(--text-secondary)' }}>HTML или plain text · переменные: {'{firstName}'}, {'{company}'}</span>
              </label>
              <textarea
                className="form-input"
                style={{ minHeight: 160, fontFamily: 'monospace', fontSize: 13, resize: 'vertical' }}
                placeholder="<p>Добрый день, {firstName}!</p>"
                value={bodyHtml}
                onChange={e => setBodyHtml(e.target.value)}
              />
            </div>
          </div>
        )}

        {error && <div style={{ fontSize: 13, color: '#DC2626', background: '#FEF2F2', borderRadius: 6, padding: '8px 12px' }}>{error}</div>}

        {/* Footer */}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', borderTop: '1px solid var(--border)', paddingTop: 16 }}>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Отмена</button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleSend}
            disabled={sending || (mode === 'template' && !templateId) || (mode === 'manual' && (!subject.trim() || !bodyHtml.trim()))}
          >
            {sending ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Отправка…</> : 'Отправить'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Inline tag dropdown for a single lead row
function TagDropdown({ lead, allTags, onAdd, onRemove, onClose }) {
  const ref = useRef(null);
  const assigned = new Set(lead.tags.map(lt => lt.tag.id));

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div ref={ref} style={{
      position: 'absolute', zIndex: 100, background: 'var(--bg-primary, #fff)',
      border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,.12)',
      minWidth: 160, padding: 6, marginTop: 2,
    }}>
      {allTags.length === 0 && <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 8px' }}>Нет тегов</div>}
      {allTags.map(t => (
        <button key={t.id} onClick={() => assigned.has(t.id) ? onRemove(t.id) : onAdd(t.id)}
          style={{
            display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none',
            border: 'none', cursor: 'pointer', padding: '5px 8px', borderRadius: 4, fontSize: 13,
            textAlign: 'left',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-secondary, #F3F4F6)'}
          onMouseLeave={e => e.currentTarget.style.background = 'none'}
        >
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: t.color, flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{t.name}</span>
          {assigned.has(t.id) && <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>✓</span>}
        </button>
      ))}
    </div>
  );
}

export default function LeadsPage() {
  const [tab, setTab] = useState('leads');
  const [leads, setLeads] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createdDaysAgo, setCreatedDaysAgo] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [selectingAll, setSelectingAll] = useState(false);
  const headerCheckboxRef = useRef(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [allTags, setAllTags] = useState([]);
  const [segments, setSegments] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [sendEmailLead, setSendEmailLead] = useState(null);
  const [tagDropdownLeadId, setTagDropdownLeadId] = useState(null);
  const [bulkSegmentOpen, setBulkSegmentOpen] = useState(false);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);
  const [bulkTagMode, setBulkTagMode] = useState('add'); // 'add' | 'remove'
  const bulkSegRef = useRef(null);
  const bulkTagRef = useRef(null);
  const limit = 50;

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (createdDaysAgo) params.createdDaysAgo = createdDaysAgo;
      const data = await api.getLeads(params);
      setLeads(data.leads);
      setTotal(data.total);
    } catch (err) { console.error(err); } finally { setLoading(false); }
  }, [page, search, statusFilter, createdDaysAgo]);

  const loadMeta = useCallback(async () => {
    const [tgs, segs, tpls] = await Promise.all([api.getTags(), api.getSegments(), api.getTemplates()]);
    setAllTags(tgs);
    setSegments(segs);
    setTemplates(tpls);
  }, []);

  useEffect(() => { if (tab === 'leads') loadLeads(); }, [tab, loadLeads]);
  useEffect(() => { loadMeta(); }, [loadMeta]);

  // Close bulk dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (bulkSegRef.current && !bulkSegRef.current.contains(e.target)) setBulkSegmentOpen(false);
      if (bulkTagRef.current && !bulkTagRef.current.contains(e.target)) setBulkTagOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const result = await api.syncSheets();
      setSyncResult(result);
      loadLeads();
    } catch (err) { setSyncResult({ error: err.message }); } finally { setSyncing(false); }
  };

  const toggleSelect = (id) =>
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  useEffect(() => {
    if (headerCheckboxRef.current)
      headerCheckboxRef.current.indeterminate = selected.size > 0 && selected.size < total;
  }, [selected.size, total]);

  const selectAll = async () => {
    if (selected.size === total) { setSelected(new Set()); return; }
    setSelectingAll(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (createdDaysAgo) params.createdDaysAgo = createdDaysAgo;
      const { ids } = await api.getAllLeadIds(params);
      setSelected(new Set(ids));
    } catch (err) { console.error(err); } finally { setSelectingAll(false); }
  };

  // Inline tag operations on a single lead
  const handleAddLeadTag = async (leadId, tagId) => {
    await api.addLeadTag(leadId, tagId);
    setLeads(ls => ls.map(l => {
      if (l.id !== leadId) return l;
      const tag = allTags.find(t => t.id === tagId);
      if (!tag || l.tags.some(lt => lt.tag.id === tagId)) return l;
      return { ...l, tags: [...l.tags, { tag }] };
    }));
  };

  const handleRemoveLeadTag = async (leadId, tagId) => {
    await api.removeLeadTag(leadId, tagId);
    setLeads(ls => ls.map(l => l.id !== leadId ? l : { ...l, tags: l.tags.filter(lt => lt.tag.id !== tagId) }));
  };

  // Bulk: add selected leads to segment
  const handleBulkAddToSegment = async (segmentId) => {
    setBulkSegmentOpen(false);
    await api.addSegmentLeads(segmentId, [...selected]);
  };

  // Bulk tag add/remove
  const handleBulkTag = async (tagId, mode) => {
    setBulkTagOpen(false);
    if (mode === 'add') {
      await api.bulkTag({ leadIds: [...selected], tagId });
    } else {
      await api.bulkUntag({ leadIds: [...selected], tagId });
    }
    loadLeads();
  };

  const totalPages = Math.ceil(total / limit);

  const DropdownMenu = ({ children, style }) => (
    <div style={{
      position: 'absolute', zIndex: 100, background: 'var(--bg-primary, #fff)',
      border: '1px solid var(--border)', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,.12)',
      minWidth: 180, padding: 6, marginTop: 2, ...style,
    }}>{children}</div>
  );

  const DropdownItem = ({ onClick, children, color }) => (
    <button onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 8, width: '100%', background: 'none',
      border: 'none', cursor: 'pointer', padding: '5px 10px', borderRadius: 4, fontSize: 13,
      textAlign: 'left', color: color || 'inherit',
    }}
      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-secondary, #F3F4F6)'}
      onMouseLeave={e => e.currentTarget.style.background = 'none'}
    >{children}</button>
  );

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <h1 className="page-title" style={{ margin: 0 }}>
            {tab === 'leads'
              ? <>Лиды <span style={{ fontSize: 14, fontWeight: 400, color: 'var(--text-secondary)' }}>{total}</span></>
              : 'Сегменты'}
          </h1>
          <div style={{ display: 'flex', gap: 2, background: 'var(--bg-secondary, #F3F4F6)', borderRadius: 8, padding: 3 }}>
            {['leads', 'segments'].map(t => (
              <button key={t} className="btn btn-ghost btn-sm" onClick={() => setTab(t)} style={{
                borderRadius: 6, padding: '4px 14px', fontSize: 13,
                background: tab === t ? 'var(--bg-primary, #fff)' : 'transparent',
                fontWeight: tab === t ? 500 : 400,
                boxShadow: tab === t ? '0 1px 3px rgba(0,0,0,.08)' : 'none',
              }}>
                {t === 'leads' ? 'Лиды' : 'Сегменты'}
              </button>
            ))}
          </div>
        </div>
        {tab === 'leads' && (
          <div style={{ display: 'flex', gap: 8 }}>
            {syncResult && !syncResult.error && (
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', alignSelf: 'center' }}>
                +{syncResult.created} добавлено, {syncResult.updated} обновлено
              </span>
            )}
            {syncResult?.error && <span style={{ fontSize: 12, color: '#DC2626', alignSelf: 'center' }}>{syncResult.error}</span>}
            <button className="btn btn-outline btn-sm" onClick={handleSync} disabled={syncing}>
              {syncing ? <span className="spinner" style={{ width: 14, height: 14 }} /> : (
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M14 8A6 6 0 0 1 2.1 10.5M2 8a6 6 0 0 1 11.9-2.5M14 12v-4M2 4v4"/>
                </svg>
              )}
              Синхронизировать
            </button>
          </div>
        )}
      </div>

      {sendEmailLead && (
        <SendEmailModal
          lead={sendEmailLead}
          templates={templates}
          onClose={() => setSendEmailLead(null)}
          onSent={loadLeads}
        />
      )}

      {tab === 'segments' ? <SegmentsTab /> : (
        <div className="page-body">
          {/* Filters row */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <input className="form-input" style={{ width: 260 }} placeholder="Поиск по имени, email, компании..."
              value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            <select className="form-input" style={{ width: 160 }} value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">Все статусы</option>
              {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select className="form-input" style={{ width: 160 }} value={createdDaysAgo}
              onChange={e => { setCreatedDaysAgo(e.target.value); setPage(1); }}>
              <option value="">Добавлен: любой</option>
              <option value="1">Сегодня</option>
              <option value="3">За 3 дня</option>
              <option value="7">За неделю</option>
              <option value="30">За месяц</option>
            </select>

            {selected.size > 0 && (
              <div style={{ display: 'flex', gap: 8, marginLeft: 'auto', alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{selected.size} из {total} выбрано</span>

                {/* В сегмент */}
                <div style={{ position: 'relative' }} ref={bulkSegRef}>
                  <button className="btn btn-outline btn-sm" onClick={() => { setBulkSegmentOpen(v => !v); setBulkTagOpen(false); }}>
                    В сегмент ▾
                  </button>
                  {bulkSegmentOpen && (
                    <DropdownMenu>
                      {segments.length === 0 && <div style={{ padding: '4px 10px', fontSize: 12, color: 'var(--text-secondary)' }}>Нет сегментов</div>}
                      {segments.map(s => (
                        <DropdownItem key={s.id} onClick={() => handleBulkAddToSegment(s.id)}>{s.name}</DropdownItem>
                      ))}
                    </DropdownMenu>
                  )}
                </div>

                {/* Теги */}
                <div style={{ position: 'relative' }} ref={bulkTagRef}>
                  <button className="btn btn-outline btn-sm" onClick={() => { setBulkTagOpen(v => !v); setBulkSegmentOpen(false); }}>
                    Теги ▾
                  </button>
                  {bulkTagOpen && (
                    <DropdownMenu>
                      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', marginBottom: 4, paddingBottom: 4 }}>
                        {['add', 'remove'].map(m => (
                          <button key={m} onClick={() => setBulkTagMode(m)} style={{
                            flex: 1, padding: '3px 0', fontSize: 12, border: 'none', cursor: 'pointer', borderRadius: 4,
                            background: bulkTagMode === m ? 'var(--bg-secondary, #F3F4F6)' : 'none',
                            fontWeight: bulkTagMode === m ? 500 : 400,
                          }}>
                            {m === 'add' ? 'Добавить' : 'Удалить'}
                          </button>
                        ))}
                      </div>
                      {allTags.length === 0 && <div style={{ padding: '4px 10px', fontSize: 12, color: 'var(--text-secondary)' }}>Нет тегов</div>}
                      {allTags.map(t => (
                        <DropdownItem key={t.id} onClick={() => handleBulkTag(t.id, bulkTagMode)}>
                          <span style={{ width: 10, height: 10, borderRadius: '50%', background: t.color, display: 'inline-block' }} />
                          {t.name}
                        </DropdownItem>
                      ))}
                    </DropdownMenu>
                  )}
                </div>

                <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>Снять</button>
              </div>
            )}
          </div>

          {/* Table */}
          <div className="table-wrap">
            {loading ? (
              <div style={{ padding: 40, textAlign: 'center' }}><span className="spinner" style={{ margin: '0 auto' }} /></div>
            ) : leads.length === 0 ? (
              <div className="empty-state">
                <h3>Лиды не найдены</h3>
                <p>Синхронизируйте Google Sheets или добавьте лидов вручную</p>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 40 }}>
                      <input type="checkbox" ref={headerCheckboxRef}
                        checked={selected.size > 0 && selected.size === total}
                        onChange={selectAll} disabled={selectingAll} />
                    </th>
                    <th>Контакт</th>
                    <th>Компания</th>
                    <th>Статус</th>
                    <th>Теги</th>
                    <th>Писем</th>
                    <th>Добавлен</th>
                    <th style={{ width: 40 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map(lead => (
                    <tr key={lead.id} className={selected.has(lead.id) ? 'selected' : ''}>
                      <td>
                        <input type="checkbox" checked={selected.has(lead.id)} onChange={() => toggleSelect(lead.id)} />
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>
                          {[lead.firstName, lead.lastName].filter(Boolean).join(' ') || '—'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{lead.email}</div>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{lead.company || '—'}</td>
                      <td><StatusBadge status={lead.status} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', position: 'relative' }}>
                          {lead.tags.map(({ tag }) => (
                            <span key={tag.id} className="tag-chip"
                              style={{ borderColor: tag.color, color: tag.color, display: 'flex', alignItems: 'center', gap: 3 }}>
                              {tag.name}
                              <button onClick={() => handleRemoveLeadTag(lead.id, tag.id)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, lineHeight: 1,
                                  color: tag.color, fontSize: 12, opacity: 0.7 }}>×</button>
                            </span>
                          ))}
                          <button
                            onClick={() => setTagDropdownLeadId(id => id === lead.id ? null : lead.id)}
                            style={{ background: 'none', border: '1px dashed var(--border)', borderRadius: 4,
                              cursor: 'pointer', fontSize: 12, padding: '1px 5px', color: 'var(--text-secondary)',
                              lineHeight: 1.4 }}>+</button>
                          {tagDropdownLeadId === lead.id && (
                            <TagDropdown lead={lead} allTags={allTags}
                              onAdd={tagId => handleAddLeadTag(lead.id, tagId)}
                              onRemove={tagId => handleRemoveLeadTag(lead.id, tagId)}
                              onClose={() => setTagDropdownLeadId(null)} />
                          )}
                        </div>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{lead._count.emailsSent}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                        {new Date(lead.createdAt).toLocaleDateString('ru-RU')}
                      </td>
                      <td>
                        <button
                          title="Отправить письмо"
                          onClick={() => setSendEmailLead(lead)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--text-secondary)', opacity: .7 }}
                          onMouseEnter={e => e.currentTarget.style.opacity = 1}
                          onMouseLeave={e => e.currentTarget.style.opacity = .7}
                        >
                          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <rect x="1" y="3" width="14" height="10" rx="1.5"/>
                            <path d="M1 4l7 5 7-5"/>
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>←</button>
              <span style={{ fontSize: 13, alignSelf: 'center', color: 'var(--text-secondary)' }}>{page} / {totalPages}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>→</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
