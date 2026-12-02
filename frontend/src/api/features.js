import { api } from './client';

export const featuresApi = {
  getAll: (includeInactive = false) =>
    api(`/features${includeInactive ? '?includeInactive=true' : ''}`),
  create: (payload) =>
    api('/features', { method: 'POST', body: payload, auth: true }),
  update: (id, payload) =>
    api(`/features/${id}`, { method: 'PATCH', body: payload, auth: true }),
  delete: (id) =>
    api(`/features/${id}`, { method: 'DELETE', auth: true }),
};
