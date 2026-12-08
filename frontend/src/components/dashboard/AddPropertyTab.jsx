import React, { useState, useMemo, useRef } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '../ui/card';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import { Button } from '../ui/button';
import { LocationCascade } from '../LocationCascade';
import { PropertyMap } from '../PropertyMap';
import { listingsApi } from '../../api/listings';
import { useApp } from '../../context/AppContext';
import { compressImageFile } from '../../utils/imageCompress';
import { isValidVideoTourInput } from '../../utils/video';
import {
  isValidInternationalPhone,
  normalizeInternationalPhone,
} from '../../utils/validators';
import {
  AlertTriangle,
  ArrowRight,
  Bath,
  BedDouble,
  Car,
  Check,
  FileText,
  Film,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';

const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const errorInputClass = 'border-red-500 ring-1 ring-red-500/20';

const emptyForm = {
  titleRw: '',
  titleEn: '',
  titleFr: '',
  descriptionRw: '',
  descriptionEn: '',
  descriptionFr: '',
  category: 'Residential',
  subType: 'Houses',
  condition: 'Finished',
  deal: 'sale',
  rentalTerms: '',
  priceRwf: '',
  sizeValue: '',
  sizeUnit: 'sqm',
  villageId: '',
  provinceName: '',
  districtName: '',
  locationComplete: false,
  bedrooms: '',
  bathrooms: '',
  garages: '',
  features: [],
  videoMode: 'youtube', // 'youtube' | 'upload'
  videoUrl: '',
  videoFile: null,
  latitude: null,
  longitude: null,
  mapZoom: null,
  upiNumber: '',
  ownershipDoc: null,
  ownerName: '',
  ownerPhone: '',
  isVip: false,
  vipWasPriceRwf: '',
  vipReason: '',
  photos: [],
};

export const AddPropertyTab = ({ onCancel, onSuccess }) => {
  const { categories, features: featureCatalog, settings, tCat, tFeature } = useApp();
  const formRef = useRef(null);
  const [formData, setFormData] = useState(emptyForm);
  const [langTab, setLangTab] = useState('en'); // 'rw' | 'en' | 'fr'
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [videoRecovery, setVideoRecovery] = useState(null); // { listingId, error, youtubeUrl }
  const [photoPreviews, setPhotoPreviews] = useState([]);
  const [cascadeKey, setCascadeKey] = useState(0);

  const clearError = (...keys) =>
    setErrors((prev) => {
      if (!keys.some((k) => prev[k]) && !prev.form) return prev;
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      delete next.form;
      return next;
    });

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearError(field);
    if (['titleEn', 'titleRw', 'titleFr'].includes(field)) clearError('title');
  };

  const toggleFeature = (key) => {
    setFormData((prev) => {
      const exists = prev.features.includes(key);
      return {
        ...prev,
        features: exists
          ? prev.features.filter((f) => f !== key)
          : [...prev.features, key],
      };
    });
  };

  const setLocation = ({ locationId, province, district, selected }) => {
    setFormData((prev) => ({
      ...prev,
      villageId: locationId,
      provinceName: province || '',
      districtName: district || '',
      locationComplete: !!selected?.village,
    }));
    clearError('villageId');
  };

  const handlePhotosSelect = (e) => {
    const newFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (newFiles.length === 0) return;
    const combined = [...formData.photos, ...newFiles].slice(0, 8);
    photoPreviews.forEach((u) => URL.revokeObjectURL(u));
    setFormData((prev) => ({ ...prev, photos: combined }));
    setPhotoPreviews(combined.map((f) => URL.createObjectURL(f)));
    clearError('photos');
  };

  const handleVideoFileSelect = (e) => {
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
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        video: 'Video file must be 100 MB or smaller.',
      }));
      return;
    }
    clearError('video');
    setFormData((prev) => ({ ...prev, videoFile: file, videoUrl: '' }));
  };

  const removePhotoAt = (idx) => {
    const nextFiles = formData.photos.filter((_, i) => i !== idx);
    photoPreviews.forEach((u) => URL.revokeObjectURL(u));
    setFormData((prev) => ({ ...prev, photos: nextFiles }));
    setPhotoPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
  };

  const selectedCatObj = useMemo(
    () =>
      categories.find(
        (c) => c.name_en === formData.category || c.slug === formData.category
      ) || categories[0],
    [categories, formData.category]
  );

  const subTypes = useMemo(
    () => selectedCatObj?.subtypes || selectedCatObj?.subTypes || [],
    [selectedCatObj]
  );

  const isRent = formData.deal === 'rent';

  const scrollToFirstError = (eObj) => {
    const firstKey = Object.keys(eObj)[0];
    if (!firstKey || !formRef.current) return;
    const el = formRef.current.querySelector(`[data-field="${firstKey}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const validate = () => {
    const e = {};
    if (!(formData.titleEn.trim() || formData.titleRw.trim() || formData.titleFr.trim())) {
      e.title = 'Enter a property title in at least one language (RW / EN / FR)';
    }
    if (!formData.priceRwf || Number(formData.priceRwf) <= 0) {
      e.priceRwf = 'Enter a valid price in RWF';
    }
    if (!formData.sizeValue || Number(formData.sizeValue) <= 0) {
      e.sizeValue = 'Enter a valid size in m²';
    }
    if (!formData.villageId || !formData.locationComplete) {
      e.villageId = 'Select the location down to the Village level';
    }
    if (!formData.photos || formData.photos.length < 3) {
      e.photos = `Please upload at least 3 photos (${formData.photos?.length || 0}/3 selected)`;
    }
    if (
      formData.videoMode === 'youtube' &&
      formData.videoUrl.trim() &&
      !isValidVideoTourInput(formData.videoUrl)
    ) {
      e.video = 'Enter a valid YouTube URL or switch to MP4/WebM/MOV upload.';
    }
    if (formData.videoMode === 'upload' && formData.videoFile) {
      if (!ALLOWED_VIDEO_TYPES.includes(formData.videoFile.type)) {
        e.video = 'Only MP4, WebM, or MOV video files are supported.';
      } else if (formData.videoFile.size > MAX_VIDEO_SIZE_BYTES) {
        e.video = 'Video file must be 100 MB or smaller.';
      }
    }
    if (formData.ownerPhone.trim() && !isValidInternationalPhone(formData.ownerPhone.trim())) {
      e.ownerPhone =
        'Enter a valid Rwanda or international phone number (e.g. +250 788 123 456 or +1 415 555 0199).';
    }
    if (
      formData.isVip &&
      formData.vipWasPriceRwf &&
      Number(formData.vipWasPriceRwf) <= Number(formData.priceRwf)
    ) {
      e.vipWasPriceRwf = 'Normal public price must be higher than the VIP price.';
    }
    setErrors(e);
    if (Object.keys(e).length > 0) {
      scrollToFirstError(e);
    }
    return Object.keys(e).length === 0;
  };

  const finishSubmissionSuccess = async () => {
    const { data: mine } = await listingsApi.getMine();
    photoPreviews.forEach((u) => URL.revokeObjectURL(u));
    setFormData(emptyForm);
    setPhotoPreviews([]);
    setVideoRecovery(null);
    setUploadStatus('');
    setUploadPercent(0);
    setCascadeKey((n) => n + 1);
    onSuccess?.(mine || []);
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setUploadPercent(0);
    setUploadStatus('Creating property record...');
    let createdListingId = null;

    try {
      const catLower = String(formData.category || '').toLowerCase();
      const legacyType = catLower.includes('land') ? 'land' : 'house';

      const parseOptInt = (v) => {
        if (v === '' || v === null || v === undefined) return null;
        const n = Number(v);
        return Number.isInteger(n) && n >= 0 ? n : null;
      };

      const normalizedOwnerPhone = formData.ownerPhone.trim()
        ? normalizeInternationalPhone(formData.ownerPhone.trim())
        : undefined;

      const { data } = await listingsApi.create({
        villageId: formData.villageId,
        type: legacyType,
        deal: formData.deal || 'sale',
        category: formData.category || 'Residential',
        subType: formData.subType || formData.category || 'Houses',
        condition: formData.condition || undefined,
        rentalTerms: isRent ? formData.rentalTerms || undefined : undefined,
        titleEn: formData.titleEn || formData.titleRw || formData.titleFr || undefined,
        titleRw: formData.titleRw || undefined,
        titleFr: formData.titleFr || undefined,
        descriptionEn:
          formData.descriptionEn || formData.descriptionRw || formData.descriptionFr || undefined,
        descriptionRw: formData.descriptionRw || undefined,
        descriptionFr: formData.descriptionFr || undefined,
        priceRwf: Number(formData.priceRwf),
        sizeValue: Number(formData.sizeValue),
        sizeUnit: 'sqm',
        bedrooms: parseOptInt(formData.bedrooms),
        bathrooms: parseOptInt(formData.bathrooms),
        garages: parseOptInt(formData.garages),
        features: formData.features || [],
        videoUrl:
          formData.videoMode === 'youtube' && formData.videoUrl.trim()
            ? formData.videoUrl.trim()
            : undefined,
        latitude: formData.latitude ?? null,
        longitude: formData.longitude ?? null,
        mapZoom: formData.mapZoom ?? null,
        upiNumber: formData.upiNumber || undefined,
        ownerName: formData.ownerName || undefined,
        ownerPhone: normalizedOwnerPhone,
        isVip: Boolean(formData.isVip),
        vipWasPriceRwf:
          formData.isVip && formData.vipWasPriceRwf
            ? Number(formData.vipWasPriceRwf)
            : undefined,
        vipReason: formData.isVip && formData.vipReason ? formData.vipReason : undefined,
      });

      createdListingId = data?.id;
      const totalPhotos = formData.photos.length;
      let uploadedPhotosCount = 0;

      try {
        for (let i = 0; i < totalPhotos; i += 1) {
          setUploadStatus(`Optimizing & uploading photo ${i + 1} of ${totalPhotos}...`);
          const prepared = await compressImageFile(formData.photos[i]);
          await listingsApi.addPhoto(createdListingId, prepared, i, {
            onProgress: (pct) => {
              const overall = Math.round(((i + pct / 100) / totalPhotos) * 100);
              setUploadPercent(overall);
              setUploadStatus(`Uploading photo ${i + 1} of ${totalPhotos} (${pct}%)...`);
            },
          });
          uploadedPhotosCount += 1;
        }
      } catch (photoErr) {
        // Atomic rollback so zero 0-photo or partial-photo PENDING listings reach Admin
        if (createdListingId) {
          await listingsApi.delete(createdListingId).catch(() => {});
        }
        throw new Error(
          `Photo ${uploadedPhotosCount + 1}/${totalPhotos} failed to upload (${
            photoErr?.message || 'network issue'
          }). No incomplete listing was submitted please check your internet and try again.`
        );
      }

      if (formData.videoMode === 'upload' && formData.videoFile) {
        try {
          setUploadPercent(0);
          setUploadStatus('Photos saved cleanly. Uploading video tour...');
          await listingsApi.uploadVideo(createdListingId, formData.videoFile, {
            onProgress: (pct) => {
              setUploadPercent(pct);
              setUploadStatus(`Uploading video tour (${pct}%)...`);
            },
          });
        } catch (vidErr) {
          // Photos >= 3 succeeded; allow recovering video without losing listing
          setVideoRecovery({
            listingId: createdListingId,
            error: vidErr?.message || 'Video upload failed.',
            youtubeUrl: '',
          });
          setUploadStatus('');
          setIsSubmitting(false);
          return;
        }
      }

      await finishSubmissionSuccess();
    } catch (err) {
      setErrors({ form: err.message || 'Failed to submit property listing.' });
      setUploadStatus('');
      setUploadPercent(0);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryVideoUpload = async () => {
    if (!videoRecovery?.listingId || !formData.videoFile) return;
    setIsSubmitting(true);
    setUploadPercent(0);
    setUploadStatus('Retrying video upload...');
    try {
      await listingsApi.uploadVideo(videoRecovery.listingId, formData.videoFile, {
        onProgress: (pct) => {
          setUploadPercent(pct);
          setUploadStatus(`Uploading video tour (${pct}%)...`);
        },
      });
      await finishSubmissionSuccess();
    } catch (err) {
      setVideoRecovery((prev) => ({
        ...prev,
        error: err?.message || 'Retry failed.',
      }));
      setUploadStatus('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveRecoveryYoutube = async () => {
    if (!videoRecovery?.listingId) return;
    const yt = (videoRecovery.youtubeUrl || '').trim();
    if (!yt || !isValidVideoTourInput(yt)) {
      setVideoRecovery((prev) => ({
        ...prev,
        error: 'Enter a valid YouTube URL or choose Continue Without Video.',
      }));
      return;
    }
    setIsSubmitting(true);
    try {
      await listingsApi.update(videoRecovery.listingId, { videoUrl: yt });
      await finishSubmissionSuccess();
    } catch (err) {
      setVideoRecovery((prev) => ({
        ...prev,
        error: err?.message || 'Failed to attach YouTube link.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const ownerUnlockFee = settings?.ownerUnlockFee || 200;
  const fieldErrorSummary =
    errors.form || Object.entries(errors).find(([k, v]) => k !== 'form' && v)?.[1];

  return (
    <Card className="rounded-[12px] border-brand-line bg-white shadow-sm overflow-hidden">
      <CardHeader className="p-5 sm:p-6 border-b border-brand-line">
        <CardTitle className="text-xl font-bold text-brand-ink">
          Post a new listing
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm text-brand-ink-soft mt-1">
          Submit verified property details. Every listing goes to the Admin approval queue before going public.
        </CardDescription>
      </CardHeader>

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <CardContent className="p-5 sm:p-7 space-y-5">
          {/* 1. Title & Description (RW / EN / FR tabs) */}
          <div className="space-y-2" data-field="title">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-brand-ink">
                Title (RW / EN / FR tabs) <span className="text-red-500">*</span>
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
                  value={formData.titleRw}
                  onChange={(e) => updateField('titleRw', e.target.value)}
                  placeholder="e.g. Ikibanza cyo guturamo kireba imisozi Remera"
                  className={`rounded-[9px] h-11 pl-3 text-sm ${errors.title ? errorInputClass : ''}`}
                />
                <Textarea
                  value={formData.descriptionRw}
                  onChange={(e) => updateField('descriptionRw', e.target.value)}
                  rows={2}
                  placeholder="Ibisobanuro by'umutungo mu Kinyarwanda..."
                />
              </div>
            )}

            {langTab === 'en' && (
              <div className="space-y-2">
                <Input
                  value={formData.titleEn}
                  onChange={(e) => updateField('titleEn', e.target.value)}
                  placeholder="e.g. Residential plot with mountain view Remera"
                  className={`rounded-[9px] h-11 pl-3 text-sm ${errors.title ? errorInputClass : ''}`}
                />
                <Textarea
                  value={formData.descriptionEn}
                  onChange={(e) => updateField('descriptionEn', e.target.value)}
                  rows={2}
                  placeholder="Property description in English..."
                />
              </div>
            )}

            {langTab === 'fr' && (
              <div className="space-y-2">
                <Input
                  value={formData.titleFr}
                  onChange={(e) => updateField('titleFr', e.target.value)}
                  placeholder="e.g. Parcelle résidentielle avec vue sur montagne Remera"
                  className={`rounded-[9px] h-11 pl-3 text-sm ${errors.title ? errorInputClass : ''}`}
                />
                <Textarea
                  value={formData.descriptionFr}
                  onChange={(e) => updateField('descriptionFr', e.target.value)}
                  rows={2}
                  placeholder="Description du bien en Français..."
                />
              </div>
            )}
            {errors.title && <p className="text-xs text-red-600 font-medium">{errors.title}</p>}
          </div>

          {/* 2. Property type, Sub-type, Condition, Listing for */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Property type <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.category}
                onChange={(e) => {
                  const newCat = e.target.value;
                  updateField('category', newCat);
                  const found = categories.find(
                    (c) => c.name_en === newCat || c.slug === newCat
                  );
                  const firstSub = (found?.subtypes || found?.subTypes || [])[0];
                  updateField('subType', firstSub ? firstSub.name_en : newCat);
                }}
                className="w-full h-11 rounded-[9px] border border-brand-line bg-white px-3 text-sm font-medium text-brand-ink focus:outline-none focus:border-[#054E1E]"
              >
                {categories.map((c) => (
                  <option key={c.slug || c.id} value={c.name_en}>
                    {tCat(c.slug || c.name_en)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Sub-type
              </label>
              <select
                value={formData.subType}
                onChange={(e) => updateField('subType', e.target.value)}
                disabled={subTypes.length === 0}
                className="w-full h-11 rounded-[9px] border border-brand-line bg-white px-3 text-sm font-medium text-brand-ink focus:outline-none focus:border-[#054E1E] disabled:opacity-60 disabled:bg-brand-bg-soft"
              >
                {subTypes.length > 0 ? (
                  subTypes.map((s) => (
                    <option key={s.slug || s.id} value={s.name_en}>
                      {tCat(s.slug || s.name_en)}
                    </option>
                  ))
                ) : (
                  <option value={formData.category}> </option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Condition
              </label>
              <select
                value={formData.condition}
                onChange={(e) => updateField('condition', e.target.value)}
                className="w-full h-11 rounded-[9px] border border-brand-line bg-white px-3 text-sm font-medium text-brand-ink focus:outline-none focus:border-[#054E1E]"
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
                value={formData.deal}
                onChange={(e) => updateField('deal', e.target.value)}
                className="w-full h-11 rounded-[9px] border border-brand-line bg-white px-3 text-sm font-medium text-brand-ink focus:outline-none focus:border-[#054E1E]"
              >
                <option value="sale">🏷️ For sale</option>
                <option value="rent">🔑 For rent</option>
              </select>
            </div>
          </div>

          {/* 3. Rental terms (if for rent), Price, Size (m²) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {isRent && (
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-1">
                  Rental terms (if for rent)
                </label>
                <Input
                  value={formData.rentalTerms}
                  onChange={(e) => updateField('rentalTerms', e.target.value)}
                  placeholder="e.g. 12-month lease · 2 months deposit"
                  className="rounded-[9px] h-11 pl-3 text-sm"
                />
              </div>
            )}

            <div className={isRent ? '' : 'sm:col-span-2'} data-field="priceRwf">
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Price (RWF · monthly rent if for rent) <span className="text-red-500">*</span>
              </label>
              <Input
                type="number"
                value={formData.priceRwf}
                onChange={(e) => updateField('priceRwf', e.target.value)}
                placeholder={isRent ? 'e.g. 650000' : 'e.g. 18500000'}
                className={`rounded-[9px] h-11 pl-3 text-sm font-semibold ${
                  errors.priceRwf ? errorInputClass : ''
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
                value={formData.sizeValue}
                onChange={(e) => updateField('sizeValue', e.target.value)}
                placeholder="e.g. 600"
                className={`rounded-[9px] h-11 pl-3 text-sm ${
                  errors.sizeValue ? errorInputClass : ''
                }`}
              />
              {errors.sizeValue && (
                <p className="text-xs text-red-600 font-medium mt-1">{errors.sizeValue}</p>
              )}
            </div>
          </div>

          {/* 4. Village (cascades from Province) */}
          <div data-field="villageId">
            <label className="block text-xs font-semibold text-brand-ink mb-1">
              Village (cascades from Province → District → Sector → Cell → Village){' '}
              <span className="text-red-500">*</span>
            </label>
            <LocationCascade
              key={cascadeKey}
              deepest="village"
              invalid={!!errors.villageId}
              onChange={setLocation}
            />
            {errors.villageId && (
              <p className="text-xs text-red-600 font-medium mt-1">{errors.villageId}</p>
            )}
          </div>

          {/* 4B. Optional Pin Location on Map */}
          <div className="p-4 rounded-[12px] border border-brand-line bg-brand-bg-soft/30 space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink">
              <MapPin className="w-3.5 h-3.5 text-[#054E1E]" />
              <span>Exact property pin on map</span>
              <span className="text-brand-ink-soft font-normal">(optional)</span>
            </label>
            <PropertyMap
              interactive={true}
              latitude={formData.latitude}
              longitude={formData.longitude}
              zoom={formData.mapZoom}
              district={formData.districtName}
              province={formData.provinceName}
              onChange={({ latitude, longitude, mapZoom }) =>
                setFormData((prev) => ({
                  ...prev,
                  latitude,
                  longitude,
                  mapZoom: mapZoom ?? prev.mapZoom,
                }))
              }
              height="260px"
            />
          </div>

          {/* 4C. Optional Property Details: Bedrooms, Bathrooms, Garages & Features */}
          <div className="p-4 rounded-[12px] border border-brand-line bg-white space-y-4">
            <div>
              <span className="text-xs font-bold text-brand-ink uppercase tracking-wider">
                Property Details <span className="text-brand-ink-soft font-normal lowercase">(optional leave blank for land/plots)</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-2.5">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink mb-1">
                    <BedDouble className="w-3.5 h-3.5 text-[#054E1E]" />
                    Bedrooms
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.bedrooms}
                    onChange={(e) => updateField('bedrooms', e.target.value)}
                    placeholder="e.g. 4"
                    className="rounded-[9px] h-10 pl-3 text-sm"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink mb-1">
                    <Bath className="w-3.5 h-3.5 text-[#054E1E]" />
                    Bathrooms
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.bathrooms}
                    onChange={(e) => updateField('bathrooms', e.target.value)}
                    placeholder="e.g. 3"
                    className="rounded-[9px] h-10 pl-3 text-sm"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink mb-1">
                    <Car className="w-3.5 h-3.5 text-[#054E1E]" />
                    Garages / Parking
                  </label>
                  <Input
                    type="number"
                    min="0"
                    value={formData.garages}
                    onChange={(e) => updateField('garages', e.target.value)}
                    placeholder="e.g. 2"
                    className="rounded-[9px] h-10 pl-3 text-sm"
                  />
                </div>
              </div>
            </div>

            {Array.isArray(featureCatalog) && featureCatalog.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-brand-ink mb-2">
                  Features <span className="text-brand-ink-soft font-normal">(optional select what applies)</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {featureCatalog.map((feat) => {
                    const featSlug = feat.slug || feat.key || feat.name_en;
                    const active = formData.features.includes(featSlug);
                    return (
                      <button
                        key={feat.id || featSlug}
                        type="button"
                        onClick={() => toggleFeature(featSlug)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#054E1E] text-white border-[#054E1E] shadow-2xs'
                            : 'bg-brand-bg-soft/60 text-brand-ink border-brand-line hover:border-[#054E1E]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3 text-[#CF9A3F]" />}
                        <span>{tFeature ? tFeature(featSlug) : feat.name_en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 5. UPI number & Ownership proof (admins only) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                UPI number
              </label>
              <Input
                value={formData.upiNumber}
                onChange={(e) => updateField('upiNumber', e.target.value)}
                placeholder="1/02/09/04/432"
                className="rounded-[9px] h-11 pl-3 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Ownership proof (admins only)
              </label>
              <label className="h-11 px-3 rounded-[9px] border border-brand-line bg-brand-bg-soft/40 flex items-center justify-between cursor-pointer hover:border-[#054E1E]">
                <span className="text-xs text-brand-ink-soft truncate flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#054E1E] shrink-0" />
                  {formData.ownershipDoc
                    ? formData.ownershipDoc.name
                    : 'Upload land title / mandate (private)'}
                </span>
                <span className="text-xs font-bold text-[#054E1E] shrink-0 ml-2">Browse</span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => updateField('ownershipDoc', e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* 6. Photos (min 3) */}
          <div data-field="photos">
            <label className="block text-xs font-semibold text-brand-ink mb-1">
              Photos (min 3 · first photo is cover · auto-compressed for mobile) <span className="text-red-500">*</span>
            </label>
            <div
              className={`p-4 border border-dashed rounded-[10px] bg-brand-bg-soft/30 ${
                errors.photos ? 'border-red-500' : 'border-brand-line'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-brand-line rounded-[9px] text-xs font-semibold text-brand-ink shadow-2xs hover:border-[#054E1E] hover:text-[#054E1E] transition-all">
                  <Upload className="w-3.5 h-3.5 text-[#054E1E]" />
                  <span>Select property photos (min 3)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handlePhotosSelect}
                    className="hidden"
                  />
                </label>
                <span className="text-xs font-semibold text-brand-ink-soft">
                  {formData.photos.length} / 3 minimum selected
                </span>
              </div>

              {photoPreviews.length > 0 && (
                <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {photoPreviews.map((url, i) => (
                    <div
                      key={url}
                      className="relative h-20 rounded-[9px] overflow-hidden border border-brand-line"
                    >
                      <img
                        src={url}
                        alt={`Photo ${i + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {i === 0 && (
                        <span className="absolute bottom-1 left-1 bg-[#054E1E] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removePhotoAt(i)}
                        className="absolute top-1 right-1 p-0.5 bg-black/65 text-white rounded cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {errors.photos && (
              <p className="text-xs text-red-600 font-medium mt-1">{errors.photos}</p>
            )}
          </div>

          {/* 6B. Optional Video Tour (YouTube Link or MP4/WebM/MOV upload <= 100 MB) */}
          <div
            data-field="video"
            className="p-4 rounded-[12px] border border-brand-line bg-brand-bg-soft/30 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink">
                <Film className="w-3.5 h-3.5 text-[#054E1E]" />
                <span>Property Video Tour</span>
                <span className="text-brand-ink-soft font-normal">(optional · max 100 MB)</span>
              </label>
              <div className="inline-flex rounded-[8px] border border-brand-line bg-white p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => updateField('videoMode', 'youtube')}
                  className={`px-2.5 py-1 rounded-[6px] text-xs font-bold cursor-pointer transition-colors ${
                    formData.videoMode === 'youtube'
                      ? 'bg-[#054E1E] text-white'
                      : 'text-brand-ink-soft hover:text-brand-ink'
                  }`}
                >
                  YouTube link
                </button>
                <button
                  type="button"
                  onClick={() => updateField('videoMode', 'upload')}
                  className={`px-2.5 py-1 rounded-[6px] text-xs font-bold cursor-pointer transition-colors ${
                    formData.videoMode === 'upload'
                      ? 'bg-[#054E1E] text-white'
                      : 'text-brand-ink-soft hover:text-brand-ink'
                  }`}
                >
                  Upload Video (max 100 MB)
                </button>
              </div>
            </div>

            {formData.videoMode === 'youtube' ? (
              <Input
                value={formData.videoUrl}
                onChange={(e) => {
                  updateField('videoUrl', e.target.value);
                  clearError('video');
                }}
                placeholder="https://www.youtube.com/watch?v=..."
                className={`rounded-[9px] h-10 pl-3 text-sm bg-white ${
                  errors.video ? errorInputClass : ''
                }`}
              />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-dashed border-brand-line rounded-[9px] p-3">
                <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 bg-brand-bg-soft border border-brand-line rounded-[8px] text-xs font-semibold text-brand-ink hover:border-[#054E1E]">
                  <Upload className="w-3.5 h-3.5 text-[#054E1E]" />
                  <span>Choose MP4, WebM, or MOV (max 100 MB)</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleVideoFileSelect}
                    className="hidden"
                  />
                </label>
                {formData.videoFile ? (
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#054E1E]">
                    <span className="truncate max-w-[200px]">
                      {formData.videoFile.name} (
                      {(formData.videoFile.size / (1024 * 1024)).toFixed(1)} MB)
                    </span>
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, videoFile: null }))}
                      className="text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-brand-ink-soft">No video selected</span>
                )}
              </div>
            )}
            {errors.video && <p className="text-xs text-red-600 font-medium">{errors.video}</p>}
          </div>

          {/* 7. Owner name (hidden) & Owner phone (hidden · unlock fee) */}
          <div
            data-field="ownerPhone"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 rounded-[10px] bg-brand-bg-soft/50 border border-brand-line"
          >
            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                Owner name (hidden)
              </label>
              <Input
                value={formData.ownerName}
                onChange={(e) => updateField('ownerName', e.target.value)}
                placeholder="e.g. Mugisha Alex"
                className="rounded-[9px] h-11 pl-3 text-sm bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-brand-ink mb-1">
                <Phone className="w-3.5 h-3.5 inline mr-1 text-[#054E1E]" />
                Owner phone (hidden · {Number(ownerUnlockFee).toLocaleString()} RWF unlock)
              </label>
              <Input
                type="tel"
                value={formData.ownerPhone}
                onChange={(e) => updateField('ownerPhone', e.target.value)}
                placeholder="+250 788 123 456 or +1 415 555 0199"
                className={`rounded-[9px] h-11 pl-3 text-sm bg-white ${
                  errors.ownerPhone ? errorInputClass : ''
                }`}
              />
              {errors.ownerPhone && (
                <p className="text-xs text-red-600 font-medium mt-1">{errors.ownerPhone}</p>
              )}
            </div>
          </div>

          {/* 8. ⭐ List as VIP exclusive deal */}
          <div
            data-field="vipWasPriceRwf"
            className="p-4 rounded-[12px] bg-[#FFFDF6] border border-[#CF9A3F] space-y-3"
          >
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(formData.isVip)}
                onChange={(e) => updateField('isVip', e.target.checked)}
                className="mt-1 w-4 h-4 rounded accent-[#054E1E] cursor-pointer"
              />
              <span className="text-xs sm:text-sm text-brand-ink leading-relaxed">
                <strong>⭐ List as VIP exclusive deal.</strong> Shown only to VIP subscribers for{' '}
                {settings?.vipDays || 7} days, then public. Use for discounted, discreet or
                pre-launch sales. Admin verifies the discount before approving.
              </span>
            </label>

            {formData.isVip && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-brand-ink mb-1">
                    Normal public price (RWF · before VIP discount)
                  </label>
                  <Input
                    type="number"
                    value={formData.vipWasPriceRwf}
                    onChange={(e) => updateField('vipWasPriceRwf', e.target.value)}
                    placeholder="e.g. 24000000"
                    className={`rounded-[9px] h-10 pl-3 text-sm bg-white ${
                      errors.vipWasPriceRwf ? errorInputClass : ''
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
                    Why it&apos;s discounted (shown to VIP members)
                  </label>
                  <Input
                    value={formData.vipReason}
                    onChange={(e) => updateField('vipReason', e.target.value)}
                    placeholder="e.g. Owner relocating quick sale within 30 days"
                    className="rounded-[9px] h-10 pl-3 text-sm bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Upload Progress Bar */}
          {isSubmitting && uploadStatus && (
            <div className="p-4 rounded-[10px] bg-[#E7F2EA] border border-[#054E1E]/25 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#054E1E]">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {uploadStatus}
                </span>
                <span>{uploadPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white overflow-hidden">
                <div
                  className="h-full bg-[#054E1E] transition-all duration-200"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Video Upload Failure Recovery Panel (photos >= 3 already safely uploaded) */}
          {videoRecovery && (
            <div className="p-4 rounded-[12px] bg-amber-50 border border-amber-300 space-y-3">
              <div className="flex items-start gap-2.5 text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm space-y-1">
                  <div className="font-bold">
                    All property photos uploaded cleanly, but the video file failed to upload
                  </div>
                  <p className="text-amber-800">{videoRecovery.error}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleRetryVideoUpload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#054E1E] text-white text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Video Upload
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={finishSubmissionSuccess}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-brand-line bg-white text-brand-ink text-xs font-bold cursor-pointer"
                >
                  Continue Without Video
                </button>
              </div>

              <div className="pt-1 flex flex-col sm:flex-row gap-2">
                <Input
                  value={videoRecovery.youtubeUrl}
                  onChange={(e) =>
                    setVideoRecovery((prev) => ({ ...prev, youtubeUrl: e.target.value }))
                  }
                  placeholder="Or paste YouTube video link (https://youtube.com/...)"
                  className="h-9 text-xs bg-white flex-1"
                />
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSaveRecoveryYoutube}
                  className="px-3.5 py-1.5 rounded-[8px] bg-[#CF9A3F] text-[#033715] text-xs font-bold cursor-pointer shrink-0"
                >
                  Use YouTube Link Instead
                </button>
              </div>
            </div>
          )}

          {/* Prominent Bottom Validation Summary Next to Submit */}
          {fieldErrorSummary && !videoRecovery && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-[9px] bg-red-50/90 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Please review before submitting:</div>
                <span className="leading-snug">{fieldErrorSummary}</span>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="p-5 sm:p-6 border-t border-brand-line flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-[9px] h-11"
          >
            Cancel
          </Button>

          <Button
            type="submit"
            disabled={isSubmitting || Boolean(videoRecovery)}
            variant="default"
            className="rounded-[9px] font-semibold h-11 px-6 shadow-sm flex items-center gap-2 cursor-pointer bg-[#054E1E] hover:bg-[#033715]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Uploading…</span>
              </>
            ) : (
              <>
                <span>Submit for admin approval</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
};