import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { PasswordInput } from '../components/PasswordInput';
import { normalizePhone } from '../utils/phone';
import { isValidInternationalPhone, isValidStrictEmail } from '../utils/validators';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';

export const RegisterPage = () => {
  const { register } = useAuth();
  const { t, lang, openMoMo } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/';
  const autoOpenMoMo = location.state?.autoOpenMoMo || null;
  const intent = location.state?.intent || '';
  const hideBrokerLink = Boolean(
    location.state?.hideBrokerLink || intent === 'vip' || intent === 'unlock' || autoOpenMoMo
  );
  const isVipIntent = intent === 'vip' || from === '/vip-room';

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [registeredUser, setRegisteredUser] = useState(null);

  useEffect(() => {
    if (registeredUser) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }, [registeredUser]);

  const update = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError('Please provide both your first and last name.');
      return;
    }
    if (!isValidInternationalPhone(form.phone)) {
      setError(
        'Please enter a valid phone number with country code (e.g. +250 788 123 456 or +1 415 555 0199).'
      );
      return;
    }
    if (form.email.trim() && !isValidStrictEmail(form.email)) {
      setError('Please enter a valid email address (e.g. name@example.com).');
      return;
    }
    if (!form.password || form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const normalizedPhone = normalizePhone(form.phone.trim());
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: normalizedPhone,
        email: form.email.trim() || undefined,
        password: form.password,
      });
      setRegisteredUser({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: normalizedPhone,
        email: form.email.trim(),
      });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (registeredUser) {
    return (
      <div className="min-h-[calc(100dvh-76px)] bg-dashboard flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10">
        <div className="w-full max-w-lg my-auto">
          <Card className="rounded-[14px] border-2 border-[#054e1e]/25 bg-white shadow-md overflow-hidden">
            <div className="bg-gradient-to-br from-[#054e1e] to-[#033715] text-white px-6 py-7 text-center">
              <div className="w-16 h-16 rounded-full bg-[#cf9a3f] text-[#033715] mx-auto flex items-center justify-center shadow-lg mb-3">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h1 className="text-2xl font-extrabold">
                {t('reg_success_title') || 'Registration successful!'}
              </h1>
              <p className="text-sm text-white/90 mt-1.5 leading-relaxed">
                Welcome to Guraaha, <strong>{registeredUser.firstName} {registeredUser.lastName}</strong>! Your account ({registeredUser.phone}) is now active and you are signed in.
              </p>
            </div>
            <CardContent className="p-6 sm:p-7 space-y-3">
              {from && from !== '/' && (
                <button
                  type="button"
                  onClick={() => {
                    navigate(from, { replace: true });
                    if (autoOpenMoMo) {
                      setTimeout(() => openMoMo(autoOpenMoMo), 150);
                    }
                  }}
                  className="w-full h-11 rounded-[9px] bg-[#054e1e] hover:bg-[#033715] text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span>
                    {isVipIntent
                      ? 'Continue to Join the VIP Room'
                      : autoOpenMoMo
                      ? 'Continue to Unlock Contact'
                      : 'Continue where you left off'}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#cf9a3f]" />
                </button>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Link
                  to="/browse"
                  className="h-11 rounded-[9px] bg-[#cf9a3f] hover:bg-[#b3802c] text-[#033715] font-bold text-sm flex items-center justify-center transition-colors"
                >
                  Browse Properties
                </Link>
                <Link
                  to="/dashboard"
                  className="h-11 rounded-[9px] border border-[#054e1e]/30 bg-[#E7F2EA]/60 hover:bg-[#E7F2EA] text-[#054e1e] font-bold text-sm flex items-center justify-center transition-colors"
                >
                  My Account
                </Link>
              </div>
              {!hideBrokerLink && (
                <div className="pt-2 border-t border-brand-line text-center">
                  <Link
                    to="/become-broker"
                    className="text-xs font-bold text-[#054e1e] hover:underline"
                  >
                    {lang === 'rw'
                      ? 'Wifuza gutangaza imitungo? Saba kuba Komisiyoneri wemewe →'
                      : lang === 'fr'
                      ? 'Vous souhaitez publier des biens ? Devenir courtier vérifié →'
                      : 'Want to list properties? Apply to become a Verified Broker →'}
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] bg-dashboard flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8">
      <div className="w-full max-w-lg">
        <Card className="rounded-[9px] border-brand-line bg-white shadow-sm overflow-hidden">
          <CardHeader className="p-4 sm:p-6 text-center flex flex-col items-center">
            <CardTitle className="text-2xl font-bold text-brand-ink">
              {isVipIntent ? 'Register for VIP Room Access' : 'Create an account'}
            </CardTitle>
            <CardDescription className="text-sm text-brand-ink-soft mt-1 max-w-md leading-relaxed">
              {isVipIntent
                ? 'Log in if you are already a member. Not yet? Register below in seconds.'
                : 'Sign up to save alerts, unlock contacts, or join the VIP Room.'}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="p-6 sm:p-8 pt-2 space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-[9px] bg-red-50/90 border border-red-200 text-red-700 text-xs sm:text-sm font-medium animate-in fade-in duration-200">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-brand-ink">
                    First name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    required
                    value={form.firstName}
                    onChange={update('firstName')}
                    placeholder="Jean"
                    className="rounded-[9px] h-11 pl-3.5 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-brand-ink">
                    Last name <span className="text-red-500">*</span>
                  </label>
                  <Input
                    required
                    value={form.lastName}
                    onChange={update('lastName')}
                    placeholder="Mugabo"
                    className="rounded-[9px] h-11 pl-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-brand-ink">
                  Phone / WhatsApp number (with country code) <span className="text-red-500">*</span>
                </label>
                <Input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={update('phone')}
                  placeholder="+250 788 123 456 or +1 415 555 0199"
                  className="rounded-[9px] h-11 pl-3.5 text-sm"
                />
                <p className="text-xs text-brand-ink-soft/80 flex items-center gap-1">
                  <span className="text-brand-green font-bold">✓</span> Include country code (e.g. +250, +1, +44) or Rwanda local 07xx
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-brand-ink">
                  Email address <span className="text-brand-ink-soft/70 font-normal">(optional)</span>
                </label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={update('email')}
                  placeholder="name@example.com"
                  className="rounded-[9px] h-11 pl-3.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-brand-ink">
                  Password <span className="text-brand-ink-soft/70 font-normal">(min 8 characters)</span>
                </label>
                <PasswordInput
                  value={form.password}
                  onChange={update('password')}
                  required
                  minLength={8}
                  placeholder="Choose a strong password"
                />
              </div>
            </CardContent>

            <CardFooter className="p-6 sm:p-8 pt-2 flex flex-col gap-4">
              <Button
                type="submit"
                disabled={submitting}
                variant="default"
                className="w-full h-11 rounded-[9px] font-semibold text-sm sm:text-base shadow-sm active:translate-y-px"
              >
                {submitting ? 'Creating account…' : 'Create account'}
              </Button>

              <p className="text-sm text-brand-ink-soft text-center">
                Already have an account?{' '}
                <Link
                  to="/login"
                  state={location.state}
                  className="text-brand-green font-semibold hover:underline"
                >
                  Log in
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
};
