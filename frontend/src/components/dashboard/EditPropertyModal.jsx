import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Button } from '../ui/button';
import { PropertyMap } from '../PropertyMap';
import { listingsApi } from '../../api/listings';
import { useApp } from '../../context/AppContext';
import { mediaUrl } from '../../utils/listing';
import { compressImageFile } from '../../utils/imageCompress';
import { getYouTubeEmbedUrl, isValidVideoTourInput, isYouTubeUrl } from '../../utils/video';
import {
  isValidInternationalPhone,
  normalizeInternationalPhone,
} from '../../utils/validators';
import {
  AlertTriangle,
  Bath,
  BedDouble,
  Car,
  Check,
  Film,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const EditPropertyModal = ({ listing, onClose, onSaved }) => {
  const { categories, features: featureCatalog, settings, tCat, tFeature } = useApp();
  const formRef = useRef(null);

  const [langTab, setLangTab] = useState('en');
  const [form, setForm] = useState({
    titleEn: '',
    titleRw: '',
    titleFr: '',
    descriptionEn: '',
    descriptionRw: '',
    descriptionFr: '',
    category: 'Residential',
    subType: 'Houses',
    condition: 'Finished',
    deal: 'sale',
    rentalTerms: '',
    priceRwf: '',
    sizeValue: '',
    sizeUnit: 'sqm',
    bedrooms: '',
    bathrooms: '',
    garages: '',
    features: [],
    videoUrl: '',
    latitude: null,
    longitude: null,
    mapZoom: null,
    upiNumber: '',
    ownerName: '',
    ownerPhone: '',
    isVip: false,
    vipWasPriceRwf: '',
    vipReason: '',
  });
  const [photos, setPhotos] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploadingPhotoText, setUploadingPhotoText] = useState('');
  const [uploadingVideoPct, setUploadingVideoPct] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!listing) return;
    setErrors({});
    setForm({
      titleEn: listing.title_en || listing.title || '',
      titleRw: listing.title_rw || '',
      titleFr: listing.title_fr || '',
      descriptionEn: listing.description_en || listing.description || '',
      descriptionRw: listing.description_rw || '',
      descriptionFr: listing.description_fr || '',
      category: listing.category || 'Residential',
      subType: listing.sub_type || listing.subType || '',
      condition: listing.condition || 'Finished',
      deal: String(listing.deal || 'sale').toLowerCase() === 'rent' ? 'rent' : 'sale',
      rentalTerms: listing.rental_terms || '',
      priceRwf: listing.price_rwf != null ? String(listing.price_rwf) : '',
      sizeValue: listing.size_value != null ? String(listing.size_value) : '',
      sizeUnit: listing.size_unit || 'sqm',
      bedrooms: listing.bedrooms != null ? String(listing.bedrooms) : '',
      bathrooms: listing.bathrooms != null ? String(listing.bathrooms) : '',
      garages: listing.garages != null ? String(listing.garages) : '',
      features: Array.isArray(listing.features) ? listing.features : [],
      videoUrl: listing.video_url || listing.videoUrl || '',
      latitude: listing.latitude != null ? Number(listing.latitude) : null,
      longitude: listing.longitude != null ? Number(listing.longitude) : null,
      mapZoom: listing.map_zoom != null ? Number(listing.map_zoom) : null,
      upiNumber: listing.upi_number || listing.upi || '',
      ownerName: listing.owner_name || '',
      ownerPhone: listing.owner_phone || listing.ownerPhone || '',
      isVip: Boolean(listing.is_vip || listing.vip),
      vipWasPriceRwf:
        listing.vip_was_price_rwf != null ? String(listing.vip_was_price_rwf) : '',
      vipReason: listing.vip_reason || '',
    });

    const initialPhotos = Array.isArray(listing.photos) ? listing.photos : [];
    setPhotos(initialPhotos);
    setLoadingPhotos(true);
    listingsApi
      .getPhotos(listing.id)
      .then((res) => {
        if (Array.isArray(res?.data)) setPhotos(res.data);
      })
      .catch(() => {})
      .finally(() => setLoadingPhotos(false));
  }, [listing]);

  const selectedCatObj = useMemo(
    () =>
      categories.find((c) => c.name_en === form.category || c.slug === form.category) ||
      categories[0],
    [categories, form.category]
  );

  const subTypes = useMemo(
    () => selectedCatObj?.subtypes || selectedCatObj?.subTypes || [],
    [selectedCatObj]
  );

  if (!listing) return null;

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key] && !prev.form) return prev;
      const next = { ...prev };
      delete next[key];
      delete next.form;
      return next;
    });
  };

  const toggleFeature = (slug) => {
    setForm((prev) => ({
      ...prev,
      features: prev.features.includes(slug)
        ? prev.features.filter((f) => f !== slug)
        : [...prev.features, slug],
    }));
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const remaining = Math.max(0, 8 - photos.length);
    if (remaining === 0) {
      setErrors((prev) => ({ ...prev, photos: 'Maximum 8 photos allowed per property.' }));
      return;
    }

    const batch = files.slice(0, remaining);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.photos;
      return next;
    });

    try {
      for (let i = 0; i < batch.length; i += 1) {
        setUploadingPhotoText(`Compressing & uploading photo ${i + 1} of ${batch.length}...`);
        const compressed = await compressImageFile(batch[i]);
        await listingsApi.addPhoto(listing.id, compressed, photos.length + i, {
          onProgress: (pct) =>
            setUploadingPhotoText(`Uploading photo ${i + 1}/${batch.length} (${pct}%)`),
        });
      }
      const res = await listingsApi.getPhotos(listing.id);
      if (Array.isArray(res?.data)) setPhotos(res.data);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        photos: err?.message || 'Failed to upload photo. Please try again.',
      }));
    } finally {
      setUploadingPhotoText('');
    }
  };

  const handlePhotoDelete = async (photoId) => {
    if (!photoId) return;
    if (photos.length <= 3) {
      setErrors((prev) => ({
        ...prev,
        photos: 'Properties require at least 3 photos. Add a new photo before deleting this one.',
      }));
      return;
    }
    try {
      await listingsApi.removePhoto(photoId);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        photos: err?.message || 'Failed to delete photo.',
      }));
    }
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        video: 'Only MP4, WebM, or MOV video files are supported.',
      }));
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setErrors((prev) => ({
        ...prev,
        video: 'Video file must be 100 MB or smaller.',
      }));
      return;
    }
    setUploadingVideoPct(0);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.video;
      return next;
    });
    try {
      const res = await listingsApi.uploadVideo(listing.id, file, {
        onProgress: (pct) => setUploadingVideoPct(pct),
      });
      const nextUrl =
        res?.data?.videoUrl || res?.data?.video_url || res?.data?.listing?.video_url || '';
      updateField('videoUrl', nextUrl);
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        video: err?.message || 'Video upload failed. You can retry or enter a YouTube link.',
      }));
    } finally {
      setUploadingVideoPct(null);
    }
  };

  const handleRemoveVideo = async () => {
    try {
      await listingsApi.removeVideo(listing.id);
      updateField('videoUrl', '');
    } catch (err) {
      setErrors((prev) => ({ ...prev, video: err?.message || 'Failed to remove video.' }));
    }
  };

  const validate = () => {
    const next = {};
    if (!(form.titleEn.trim() || form.titleRw.trim() || form.titleFr.trim())) {
      next.title = 'Enter a property title in at least one language (RW / EN / FR).';
    }
    if (!form.priceRwf || Number(form.priceRwf) <= 0) {
      next.priceRwf = 'Enter a valid price in RWF.';
    }
    if (!form.sizeValue || Number(form.sizeValue) <= 0) {
      next.sizeValue = 'Enter a valid property size.';
    }
    if (form.ownerPhone.trim() && !isValidInternationalPhone(form.ownerPhone.trim())) {
      next.ownerPhone =
        'Enter a valid Rwanda or international owner phone (e.g. +250 788 123 456 or +1 415 555 0199).';
    }
    if (form.videoUrl.trim() && !isValidVideoTourInput(form.videoUrl.trim())) {
      next.video = 'Enter a valid YouTube link or upload an MP4/WebM/MOV video.';
    }
    if (photos.length < 3) {
      next.photos = `At least 3 photos are required (${photos.length}/3 uploaded).`;
    }
    if (
      form.isVip &&
      form.vipWasPriceRwf &&
      Number(form.vipWasPriceRwf) <= Number(form.priceRwf)
    ) {
      next.vipWasPriceRwf = 'Normal public price must be higher than the VIP price.';
    }

    setErrors(next);
    const firstKey = Object.keys(next)[0];
    if (firstKey && formRef.current) {
      const el = formRef.current.querySelector(`[data-field="${firstKey}"]`);
      if (el?.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return Object.keys(next).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const parseOptInt = (v) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = Number(v);
      return Number.isInteger(n) && n >= 0 ? n : null;
    };

    const normalizedOwnerPhone = form.ownerPhone.trim()
      ? normalizeInternationalPhone(form.ownerPhone.trim())
      : null;

    const payload = {
      deal: form.deal,
      category: form.category,
      subType: form.subType || form.category,
      condition: form.condition || undefined,
      rentalTerms: form.deal === 'rent' ? form.rentalTerms.trim() || null : null,
      titleEn: form.titleEn.trim() || form.titleRw.trim() || form.titleFr.trim(),
      titleRw: form.titleRw.trim() || null,
      titleFr: form.titleFr.trim() || null,
      descriptionEn:
        form.descriptionEn.trim() || form.descriptionRw.trim() || form.descriptionFr.trim() || null,
      descriptionRw: form.descriptionRw.trim() || null,
      descriptionFr: form.descriptionFr.trim() || null,
      priceRwf: Number(form.priceRwf),
      sizeValue: Number(form.sizeValue),
      sizeUnit: form.sizeUnit || 'sqm',
      bedrooms: parseOptInt(form.bedrooms),
      bathrooms: parseOptInt(form.bathrooms),
      garages: parseOptInt(form.garages),
      features: form.features || [],
      videoUrl: form.videoUrl.trim() || null,
      latitude: form.latitude ?? null,
      longitude: form.longitude ?? null,
      mapZoom: form.mapZoom ?? null,
      upiNumber: form.upiNumber.trim() || null,
      ownerName: form.ownerName.trim() || null,
      ownerPhone: normalizedOwnerPhone,
      isVip: Boolean(form.isVip),
      vipWasPriceRwf:
        form.isVip && form.vipWasPriceRwf ? Number(form.vipWasPriceRwf) : null,
      vipReason: form.isVip && form.vipReason.trim() ? form.vipReason.trim() : null,
    };

    setSaving(true);
    try {
      await listingsApi.update(listing.id, payload);
      await onSaved?.();
      onClose?.();
    } catch (err) {
      setErrors({ form: err?.message || 'Failed to update listing details.' });
    } finally {
      setSaving(false);
    }
  };

  const isBusy = saving || Boolean(uploadingPhotoText) || uploadingVideoPct !== null;
  const errClass = 'border-red-500 ring-1 ring-red-500/20';
  const rawYtEmbed = isYouTubeUrl(form.videoUrl) ? getYouTubeEmbedUrl(form.videoUrl) : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={() => !isBusy && onClose?.()}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-brand-line overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-brand-line flex items-center justify-between bg-brand-bg-soft/60 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Pencil className="w-4 h-4 text-[#054E1E]" />
            <h3 className="text-base sm:text-lg font-extrabold text-brand-ink">
              Edit Pending Property
            </h3>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
              {String(listing.status || 'PENDING').replace(/_/g, ' ')}
            </span>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onClose?.()}
            className="p-1.5 rounded-full hover:bg-gray-200/70 text-gray-500 cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          ref={formRef}
          onSubmit={handleSave}
          noValidate
          className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5"
        >
          {(listing.admin_note || listing.rejection_reason) && (
            <div className="p-3.5 rounded-[10px] bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Admin review note:</strong>{' '}
              {listing.admin_note || listing.rejection_reason}. Saving your edits returns this
              property to the approval queue.
            </div>
          )}

          {/* Titles & Descriptions (RW / EN / FR) */}
          <div className="space-y-2" data-field="title">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-brand-ink">
                Title &amp; Description (RW / EN / FR) <span className="text-red-500">*</span>
              </label>
              <div className="inline-flex rounded-[8px] border border-brand-line bg-brand-bg-soft p-0.5 gap-0.5">
                {[
                  ['rw', '🇷🇼 RW'],
                  ['en', '🇬🇧 EN'],
                  ['fr', '🇫🇷 FR'],
                ].map(([code, lbl]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLangTab(code)}
                    className={`px-2.5 py-1 rounded-[6px] text-xs font-bold cursor-pointer transition-colors ${
                      langTab === code
                        ? 'bg-[#054E1E] text-white'
                        : 'text-brand-ink-soft hover:text-brand-ink'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {langTab === 'rw' && (
              <div className="space-y-2">
                <Input
                  value={form.titleRw}
                  onChange={(e) => {
                    updateField('titleRw', e.target.value);
                    setErrors((p) => ({ ...p, title: undefined }));
                  }}
                  placeholder="Title in Kinyarwanda"
                  className={`rounded-[9px] h-10 text-sm ${errors.title ? errClass : ''}`}
                />
                <Textarea
                  value={form.descriptionRw}
                  onChange={(e) => updateField('descriptionRw', e.target.value)}
                  rows={2}
                  placeholder="Description in Kinyarwanda"
                />
              </div>
            )}

            {langTab === 'en' && (
              <div className="space-y-2">
                <Input
                  value={form.titleEn}
                  onChange={(e) => {
                    updateField('titleEn', e.target.value);
                    setErrors((p) => ({ ...p, title: undefined }));
                  }}
                  placeholder="Title in English"
                  className={`rounded-[9px] h-10 text-sm ${errors.title ? errClass : ''}`}
                />
                <Textarea
                  value={form.descriptionEn}
                  onChange={(e) => updateField('descriptionEn', e.target.value)}
                  rows={2}
                  placeholder="Description in English"
                />
              </div>
            )}

            {langTab === 'fr' && (
              <div className="space-y-2">
                <Input
                  value={form.titleFr}
                  onChange={(e) => {
                    updateField('titleFr', e.target.value);
                    setErrors((p) => ({ ...p, title: undefined }));
                  }}
                  placeholder="Title in French"
                  className={`rounded-[9px] h-10 text-sm ${errors.title ? errClass : ''}`}
                />
                <Textarea
                  value={form.descriptionFr}
                  onChange={(e) => updateField('descriptionFr', e.target.value)}
                  rows={2}
                  placeholder="Description in French"
                />
              </div>
            )}
            {errors.title && <p className="text-xs text-red-600 font-medium">{errors.title}</p>}
          </div>

          {/* Category, Sub-Type, Condition, Deal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Property type <span className="text-red-500">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => {
                  const newCat = e.target.value;
                  const found = categories.find(
                    (c) => c.name_en === newCat || c.slug === newCat
                  );
                  const firstSub = (found?.subtypes || found?.subTypes || [])[0];
                  setForm((prev) => ({
                    ...prev,
                    category: newCat,
                    subType: firstSub ? firstSub.name_en : newCat,
                  }));
                }}
                className="w-full h-10 rounded-[9px] border border-brand-line bg-white px-3 text-sm text-brand-ink"
              >
                {categories.map((c) => (
                  <option key={c.slug || c.id} value={c.name_en}>
                    {tCat(c.slug || c.name_en)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">Sub-type</label>
              <select
                value={form.subType}
                onChange={(e) => updateField('subType', e.target.value)}
                disabled={subTypes.length === 0}
                className="w-full h-10 rounded-[9px] border border-brand-line bg-white px-3 text-sm text-brand-ink disabled:opacity-60"
              >
                {subTypes.length > 0 ? (
                  subTypes.map((s) => (
                    <option key={s.slug || s.id} value={s.name_en}>
                      {tCat(s.slug || s.name_en)}
                    </option>
                  ))
                ) : (
                  <option value={form.category}> </option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">Condition</label>
              <select
                value={form.condition}
                onChange={(e) => updateField('condition', e.target.value)}
                className="w-full h-10 rounded-[9px] border border-brand-line bg-white px-3 text-sm text-brand-ink"
              >
                <option value="Finished">Finished / Titled</option>
                <option value="Under construction">Under construction</option>
                <option value="Serviced plot">Serviced plot</option>
                <option value="Auction (Cyamunara)">Auction (Cyamunara)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Listing for <span className="text-red-500">*</span>
              </label>
              <select
                value={form.deal}
                onChange={(e) => updateField('deal', e.target.value)}
                className="w-full h-10 rounded-[9px] border border-brand-line bg-white px-3 text-sm text-brand-ink"
              >
                <option value="sale">For sale</option>
                <option value="rent">For rent</option>
              </select>
            </div>
          </div>

          {/* Rental Terms, Price, Size */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {form.deal === 'rent' && (
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  Rental terms
                </label>
                <Input
                  value={form.rentalTerms}
                  onChange={(e) => updateField('rentalTerms', e.target.value)}
                  placeholder="e.g. 12-month lease"
                  className="rounded-[9px] h-10 text-sm"
                />
              </div>
            )}

            <div className={form.deal === 'rent' ? '' : 'sm:col-span-2'} data-field="priceRwf">
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Price (RWF) <span className="text-red-500">*</span>
              </label>
              <Input
                type="number"
                value={form.priceRwf}
                onChange={(e) => updateField('priceRwf', e.target.value)}
                className={`rounded-[9px] h-10 text-sm font-semibold ${
                  errors.priceRwf ? errClass : ''
                }`}
              />
              {errors.priceRwf && (
                <p className="text-xs text-red-600 font-medium mt-1">{errors.priceRwf}</p>
              )}
            </div>

            <div data-field="sizeValue">
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Size (m²) <span className="text-red-500">*</span>
              </label>
              <Input
                type="number"
                value={form.sizeValue}
                onChange={(e) => updateField('sizeValue', e.target.value)}
                className={`rounded-[9px] h-10 text-sm ${errors.sizeValue ? errClass : ''}`}
              />
              {errors.sizeValue && (
                <p className="text-xs text-red-600 font-medium mt-1">{errors.sizeValue}</p>
              )}
            </div>
          </div>

          {/* Optional Rooms & Features */}
          <div className="p-4 rounded-[12px] border border-brand-line space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink mb-1">
                  <BedDouble className="w-3.5 h-3.5 text-[#054E1E]" /> Bedrooms
                </label>
                <Input
                  type="number"
                  min="0"
                  value={form.bedrooms}
                  onChange={(e) => updateField('bedrooms', e.target.value)}
                  className="h-10 text-sm"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink mb-1">
                  <Bath className="w-3.5 h-3.5 text-[#054E1E]" /> Bathrooms
                </label>
                <Input
                  type="number"
                  min="0"
                  value={form.bathrooms}
                  onChange={(e) => updateField('bathrooms', e.target.value)}
                  className="h-10 text-sm"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink mb-1">
                  <Car className="w-3.5 h-3.5 text-[#054E1E]" /> Garages
                </label>
                <Input
                  type="number"
                  min="0"
                  value={form.garages}
                  onChange={(e) => updateField('garages', e.target.value)}
                  className="h-10 text-sm"
                />
              </div>
            </div>

            {Array.isArray(featureCatalog) && featureCatalog.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {featureCatalog.map((feat) => {
                  const slug = feat.slug || feat.key || feat.name_en;
                  const active = form.features.includes(slug);
                  return (
                    <button
                      key={feat.id || slug}
                      type="button"
                      onClick={() => toggleFeature(slug)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'bg-[#054E1E] text-white border-[#054E1E]'
                          : 'bg-brand-bg-soft text-brand-ink border-brand-line'
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-[#CF9A3F]" />}
                      <span>{tFeature ? tFeature(slug) : feat.name_en}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* UPI, Owner Name, Owner Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">UPI Number</label>
              <Input
                value={form.upiNumber}
                onChange={(e) => updateField('upiNumber', e.target.value)}
                placeholder="1/02/09/04/432"
                className="h-10 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Owner Name (hidden)
              </label>
              <Input
                value={form.ownerName}
                onChange={(e) => updateField('ownerName', e.target.value)}
                className="h-10 text-sm"
              />
            </div>
            <div data-field="ownerPhone">
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                <Phone className="w-3.5 h-3.5 inline mr-1 text-[#054E1E]" />
                Owner Phone (hidden)
              </label>
              <Input
                type="tel"
                value={form.ownerPhone}
                onChange={(e) => updateField('ownerPhone', e.target.value)}
                placeholder="+250 788... or +1..."
                className={`h-10 text-sm ${errors.ownerPhone ? errClass : ''}`}
              />
              {errors.ownerPhone && (
                <p className="text-xs text-red-600 font-medium mt-1">{errors.ownerPhone}</p>
              )}
            </div>
          </div>

          {/* Photos Manager */}
          <div
            data-field="photos"
            className={`p-4 rounded-[12px] border bg-brand-bg-soft/30 space-y-3 ${
              errors.photos ? 'border-red-500' : 'border-brand-line'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold text-brand-ink">
                  Property Photos ({photos.length} / 3 minimum)
                </h4>
                <p className="text-[11px] text-brand-ink-soft">
                  Large phone photos are automatically compressed for reliable upload.
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#054E1E] text-white text-xs font-bold cursor-pointer hover:bg-[#033715]">
                {uploadingPhotoText ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploadingPhotoText ? 'Uploading...' : 'Add Photos'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={Boolean(uploadingPhotoText)}
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            {uploadingPhotoText && (
              <div className="text-xs font-semibold text-[#054E1E]">{uploadingPhotoText}</div>
            )}

            {loadingPhotos ? (
              <div className="text-xs text-brand-ink-soft">Loading photos...</div>
            ) : photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {photos.map((p, i) => {
                  const raw = typeof p === 'string' ? p : p.file_path || p.filePath;
                  const url = mediaUrl(raw);
                  const photoId = typeof p === 'object' ? p.id : null;
                  return (
                    <div
                      key={photoId || `${url}-${i}`}
                      className="relative h-24 rounded-[9px] overflow-hidden border border-brand-line bg-brand-bg-soft"
                    >
                      <img src={url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                      {i === 0 && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#054E1E] text-white text-[10px] font-bold">
                          Cover
                        </span>
                      )}
                      {photoId && (
                        <button
                          type="button"
                          onClick={() => handlePhotoDelete(photoId)}
                          className="absolute top-1 right-1 p-1 rounded bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                          title="Delete photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs font-semibold text-red-600">
                No photos uploaded yet. Please add at least 3 real photos.
              </div>
            )}
            {errors.photos && <p className="text-xs text-red-600 font-medium">{errors.photos}</p>}
          </div>

          {/* Video Tour Manager */}
          <div
            data-field="video"
            className="p-4 rounded-[12px] border border-brand-line bg-brand-bg-soft/30 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-ink">
                <Film className="w-4 h-4 text-[#054E1E]" />
                <span>Video Tour (YouTube URL or MP4/WebM/MOV max 100 MB)</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#054E1E] text-white text-xs font-bold cursor-pointer hover:bg-[#033715]">
                  {uploadingVideoPct !== null ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploadingVideoPct !== null
                      ? `Uploading (${uploadingVideoPct}%)`
                      : 'Upload Video (<= 100 MB)'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={uploadingVideoPct !== null}
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                </label>
                {form.videoUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveVideo}
                    className="px-2.5 py-1.5 rounded-[8px] border border-red-200 bg-red-50 text-red-600 text-xs font-bold cursor-pointer"
                  >
                    Remove Video
                  </button>
                )}
              </div>
            </div>
            <Input
              value={form.videoUrl}
              onChange={(e) => updateField('videoUrl', e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className={`h-10 text-xs bg-white ${errors.video ? errClass : ''}`}
            />
            {rawYtEmbed && (
              <div className="text-[11px] text-[#054E1E] font-semibold">
                Valid YouTube video detected.
              </div>
            )}
            {errors.video && <p className="text-xs text-red-600 font-medium">{errors.video}</p>}
          </div>

          {/* Map Pin */}
          <div className="p-4 rounded-[12px] border border-brand-line bg-brand-bg-soft/30 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink">
              <MapPin className="w-3.5 h-3.5 text-[#054E1E]" />
              <span>Property Location Map Pin (optional)</span>
            </label>
            <PropertyMap
              interactive={true}
              latitude={form.latitude}
              longitude={form.longitude}
              zoom={form.mapZoom}
              district={listing.location?.district || listing.dist}
              province={listing.location?.province || listing.prov}
              onChange={({ latitude, longitude, mapZoom }) =>
                setForm((prev) => ({
                  ...prev,
                  latitude,
                  longitude,
                  mapZoom: mapZoom ?? prev.mapZoom,
                }))
              }
              height="220px"
            />
          </div>

          {/* VIP Option */}
          <div
            data-field="vipWasPriceRwf"
            className="p-4 rounded-[12px] bg-[#FFFDF6] border border-[#CF9A3F] space-y-3"
          >
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(form.isVip)}
                onChange={(e) => updateField('isVip', e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#054E1E] cursor-pointer"
              />
              <span className="text-xs sm:text-sm text-brand-ink leading-relaxed">
                <strong>⭐ List as VIP exclusive deal.</strong> Shown only to VIP subscribers for{' '}
                {settings?.vipDays || 7} days, then public.
              </span>
            </label>

            {form.isVip && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-brand-ink mb-1">
                    Normal public price (RWF)
                  </label>
                  <Input
                    type="number"
                    value={form.vipWasPriceRwf}
                    onChange={(e) => updateField('vipWasPriceRwf', e.target.value)}
                    className={`h-10 text-sm bg-white ${
                      errors.vipWasPriceRwf ? errClass : ''
                    }`}
                  />
                  {errors.vipWasPriceRwf && (
                    <p className="text-xs text-red-600 font-medium mt-1">
                      {errors.vipWasPriceRwf}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-brand-ink mb-1">
                    Discount reason
                  </label>
                  <Input
                    value={form.vipReason}
                    onChange={(e) => updateField('vipReason', e.target.value)}
                    className="h-10 text-sm bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Summary Error */}
          {(errors.form || Object.values(errors).some(Boolean)) && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-[9px] bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span className="leading-snug">
                {errors.form || Object.values(errors).find(Boolean)}
              </span>
            </div>
          )}

          {/* Footer */}
          <div className="pt-2 border-t border-brand-line flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => onClose?.()}
              className="rounded-[9px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isBusy}
              className="rounded-[9px] font-semibold bg-[#054E1E] hover:bg-[#033715] text-white"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  Saving changes...
                </>
              ) : (
                'Save Property Changes'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
