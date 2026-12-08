import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { ShieldCheck, UserCheck, LogIn, LogOut, Menu, X } from 'lucide-react';
import { Button } from './ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

const languageOptions = {
  rw: '🇷🇼 Kinyarwanda',
  en: '🇬🇧 English',
  fr: '🇫🇷 Français',
};

export const Header = () => {
  const { lang, setLang, t } = useApp();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile/tablet menu on any route transition
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  const isActive = (path) => {
    if (path === '/browse') {
      return location.pathname === '/browse' || location.pathname.startsWith('/listing/');
    }
    if (path === '/updates') {
      return (
        location.pathname === '/updates' ||
        location.pathname.startsWith('/updates/') ||
        location.pathname === '/news' ||
        location.pathname.startsWith('/news/')
      );
    }
    if (path === '/become-broker') {
      return location.pathname === '/become-broker' || location.pathname === '/become-blocker';
    }
    return location.pathname === path;
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  // Show "Become a Broker" only to visitors and regular BUYER/USER accounts (never Admin or already-approved Broker)
  const canApplyBroker = !user || (user.role !== 'ADMIN' && user.role !== 'BLOCKER');

  const navItems = [
    ['/', t('nav_home')],
    ['/browse', t('nav_browse')],
    ['/vip-room', t('nav_vip')],
    ['/membership', t('nav_membership')],
    ['/partners', t('nav_partners')],
    ['/updates', t('nav_updates') || t('nav_news') || 'Updates'],
    ...(canApplyBroker ? [['/become-broker', t('nav_blocker')]] : []),
  ];

  return (
    <>
      <header className="sticky top-0 z-50 w-full max-w-full bg-white border-b-2 border-[#054e1e]/15 shadow-xs px-3 sm:px-5 lg:px-6 2xl:px-8 py-3 transition-all duration-150">
        {/* Desktop Navbar (xl+ >= 1280px): Logo Left | Nav Center (13px) | Controls Right */}
        <div className="hidden xl:flex items-center justify-between gap-3 2xl:gap-5 w-full">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center text-brand-ink no-underline group shrink-0"
            aria-label="Guraaha.com"
          >
            <BrandLogo className="h-9 xl:h-10 2xl:h-11 w-auto transition-transform group-hover:scale-[1.02]" />
          </Link>

          <nav className="flex flex-wrap items-center justify-center flex-1 min-w-0 gap-x-1 gap-y-1 py-0.5">
            {navItems.map(([path, label]) => {
              const active = isActive(path);
              return (
                <Link
                  key={path}
                  to={path}
                  className={`rounded-[9px] border font-semibold transition-colors whitespace-nowrap px-2 2xl:px-2.5 py-1.5 text-[13px] ${
                    active
                      ? 'bg-[#054e1e] text-white border-[#054e1e] shadow-xs ring-1 ring-[#cf9a3f]/70'
                      : 'text-brand-ink-soft hover:bg-[#E7F2EA] hover:text-[#054e1e] border-transparent'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0 gap-2">
            <Select
              value={lang}
              onValueChange={(val) => {
                if (val) setLang(val);
              }}
              items={languageOptions}
            >
              <SelectTrigger className="rounded-[9px] w-auto min-w-[144px] h-9.5 text-[13px] px-2.5 border-[#D4E1D8] shrink-0">
                <SelectValue placeholder="Language" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="end" sideOffset={6}>
                <SelectItem value="rw">🇷🇼 Kinyarwanda</SelectItem>
                <SelectItem value="en">🇬🇧 English</SelectItem>
                <SelectItem value="fr">🇫🇷 Français</SelectItem>
              </SelectContent>
            </Select>

            {(user?.role === 'BLOCKER' || user?.role === 'USER') && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-[9px] border-2 border-[#054e1e] text-[#054e1e] hover:bg-[#054e1e] hover:text-white px-2.5 2xl:px-3 py-1.5 text-[13px] h-9.5 gap-1.5 whitespace-nowrap"
              >
                <Link to="/dashboard">
                  <UserCheck className="w-3.5 h-3.5 text-[#cf9a3f] shrink-0" />
                  <span>{user?.role === 'BLOCKER' ? t('nav_dashboard') : 'My Profile'}</span>
                </Link>
              </Button>
            )}

            {user?.role === 'ADMIN' && (
              <Button
                asChild
                variant="default"
                size="sm"
                className="rounded-[9px] bg-[#054e1e] hover:bg-[#033715] border-2 border-[#cf9a3f] text-white px-2.5 2xl:px-3 py-1.5 text-[13px] h-9.5 gap-1.5 whitespace-nowrap"
              >
                <Link to="/admin">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#cf9a3f] shrink-0" />
                  <span>{t('nav_admin')}</span>
                </Link>
              </Button>
            )}

            {user ? (
              <Button
                type="button"
                onClick={handleLogout}
                variant="outline"
                size="sm"
                className="rounded-[9px] border-2 px-2.5 2xl:px-3 py-1.5 text-[13px] h-9.5 gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 text-brand-ink-soft shrink-0" />
                <span>{t('dash_logout')}</span>
              </Button>
            ) : (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="rounded-[9px] border-2 border-[#054e1e] text-[#054e1e] hover:bg-[#054e1e] hover:text-white px-2.5 2xl:px-3 py-1.5 text-[13px] h-9.5 gap-1.5 whitespace-nowrap"
              >
                <Link to="/login">
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('login_btn') || 'Log in'}</span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Mobile & Tablet Navbar (< xl < 1280px): Hamburger LEFT | Equal-gap Centered Logo | Language RIGHT */}
        <div className="xl:hidden grid grid-cols-[auto_minmax(0,1fr)_auto] items-center w-full gap-2">
          {/* Left: Clear Three-Line Hamburger Menu Button */}
          <div className="justify-self-start flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Menu"
              aria-expanded={mobileMenuOpen}
              className="w-10 h-10 rounded-[10px] border-2 border-[#054e1e]/35 bg-white hover:bg-[#E7F2EA] text-[#054e1e] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 stroke-[2.5]" />
              ) : (
                <Menu className="w-5 h-5 stroke-[2.5]" />
              )}
            </button>
          </div>

          {/* Center: Official Guraaha PNG Logo with Equal Left/Right White Space */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="justify-self-center flex items-center justify-center min-w-0 px-1 text-brand-ink no-underline group"
            aria-label="Guraaha.com"
          >
            <BrandLogo compact className="h-9 sm:h-10 w-auto max-w-full transition-transform group-hover:scale-[1.02]" />
          </Link>

          {/* Right: Compact Language Switcher */}
          <div className="justify-self-end flex items-center">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Language"
              className="h-10 px-2 rounded-[9px] border border-brand-line bg-white text-xs font-bold text-[#054e1e] focus:outline-none focus:border-[#054e1e] cursor-pointer"
            >
              <option value="rw">🇷🇼 RW</option>
              <option value="en">🇬🇧 EN</option>
              <option value="fr">🇫🇷 FR</option>
            </select>
          </div>
        </div>

        {/* Mobile & Tablet Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden absolute top-full left-0 right-0 bg-white border-b-2 border-[#cf9a3f] shadow-2xl px-4 py-3.5 flex flex-col gap-1.5 z-[95] max-h-[calc(100dvh-70px)] overflow-y-auto">
            {navItems.map(([path, label]) => (
              <Link
                key={path}
                to={path}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-3.5 py-3 rounded-[10px] text-[15px] font-semibold transition-colors ${
                  isActive(path)
                    ? 'bg-[#054e1e] text-white border-l-4 border-[#cf9a3f]'
                    : 'text-brand-ink hover:bg-[#E7F2EA] hover:text-[#054e1e]'
                }`}
              >
                {label}
              </Link>
            ))}

            <div className="mt-2 pt-3 border-t border-brand-line flex flex-col gap-2.5">
              <select
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  setMobileMenuOpen(false);
                }}
                aria-label="Language"
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-brand-line bg-white text-sm font-semibold text-brand-ink focus:outline-none focus:border-[#054e1e]"
              >
                <option value="rw">🇷🇼 Kinyarwanda</option>
                <option value="en">🇬🇧 English</option>
                <option value="fr">🇫🇷 Français</option>
              </select>

              {user ? (
                <div className="flex flex-col gap-2">
                  {(user.role === 'BLOCKER' || user.role === 'USER') && (
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-2.5 px-4 rounded-[10px] bg-[#054e1e] text-white font-semibold text-sm text-center"
                    >
                      {user.role === 'BLOCKER' ? t('nav_dashboard') : 'My Profile'}
                    </Link>
                  )}

                  {user.role === 'ADMIN' && (
                    <Link
                      to="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-2.5 px-4 rounded-[10px] bg-[#054e1e] border border-[#cf9a3f] text-white font-semibold text-sm text-center"
                    >
                      🔒 {t('nav_admin')}
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full py-2.5 px-4 rounded-[10px] border border-red-200 bg-red-50 text-red-700 font-semibold text-sm text-center cursor-pointer"
                  >
                    {t('dash_logout')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-4 rounded-[10px] border-2 border-[#054e1e] text-[#054e1e] font-semibold text-sm text-center hover:bg-[#054e1e]/5"
                  >
                    {t('login_btn') || 'Log in'}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 px-4 rounded-[10px] bg-[#054e1e] text-white font-semibold text-sm text-center hover:bg-[#033715]"
                  >
                    {t('auth_create_account_btn') || 'Register'}
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile/Tablet Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="xl:hidden fixed inset-0 bg-black/40 z-40"
        />
      )}
    </>
  );
};
