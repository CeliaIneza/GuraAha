import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { analyticsApi } from '../../api/analytics';
import { Panel, RefreshButton, LoadingState } from './AdminShared';
import {
  Activity,
  BarChart3,
  Eye,
  Monitor,
  Search,
  Smartphone,
  Tablet,
  Users,
  Wallet,
} from 'lucide-react';

function fmtDate(raw) {
  if (!raw) return ' ';
  try {
    return new Date(raw).toLocaleString('en-RW', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(raw);
  }
}

export const AnalyticsTab = ({ showToast }) => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState('ALL'); // ALL | USER | BLOCKER | ADMIN | PAYING

  const loadAnalytics = async (targetDays = days) => {
    setLoading(true);
    setFetchError('');
    try {
      const res = await analyticsApi.getAdminAnalytics(targetDays);
      setData(res?.data || null);
    } catch (err) {
      const msg = err?.message || 'Failed to load website analytics';
      setFetchError(msg);
      showToast?.(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics(days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const users = data?.users || {};
  const traffic = data?.traffic || {};
  const dailySeries = Array.isArray(data?.dailySeries) ? data.dailySeries : [];
  const topPages = Array.isArray(data?.topPages) ? data.topPages : [];
  const topListings = Array.isArray(data?.topListings) ? data.topListings : [];
  const devices = Array.isArray(data?.devices) ? data.devices : [];
  const recentActivity = Array.isArray(data?.recentActivity) ? data.recentActivity : [];
  const registeredUsers = Array.isArray(data?.registeredUsers) ? data.registeredUsers : [];

  const maxDailyViews = useMemo(
    () => Math.max(1, ...dailySeries.map((d) => Number(d.page_views || 0))),
    [dailySeries]
  );

  const totalDeviceEvents = useMemo(
    () => Math.max(1, devices.reduce((sum, d) => sum + Number(d.events || 0), 0)),
    [devices]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return registeredUsers.filter((u) => {
      if (userFilter === 'PAYING' && Number(u.paid_payments_count || 0) <= 0) return false;
      if (['USER', 'BLOCKER', 'ADMIN'].includes(userFilter) && u.role !== userFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        u.first_name,
        u.last_name,
        u.username,
        u.phone,
        u.email,
        u.role,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [registeredUsers, userSearch, userFilter]);

  return (
    <div className="space-y-6">
      {/* Header Controls & KPI Grid */}
      <Panel
        icon={BarChart3}
        title="Website Traffic & User Activity"
        subtitle={`Visitor sessions, property engagement, and registered accounts over the last ${days} days`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[9px] border border-brand-line bg-brand-bg-soft p-0.5 gap-0.5">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-2.5 py-1 rounded-[7px] text-xs font-bold cursor-pointer transition-colors ${
                    days === d
                      ? 'bg-[#054E1E] text-white'
                      : 'text-brand-ink-soft hover:text-brand-ink'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
            <RefreshButton onClick={() => loadAnalytics(days)} loading={loading} />
          </div>
        }
      >
        {fetchError && (
          <div className="mb-4 p-3.5 rounded-[10px] bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium flex items-center justify-between gap-3">
            <span>Unable to load analytics: {fetchError}</span>
            <button
              type="button"
              onClick={() => loadAnalytics(days)}
              className="px-3 py-1 rounded-[7px] bg-white border border-red-300 text-red-700 text-xs font-bold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}
        {loading && !data ? (
          <LoadingState label="Loading analytics & visitor activity…" />
        ) : (
          <div className="space-y-6">
            {/* 4 Key Analytics KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-[12px] border border-brand-line bg-gradient-to-br from-[#F4F9F5] to-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-brand-ink-soft">
                  <span>Unique Visitors ({days}d)</span>
                  <Users className="w-4 h-4 text-[#054E1E]" />
                </div>
                <div className="text-2xl font-extrabold text-[#054E1E] mt-1">
                  {Number(traffic.period_unique_visitors || 0).toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-brand-ink-soft mt-1">
                  Today: <b>{traffic.today_unique_visitors || 0}</b> · All-time:{' '}
                  <b>{traffic.total_unique_visitors || 0}</b>
                </div>
              </div>

              <div className="rounded-[12px] border border-brand-line bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-brand-ink-soft">
                  <span>Page Views ({days}d)</span>
                  <Eye className="w-4 h-4 text-[#054E1E]" />
                </div>
                <div className="text-2xl font-extrabold text-brand-ink mt-1">
                  {Number(traffic.period_page_views || 0).toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-brand-ink-soft mt-1">
                  Today: <b>{traffic.today_page_views || 0}</b> · Avg/session:{' '}
                  <b>{traffic.avg_pages_per_session || 0}</b> · Listings:{' '}
                  <b>{traffic.period_listing_views || 0}</b>
                </div>
              </div>

              <div className="rounded-[12px] border border-brand-line bg-white p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-brand-ink-soft">
                  <span>Registered Accounts</span>
                  <Activity className="w-4 h-4 text-[#CF9A3F]" />
                </div>
                <div className="text-2xl font-extrabold text-brand-ink mt-1">
                  {Number(users.total_users || 0).toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-brand-ink-soft mt-1">
                  Buyers: <b>{users.buyers_count || 0}</b> · Brokers:{' '}
                  <b>{users.blockers_count || 0}</b> · New ({days}d):{' '}
                  <b>+{users.new_users_period || 0}</b>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#CF9A3F]/50 bg-[#FFFDF6] p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#8c631c]">
                  <span>Paying Users &amp; Alerts</span>
                  <Wallet className="w-4 h-4 text-[#CF9A3F]" />
                </div>
                <div className="text-2xl font-extrabold text-[#054E1E] mt-1">
                  {Number(users.paying_users_count || 0).toLocaleString('en-US')}
                </div>
                <div className="text-[11px] text-brand-ink-soft mt-1">
                  Unlock clicks ({days}d): <b>{traffic.period_unlock_attempts || 0}</b> · Alerts:{' '}
                  <b>{users.alert_subscribers_count || 0}</b>
                </div>
              </div>
            </div>

            {/* Daily Traffic Bar Chart + Device Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 rounded-[12px] border border-brand-line bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h4 className="font-bold text-sm text-brand-ink">
                      Daily Page Views &amp; Visitors
                    </h4>
                    <p className="text-xs text-brand-ink-soft">
                      Hover over any bar to inspect views, visitors, and listing clicks for that date
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#054E1E]" /> Page views
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#CF9A3F]" /> Unique visitors
                    </span>
                  </div>
                </div>

                {dailySeries.length === 0 ? (
                  <p className="text-xs text-brand-ink-soft py-8 text-center">
                    No daily traffic recorded yet.
                  </p>
                ) : (
                  <div className="h-44 flex items-end gap-1.5 pt-4 overflow-x-auto pb-1">
                    {dailySeries.map((day) => {
                      const pvHeight = Math.max(
                        4,
                        Math.round((Number(day.page_views || 0) / maxDailyViews) * 100)
                      );
                      const visHeight = Math.max(
                        2,
                        Math.round((Number(day.visitors || 0) / maxDailyViews) * 100)
                      );
                      return (
                        <div
                          key={day.date}
                          title={`${day.label}: ${day.page_views} views, ${day.visitors} visitors, ${day.listing_views} listing views`}
                          className="flex-1 min-w-[16px] h-full flex flex-col justify-end items-center group"
                        >
                          <div className="w-full flex items-end justify-center gap-0.5 h-full">
                            <div
                              style={{ height: `${pvHeight}%` }}
                              className="w-2 sm:w-2.5 rounded-t bg-[#054E1E] group-hover:bg-[#033715] transition-all"
                            />
                            <div
                              style={{ height: `${visHeight}%` }}
                              className="w-1.5 sm:w-2 rounded-t bg-[#CF9A3F]"
                            />
                          </div>
                          <span className="text-[9px] text-brand-ink-soft mt-1.5 truncate max-w-full">
                            {day.label?.split(' ')[1] || day.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Device Breakdown & Guest vs Signed-In */}
              <div className="rounded-[12px] border border-brand-line bg-white p-4 sm:p-5 space-y-4">
                <h4 className="font-bold text-sm text-brand-ink">Devices &amp; Audience Split</h4>

                <div className="space-y-3">
                  {devices.length === 0 ? (
                    <p className="text-xs text-brand-ink-soft">No device telemetry yet.</p>
                  ) : (
                    devices.map((d) => {
                      const pct = Math.round(
                        (Number(d.events || 0) / totalDeviceEvents) * 100
                      );
                      const Icon =
                        d.device_type === 'mobile'
                          ? Smartphone
                          : d.device_type === 'tablet'
                          ? Tablet
                          : Monitor;
                      return (
                        <div key={d.device_type} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="inline-flex items-center gap-1.5 capitalize text-brand-ink">
                              <Icon className="w-3.5 h-3.5 text-[#054E1E]" />
                              {d.device_type}
                            </span>
                            <span className="text-brand-ink-soft">
                              {d.visitors} visitors · {pct}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-brand-bg-soft overflow-hidden">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-[#054E1E] to-[#CF9A3F]"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="pt-3 border-t border-brand-line text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-brand-ink-soft">Guest page views ({days}d):</span>
                    <b className="text-brand-ink">{traffic.guest_page_views || 0}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-ink-soft">Signed-in page views ({days}d):</span>
                    <b className="text-brand-ink">{traffic.member_page_views || 0}</b>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-brand-ink-soft">Active logged accounts ({days}d):</span>
                    <b className="text-[#054E1E]">{users.active_logged_users_period || 0}</b>
                  </div>
                </div>
              </div>
            </div>

            {/* Top Pages & Top Viewed Listings */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-[12px] border border-brand-line bg-white p-4 sm:p-5">
                <h4 className="font-bold text-sm text-brand-ink mb-3">
                  Most Visited Pages ({days}d)
                </h4>
                {topPages.length === 0 ? (
                  <p className="text-xs text-brand-ink-soft">No page visits logged yet.</p>
                ) : (
                  <div className="divide-y divide-brand-line/60">
                    {topPages.map((pg) => (
                      <div
                        key={pg.path}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-mono text-brand-ink truncate">{pg.path}</span>
                        <span className="shrink-0 font-bold text-[#054E1E]">
                          {pg.views} views ({pg.unique_visitors} unique)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[12px] border border-brand-line bg-white p-4 sm:p-5">
                <h4 className="font-bold text-sm text-brand-ink mb-3">
                  Top Viewed Properties ({days}d)
                </h4>
                {topListings.length === 0 ? (
                  <p className="text-xs text-brand-ink-soft">
                    No property views recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-brand-line/60">
                    {topListings.map((item) => (
                      <div
                        key={item.id}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <Link
                          to={`/listing/${item.id}`}
                          className="font-semibold text-[#054E1E] hover:underline truncate"
                        >
                          {item.title}
                        </Link>
                        <span className="shrink-0 text-brand-ink-soft">
                          <b className="text-brand-ink">{item.views}</b> views ·{' '}
                          <b>{item.unlock_count || 0}</b> unlocks
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Panel>

      {/* Registered Users & Buyers Directory */}
      <Panel
        icon={Users}
        title={`Registered Users & Customers (${filteredUsers.length})`}
        subtitle="Inspect registered buyers, verified brokers, administrators, and paying customers"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-brand-ink-soft absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name, phone, email…"
                className="h-9 pl-8 pr-3 rounded-[9px] border border-brand-line text-xs bg-white w-48 sm:w-56"
              />
            </div>
            <div className="inline-flex rounded-[9px] border border-brand-line bg-brand-bg-soft p-0.5 gap-0.5 text-xs">
              {[
                ['ALL', 'All'],
                ['USER', 'Buyers'],
                ['BLOCKER', 'Brokers'],
                ['PAYING', 'Paying'],
                ['ADMIN', 'Admins'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setUserFilter(key)}
                  className={`px-2.5 py-1 rounded-[7px] font-bold cursor-pointer ${
                    userFilter === key
                      ? 'bg-[#054E1E] text-white'
                      : 'text-brand-ink-soft hover:text-brand-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-brand-line text-brand-ink-soft uppercase tracking-wider text-[10.5px]">
                <th className="py-2.5 pr-3">Name &amp; Username</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Phone &amp; Email</th>
                <th className="py-2.5 px-3">Activity</th>
                <th className="py-2.5 px-3">Payments</th>
                <th className="py-2.5 pl-3">Last Login / Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line/60">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-brand-ink-soft">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-brand-bg-soft/50">
                    <td className="py-2.5 pr-3 font-semibold text-brand-ink">
                      <div>
                        {[u.first_name, u.last_name].filter(Boolean).join(' ') || ' '}
                      </div>
                      {u.username && (
                        <div className="text-[11px] font-mono text-brand-ink-soft">
                          @{u.username}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          u.role === 'ADMIN'
                            ? 'bg-[#CF9A3F] text-[#033715]'
                            : u.role === 'BLOCKER'
                            ? 'bg-[#E7F2EA] text-[#054E1E]'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {u.role === 'BLOCKER' ? 'BROKER' : u.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono">{u.phone || ' '}</div>
                      {u.email && (
                        <div className="text-[11px] text-brand-ink-soft">{u.email}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <b>{u.page_views_count || 0}</b> views
                    </td>
                    <td className="py-2.5 px-3">
                      {Number(u.paid_payments_count || 0) > 0 ? (
                        <span className="font-bold text-[#054E1E]">
                          {u.paid_payments_count} paid (
                          {Number(u.total_spent_rwf || 0).toLocaleString('en-US')} RWF)
                        </span>
                      ) : (
                        <span className="text-brand-ink-soft">Free user</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-brand-ink-soft">
                      <div>Login: {fmtDate(u.last_login_at)}</div>
                      <div className="text-[10.5px]">Joined: {fmtDate(u.created_at)}</div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Recent Navigation Activity Feed */}
      <Panel
        icon={Activity}
        title="Recent Site Activity"
        subtitle="Latest 50 tracked visitor & signed-in user interactions"
      >
        {recentActivity.length === 0 ? (
          <p className="text-xs text-brand-ink-soft py-4 text-center">
            No site navigation events recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-brand-line text-brand-ink-soft uppercase tracking-wider text-[10.5px]">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 px-3">Visitor / User</th>
                  <th className="py-2 px-3">Event</th>
                  <th className="py-2 px-3">Page / Listing</th>
                  <th className="py-2 pl-3">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-line/60">
                {recentActivity.map((ev) => {
                  const fullName = [ev.first_name, ev.last_name].filter(Boolean).join(' ');
                  return (
                    <tr key={ev.id} className="hover:bg-brand-bg-soft/40">
                      <td className="py-2 pr-3 text-brand-ink-soft whitespace-nowrap">
                        {fmtDate(ev.created_at)}
                      </td>
                      <td className="py-2 px-3">
                        {fullName ? (
                          <span className="font-semibold text-[#054E1E]">
                            {fullName} ({ev.user_role === 'BLOCKER' ? 'BROKER' : ev.user_role || 'USER'})
                          </span>
                        ) : (
                          <span className="text-brand-ink-soft font-mono">
                            Guest #{String(ev.visitor_id || '').slice(0, 8)}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <span className="px-2 py-0.5 rounded bg-brand-bg-soft border border-brand-line font-mono text-[10.5px]">
                          {ev.event_type}
                        </span>
                      </td>
                      <td className="py-2 px-3 max-w-[260px] truncate">
                        <span className="font-mono text-brand-ink">{ev.path}</span>
                        {ev.listing_title && (
                          <span className="text-brand-ink-soft ml-1.5">
                             {ev.listing_title}
                          </span>
                        )}
                      </td>
                      <td className="py-2 pl-3 capitalize text-brand-ink-soft">
                        {ev.device_type || 'desktop'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};
