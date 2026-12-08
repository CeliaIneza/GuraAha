import React, { useState } from 'react';
import {
  blockerLabel,
  isFeaturedListing,
  isRentListing,
  listingCategory,
  listingCoverUrl,
  listingDescription,
  listingGalleryUrls,
  listingPrice,
  listingSize,
  listingSubType,
  listingTerms,
  listingTitle,
  mediaUrl,
} from '../../utils/listing';
import { useApp } from '../../context/AppContext';
import { listingsApi } from '../../api/listings';
import { PropertyMap } from '../PropertyMap';
import { compressImageFile } from '../../utils/imageCompress';
import { getYouTubeEmbedUrl, isYouTubeUrl } from '../../utils/video';
import {
  isValidInternationalPhone,
  normalizeInternationalPhone,
} from '../../utils/validators';
import {
  FileCheck,
  Check,
  X,
  Pencil,
  Eye,
  EyeOff,
  Phone,
  Star,
  Trash2,
  Ban,
  ChevronRight,
  Upload,
  Loader2,
  BedDouble,
  Bath,
  Car,
  Film,
  MapPin,
} from 'lucide-react';
import { Button } from '../ui/button';
import { RowActions } from './RowActions';
import {
  Panel,
  RefreshButton,
  StatusBadge,
  StatusFilter,
  LoadingState,
  EmptyState,
  tableClass,
  theadClass,
  tbodyClass,
  rowClass,
} from './AdminShared';

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const ListingsTab = ({
  listings,
  loading,
  onRefresh,
  onApprove,
  onReject,
  onRevise,
  onToggleDisabled,
  onToggleFeatured,
  onDelete,
  showToast,
}) => {
  const { getDistrictHighlight, categories, features: featureCatalog, tFeature } = useApp();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dealFilter, setDealFilter] = useState('ALL');
  const [selectedListing, setSelectedListing] = useState(null);
  const [activePhotoUrl, setActivePhotoUrl] = useState('');
  const [editingListing, setEditingListing] = useState(null);
  const [editForm, setEditForm] = useState({
    title: '',
    titleEn: '',
    titleRw: '',
    titleFr: '',
    deal: 'sale',
    rentalTerms: '',
    category: 'Plots',
    subType: '',
    condition: 'Move-in ready',
    priceRwf: '',
    sizeValue: '',
    sizeUnit: 'SQM',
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
    description: '',
    descriptionEn: '',
    descriptionRw: '',
    descriptionFr: '',
    status: 'APPROVED',
    isFeatured: false,
    isVip: false,
    vipWasPriceRwf: '',
    vipReason: '',
  });
  const [editPhotos, setEditPhotos] = useState([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const openEdit = async (l) => {
    setSelectedListing(null);
    setEditingListing(l);
    const titleVal = l.title || l.title_en || listingTitle(l) || '';
    const descVal = l.description || l.description_en || listingDescription(l, 'en') || '';
    setEditForm({
      title: titleVal,
      titleEn: l.title_en || titleVal,
      titleRw: l.title_rw || '',
      titleFr: l.title_fr || '',
      deal: (l.deal || 'sale').toLowerCase() === 'rent' ? 'rent' : 'sale',
      rentalTerms: l.rental_terms || '',
      category: listingCategory(l) || 'Plots',
      subType: listingSubType(l) || '',
      condition: l.condition || 'Move-in ready',
      priceRwf: l.price_rwf != null ? String(l.price_rwf) : '',
      sizeValue: l.size_value != null ? String(l.size_value) : '',
      sizeUnit: l.size_unit || 'SQM',
      bedrooms: l.bedrooms != null ? String(l.bedrooms) : '',
      bathrooms: l.bathrooms != null ? String(l.bathrooms) : '',
      garages: l.garages != null ? String(l.garages) : '',
      features: Array.isArray(l.features) ? l.features : [],
      videoUrl: l.video_url || l.videoUrl || '',
      latitude: l.latitude != null ? Number(l.latitude) : null,
      longitude: l.longitude != null ? Number(l.longitude) : null,
      mapZoom: l.map_zoom != null ? Number(l.map_zoom) : null,
      upiNumber: l.upi_number || l.upi || '',
      ownerName: l.owner_name || '',
      ownerPhone: l.owner_phone || l.ownerPhone || '',
      description: descVal,
      descriptionEn: l.description_en || descVal,
      descriptionRw: l.description_rw || '',
      descriptionFr: l.description_fr || '',
      status: l.status || 'APPROVED',
      isFeatured: Boolean(l.is_featured || l.featured),
      isVip: Boolean(l.is_vip),
      vipWasPriceRwf: l.vip_was_price_rwf != null ? String(l.vip_was_price_rwf) : '',
      vipReason: l.vip_reason || '',
    });
    const rawPhotos = Array.isArray(l.photos) ? l.photos : [];
    setEditPhotos(rawPhotos);
    try {
      const res = await listingsApi.getPhotos(l.id);
      if (Array.isArray(res?.data)) {
        setEditPhotos(res.data);
      }
    } catch {
      // keep existing photos
    }
  };

  const handleUploadEditVideo = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editingListing) return;
    if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
      showToast?.('Only MP4, WebM, or MOV video files are supported.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      showToast?.('Video must be 100 MB or smaller.');
      e.target.value = '';
      return;
    }
    setUploadingVideo(true);
    try {
      const res = await listingsApi.uploadVideo(editingListing.id, file);
      const nextUrl =
        res?.data?.videoUrl || res?.data?.video_url || res?.data?.listing?.video_url || '';
      setEditForm((prev) => ({ ...prev, videoUrl: nextUrl }));
      showToast?.('Video uploaded to listing.');
      onRefresh?.();
    } catch (err) {
      showToast?.(err?.message || 'Failed to upload video');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleRemoveEditVideo = async () => {
    if (!editingListing) return;
    try {
      await listingsApi.removeVideo(editingListing.id);
      setEditForm((prev) => ({ ...prev, videoUrl: '' }));
      showToast?.('Video removed from listing.');
      onRefresh?.();
    } catch (err) {
      showToast?.(err?.message || 'Failed to remove video');
    }
  };

  const handleUploadEditPhoto = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !editingListing) return;
    setUploadingPhoto(true);
    try {
      for (let i = 0; i < files.length; i += 1) {
        const compressed = await compressImageFile(files[i]);
        await listingsApi.addPhoto(editingListing.id, compressed, editPhotos.length + i);
      }
      const res = await listingsApi.getPhotos(editingListing.id);
      if (Array.isArray(res?.data)) {
        setEditPhotos(res.data);
      }
      showToast?.('Photo uploaded.');
      onRefresh?.();
    } catch (err) {
      showToast?.(err?.message || 'Failed to upload photo');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleDeleteEditPhoto = async (photoId) => {
    if (!photoId || !editingListing) return;
    try {
      await listingsApi.removePhoto(photoId);
      setEditPhotos((prev) => prev.filter((p) => p.id !== photoId));
      showToast?.('Photo removed.');
      onRefresh?.();
    } catch (err) {
      showToast?.(err?.message || 'Failed to delete photo');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingListing) return;
    if (editForm.ownerPhone.trim() && !isValidInternationalPhone(editForm.ownerPhone.trim())) {
      showToast?.('Enter a valid Rwanda or international owner phone (e.g. +250 788... or +1...).');
      return;
    }
    setSavingEdit(true);
    try {
      const parseOptInt = (v) => {
        if (v === '' || v === null || v === undefined) return null;
        const n = Number(v);
        return Number.isInteger(n) && n >= 0 ? n : null;
      };
      const primaryTitle = (editForm.titleEn || editForm.title || '').trim();
      const primaryDesc = (editForm.descriptionEn || editForm.description || '').trim();
      const normalizedOwnerPhone = editForm.ownerPhone.trim()
        ? normalizeInternationalPhone(editForm.ownerPhone.trim())
        : null;
      const payload = {
        title: primaryTitle,
        titleEn: primaryTitle,
        titleRw: editForm.titleRw.trim() || null,
        titleFr: editForm.titleFr.trim() || null,
        deal: editForm.deal,
        rentalTerms: editForm.deal === 'rent' ? editForm.rentalTerms.trim() || null : null,
        category: editForm.category,
        type: editForm.category,
        subType: editForm.subType.trim() || null,
        condition: editForm.condition.trim() || null,
        priceRwf: Number(editForm.priceRwf) || 0,
        sizeValue: editForm.sizeValue !== '' ? Number(editForm.sizeValue) : null,
        sizeUnit: editForm.sizeUnit || 'SQM',
        bedrooms: parseOptInt(editForm.bedrooms),
        bathrooms: parseOptInt(editForm.bathrooms),
        garages: parseOptInt(editForm.garages),
        features: Array.isArray(editForm.features) ? editForm.features : [],
        videoUrl: editForm.videoUrl.trim() || null,
        latitude: editForm.latitude ?? null,
        longitude: editForm.longitude ?? null,
        mapZoom: editForm.mapZoom ?? null,
        upiNumber: editForm.upiNumber.trim() || null,
        ownerName: editForm.ownerName.trim() || null,
        ownerPhone: normalizedOwnerPhone,
        description: primaryDesc,
        descriptionEn: primaryDesc,
        descriptionRw: editForm.descriptionRw.trim() || null,
        descriptionFr: editForm.descriptionFr.trim() || null,
        status: editForm.status,
        isFeatured: Boolean(editForm.isFeatured),
        isVip: Boolean(editForm.isVip),
        vipWasPriceRwf:
          editForm.isVip && editForm.vipWasPriceRwf !== ''
            ? Number(editForm.vipWasPriceRwf)
            : null,
        vipReason: editForm.isVip ? editForm.vipReason.trim() || null : null,
      };
      await listingsApi.update(editingListing.id, payload);
      showToast?.('Listing updated successfully.');
      setEditingListing(null);
      onRefresh?.();
    } catch (err) {
      showToast?.(err?.message || 'Failed to update listing');
    } finally {
      setSavingEdit(false);
    }
  };

  const count = (s) => listings.filter((l) => l.status === s).length;
  const counts = {
    ALL: listings.length,
    PENDING: count('PENDING'),
    APPROVED: count('APPROVED'),
    REJECTED: count('REJECTED'),
    NEEDS_REVISION: count('NEEDS_REVISION'),
  };

  const visible = listings.filter((l) => {
    if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
    if (dealFilter !== 'ALL') {
      const d = (l.deal || 'sale').toLowerCase();
      if (d !== dealFilter.toLowerCase()) return false;
    }
    return true;
  });

  const getPhotosForListing = (l) => {
    if (!l) return [];
    const list = [];
    if (Array.isArray(l.photos)) {
      l.photos.forEach((p) => {
        const u = mediaUrl(typeof p === 'string' ? p : p.file_path || p.filePath);
        if (u && !list.includes(u)) list.push(u);
      });
    }
    const cover = mediaUrl(l.cover_photo_path || l.coverPhotoPath);
    if (cover && !list.includes(cover)) {
      list.unshift(cover);
    }
    if (list.length > 0) return list;
    return listingGalleryUrls(l);
  };

  const openDetail = (l) => {
    const urls = getPhotosForListing(l);
    setSelectedListing(l);
    setActivePhotoUrl(urls[0] || listingCoverUrl(l, 1200) || '');
  };

  const modalPhotos = getPhotosForListing(selectedListing);
  const loc = selectedListing?.location || {};
  const districtName = loc.district || selectedListing?.dist || 'Kicukiro';
  const crumbs = [
    'Rwanda',
    loc.province || selectedListing?.prov || 'Kigali City',
    districtName,
    loc.sector || selectedListing?.sect,
    loc.cell || selectedListing?.cell,
    loc.village || selectedListing?.vill,
  ].filter(Boolean);

  return (
    <>
      <Panel
        icon={FileCheck}
        title={`All Listings (${listings.length})`}
        actions={
          <div className="flex items-center gap-2">
            <select
              value={dealFilter}
              onChange={(e) => setDealFilter(e.target.value)}
              className="h-9 px-3 rounded-[9px] border border-brand-line bg-white text-xs font-semibold text-brand-ink"
            >
              <option value="ALL">All (Sale &amp; Rent)</option>
              <option value="sale">🏷️ For sale</option>
              <option value="rent">🔑 For rent</option>
            </select>
            <RefreshButton onClick={onRefresh} loading={loading} />
          </div>
        }
      >
        <StatusFilter counts={counts} active={statusFilter} onChange={setStatusFilter} />

        {loading ? (
          <LoadingState />
        ) : visible.length > 0 ? (
          <div className="overflow-x-auto">
            {/* Exact columns: # | Property | Broker | Type | Price (RWF) | Status | Actions */}
            <table className={`${tableClass} min-w-[880px]`}>
              <thead className={theadClass}>
                <tr>
                  <th className="py-3 px-3.5">#</th>
                  <th className="py-3 px-3.5">Property</th>
                  <th className="py-3 px-3.5">Broker</th>
                  <th className="py-3 px-3.5">Type</th>
                  <th className="py-3 px-3.5">Price (RWF)</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={tbodyClass}>
                {visible.map((l, idx) => {
                  const title = l.title || listingTitle(l) || 'Untitled';
                  const isPending = l.status === 'PENDING';
                  const isApproved = l.status === 'APPROVED';
                  const isRejected = l.status === 'REJECTED';
                  const isFeatured = isFeaturedListing(l);
                  const isRent = isRentListing(l);
                  const blocker =
                    `${l.blocker_first_name || ''} ${l.blocker_last_name || ''}`.trim() ||
                    l.blocker_phone ||
                    ' ';
                  const code = l.blocker_verification_code;
                  const cat = listingCategory(l);
                  const sub = listingSubType(l);
                  const typeDisplay =
                    cat && sub && cat.toLowerCase() !== sub.toLowerCase()
                      ? `${cat} · ${sub}`
                      : cat || sub || l.type || 'Property';

                  const rowActions = [
                    { label: 'View details', icon: Eye, onClick: () => openDetail(l) },
                    { label: 'Edit listing', icon: Pencil, onClick: () => openEdit(l) },
                  ];
                  if (onToggleFeatured) {
                    rowActions.push({
                      label: isFeatured ? 'Unfeature from Homepage' : '★ Feature on Homepage',
                      icon: Star,
                      onClick: () => onToggleFeatured(l.id),
                    });
                  }
                  if (isPending) {
                    rowActions.push(
                      { label: 'Approve', icon: Check, onClick: () => onApprove(l.id) },
                      { label: 'Request revision', icon: Pencil, onClick: () => onRevise(l.id) },
                      { label: 'Reject', icon: X, destructive: true, onClick: () => onReject(l.id) }
                    );
                  }
                  if (isApproved) {
                    if (onToggleDisabled) {
                      rowActions.push({
                        label: l.is_disabled ? 'Restore to public' : 'Hide from public',
                        icon: l.is_disabled ? Eye : EyeOff,
                        onClick: () => onToggleDisabled(l.id),
                      });
                    }
                    rowActions.push({
                      label: 'Unpublish (Revoke approval)',
                      icon: Ban,
                      destructive: true,
                      onClick: () => onReject(l.id),
                    });
                  }
                  if (isRejected) {
                    rowActions.push({
                      label: 'Approve (Make public)',
                      icon: Check,
                      onClick: () => onApprove(l.id),
                    });
                  }
                  if (onDelete) {
                    rowActions.push({
                      label: 'Delete permanently',
                      icon: Trash2,
                      destructive: true,
                      onClick: () => onDelete(l.id),
                    });
                  }
                  return (
                    <tr key={l.id} className={rowClass}>
                      <td className="py-3 px-3.5 font-mono text-xs text-brand-ink-soft">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-3.5">
                        <button
                          type="button"
                          onClick={() => openDetail(l)}
                          className="font-semibold text-brand-ink hover:text-[#054E1E] hover:underline text-left cursor-pointer flex items-center gap-1.5 flex-wrap"
                        >
                          <span>{title}</span>
                          {isFeatured && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                              ★ Featured
                            </span>
                          )}
                          {l.is_vip && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-purple-100 text-purple-800">
                              ⭐ VIP
                            </span>
                          )}
                        </button>
                        <div className="text-[11px] text-brand-ink-soft mt-0.5">
                          {[l.location?.sector, l.location?.district].filter(Boolean).join(', ')}
                          {l.upi_number ? ` · UPI ${l.upi_number}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <div className="font-semibold text-brand-ink">{blocker}</div>
                        {code && (
                          <span className="font-mono text-[11px] text-[#054E1E]">
                            {code}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 text-xs whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-bold whitespace-nowrap ${
                            isRent
                              ? 'bg-[#E5ECF6] text-[#1D3559]'
                              : 'bg-[#E7F2EA] text-[#054E1E]'
                          }`}
                        >
                          {isRent ? 'For rent' : 'For sale'}
                        </span>
                        <div className="text-brand-ink-soft mt-1 font-medium whitespace-nowrap">
                          {typeDisplay}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-xs font-bold text-[#054E1E] whitespace-nowrap">
                        {Number(l.price_rwf || 0).toLocaleString()} RWF
                        {isRent ? ' / mo' : ''}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <StatusBadge status={l.status} />
                          {l.is_disabled && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">
                              Disabled
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <RowActions
                          label={`Actions for ${title}`}
                          actions={rowActions}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>No listings with status &quot;{statusFilter}&quot; found.</EmptyState>
        )}
      </Panel>

      {/* Full Property Detail Inspection Modal */}
      {selectedListing && (
        <div
          className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedListing(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-5xl shadow-2xl border border-brand-line overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Header */}
            <div className="px-6 py-3.5 border-b border-brand-line flex items-center justify-between bg-brand-bg-soft/60 shrink-0">
              <div className="text-xs text-brand-ink-soft flex items-center gap-1.5 flex-wrap">
                {crumbs.map((c, idx) => (
                  <span key={`${c}-${idx}`} className="flex items-center gap-1">
                    <span
                      className={
                        idx === crumbs.length - 1 ? 'font-bold text-[#054E1E]' : ''
                      }
                    >
                      {c}
                    </span>
                    {idx < crumbs.length - 1 && <ChevronRight className="w-3.5 h-3.5" />}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={selectedListing.status} />
                <button
                  type="button"
                  onClick={() => setSelectedListing(null)}
                  className="p-1.5 rounded-full hover:bg-gray-200/70 text-gray-500 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body 2-column layout */}
            <div className="p-6 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
                {/* Left 3 cols */}
                <div className="md:col-span-3">
                  {activePhotoUrl || modalPhotos[0] ? (
                    <div
                      className="relative w-full h-72 sm:h-80 rounded-[16px] bg-cover bg-center shadow-sm overflow-hidden bg-brand-bg-soft"
                      style={{
                        backgroundImage: `url('${activePhotoUrl || modalPhotos[0]}')`,
                      }}
                    >
                      <span
                        className={`absolute top-3.5 left-0 inline-flex items-center gap-1.5 pl-3.5 pr-4 py-1.5 rounded-r-full text-white text-xs font-extrabold uppercase tracking-wider shadow-md ${
                          isRentListing(selectedListing)
                            ? 'bg-[#2B4C7E]'
                            : 'bg-[#054E1E]'
                        }`}
                      >
                        {isRentListing(selectedListing) ? 'FOR RENT' : 'FOR SALE'}
                      </span>
                    </div>
                  ) : (
                    <div className="relative w-full h-64 rounded-[16px] border-2 border-dashed border-brand-line bg-brand-bg-soft/70 flex flex-col items-center justify-center text-center p-6 text-brand-ink-soft">
                      <span
                        className={`absolute top-3.5 left-0 inline-flex items-center gap-1.5 pl-3.5 pr-4 py-1.5 rounded-r-full text-white text-xs font-extrabold uppercase tracking-wider shadow-md ${
                          isRentListing(selectedListing)
                            ? 'bg-[#2B4C7E]'
                            : 'bg-[#054E1E]'
                        }`}
                      >
                        {isRentListing(selectedListing) ? 'FOR RENT' : 'FOR SALE'}
                      </span>
                      <p className="text-sm font-bold text-brand-ink">No photos uploaded</p>
                      <p className="text-xs mt-1">
                        This property has no uploaded photo files yet.
                      </p>
                    </div>
                  )}

                  {/* Thumbnails row */}
                  {modalPhotos.length > 0 && (
                    <div className="grid grid-cols-4 gap-2.5 mt-3">
                      {modalPhotos.slice(0, 4).map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setActivePhotoUrl(url)}
                          className={`h-20 rounded-xl bg-cover bg-center cursor-pointer transition-all ${
                            activePhotoUrl === url
                              ? 'ring-3 ring-[#054E1E] ring-offset-1'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundImage: `url('${url}')` }}
                        />
                      ))}
                    </div>
                  )}

                  <h1 className="text-2xl font-extrabold text-brand-ink mt-5">
                    {selectedListing.title || listingTitle(selectedListing)}
                  </h1>

                  {/* Category + VIP badges */}
                  <div className="flex flex-wrap items-center gap-2 mt-2.5">
                    <span className="px-3 py-1 rounded-full bg-[#033715] text-[#f3dfa2] text-xs font-bold">
                      {listingCategory(selectedListing)}
                    </span>
                    {selectedListing.is_vip && (
                      <span className="px-3 py-1 rounded-full bg-[#CF9A3F] text-[#033715] text-xs font-extrabold">
                        ⭐ VIP deal
                        {selectedListing.vip_was_price_rwf
                          ? ` · was ${Number(selectedListing.vip_was_price_rwf).toLocaleString()} RWF`
                          : ''}
                        {selectedListing.vip_early_access_days
                          ? ` · public in ${selectedListing.vip_early_access_days} days`
                          : ''}
                      </span>
                    )}
                  </div>

                  {selectedListing.vip_reason && (
                    <div className="mt-2.5 p-2.5 rounded-lg bg-brand-bg-soft border border-brand-line text-xs text-brand-ink">
                      <strong>Why it&apos;s discounted:</strong> {selectedListing.vip_reason}
                    </div>
                  )}

                  {/* 6 Spec Cards */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                      <span className="text-xs text-brand-ink-soft block">Listing for</span>
                      <b className="text-sm text-brand-ink">
                        {isRentListing(selectedListing) ? 'Rent' : 'Sale'}
                      </b>
                    </div>
                    <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                      <span className="text-xs text-brand-ink-soft block">Terms</span>
                      <b className="text-sm text-brand-ink">
                        {listingTerms(selectedListing)}
                      </b>
                    </div>
                    <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                      <span className="text-xs text-brand-ink-soft block">Size</span>
                      <b className="text-sm text-brand-ink">
                        {listingSize(selectedListing) || ' '}
                      </b>
                    </div>
                    <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                      <span className="text-xs text-brand-ink-soft block">UPI / Parcel No.</span>
                      <b className="text-sm text-brand-ink font-mono">
                        {selectedListing.upi_number || selectedListing.upi || ' '}
                      </b>
                    </div>
                    <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                      <span className="text-xs text-brand-ink-soft block">Type</span>
                      <b className="text-sm text-brand-ink">
                        {listingSubType(selectedListing)}
                      </b>
                    </div>
                    <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                      <span className="text-xs text-brand-ink-soft block">Verified broker</span>
                      <b className="text-sm text-brand-ink">
                        {blockerLabel(selectedListing)}
                      </b>
                    </div>
                    {selectedListing.bedrooms != null && (
                      <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                        <span className="text-xs text-brand-ink-soft flex items-center gap-1">
                          <BedDouble className="w-3.5 h-3.5 text-[#054E1E]" /> Bedrooms
                        </span>
                        <b className="text-sm text-brand-ink">{selectedListing.bedrooms}</b>
                      </div>
                    )}
                    {selectedListing.bathrooms != null && (
                      <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                        <span className="text-xs text-brand-ink-soft flex items-center gap-1">
                          <Bath className="w-3.5 h-3.5 text-[#054E1E]" /> Bathrooms
                        </span>
                        <b className="text-sm text-brand-ink">{selectedListing.bathrooms}</b>
                      </div>
                    )}
                    {selectedListing.garages != null && (
                      <div className="bg-brand-bg-soft/60 rounded-xl p-3 border border-brand-line">
                        <span className="text-xs text-brand-ink-soft flex items-center gap-1">
                          <Car className="w-3.5 h-3.5 text-[#054E1E]" /> Garages
                        </span>
                        <b className="text-sm text-brand-ink">{selectedListing.garages}</b>
                      </div>
                    )}
                  </div>

                  {Array.isArray(selectedListing.features) && selectedListing.features.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-xs font-bold text-brand-ink uppercase tracking-wider mb-2">
                        Features
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedListing.features.map((fKey) => (
                          <span
                            key={fKey}
                            className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E7F2EA] text-[#054E1E] text-xs font-semibold"
                          >
                            ✓ {tFeature ? tFeature(fKey) : fKey}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* About this property */}
                  <div className="mt-6">
                    <h4 className="font-bold text-base text-brand-ink mb-1.5">
                      About this property
                    </h4>
                    <p className="text-sm text-brand-ink-soft leading-relaxed">
                      {listingDescription(selectedListing, 'en') || 'No description provided.'}
                    </p>
                  </div>

                  {(selectedListing.video_url || selectedListing.videoUrl) && (() => {
                    const rawV = selectedListing.video_url || selectedListing.videoUrl;
                    const yt = isYouTubeUrl(rawV) ? getYouTubeEmbedUrl(rawV) : null;
                    return (
                      <div className="mt-6 space-y-2">
                        <h4 className="font-bold text-sm text-brand-ink flex items-center gap-1.5">
                          <Film className="w-4 h-4 text-[#054E1E]" />
                          Video Tour
                        </h4>
                        {yt ? (
                          <div className="aspect-video rounded-xl overflow-hidden bg-black">
                            <iframe
                              src={yt}
                              title="Property Video"
                              className="w-full h-full border-0"
                              allowFullScreen
                            />
                          </div>
                        ) : (
                          <video
                            src={mediaUrl(rawV)}
                            controls
                            className="w-full rounded-xl max-h-64 bg-black"
                          />
                        )}
                      </div>
                    );
                  })()}

                  <div className="mt-6 space-y-2">
                    <h4 className="font-bold text-sm text-brand-ink flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#054E1E]" />
                      Property Map Location
                    </h4>
                    <PropertyMap
                      latitude={selectedListing.latitude}
                      longitude={selectedListing.longitude}
                      zoom={selectedListing.map_zoom || selectedListing.mapZoom}
                      district={districtName}
                      province={loc.province || selectedListing.prov}
                      title={listingTitle(selectedListing, 'en')}
                      height="240px"
                    />
                  </div>

                  {/* Area investment highlights */}
                  <div className="mt-6">
                    <h4 className="font-bold text-base text-brand-ink mb-1.5">
                     Area investment highlights
                    </h4>
                    <p className="text-xs sm:text-sm text-brand-ink-soft leading-relaxed">
                      {(getDistrictHighlight(districtName) || [])[0] ||
                        'Rapid growth corridor: new tarmac road, fibre coverage, 10 min to markets and schools. District development plan zones this cell for residential expansion.'}
                    </p>
                    <span className="inline-block mt-2 px-2.5 py-1 rounded-md bg-brand-bg-soft border border-brand-line text-[11px] font-semibold text-brand-ink-soft">
                      Editable per District/Sector by admin
                    </span>
                  </div>
                </div>

                {/* Right 2 cols: Price & Unlocked Broker + Owner Contact Cards */}
                <div className="md:col-span-2">
                  <div className="bg-white border border-brand-line rounded-[16px] p-5 shadow-sm space-y-4">
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#054E1E]">
                      {listingPrice(selectedListing).toLocaleString('en-US')} RWF
                      {isRentListing(selectedListing) && (
                        <span className="text-sm font-medium text-brand-ink-soft">
                          {' '}
                          / month
                        </span>
                      )}
                    </div>

                    {/* Broker Contact Card */}
                    <div className="p-4 rounded-xl bg-[#E7F2EA]/80 border border-[#054E1E]/35 space-y-1">
                      <div className="text-xs font-bold text-brand-ink">
                        🔓 Broker contact
                      </div>
                      <div className="text-lg font-extrabold text-brand-ink font-mono">
                        {selectedListing.blocker_phone ||
                          selectedListing.blockerPhone ||
                          'No phone on file'}
                      </div>
                      <div className="text-xs text-brand-ink-soft">
                        {`${selectedListing.blocker_first_name || ''} ${selectedListing.blocker_last_name || ''}`.trim() ||
                          blockerLabel(selectedListing)}{' '}
                        {selectedListing.blocker_verification_code
                          ? `· verified code ${selectedListing.blocker_verification_code}`
                          : ''}
                        {(selectedListing.blocker_phone || selectedListing.blockerPhone) && (
                          <>
                            {' · '}
                            <a
                              href={`tel:${selectedListing.blocker_phone || selectedListing.blockerPhone}`}
                              className="underline font-semibold text-[#054E1E]"
                            >
                              Call
                            </a>{' '}
                            ·{' '}
                            <a
                              href={`https://wa.me/${String(
                                selectedListing.blocker_phone || selectedListing.blockerPhone
                              ).replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="underline font-semibold text-[#054E1E]"
                            >
                              WhatsApp
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Owner Contact Card */}
                    <div className="p-4 rounded-xl bg-[#E7F2EA]/80 border border-[#054E1E]/35 space-y-1">
                      <div className="text-xs font-bold text-brand-ink">
                        🔓 Owner contact
                      </div>
                      <div className="text-lg font-extrabold text-brand-ink font-mono">
                        {selectedListing.owner_phone ||
                          selectedListing.ownerPhone ||
                          'Not provided (Broker only)'}
                      </div>
                      <div className="text-xs text-brand-ink-soft">
                        {selectedListing.owner_name || 'Owner'} · verified by Guraaha
                        {(selectedListing.owner_phone || selectedListing.ownerPhone) && (
                          <>
                            {' · '}
                            <a
                              href={`tel:${
                                selectedListing.owner_phone || selectedListing.ownerPhone
                              }`}
                              className="underline font-semibold text-[#054E1E]"
                            >
                              Call
                            </a>
                            {' · '}
                            <a
                              href={`https://wa.me/${String(
                                selectedListing.owner_phone || selectedListing.ownerPhone
                              ).replace(/\D/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="underline font-semibold text-[#054E1E]"
                            >
                              WhatsApp
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-brand-bg-soft border border-brand-line text-xs text-brand-ink-soft">
                      Admin Inspection View: All photos, UPI title details, and private owner/broker contacts are unlocked for verification.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-3.5 border-t border-brand-line bg-brand-bg-soft/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedListing(null)}
                  className="rounded-[9px]"
                >
                  Close
                </Button>
                {onDelete && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => {
                      const id = selectedListing.id;
                      setSelectedListing(null);
                      onDelete(id);
                    }}
                    className="rounded-[9px]"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => openEdit(selectedListing)}
                  className="rounded-[9px]"
                >
                  <Pencil className="w-4 h-4" />
                  Edit Listing
                </Button>

                {selectedListing.status === 'PENDING' && (
                  <>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => {
                        const id = selectedListing.id;
                        setSelectedListing(null);
                        onReject(id);
                      }}
                      className="rounded-[9px]"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </Button>
                    <Button
                      type="button"
                      variant="default"
                      onClick={() => {
                        const id = selectedListing.id;
                        setSelectedListing(null);
                        onApprove(id);
                      }}
                      className="rounded-[9px]"
                    >
                      <Check className="w-4 h-4" />
                      Approve Listing
                    </Button>
                  </>
                )}

                {selectedListing.status === 'APPROVED' && (
                  <>
                    {onToggleDisabled && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          const id = selectedListing.id;
                          setSelectedListing(null);
                          onToggleDisabled(id);
                        }}
                        className="rounded-[9px]"
                      >
                        {selectedListing.is_disabled ? 'Restore to Public' : 'Hide from Public'}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const id = selectedListing.id;
                        setSelectedListing(null);
                        onReject(id);
                      }}
                      className="rounded-[9px] border-red-300 text-red-700 hover:bg-red-50"
                    >
                      <Ban className="w-4 h-4" />
                      Unpublish
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Edit Listing Modal (works for APPROVED / Public, PENDING, and REJECTED listings) */}
      {editingListing && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => !savingEdit && setEditingListing(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-brand-line overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-brand-line flex items-center justify-between bg-brand-bg-soft/60 shrink-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <Pencil className="w-4 h-4 text-brand-green" />
                <h3 className="text-base font-extrabold text-brand-ink">
                  Edit Listing Details
                </h3>
                <StatusBadge status={editingListing.status} />
                {editingListing.status === 'APPROVED' && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Live / Public changes take effect immediately
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => !savingEdit && setEditingListing(null)}
                className="p-1.5 rounded-full hover:bg-gray-200/70 text-gray-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 overflow-y-auto flex-1 space-y-5">
              {/* Titles (EN / RW / FR) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Title (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.titleEn}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        titleEn: e.target.value,
                        title: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink focus:outline-none focus:border-brand-green"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Title (Kinyarwanda)
                  </label>
                  <input
                    type="text"
                    value={editForm.titleRw}
                    onChange={(e) => setEditForm({ ...editForm, titleRw: e.target.value })}
                    placeholder="Optional Kinyarwanda title"
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink focus:outline-none focus:border-brand-green"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Title (French)
                  </label>
                  <input
                    type="text"
                    value={editForm.titleFr}
                    onChange={(e) => setEditForm({ ...editForm, titleFr: e.target.value })}
                    placeholder="Optional French title"
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              {/* Deal, Category, Sub-type, Condition */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Deal Type *
                  </label>
                  <select
                    value={editForm.deal}
                    onChange={(e) => setEditForm({ ...editForm, deal: e.target.value })}
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm text-brand-ink"
                  >
                    <option value="sale">For Sale</option>
                    <option value="rent">For Rent</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Category *
                  </label>
                  <select
                    value={editForm.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const found = (categories || []).find(
                        (c) => (c.name_en || c.name || c.cat) === nextCat
                      );
                      const subs = found?.subtypes || found?.subTypes || found?.sub_types || found?.subs || [];
                      const firstSub = subs[0];
                      setEditForm({
                        ...editForm,
                        category: nextCat,
                        subType:
                          typeof firstSub === 'string'
                            ? firstSub
                            : firstSub?.name_en || editForm.subType,
                      });
                    }}
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm text-brand-ink"
                  >
                    {(categories && categories.length > 0
                      ? categories
                      : [
                          { name_en: 'Plots' },
                          { name_en: 'Residential' },
                          { name_en: 'Commercial' },
                          { name_en: 'Apartments' },
                          { name_en: 'Farms' },
                        ]
                    ).map((c) => {
                      const name = c.name_en || c.name || c.cat;
                      return (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Sub-Type
                  </label>
                  <input
                    type="text"
                    value={editForm.subType}
                    onChange={(e) => setEditForm({ ...editForm, subType: e.target.value })}
                    placeholder="e.g. Residential plot, Villa"
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Condition
                  </label>
                  <input
                    type="text"
                    value={editForm.condition}
                    onChange={(e) => setEditForm({ ...editForm, condition: e.target.value })}
                    placeholder="e.g. Move-in ready, Serviced"
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                  />
                </div>
              </div>

              {/* Price, Size, Unit, UPI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Price (RWF) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editForm.priceRwf}
                    onChange={(e) => setEditForm({ ...editForm, priceRwf: e.target.value })}
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm font-bold text-brand-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Size Value
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editForm.sizeValue}
                    onChange={(e) => setEditForm({ ...editForm, sizeValue: e.target.value })}
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Size Unit
                  </label>
                  <select
                    value={editForm.sizeUnit}
                    onChange={(e) => setEditForm({ ...editForm, sizeUnit: e.target.value })}
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm text-brand-ink"
                  >
                    <option value="SQM">SQM (m²)</option>
                    <option value="HECTARES">Hectares (ha)</option>
                    <option value="ACRES">Acres</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    UPI / Parcel Number
                  </label>
                  <input
                    type="text"
                    value={editForm.upiNumber}
                    onChange={(e) => setEditForm({ ...editForm, upiNumber: e.target.value })}
                    placeholder="e.g. 1/03/08/02/4412"
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm font-mono text-brand-ink"
                  />
                </div>
              </div>

              {/* Optional Bedrooms, Bathrooms, Garages + Features */}
              <div className="p-4 rounded-xl border border-brand-line bg-white space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-brand-ink-soft">
                  Optional Rooms &amp; Features (leave blank for plots/land)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-brand-ink mb-1">
                      <BedDouble className="w-3.5 h-3.5 text-[#054E1E]" /> Bedrooms
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.bedrooms}
                      onChange={(e) => setEditForm({ ...editForm, bedrooms: e.target.value })}
                      placeholder="Optional"
                      className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-brand-ink mb-1">
                      <Bath className="w-3.5 h-3.5 text-[#054E1E]" /> Bathrooms
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.bathrooms}
                      onChange={(e) => setEditForm({ ...editForm, bathrooms: e.target.value })}
                      placeholder="Optional"
                      className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-brand-ink mb-1">
                      <Car className="w-3.5 h-3.5 text-[#054E1E]" /> Garages
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.garages}
                      onChange={(e) => setEditForm({ ...editForm, garages: e.target.value })}
                      placeholder="Optional"
                      className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                    />
                  </div>
                </div>

                {Array.isArray(featureCatalog) && featureCatalog.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {featureCatalog.map((feat) => {
                      const featSlug = feat.slug || feat.key || feat.name_en;
                      const active = (editForm.features || []).includes(featSlug);
                      return (
                        <button
                          key={feat.id || featSlug}
                          type="button"
                          onClick={() =>
                            setEditForm((prev) => ({
                              ...prev,
                              features: active
                                ? prev.features.filter((f) => f !== featSlug)
                                : [...(prev.features || []), featSlug],
                            }))
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#054E1E] text-white border-[#054E1E]'
                              : 'bg-brand-bg-soft text-brand-ink border-brand-line hover:border-[#054E1E]'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-[#CF9A3F]" />}
                          {tFeature ? tFeature(featSlug) : feat.name_en}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Rental Terms (when rent) + Owner Name + Owner Phone + Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {editForm.deal === 'rent' && (
                  <div>
                    <label className="block text-xs font-bold text-brand-ink mb-1">
                      Rental Terms
                    </label>
                    <input
                      type="text"
                      value={editForm.rentalTerms}
                      onChange={(e) =>
                        setEditForm({ ...editForm, rentalTerms: e.target.value })
                      }
                      placeholder="e.g. Monthly · 3 mo deposit"
                      className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={editForm.ownerName}
                    onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })}
                    placeholder="Direct property owner name"
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm text-brand-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Owner Phone
                  </label>
                  <input
                    type="text"
                    value={editForm.ownerPhone}
                    onChange={(e) => setEditForm({ ...editForm, ownerPhone: e.target.value })}
                    placeholder="+250 78..."
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line text-sm font-mono text-brand-ink"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Listing Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-sm font-semibold text-brand-ink"
                  >
                    <option value="APPROVED">APPROVED (Public)</option>
                    <option value="PENDING">PENDING</option>
                    <option value="NEEDS_REVISION">NEEDS_REVISION</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>
              </div>

              {/* Featured & VIP Controls */}
              <div className="p-4 rounded-xl bg-brand-bg-soft/70 border border-brand-line space-y-3">
                <div className="flex flex-wrap items-center gap-6">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-brand-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.isFeatured}
                      onChange={(e) =>
                        setEditForm({ ...editForm, isFeatured: e.target.checked })
                      }
                      className="rounded border-brand-line accent-[#054E1E]"
                    />
                    <span>★ Feature on Homepage</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-bold text-brand-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editForm.isVip}
                      onChange={(e) =>
                        setEditForm({ ...editForm, isVip: e.target.checked })
                      }
                      className="rounded border-brand-line accent-[#054E1E]"
                    />
                    <span>⭐ Mark as VIP Room Deal</span>
                  </label>
                </div>

                {editForm.isVip && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-bold text-brand-ink mb-1">
                        Original &quot;Was&quot; Price (RWF)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={editForm.vipWasPriceRwf}
                        onChange={(e) =>
                          setEditForm({ ...editForm, vipWasPriceRwf: e.target.value })
                        }
                        placeholder="e.g. 32000000"
                        className="w-full h-9 px-3 rounded-[9px] border border-brand-line bg-white text-sm text-brand-ink"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-brand-ink mb-1">
                        VIP Discount Reason
                      </label>
                      <input
                        type="text"
                        value={editForm.vipReason}
                        onChange={(e) =>
                          setEditForm({ ...editForm, vipReason: e.target.value })
                        }
                        placeholder="e.g. Owner relocating urgent sale"
                        className="w-full h-9 px-3 rounded-[9px] border border-brand-line bg-white text-sm text-brand-ink"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Descriptions (EN / RW / FR) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Description (English)
                  </label>
                  <textarea
                    rows={3}
                    value={editForm.descriptionEn}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        descriptionEn: e.target.value,
                        description: e.target.value,
                      })
                    }
                    className="w-full p-2.5 rounded-[9px] border border-brand-line text-xs text-brand-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Description (Kinyarwanda)
                  </label>
                  <textarea
                    rows={3}
                    value={editForm.descriptionRw}
                    onChange={(e) =>
                      setEditForm({ ...editForm, descriptionRw: e.target.value })
                    }
                    placeholder="Optional Kinyarwanda description"
                    className="w-full p-2.5 rounded-[9px] border border-brand-line text-xs text-brand-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-brand-ink mb-1">
                    Description (French)
                  </label>
                  <textarea
                    rows={3}
                    value={editForm.descriptionFr}
                    onChange={(e) =>
                      setEditForm({ ...editForm, descriptionFr: e.target.value })
                    }
                    placeholder="Optional French description"
                    className="w-full p-2.5 rounded-[9px] border border-brand-line text-xs text-brand-ink"
                  />
                </div>
              </div>

              {/* Video Tour Manager */}
              <div className="p-4 rounded-xl border border-brand-line bg-brand-bg-soft/40 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Film className="w-4 h-4 text-[#054E1E]" />
                    <h4 className="text-xs font-extrabold text-brand-ink">
                      Video Tour (YouTube URL or MP4/WebM/MOV upload max 100 MB)
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#054E1E] text-white text-xs font-bold cursor-pointer hover:bg-[#033715] transition-colors">
                      {uploadingVideo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingVideo ? 'Uploading...' : 'Upload Video (<= 100 MB)'}</span>
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        disabled={uploadingVideo}
                        onChange={handleUploadEditVideo}
                        className="hidden"
                      />
                    </label>
                    {editForm.videoUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveEditVideo}
                        className="px-2.5 py-1.5 rounded-[9px] border border-red-200 bg-red-50 text-red-600 text-xs font-bold cursor-pointer"
                      >
                        Remove Video
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={editForm.videoUrl}
                  onChange={(e) => setEditForm({ ...editForm, videoUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... or uploaded path"
                  className="w-full h-10 px-3 rounded-[9px] border border-brand-line bg-white text-xs text-brand-ink"
                />
              </div>

              {/* Map Location Picker */}
              <div className="p-4 rounded-xl border border-brand-line bg-brand-bg-soft/40 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#054E1E]" />
                  <h4 className="text-xs font-extrabold text-brand-ink">
                    Property Location Map Pin (optional)
                  </h4>
                </div>
                <PropertyMap
                  interactive={true}
                  latitude={editForm.latitude}
                  longitude={editForm.longitude}
                  zoom={editForm.mapZoom}
                  district={editingListing.location?.district || editingListing.dist}
                  province={editingListing.location?.province || editingListing.prov}
                  onChange={({ latitude, longitude, mapZoom }) =>
                    setEditForm((prev) => ({
                      ...prev,
                      latitude,
                      longitude,
                      mapZoom: mapZoom ?? prev.mapZoom,
                    }))
                  }
                  height="240px"
                />
              </div>

              {/* Photos Manager */}
              <div className="p-4 rounded-xl border border-brand-line bg-brand-bg-soft/40 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold text-brand-ink">
                      Listing Photos ({editPhotos.length})
                    </h4>
                    <p className="text-[11px] text-brand-ink-soft">
                      Add new photos or remove outdated ones.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#054E1E] text-white text-xs font-bold cursor-pointer hover:bg-[#033715] transition-colors">
                    {uploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingPhoto}
                      onChange={handleUploadEditPhoto}
                      className="hidden"
                    />
                  </label>
                </div>

                {editPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {editPhotos.map((p, i) => {
                      const rawPath = typeof p === 'string' ? p : p.file_path || p.filePath;
                      const url = mediaUrl(rawPath);
                      const photoId = typeof p === 'object' ? p.id : null;
                      return (
                        <div
                          key={photoId || `${url}-${i}`}
                          className="relative group h-24 rounded-lg bg-cover bg-center border border-brand-line overflow-hidden"
                          style={{ backgroundImage: `url('${url}')` }}
                        >
                          {i === 0 && (
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-bold">
                              Cover
                            </span>
                          )}
                          {photoId && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEditPhoto(photoId)}
                              className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600 text-white opacity-90 hover:opacity-100 cursor-pointer shadow"
                              title="Remove photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-brand-ink-soft italic">
                    No uploaded photo records found for this listing.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-brand-line flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingEdit}
                  onClick={() => setEditingListing(null)}
                  className="rounded-[9px]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-[9px] bg-brand-green hover:bg-brand-green-dark text-white"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};