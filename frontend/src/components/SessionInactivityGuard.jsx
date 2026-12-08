import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { ACTIVITY_KEY, safeStorage, touchActivity } from '../api/client';
import { ShieldAlert, LogOut, RefreshCw } from 'lucide-react';

export const SessionInactivityGuard = () => {
  const { user, logout } = useAuth();
  const { settings } = useApp();
  const navigate = useNavigate();

  const isProtectedRole = user?.role === 'ADMIN' || user?.role === 'BLOCKER';
  const timeoutMinutes = Math.max(1, Number(settings?.inactivityMinutes) || 15);
  const timeoutMs = timeoutMinutes * 60 * 1000;
  const warningWindowMs = timeoutMs >= 5 * 60 * 1000 ? 120 * 1000 : Math.floor(timeoutMs * 0.25);

  const [showWarning, setShowWarning] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const warningVisibleRef = useRef(false);
  const lastTouchWriteRef = useRef(0);

  useEffect(() => {
    warningVisibleRef.current = showWarning;
  }, [showWarning]);

  const resetActivity = useCallback(() => {
    touchActivity();
    lastTouchWriteRef.current = Date.now();
    setShowWarning(false);
  }, []);

  const performAutoLogout = useCallback(async () => {
    setShowWarning(false);
    await logout();
    navigate('/login?reason=inactivity', { replace: true });
  }, [logout, navigate]);

  // Attach user interaction listeners while signed in as ADMIN or BLOCKER
  useEffect(() => {
    if (!isProtectedRole) {
      setShowWarning(false);
      return;
    }

    // Initialize activity timestamp on mount/login
    touchActivity();
    lastTouchWriteRef.current = Date.now();

    const onUserEvent = () => {
      // If warning modal is already displayed, require clicking Stay Logged In rather than passive mouse movement
      if (warningVisibleRef.current) return;
      const now = Date.now();
      if (now - lastTouchWriteRef.current > 5000) {
        lastTouchWriteRef.current = now;
        touchActivity();
      }
    };

    const onStorageSync = (e) => {
      if (e.key === ACTIVITY_KEY && e.newValue) {
        const diff = Date.now() - Number(e.newValue);
        if (diff < timeoutMs - warningWindowMs) {
          setShowWarning(false);
        }
      }
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove'];
    events.forEach((evt) => window.addEventListener(evt, onUserEvent, { passive: true }));
    window.addEventListener('storage', onStorageSync);

    const interval = setInterval(() => {
      const stored = Number(safeStorage.getItem(ACTIVITY_KEY) || Date.now());
      const elapsed = Date.now() - stored;
      const leftMs = timeoutMs - elapsed;

      if (leftMs <= 0) {
        clearInterval(interval);
        performAutoLogout();
        return;
      }

      if (leftMs <= warningWindowMs) {
        setShowWarning(true);
        setRemainingSeconds(Math.max(1, Math.ceil(leftMs / 1000)));
      } else {
        setShowWarning(false);
      }
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, onUserEvent));
      window.removeEventListener('storage', onStorageSync);
      clearInterval(interval);
    };
  }, [isProtectedRole, timeoutMs, warningWindowMs, performAutoLogout]);

  if (!isProtectedRole || !showWarning) return null;

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-[200] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border-2 border-[#CF9A3F] overflow-hidden p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-full bg-[#FAF0DA] text-[#a67725] border border-[#CF9A3F]/50 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-extrabold text-[#072110]">
              Session Expiring Soon
            </h3>
            <p className="text-xs sm:text-sm text-brand-ink-soft mt-1 leading-relaxed">
              To protect your <strong>{user?.role === 'BLOCKER' ? 'BROKER' : user?.role}</strong> account, you will be automatically logged out due to inactivity in:
            </p>
          </div>
        </div>

        <div className="py-3 px-4 rounded-xl bg-[#022d10] text-white text-center">
          <div className="text-3xl font-extrabold font-mono text-[#CF9A3F] tracking-widest">
            {mins}:{secs}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={performAutoLogout}
            className="h-11 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Log out now</span>
          </button>
          <button
            type="button"
            onClick={resetActivity}
            className="h-11 rounded-xl bg-[#054E1E] hover:bg-[#033A16] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
          >
            <RefreshCw className="w-4 h-4 text-[#CF9A3F]" />
            <span>Stay Logged In</span>
          </button>
        </div>
      </div>
    </div>
  );
};
