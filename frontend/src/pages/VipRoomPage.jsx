import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { subscriptionsApi } from '../api/subscriptions';
import { listingsApi } from '../api/listings';
import { listingCoverUrl, listingPrice } from '../utils/listing';
import { Star, Lock, Zap, TrendingDown, Bell, LogIn, UserPlus, X } from 'lucide-react';

function daysLeft(expiresAt) {
  if (!expiresAt) return 0;
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

function listingTitle(l) {
  return l.title_en || l.titleEn || l.title || 'VIP Property';
}

function listingLocation(l) {
  if (l.location) {
    return [l.location.district, l.location.sector].filter(Boolean).join(', ');
  }
  return [l.district_name || l.dist, l.sector_name || l.sect].filter(Boolean).join(', ');
}

function discountPct(l) {
  return l.vip_discount_percent != null
    ? l.vip_discount_percent
    : l.vipDiscountPercent != null
    ? l.vipDiscountPercent
    : null;
}

function vipDaysLeft(l) {
  return daysLeft(l.vip_expires_at || l.vipExpiresAt || l.vip_until);
}

function VipDealCard({ listing, isVipMember, onJoin }) {
  const discount = discountPct(listing);
  const days = vipDaysLeft(listing);
  const title = listingTitle(listing);
  const location = listingLocation(listing);
  const coverUrl = listingCoverUrl(listing);
  const price = listingPrice(listing);
  const typeLabel = listing.category || listing.type
    ? String(listing.category || listing.type).charAt(0).toUpperCase() +
      String(listing.category || listing.type).slice(1)
    : 'Property';

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm relative">
      {discount != null && (
        <div className="absolute top-2 left-2 z-10">
          <span className="bg-[#054e1e] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            -{discount}% · VIP price
          </span>
        </div>
      )}
      {days > 0 && (
        <div className="absolute top-2 right-2 z-10">
          <span className="bg-gray-800/80 text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
            Public in {days}d
          </span>
        </div>
      )}

      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#033715]/30 to-[#cf9a3f]/25">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={isVipMember ? title : 'VIP Property Preview'}
            className={`w-full h-full object-cover ${!isVipMember ? 'blur-md scale-110' : ''}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-[#054e1e]/70">
            VIP Exclusive Preview
          </div>
        )}
        {!isVipMember && (
          <div className="absolute inset-0 backdrop-blur-sm bg-white/20 z-10" />
        )}
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[#054e1e] text-sm">{isVipMember ? '⭐' : '🔒'}</span>
            <span className="text-xs font-bold text-[#054e1e]">
              {isVipMember ? 'VIP Exclusive' : 'VIP members only'}
            </span>
          </div>
          {isVipMember && price > 0 && (
            <span className="text-xs font-extrabold text-brand-ink">
              {Number(price).toLocaleString()} RWF
            </span>
          )}
        </div>

        <p className="text-sm font-semibold text-gray-900 leading-snug mb-3 line-clamp-2">
          {isVipMember
            ? title
            : `${typeLabel}${location ? ' · ' + location : ''}${discount != null ? ' · ' + discount + '% below market' : ''}`}
        </p>

        {!isVipMember ? (
          <>
            <button
              onClick={onJoin}
              className="w-full py-2 bg-[#054e1e] hover:bg-[#033715] text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
            >
              Join to reveal
            </button>
            <div className="mt-3 space-y-1.5">
              <div className="h-2.5 w-3/4 bg-gray-200 rounded-full blur-[2px] opacity-70" />
              <div className="h-2.5 w-1/2 bg-gray-200 rounded-full blur-[2px] opacity-50" />
            </div>
          </>
        ) : (
          <Link
            to={`/listing/${listing.id}`}
            className="block w-full py-2 bg-[#054e1e] hover:bg-[#033715] text-white font-bold rounded-xl text-sm transition-colors text-center"
          >
            View listing →
          </Link>
        )}
      </div>
    </div>
  );
}

export const VipRoomPage = () => {
  const { user } = useAuth();
  const { openMoMo, settings, subscriptionTimestamp, t } = useApp();
  const navigate = useNavigate();

  const [vipStatus, setVipStatus] = useState(null);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState(null);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);

  const isVipMember = Boolean(vipStatus && vipStatus.isActive) || user?.role === 'ADMIN';

  useEffect(() => {
    subscriptionsApi
      .getPlans()
      .then((res) => { if (res && res.data) setPlans(res.data); })
      .catch(() => {});

    if (user) {
      subscriptionsApi
        .getVipStatus()
        .then((res) => { if (res && res.data) setVipStatus(res.data); })
        .catch(() => {});
    } else {
      setVipStatus(null);
    }
  }, [user, subscriptionTimestamp]);

  useEffect(() => {
    setLoading(true);
    listingsApi
      .getVipDeals({ pageSize: 20 })
      .then((res) => {
        const data = Array.isArray(res?.data) ? res.data : [];
        setDeals(data);
      })
      .catch(() => setDeals([]))
      .finally(() => setLoading(false));
  }, [isVipMember]);

  const weeklyPlan = Array.isArray(plans)
    ? plans.find((p) => p.type === 'VIP_ROOM' && (p.period === 'WEEK' || (p.name && p.name.toLowerCase().includes('week'))))
    : plans?.VIP_ROOM_WEEKLY || null;
  const weeklyPrice = (weeklyPlan && weeklyPlan.priceRwf) || (settings && settings.vipRoomWeekly) || 2500;

  const vipMoMoPayload = {
    kind: 'subscription-vip_room_weekly',
    amount: weeklyPrice,
    title: 'VIP Room Weekly Access',
    listingId: null,
  };

  const handleJoin = () => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }
    openMoMo(vipMoMoPayload);
  };

  const vipNavState = {
    from: '/vip-room',
    intent: 'vip',
    hideBrokerLink: true,
    autoOpenMoMo: vipMoMoPayload,
  };

  const avgDiscount = deals.length > 0
    ? Math.round(deals.reduce((s, d) => s + (discountPct(d) || 15), 0) / deals.length)
    : 15;

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="relative bg-gradient-to-br from-[#033715] via-[#054e1e] to-[#033715] overflow-hidden">
        <div className="absolute right-0 top-0 h-full w-1/2 opacity-10 pointer-events-none" aria-hidden="true">
          <svg viewBox="0 0 400 400" className="w-full h-full" fill="none">
            <polygon
              points="200,20 240,160 390,160 265,245 310,390 200,310 90,390 135,245 10,160 160,160"
              fill="#cf9a3f"
            />
          </svg>
        </div>

        <div className="relative max-w-5xl mx-auto px-6 sm:px-10 py-12 sm:py-16">
          <div className="inline-flex items-center gap-1.5 bg-[#cf9a3f]/20 border border-[#cf9a3f]/55 text-[#f3dfa2] text-xs font-bold px-3 py-1 rounded-full mb-5 uppercase tracking-wider">
            <Star className="w-3 h-3 fill-[#cf9a3f] text-[#cf9a3f]" />
            VIP Subscribers Only
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-white leading-tight mb-4">
            The VIP Room: hidden, cheap<br className="hidden sm:block" /> and pre-launch deals
          </h1>
          <p className="text-white/85 text-base sm:text-lg max-w-xl leading-relaxed mb-8">
            {t('vip_hero_sub')}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-10">
            {[
              { icon: <Zap className="w-4 h-4 text-[#cf9a3f]" />, title: 'Early access', desc: 'New listings 7 days before they go public' },
              { icon: <TrendingDown className="w-4 h-4 text-[#cf9a3f]" />, title: 'Below-market prices', desc: 'Owners accept a discount for a quick, quiet sale' },
              { icon: <Lock className="w-4 h-4 text-[#cf9a3f]" />, title: 'Free contact unlocks', desc: 'No 100 / 200 RWF fee on VIP deals' },
              { icon: <Bell className="w-4 h-4 text-[#cf9a3f]" />, title: 'Deal alerts', desc: 'Instant Email & in-app alerts when a deal drops in your district' },
            ].map((f) => (
              <div key={f.title} className="bg-white/10 border border-white/15 rounded-xl p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  {f.icon}
                  <span className="text-xs font-bold text-[#f3dfa2]">{f.title}</span>
                </div>
                <p className="text-xs text-white/80 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>

          {isVipMember ? (
            <div className="inline-flex items-center gap-2 bg-[#cf9a3f]/20 border border-[#cf9a3f]/55 text-[#f3dfa2] text-sm font-bold px-5 py-2.5 rounded-xl">
              <Star className="w-4 h-4 fill-[#cf9a3f] text-[#cf9a3f]" />
              {vipStatus?.isActive
                ? `VIP Active · ${vipStatus.remainingDays ?? 0} days left`
                : 'VIP Room · Admin Access Active'}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4 flex-wrap">
                <button
                  onClick={handleJoin}
                  className="bg-[#cf9a3f] hover:bg-[#dcb163] text-[#033715] font-bold px-6 py-3 rounded-xl text-base shadow-lg transition-colors cursor-pointer"
                >
                  Join the VIP Room from {weeklyPrice.toLocaleString()} RWF / week
                </button>
                <p className="text-white/80 text-sm">
                  Cancel any time · pay by MoMo
                </p>
              </div>

              {!user && (
                <div className="inline-flex flex-wrap items-center gap-2.5 bg-white/12 border border-[#cf9a3f]/45 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white">
                  <span>
                    <strong>Log in</strong> if you are already a member. <strong>Not yet? Register.</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/login', { state: vipNavState })}
                      className="px-3 py-1 rounded-lg bg-white text-[#054e1e] font-bold hover:bg-[#E7F2EA] cursor-pointer transition-colors"
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/register', { state: vipNavState })}
                      className="px-3 py-1 rounded-lg bg-[#cf9a3f] text-[#033715] font-bold hover:bg-[#dcb163] cursor-pointer transition-colors"
                    >
                      Register
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* This week's VIP deals */}
      <section className="max-w-5xl mx-auto px-6 sm:px-10 py-12">
        <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-gray-900">This week's VIP deals</h2>
            <p className="text-sm text-gray-500 mt-1">
              {isVipMember
                ? 'Exclusive early-access listings visible to you as a VIP member.'
                : 'Locked preview subscribe to reveal prices, locations and contacts.'}
            </p>
          </div>
          <p className="text-sm font-semibold text-gray-500 self-center">
            {deals.length} exclusive deals · avg {avgDiscount}% below market
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-100 rounded-2xl h-64 animate-pulse" />
            ))}
          </div>
        ) : deals.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {deals.map((deal) => (
              <VipDealCard
                key={deal.id}
                listing={deal}
                isVipMember={isVipMember}
                onJoin={handleJoin}
              />
            ))}
          </div>
        ) : (
          <div className="p-10 text-center bg-gray-50 border border-gray-200 rounded-2xl">
            <p className="text-base font-bold text-gray-800 mb-1">
              No active VIP deals right now
            </p>
            <p className="text-xs sm:text-sm text-gray-500">
              New pre-launch and below-market VIP properties will appear here as soon as they are verified by our team.
            </p>
          </div>
        )}

        <div className="mt-10 text-xs text-gray-500 leading-relaxed bg-gray-50 rounded-xl p-4 border border-gray-200">
          <strong>How it works:</strong> a broker ticks &quot;VIP exclusive&quot; when posting → admin
          approves → listing is visible only to active VIP subscribers for 7 days → then it moves
          to the public site (unless sold). VIP deals count double in the monthly Lotto.
        </div>
      </section>

      {/* VIP Member Sign-In / Register Prompt Modal (no Become a Broker link) */}
      {authPromptOpen && !user && (
        <div className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-[#cf9a3f]/60 relative space-y-4">
            <button
              type="button"
              onClick={() => setAuthPromptOpen(false)}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-[#cf9a3f]/20 text-[#054e1e] flex items-center justify-center shrink-0">
                <Star className="w-5 h-5 fill-[#cf9a3f] text-[#054e1e]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-brand-ink">Join the VIP Room</h3>
                <p className="text-xs text-brand-ink-soft">
                  From {weeklyPrice.toLocaleString()} RWF / week via MoMo
                </p>
              </div>
            </div>
            <p className="text-sm text-brand-ink leading-relaxed bg-[#F3F7F4] border border-[#054e1e]/20 rounded-xl p-3.5">
              Log in if you are already a member. Not yet? Register.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setAuthPromptOpen(false);
                  navigate('/login', { state: vipNavState });
                }}
                className="h-11 rounded-xl border-2 border-[#054e1e] text-[#054e1e] font-bold text-sm hover:bg-[#E7F2EA] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Log in</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthPromptOpen(false);
                  navigate('/register', { state: vipNavState });
                }}
                className="h-11 rounded-xl bg-[#054e1e] hover:bg-[#033715] text-white font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4 text-[#cf9a3f]" />
                <span>Register</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
