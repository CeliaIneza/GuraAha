import { api, uploadFormWithProgress } from './client';

function toQuery(params) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const listingsApi = {
  listApproved: (params) => api(`/listings${toQuery({ pageSize: 50, ...params })}`),
  getById: (id) => api(`/listings/${id}`),
  getPhotos: (id) => api(`/listings/${id}/photos`),
  getMine: () => api('/listings/me/mine', { auth: true }),
  create: (payload) => api('/listings', { method: 'POST', body: payload, auth: true }),
  addPhoto: (id, file, sortOrder = 0, options = {}) => {
    const form = new FormData();
    form.append('photo', file);
    form.append('sortOrder', String(sortOrder));
    return uploadFormWithProgress(`/listings/${id}/photos`, form, {
      onProgress: options.onProgress,
      timeoutMs: 120000,
    });
  },
  uploadVideo: (id, file, options = {}) => {
    const form = new FormData();
    form.append('video', file);
    return uploadFormWithProgress(`/listings/${id}/video`, form, {
      onProgress: options.onProgress,
      timeoutMs: 300000,
    });
  },
  removeVideo: (id) =>
    api(`/listings/${id}/video`, { method: 'DELETE', auth: true }),
  getPending: () => api('/listings/admin/pending', { auth: true }),
  getPendingVip: () => api('/listings/admin/pending-vip', { auth: true }),
  approve: (id) => api(`/listings/${id}/approve`, { method: 'PATCH', auth: true }),
  approveVip: (id, earlyAccessDays = 7) =>
    api(`/listings/${id}/approve-vip`, { method: 'PATCH', body: { earlyAccessDays }, auth: true }),
  reject: (id, rejectionReason) =>
    api(`/listings/${id}/reject`, { method: 'PATCH', body: { rejectionReason }, auth: true }),
  update: (id, payload) =>
    api(`/listings/${id}`, { method: 'PATCH', body: payload, auth: true }),
  toggleDisabled: (id) =>
    api(`/listings/${id}/toggle-disabled`, { method: 'PATCH', auth: true }),
  toggleFeatured: (id) =>
    api(`/listings/${id}/toggle-featured`, { method: 'PATCH', auth: true }),
  delete: (id) =>
    api(`/listings/${id}`, { method: 'DELETE', auth: true }),
  removePhoto: (photoId) => api(`/listings/photos/${photoId}`, { method: 'DELETE', auth: true }),
  getVipDeals: (params = {}) => {
    const search = new URLSearchParams();
    if (params.page) search.set('page', String(params.page));
    if (params.pageSize) search.set('pageSize', String(params.pageSize));
    const qs = search.toString();
    return api(`/listings/vip-deals${qs ? `?${qs}` : ''}`);
  },
};
