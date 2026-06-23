const BASE = '/api';

function getToken() {
  return localStorage.getItem('accessToken');
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401) {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      const r = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (r.ok) {
        const data = await r.json();
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('refreshToken', data.refreshToken);
        return request(path, options);
      }
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    window.location.href = '/login';
    return;
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }

  return res.json();
}

export const api = {
  // Auth
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  me: () => request('/auth/me'),

  // Leads
  getLeads: (params) => request(`/leads?${new URLSearchParams(params)}`),
  getAllLeadIds: (params) => request(`/leads?${new URLSearchParams({ ...params, all: true })}`),
  getLead: (id) => request(`/leads/${id}`),
  createLead: (data) => request('/leads', { method: 'POST', body: data }),
  updateLead: (id, data) => request(`/leads/${id}`, { method: 'PATCH', body: data }),
  deleteLead: (id) => request(`/leads/${id}`, { method: 'DELETE' }),
  bulkTag: (data) => request('/leads/bulk/tag', { method: 'POST', body: data }),
  bulkDelete: (data) => request('/leads/bulk/delete', { method: 'POST', body: data }),

  // Tags
  getTags: () => request('/tags'),
  createTag: (data) => request('/tags', { method: 'POST', body: data }),
  updateTag: (id, data) => request(`/tags/${id}`, { method: 'PATCH', body: data }),
  deleteTag: (id) => request(`/tags/${id}`, { method: 'DELETE' }),
  sendEmailToLead: (id, data) => request(`/leads/${id}/send-email`, { method: 'POST', body: data }),
  addLeadTag: (leadId, tagId) => request(`/leads/${leadId}/tags`, { method: 'POST', body: { tagId } }),
  removeLeadTag: (leadId, tagId) => request(`/leads/${leadId}/tags/${tagId}`, { method: 'DELETE' }),
  bulkUntag: (data) => request('/leads/bulk/untag', { method: 'POST', body: data }),

  // Segments
  getSegments: () => request('/segments'),
  createSegment: (data) => request('/segments', { method: 'POST', body: data }),
  updateSegment: (id, data) => request(`/segments/${id}`, { method: 'PATCH', body: data }),
  deleteSegment: (id) => request(`/segments/${id}`, { method: 'DELETE' }),
  getSegmentCount: (id) => request(`/segments/${id}/count`),
  addSegmentLeads: (id, leadIds) => request(`/segments/${id}/leads`, { method: 'POST', body: { leadIds } }),
  removeSegmentLead: (segmentId, leadId) => request(`/segments/${segmentId}/leads/${leadId}`, { method: 'DELETE' }),

  // Templates
  getTemplates: () => request('/templates'),
  getTemplate: (id) => request(`/templates/${id}`),
  createTemplate: (data) => request('/templates', { method: 'POST', body: data }),
  updateTemplate: (id, data) => request(`/templates/${id}`, { method: 'PATCH', body: data }),
  deleteTemplate: (id) => request(`/templates/${id}`, { method: 'DELETE' }),

  // Campaigns
  getCampaigns: () => request('/campaigns'),
  getCampaign: (id) => request(`/campaigns/${id}`),
  createCampaign: (data) => request('/campaigns', { method: 'POST', body: data }),
  updateCampaign: (id, data) => request(`/campaigns/${id}`, { method: 'PATCH', body: data }),
  sendCampaign: (id) => request(`/campaigns/${id}/send`, { method: 'POST' }),
  getCampaignStats: (id) => request(`/campaigns/${id}/stats`),

  // Settings
  getSettings: () => request('/settings'),
  updateSettings: (data) => request('/settings', { method: 'PATCH', body: data }),
  testSmtp: (data) => request('/settings/test-smtp', { method: 'POST', body: data }),

  // Sync
  syncSheets: () => request('/sync', { method: 'POST' }),

  // Analytics
  getOverview: () => request('/analytics/overview'),
  getCampaignStats2: () => request('/analytics/campaigns'),
};
