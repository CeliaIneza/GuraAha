import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { newsApi } from '../api/news';
import { notificationsApi } from '../api/notifications';
import { initialNews } from '../data/translations';
import { mediaUrl } from '../utils/listing';
import {
  isValidInternationalPhone,
  isValidStrictEmail,
  normalizeInternationalPhone,
} from '../utils/validators';
import { Bell, CheckCheck, Newspaper, Sparkles } from 'lucide-react';

const DISTRICTS = ['Gasabo', 'Kicukiro', 'Nyarugenge', 'Bugesera', 'Musanze', 'Rubavu', 'Huye'];
const TOPICS = ['All', 'Land & plots', 'Construction', 'Policy & law', 'Auctions'];

export const NewsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang, t } = useApp();
  const { user } = useAuth();

  const [activeSection, setActiveSection] = useState('all'); // 'all' | 'notifications' | 'articles'
  const [articles, setArticles] = useState(initialNews);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedTopic, setSelectedTopic] = useState('All');
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [alertName, setAlertName] = useState('');
  const [alertPhone, setAlertPhone] = useState('');
  const [alertEmail, setAlertEmail] = useState('');
  // TODO (future): Uncomment when WhatsApp channel option is re-enabled
  // const [alertChannel, setAlertChannel] = useState('email');
  const [alertDistricts, setAlertDistricts] = useState(['Gasabo', 'Bugesera']);
  const [submittingAlert, setSubmittingAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [alertError, setAlertError] = useState('');

  useEffect(() => {
    newsApi
      .getAll()
      .then((res) => {
        setArticles(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => setArticles([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadNotifications = async () => {
      try {
        const requests = [notificationsApi.getPublic(25).catch(() => ({ data: [] }))];
        if (user) {
          requests.push(notificationsApi.getMine({ limit: 30 }).catch(() => ({ data: [] })));
        }
        const [pubRes, mineRes] = await Promise.all(requests);
        if (cancelled) return;

        const mineList = Array.isArray(mineRes?.data) ? mineRes.data : [];
        const pubList = Array.isArray(pubRes?.data) ? pubRes.data : [];
        const seen = new Set();
        const combined = [...mineList, ...pubList].filter((item) => {
          if (!item?.id || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });
        combined.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        setNotifications(combined);
        setUnreadCount(
          mineRes?.unreadCount ??
            mineList.filter((n) => !n.is_read).length
        );
      } catch {
        if (!cancelled) setNotifications([]);
      }
    };
    loadNotifications();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!id) {
      setSelectedArticle(null);
      return;
    }
    const found = articles.find((a) => String(a.id) === String(id));
    if (found) {
      setSelectedArticle(found);
    } else {
      newsApi
        .getById(id)
        .then((res) => {
          if (res?.data) setSelectedArticle(res.data);
        })
        .catch(() => {});
    }
  }, [id, articles]);

  const toggleDistrict = (dist) => {
    setAlertDistricts((prev) =>
      prev.includes(dist) ? prev.filter((d) => d !== dist) : [...prev, dist]
    );
  };

  const handleSubscribeAlert = async (e) => {
    e.preventDefault();
    setAlertError('');
    setAlertMessage('');

    const name = alertName.trim();
    const rawPhone = alertPhone.trim();
    const rawEmail = alertEmail.trim().toLowerCase();

    if (!name || name.length < 2) {
      setAlertError('Please enter your name.');
      return;
    }

    // TODO (future): Uncomment WhatsApp-only channel branch when WhatsApp alerts are enabled
    // if (alertChannel === 'whatsapp') { ... }
    if (!rawEmail) {
      setAlertError('Please enter your email address.');
      return;
    }
    if (!isValidStrictEmail(rawEmail)) {
      setAlertError('Enter a valid email address with a domain (e.g. you@example.com).');
      return;
    }
    if (rawPhone && !isValidInternationalPhone(rawPhone)) {
      setAlertError('Enter a valid international phone number or leave phone blank.');
      return;
    }

    const normalizedPhone = rawPhone ? normalizeInternationalPhone(rawPhone) : undefined;
    setSubmittingAlert(true);
    try {
      await newsApi.subscribeAlerts({
        name,
        phone: normalizedPhone,
        email: rawEmail,
        channel: 'EMAIL',
        topics: ['Land & plots', 'Auctions', 'Market updates', 'VIP deals'],
        districts: alertDistricts.length > 0 ? alertDistricts : ['All of Rwanda'],
      });
      setAlertMessage(
        `✅ Subscribed! ${name}, you will receive Guraaha Email & In-App alerts for: ${
          alertDistricts.join(', ') || 'All Rwanda'
        }.`
      );
      setAlertName('');
      setAlertPhone('');
      setAlertEmail('');
    } catch (err) {
      setAlertError(
        err?.message || 'Could not save your alert subscription. Please verify your details and try again.'
      );
    } finally {
      setSubmittingAlert(false);
    }
  };

  const handleMarkAllRead = () => {
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (user) {
      notificationsApi.markAllRead().catch(() => {});
    }
  };

  const handleNotificationClick = (notif) => {
    if (user && notif.user_id && !notif.is_read) {
      notificationsApi.markRead(notif.id).catch(() => {});
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    if ((notif.action_type === 'VIP_DEAL' || notif.action_type === 'LISTING') && notif.action_id) {
      navigate(`/listing/${notif.action_id}`);
    } else if ((notif.action_type === 'NEWS' || notif.action_type === 'ARTICLE') && notif.action_id) {
      navigate(`/updates/${notif.action_id}`);
    }
  };

  const formatDate = (article) => {
    if (article.date) return article.date;
    const raw = article.published_at || article.created_at;
    if (!raw) return '';
    try {
      return new Date(raw).toLocaleDateString('en-RW', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return String(raw);
    }
  };

  const getTitle = (a) =>
    (lang === 'rw' && a.title_rw) ||
    (lang === 'fr' && a.title_fr) ||
    a.title_en ||
    a.title;

  const getBody = (a) =>
    (lang === 'rw' && a.body_rw) ||
    (lang === 'fr' && a.body_fr) ||
    a.body_en ||
    a.body ||
    a.summary ||
    '';

  const getCover = (a) =>
    mediaUrl(a?.image_url || a?.cover_image) ||
    'https://images.unsplash.com/photo-1560518883-ce09059eeffa?q=60&auto=format&fit=crop&w=1200';

  const visibleArticles = useMemo(
    () =>
      selectedTopic === 'All'
        ? articles
        : articles.filter(
            (a) =>
              String(a.topic || a.tag || a.category || '').toLowerCase() ===
              selectedTopic.toLowerCase()
          ),
    [articles, selectedTopic]
  );

  // Single Article Reader View (/updates/:id or /news/:id)
  if (id && selectedArticle) {
    const paragraphs = String(getBody(selectedArticle))
      .split('\n\n')
      .filter(Boolean);
    const topicLabel =
      selectedArticle.topic || selectedArticle.tag || selectedArticle.category || 'Policy & law';

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 min-h-screen">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#E7F2EA] text-[#054E1E] text-xs font-bold">
            {topicLabel}
          </span>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-brand-ink mt-3 leading-tight">
            {getTitle(selectedArticle)}
          </h1>

          <div className="text-xs sm:text-sm text-brand-ink-soft mt-2.5">
            {formatDate(selectedArticle)} · {selectedArticle.read_time || '4 min'} {t('read_suffix') || 'read'} · Guraaha Insights team
          </div>

          {/* Full Cover Photo */}
          <div className="mt-6 rounded-[18px] overflow-hidden border border-brand-line shadow-sm bg-brand-bg-soft">
            <img
              src={getCover(selectedArticle)}
              alt={getTitle(selectedArticle)}
              className="w-full h-64 sm:h-96 object-cover block"
            />
          </div>

          {/* Lead Summary */}
          {selectedArticle.summary && (
            <p className="text-base sm:text-lg text-brand-ink mt-6 leading-relaxed font-medium">
              {selectedArticle.summary}
            </p>
          )}

          {/* Body paragraphs & subheadings */}
          <div className="mt-5 space-y-4 text-[15.5px] leading-relaxed text-brand-ink">
            {paragraphs.map((p, idx) => {
              if (p.startsWith('## ')) {
                const lines = p.split('\n');
                const heading = lines[0].replace(/^##\s+/, '');
                const rest = lines.slice(1).join('\n');
                return (
                  <div key={idx} className="pt-2">
                    <h3 className="text-lg font-extrabold text-brand-ink mb-1.5">{heading}</h3>
                    {rest && <p>{rest}</p>}
                  </div>
                );
              }
              return <p key={idx}>{p}</p>;
            })}
          </div>

          <div className="mt-8 p-4 rounded-[12px] bg-[#E7F2EA]/70 border-l-4 border-[#054E1E] text-xs sm:text-sm text-brand-ink-soft leading-relaxed">
            Articles are written by the Guraaha team or pulled from partner feeds (district announcements, Rwanda Land Authority, auction calendars) and published from the admin panel in RW / EN / FR. Each update can be pushed as an Email or in-app notification to matching districts and topics.
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/updates')}
              className="px-4 py-2.5 rounded-[9px] border border-brand-line bg-white hover:bg-brand-bg-soft text-brand-ink font-semibold text-sm cursor-pointer transition-colors"
            >
              ← {t('nav_updates') || 'All Updates'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/browse')}
              className="px-5 py-2.5 rounded-[9px] bg-[#054E1E] hover:bg-[#033715] text-white font-semibold text-sm cursor-pointer transition-colors"
            >
              {t('browse_related') || 'Browse related listings'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showNotifications = activeSection === 'all' || activeSection === 'notifications';
  const showArticles = activeSection === 'all' || activeSection === 'articles';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 min-h-screen space-y-10">
      {/* Header + Unified Updates Navigation Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-line pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E7F2EA] text-[#054E1E] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#CF9A3F]" />
            <span>{t('nav_updates') || 'Updates'}</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-brand-ink mt-2">
            {t('news_page_title')}
          </h2>
          <p className="text-brand-ink-soft text-sm sm:text-base mt-1">
            {t('news_page_sub')}
          </p>
        </div>

        {/* All / Notifications / Articles Filter Tabs */}
        <div className="inline-flex flex-wrap bg-white border border-brand-line rounded-[12px] p-1 gap-1 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveSection('all')}
            className={`px-3.5 py-2 rounded-[9px] text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              activeSection === 'all'
                ? 'bg-[#054E1E] text-white'
                : 'text-brand-ink-soft hover:text-brand-ink'
            }`}
          >
            {t('updates_tab_all') || 'All Updates'}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('notifications')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              activeSection === 'notifications'
                ? 'bg-[#054E1E] text-white'
                : 'text-brand-ink-soft hover:text-brand-ink'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{t('updates_tab_notifications') || 'Notifications'}</span>
            {(unreadCount > 0 || notifications.length > 0) && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  activeSection === 'notifications'
                    ? 'bg-[#CF9A3F] text-[#033715]'
                    : 'bg-[#CF9A3F]/25 text-[#8c631c]'
                }`}
              >
                {unreadCount > 0 ? unreadCount : notifications.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('articles')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              activeSection === 'articles'
                ? 'bg-[#054E1E] text-white'
                : 'text-brand-ink-soft hover:text-brand-ink'
            }`}
          >
            <Newspaper className="w-3.5 h-3.5" />
            <span>{t('updates_tab_news') || 'Articles & News'}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Notifications & Platform Alerts */}
      {showNotifications && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg sm:text-xl font-bold text-brand-ink flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#054E1E]" />
              <span>{t('updates_tab_notifications') || 'Notifications'}</span>
            </h3>
            {user && unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#054E1E]/30 text-xs font-bold text-[#054E1E] hover:bg-[#E7F2EA] cursor-pointer transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{t('notif_mark_read') || 'Mark all read'}</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white border border-brand-line rounded-[14px] p-6 text-center text-sm text-brand-ink-soft">
              {t('notif_empty') || 'No notifications yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {notifications.slice(0, activeSection === 'notifications' ? 30 : 4).map((n) => {
                const isUnread = Boolean(user && n.user_id && !n.is_read);
                const clickable = Boolean(n.action_type && n.action_id);
                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`rounded-[12px] border p-4 transition-all flex items-start gap-3 ${
                      isUnread
                        ? 'bg-[#F4F9F5] border-[#054E1E]/40 shadow-2xs'
                        : 'bg-white border-brand-line'
                    } ${clickable ? 'cursor-pointer hover:border-[#054E1E]' : ''}`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[#CF9A3F]/20 text-[#8c631c] flex items-center justify-center shrink-0 text-sm font-bold">
                      {n.icon || '🔔'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-sm text-brand-ink leading-snug">
                          {n.title}
                        </h4>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#054E1E] shrink-0 mt-1.5" />
                        )}
                      </div>
                      {n.summary && (
                        <p className="text-xs text-brand-ink-soft mt-1 leading-relaxed">
                          {n.summary}
                        </p>
                      )}
                      {n.created_at && (
                        <div className="text-[11px] text-brand-ink-soft/75 mt-1.5">
                          {formatDate(n)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section 2: Articles & Market News */}
      {showArticles && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg sm:text-xl font-bold text-brand-ink flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-[#054E1E]" />
              <span>{t('updates_tab_news') || 'Articles & News'}</span>
            </h3>

            {/* Topic filter pills */}
            <div className="flex flex-wrap gap-1.5">
              {TOPICS.map((top) => (
                <button
                  key={top}
                  type="button"
                  onClick={() => setSelectedTopic(top)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    selectedTopic === top
                      ? 'bg-[#054E1E] text-white'
                      : 'bg-white border border-brand-line text-brand-ink-soft hover:text-brand-ink'
                  }`}
                >
                  {top === 'All' ? t('all_topics') || 'All' : top}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleArticles.map((article) => (
              <div
                key={article.id}
                onClick={() => navigate(`/updates/${article.id}`)}
                className="bg-white border border-brand-line rounded-[14px] overflow-hidden cursor-pointer hover:border-[#054E1E] hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div
                    className="h-48 w-full bg-cover bg-center relative bg-brand-bg-soft"
                    style={{ backgroundImage: `url('${getCover(article)}')` }}
                  >
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-[#054E1E] text-xs font-bold shadow-xs">
                      {article.topic || article.tag || article.category || 'Market'}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-brand-ink-soft mb-1.5">
                      {formatDate(article)} · {article.read_time || '3 min'}{' '}
                      {t('read_suffix') || 'read'}
                    </div>
                    <h3 className="font-bold text-base sm:text-lg text-brand-ink leading-snug group-hover:text-[#054E1E] transition-colors">
                      {getTitle(article)}
                    </h3>
                    <p className="text-xs sm:text-sm text-brand-ink-soft mt-2 line-clamp-3 leading-relaxed">
                      {article.summary}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-4 text-xs font-bold text-[#054E1E]">
                  {t('news_read_full')} →
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Free Real-Estate Alert Subscription Box */}
      <div className="bg-gradient-to-br from-[#E7F2EA] to-white border border-[#054E1E]/20 rounded-[16px] p-6 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#054E1E] text-[#f3dfa2] text-xs font-bold">
              🔔 {t('news_alert_badge')}
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-brand-ink mt-2">
              {t('alerts_title') || '🔔 Get alerts for what matters to you'}
            </h3>
            <p className="text-xs sm:text-sm text-brand-ink-soft mt-1.5 leading-relaxed">
              Choose your districts and receive instant <strong>Email</strong> and in-app alerts when a matching article, new listing, price drop or auction (Cyamunara) is published.
            </p>
          </div>

          <form onSubmit={handleSubscribeAlert} noValidate className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  {t('news_your_name')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={alertName}
                  onChange={(e) => {
                    setAlertName(e.target.value);
                    setAlertError('');
                  }}
                  placeholder="e.g. Alice Uwera"
                  className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={alertPhone}
                  onChange={(e) => {
                    setAlertPhone(e.target.value);
                    setAlertError('');
                  }}
                  placeholder="+250 788... / +1 415..."
                  className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={alertEmail}
                  onChange={(e) => {
                    setAlertEmail(e.target.value);
                    setAlertError('');
                  }}
                  placeholder="you@email.com"
                  className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1.5">
                  {t('news_districts_care')}
                </label>
                <div className="flex flex-wrap gap-3 text-xs font-medium text-brand-ink">
                  {DISTRICTS.map((dist) => (
                    <label key={dist} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={alertDistricts.includes(dist)}
                        onChange={() => toggleDistrict(dist)}
                        className="accent-[#054E1E]"
                      />
                      <span>{dist}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1.5">
                  Channel
                </label>
                <div className="flex items-center gap-3 text-xs font-semibold text-brand-ink">
                  {/* TODO (future): Uncomment WhatsApp radio when WhatsApp alerts are implemented
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="alertChannel"
                      checked={alertChannel === 'whatsapp'}
                      onChange={() => {
                        setAlertChannel('whatsapp');
                        setAlertError('');
                      }}
                      className="accent-[#054E1E]"
                    />
                    <span>WhatsApp</span>
                  </label>
                  */}
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#054E1E]/30 text-[#054E1E]">
                    Email &amp; In-App
                  </span>
                </div>
              </div>
            </div>

            {alertError && (
              <div className="p-2.5 rounded-[9px] bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {alertError}
              </div>
            )}

            {alertMessage && (
              <div className="p-2.5 rounded-[9px] bg-white border border-[#054E1E]/35 text-xs font-semibold text-[#054E1E]">
                {alertMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAlert}
              className="w-full h-10 rounded-[9px] bg-[#054E1E] hover:bg-[#033715] text-white font-semibold text-sm cursor-pointer transition-colors disabled:opacity-60"
            >
              {submittingAlert ? 'Saving subscription…' : `🔔 ${t('news_subscribe_btn')}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
