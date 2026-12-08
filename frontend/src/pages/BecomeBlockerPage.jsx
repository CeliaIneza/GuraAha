import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { blockersApi } from '../api/blockers';
import { RWANDA_30_DISTRICTS } from '../components/admin/PartnersTab';
import { PasswordInput } from '../components/PasswordInput';
import {
  isValidStrictEmail,
  isValidInternationalPhone,
  isValidRwandaNationalId,
  normalizeInternationalPhone,
  normalizeRwandaNationalId,
} from '../utils/validators';
import { CheckCircle2, AlertCircle, Upload, FileText, X, Loader2 } from 'lucide-react';

export const BecomeBlockerPage = () => {
  const { t, lang } = useApp();
  const brokerTerm = lang === 'rw' ? 'Komisiyoneri' : lang === 'fr' ? 'Courtier' : 'Broker';
  const navigate = useNavigate();
  const formRef = useRef(null);

  const [selectedDistrict, setSelectedDistrict] = useState('Gasabo');

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    nationalId: '',
    areaText: 'Gasabo',
    username: '',
    password: '',
    confirmPassword: '',
    agreementFile: null,
    acceptedTerms: false,
  });

  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      areaText: selectedDistrict,
    }));
  }, [selectedDistrict]);

  useEffect(() => {
    if (submittedData) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }, [submittedData]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError('');
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleFullNameBlur = () => {
    if (!formData.username && formData.fullName.trim()) {
      const parts = formData.fullName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, '')
        .split(/\s+/);
      const suggested = parts[0] + (parts[1] ? '.' + parts[1][0] : '');
      if (suggested) {
        setFormData((prev) => ({ ...prev, username: suggested }));
      }
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) updateField('agreementFile', file);
  };

  const scrollToFirstError = (errs) => {
    const firstKey = Object.keys(errs)[0];
    if (!firstKey || !formRef.current) return;
    const el = formRef.current.querySelector(`[data-field="${firstKey}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const fullName = formData.fullName.trim();
    const rawPhone = formData.phone.trim();
    const email = formData.email.trim().toLowerCase();
    const nationalId = normalizeRwandaNationalId(formData.nationalId);
    const areaText = formData.areaText.trim() || selectedDistrict;
    const username = formData.username.trim().toLowerCase().replace(/\s+/g, '');
    const password = formData.password;
    const confirmPassword = formData.confirmPassword;

    const errs = {};
    if (!fullName || fullName.length < 2) {
      errs.fullName = 'Please enter your full name.';
    }
    if (!rawPhone || !isValidInternationalPhone(rawPhone)) {
      errs.phone =
        'Enter a valid Rwanda or international phone number (e.g. +250 788 123 456 or +1 415 555 0199).';
    }
    if (!email || !isValidStrictEmail(email)) {
      errs.email = 'Enter a valid email address with a domain (e.g. name@example.com).';
    }
    if (!nationalId || !isValidRwandaNationalId(nationalId)) {
      errs.nationalId = 'Rwanda National ID must be 16 digits starting with 1, 2, or 3.';
    }
    if (!areaText) {
      errs.areaText = 'Please select your primary operating district.';
    }
    if (!username || username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
      errs.username =
        'Username must be at least 3 characters (letters, numbers, ".", "_", or "-").';
    }
    if (!password || password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    }
    if (password !== confirmPassword) {
      errs.confirmPassword = 'The two passwords do not match.';
    }
    if (!formData.acceptedTerms) {
      errs.acceptedTerms =
        `Please accept the Guraaha ${brokerTerm} Agreement to submit your application.`;
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const firstMsg = Object.values(errs)[0];
      setError(firstMsg);
      scrollToFirstError(errs);
      return;
    }

    const normalizedPhone = normalizeInternationalPhone(rawPhone);
    setIsSubmitting(true);
    try {
      const res = await blockersApi.applyPublic({
        fullName,
        phone: normalizedPhone,
        email,
        nationalId,
        areaText,
        username,
        password,
      });

      const createdUsername = res?.data?.user?.username || username;
      setSubmittedData({
        fullName,
        username: createdUsername,
        phone: normalizedPhone,
        email,
        areaText,
      });
    } catch (err) {
      setError(
        err.message || 'Failed to submit application. Please check your details and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedData) {
    return (
      <div className="min-h-[82vh] bg-[#F6F5F0] py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="w-full max-w-xl bg-white border border-brand-line rounded-[16px] p-6 sm:p-10 shadow-sm text-center space-y-5">
          <div className="w-16 h-16 bg-[#E7F2EA] text-[#054E1E] rounded-full flex items-center justify-center mx-auto shadow-xs border border-[#054E1E]/20">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-ink">
              Application received!
            </h2>
            <p className="text-sm sm:text-base text-brand-ink-soft leading-relaxed max-w-md mx-auto">
              Thank you, <strong className="text-brand-ink">{submittedData.fullName}</strong>. Your{' '}
              {brokerTerm} application is now <strong>Pending validation</strong> by the Guraaha team.
            </p>
          </div>

          <div className="bg-[#F6F5F0] rounded-[12px] p-4 sm:p-5 border border-brand-line max-w-md mx-auto text-left text-xs sm:text-sm space-y-2">
            <div>
              <span className="text-brand-ink-soft">Chosen username: </span>
              <code className="font-mono font-bold text-[#054E1E]">
                {submittedData.username}
              </code>
            </div>
            <div>
              <span className="text-brand-ink-soft">Phone (MoMo / Intl): </span>
              <span className="font-semibold text-brand-ink font-mono">
                {submittedData.phone}
              </span>
            </div>
            <div>
              <span className="text-brand-ink-soft">Email: </span>
              <span className="font-semibold text-brand-ink">{submittedData.email}</span>
            </div>
            <div>
              <span className="text-brand-ink-soft">Primary area: </span>
              <span className="font-semibold text-brand-ink">{submittedData.areaText}</span>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-brand-ink-soft max-w-md mx-auto leading-relaxed">
            Once approved by our team, you will receive your unique 6-character {brokerTerm} code via
            Email and can log in using your username{' '}
            <strong>{submittedData.username}</strong> and password.
          </p>

          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-6 py-2.5 rounded-[9px] bg-[#054E1E] hover:bg-[#033715] text-white font-semibold text-sm cursor-pointer transition-colors"
            >
              Go to Log in →
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-6 py-2.5 rounded-[9px] border border-brand-line bg-white hover:bg-[#F6F5F0] text-brand-ink font-semibold text-sm cursor-pointer transition-colors"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inputBorder = (field) =>
    fieldErrors[field]
      ? 'border-red-500 ring-1 ring-red-500/20 focus:border-red-500'
      : 'border-brand-line focus:border-[#054E1E]';

  return (
    <div className="min-h-[85vh] bg-[#F6F5F0] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white border border-brand-line rounded-[14px] p-6 sm:p-8 shadow-xs">
          <h2 className="text-2xl sm:text-3xl font-bold text-brand-ink">
            {t('blocker_title')}
          </h2>
          <p className="text-sm sm:text-base text-brand-ink-soft mt-1.5 leading-relaxed">
            {t('blocker_sub')}
          </p>

          <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {/* Row 1: Full Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div data-field="fullName">
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  {t('blocker_fullname')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  onBlur={handleFullNameBlur}
                  placeholder="Jean-Claude Niyonzima"
                  className={`w-full h-11 px-3.5 rounded-[9px] border bg-white text-sm text-brand-ink focus:outline-none ${inputBorder('fullName')}`}
                />
                {fieldErrors.fullName && (
                  <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.fullName}</p>
                )}
              </div>
              <div data-field="phone">
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  {t('blocker_phone')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+250 788 123 456 or +1 415 555 0199"
                  className={`w-full h-11 px-3.5 rounded-[9px] border bg-white text-sm text-brand-ink focus:outline-none ${inputBorder('phone')}`}
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.phone}</p>
                )}
              </div>
            </div>

            {/* Row 2: Email Address & National ID */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div data-field="email">
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  {t('blocker_email') || 'Email address'} <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder="you@example.com"
                  className={`w-full h-11 px-3.5 rounded-[9px] border bg-white text-sm text-brand-ink focus:outline-none ${inputBorder('email')}`}
                />
                {fieldErrors.email && (
                  <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.email}</p>
                )}
              </div>
              <div data-field="nationalId">
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  {t('blocker_nid')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={20}
                  value={formData.nationalId}
                  onChange={(e) => updateField('nationalId', e.target.value)}
                  placeholder="1 1995 8 0012345 1 23"
                  className={`w-full h-11 px-3.5 rounded-[9px] border bg-white text-sm font-mono text-brand-ink focus:outline-none ${inputBorder('nationalId')}`}
                />
                {fieldErrors.nationalId && (
                  <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.nationalId}</p>
                )}
              </div>
            </div>

            {/* Row 3: Primary Area (District) */}
            <div data-field="areaText">
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                {t('blocker_area') || 'Primary area (District)'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="w-full h-11 px-3 rounded-[9px] border border-brand-line bg-white text-sm text-brand-ink focus:outline-none focus:border-[#054E1E]"
              >
                {RWANDA_30_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Row 4: Choose login credentials box */}
            <div className="bg-[#F6F5F0] border border-brand-line rounded-[12px] p-4 space-y-3">
              <div className="font-bold text-xs sm:text-sm text-[#054E1E]">
                {t('blocker_creds_title')}
              </div>

              <div data-field="username">
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  {t('blocker_username')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => updateField('username', e.target.value)}
                  placeholder="e.g. jean.n"
                  autoCapitalize="none"
                  autoCorrect="off"
                  className={`w-full h-11 px-3.5 rounded-[9px] border bg-white text-sm text-brand-ink focus:outline-none ${inputBorder('username')}`}
                />
                {fieldErrors.username && (
                  <p className="text-xs text-red-600 font-medium mt-1">{fieldErrors.username}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div data-field="password">
                  <label className="block text-xs font-semibold text-brand-ink mb-1">
                    {t('blocker_password')} <span className="text-red-500">*</span>
                  </label>
                  <PasswordInput
                    value={formData.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    className={inputBorder('password')}
                  />
                  {fieldErrors.password && (
                    <p className="text-xs text-red-600 font-medium mt-1">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>
                <div data-field="confirmPassword">
                  <label className="block text-xs font-semibold text-brand-ink mb-1">
                    {t('blocker_password2')} <span className="text-red-500">*</span>
                  </label>
                  <PasswordInput
                    value={formData.confirmPassword}
                    onChange={(e) => updateField('confirmPassword', e.target.value)}
                    placeholder="Confirm password"
                    autoComplete="new-password"
                    className={inputBorder('confirmPassword')}
                  />
                  {fieldErrors.confirmPassword && (
                    <p className="text-xs text-red-600 font-medium mt-1">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Row 5: Upload signed agreement (optional at this step) */}
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                {t('blocker_upload')}
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-2 rounded-[9px] border border-brand-line bg-[#F6F5F0]/60">
                <label className="cursor-pointer inline-flex items-center">
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <span className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-brand-ink bg-white border border-brand-line rounded-[8px] shadow-2xs hover:border-[#054E1E] hover:text-[#054E1E] transition-all">
                    <Upload className="w-3.5 h-3.5 text-[#054E1E]" />
                    Choose file
                  </span>
                </label>
                <div className="flex-1 flex items-center justify-between text-xs text-brand-ink-soft min-w-0">
                  {formData.agreementFile ? (
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="w-4 h-4 text-[#054E1E] shrink-0" />
                      <span className="font-semibold text-brand-ink truncate">
                        {formData.agreementFile.name}
                      </span>
                    </div>
                  ) : (
                    <span className="italic">No file chosen</span>
                  )}
                  {formData.agreementFile && (
                    <button
                      type="button"
                      onClick={() => updateField('agreementFile', null)}
                      className="p-1 text-brand-ink-soft hover:text-red-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Row 6: Agreement Checkbox */}
            <div className="pt-1" data-field="acceptedTerms">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.acceptedTerms}
                  onChange={(e) => updateField('acceptedTerms', e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-brand-line accent-[#054E1E] cursor-pointer"
                />
                <span className="text-xs sm:text-[13px] text-brand-ink-soft leading-relaxed">
                  {t('blocker_agree')}
                </span>
              </label>
              {fieldErrors.acceptedTerms && (
                <p className="text-xs text-red-600 font-medium mt-1">
                  {fieldErrors.acceptedTerms}
                </p>
              )}
            </div>

            {/* Prominent Error Summary Right Above Submit Button */}
            {(error || Object.keys(fieldErrors).length > 0) && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-[9px] bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <div className="font-bold">Please review the highlighted fields above:</div>
                  <p className="mt-0.5 leading-snug">
                    {error || Object.values(fieldErrors)[0]}
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-[10px] bg-[#054E1E] hover:bg-[#033715] text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-colors disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting…</span>
                </>
              ) : (
                <span>{t('blocker_submit')}</span>
              )}
            </button>

            <p className="text-center text-xs sm:text-sm text-brand-ink-soft pt-2">
              {t('login_have_account') || 'Already have an account?'}{' '}
              <Link to="/login" className="text-[#054E1E] font-semibold hover:underline">
                {t('login_btn') || 'Log in'}
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
