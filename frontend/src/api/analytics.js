import { api, safeStorage } from './client';

const VISITOR_KEY = 'guraaha_visitor_id';
const SESSION_KEY = 'guraaha_session_id';

function randomId(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getVisitorId() {
  let vid = safeStorage.getItem(VISITOR_KEY);
  if (!vid) {
    vid = randomId('v');
    safeStorage.setItem(VISITOR_KEY, vid);
  }
  return vid;
}

export function getSessionId() {
  try {
    let sid = window.sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = randomId('s');
      window.sessionStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return getVisitorId();
  }
}

export function detectClientDevice() {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export const analyticsApi = {
  track: (payload) => {
    const body = {
      visitorId: getVisitorId(),
      sessionId: getSessionId(),
      deviceType: detectClientDevice(),
      referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
      pageTitle: typeof document !== 'undefined' ? document.title || undefined : undefined,
      ...payload,
    };
    return api('/analytics/track', { method: 'POST', body }).catch(() => null);
  },
  getAdminAnalytics: (days = 30) =>
    api(`/admin/analytics?days=${encodeURIComponent(days)}`, { auth: true }),
};
