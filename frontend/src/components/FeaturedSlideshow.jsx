import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BedDouble,
  Bath,
  Car,
  ChevronLeft,
  ChevronRight,
  Images,
  MapPin,
  Maximize2,
  Pause,
  Play,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  isRentListing,
  listingCategory,
  listingDescription,
  listingGalleryUrls,
  listingLocationLine,
  listingPrice,
  listingSize,
  listingSubType,
  listingTitle,
} from '../utils/listing';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1400&auto=format&fit=crop&q=80';

function extractListingGalleryOnly(listing) {
  if (!listing) return [FALLBACK_IMG];
  const urls = listingGalleryUrls(listing);
  return urls.length > 0 ? urls : [FALLBACK_IMG];
}

export const FeaturedSlideshow = ({ listings = [] }) => {
  const navigate = useNavigate();
  const { lang, t, tCat, tFeature } = useApp();

  const [activeIndex, setActiveIndex] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Clamp activeIndex if listings array shrinks
  useEffect(() => {
    if (activeIndex >= listings.length) {
      setActiveIndex(0);
      setPhotoIndex(0);
    }
  }, [listings.length, activeIndex]);

  // Reset photo index whenever property changes
  useEffect(() => {
    setPhotoIndex(0);
  }, [activeIndex]);

  const activeListing = listings[activeIndex] || null;
  const photos = useMemo(
    () => extractListingGalleryOnly(activeListing),
    [activeListing]
  );

  // Auto-advance photos and featured properties smoothly
  useEffect(() => {
    if (isPaused || listings.length === 0) return;

    const timer = setInterval(() => {
      if (photos.length > 1 && photoIndex < photos.length - 1) {
        setPhotoIndex((p) => p + 1);
      } else if (listings.length > 1) {
        setActiveIndex((idx) => (idx + 1) % listings.length);
        setPhotoIndex(0);
      } else if (photos.length > 1) {
        setPhotoIndex((p) => (p + 1) % photos.length);
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [isPaused, listings.length, photos.length, photoIndex]);

  if (!activeListing) return null;

  const title = listingTitle(activeListing, lang);
  const desc = listingDescription(activeListing, lang);
  const price = listingPrice(activeListing);
  const isRent = isRentListing(activeListing);
  const size = listingSize(activeListing);
  const location = listingLocationLine(
    activeListing,
    ['sector', 'district', 'province'],
    lang
  );
  const cat = listingCategory(activeListing);
  const subType = listingSubType(activeListing);
  const catLabel = cat ? tCat(cat) : '';
  const subLabel = subType ? tCat(subType) : '';
  const typeLabel =
    catLabel && subLabel && catLabel.toLowerCase() !== subLabel.toLowerCase()
      ? `${catLabel} · ${subLabel}`
      : catLabel || subLabel;

  const currentPhoto = photos[photoIndex] || photos[0] || FALLBACK_IMG;
  const bedrooms = activeListing.bedrooms;
  const bathrooms = activeListing.bathrooms;
  const garages = activeListing.garages;
  const featuresList = Array.isArray(activeListing.features)
    ? activeListing.features.slice(0, 3)
    : [];

  const goPrevListing = (e) => {
    e?.stopPropagation();
    if (listings.length <= 1) return;
    setActiveIndex((i) => (i - 1 + listings.length) % listings.length);
    setPhotoIndex(0);
  };

  const goNextListing = (e) => {
    e?.stopPropagation();
    if (listings.length <= 1) return;
    setActiveIndex((i) => (i + 1) % listings.length);
    setPhotoIndex(0);
  };

  return (
    <div
      className="space-y-4"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Main Animated Showcase Stage */}
      <div className="rounded-[20px] overflow-hidden border-2 border-[#ce993e]/50 bg-gradient-to-br from-[#022d10] via-[#024e1b] to-[#013b14] text-white shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Stage: Animated Photo Carousel (7 cols) */}
          <div className="lg:col-span-7 relative h-[260px] sm:h-[360px] lg:h-[420px] bg-black/30 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.img
                key={`${activeListing.id}-${photoIndex}-${currentPhoto}`}
                src={currentPhoto}
                alt={title}
                initial={{ opacity: 0.35, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.35 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
                onClick={() =>
                  navigate(`/listing/${activeListing.id}`, {
                    state: { listing: activeListing },
                  })
                }
                className="w-full h-full object-cover cursor-pointer"
              />
            </AnimatePresence>

            {/* Bottom Photo Scrim */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

            {/* Top-Left Deal Ticker & Gold Featured Tag */}
            <div className="absolute top-3.5 left-0 flex flex-wrap items-center gap-2 z-10">
              <span
                className={`inline-flex items-center gap-1.5 pl-3.5 pr-4 py-1.5 rounded-r-full text-white text-xs font-extrabold uppercase tracking-wider shadow-md ${
                  isRent
                    ? 'bg-gradient-to-br from-[#2B4C7E] to-[#1D3559]'
                    : 'bg-gradient-to-br from-[#024e1b] to-[#013512] border-r border-y border-[#ce993e]/60'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                {isRent ? t('deal_rent') : t('deal_sale')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#ce993e] to-[#dfaf54] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#022d10] shadow-md">
                <Sparkles className="w-3 h-3" />
                {t('featured_badge')}
              </span>
            </div>

            {/* Top-Right Photo Counter & Play/Pause */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-2 z-10">
              {photos.length > 1 && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur-xs px-2.5 py-1 text-xs font-semibold text-white">
                  <Images className="w-3.5 h-3.5 text-[#ce993e]" />
                  <span>
                    {photoIndex + 1} / {photos.length}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsPaused((p) => !p);
                }}
                title={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
                className="w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Prev / Next Listing Arrows */}
            {listings.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrevListing}
                  aria-label="Previous featured property"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-[#024e1b] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer z-10"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNextListing}
                  aria-label="Next featured property"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/55 hover:bg-[#024e1b] text-white border border-white/25 flex items-center justify-center transition-colors cursor-pointer z-10"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Photo Dots & Size Overlay at Bottom */}
            <div className="absolute bottom-3.5 inset-x-4 flex items-center justify-between gap-3 z-10">
              <div className="flex items-center gap-1.5 flex-wrap">
                {photos.slice(0, 8).map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoIndex(idx);
                    }}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === photoIndex
                        ? 'w-6 bg-[#ce993e]'
                        : 'w-2 bg-white/55 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
              {size && (
                <div className="inline-flex items-center gap-1 rounded-md bg-black/75 border border-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                  <Maximize2 className="w-3 h-3 text-[#ce993e]" />
                  <span>{size}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Stage: Property Details (5 cols) */}
          <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeListing.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}
                className="space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {typeLabel && (
                    <span className="inline-flex items-center rounded-full bg-[#ce993e]/20 border border-[#ce993e]/50 px-3 py-1 text-xs font-bold text-[#f3dfa2]">
                      {typeLabel}
                    </span>
                  )}
                  {listings.length > 1 && (
                    <span className="text-xs font-semibold text-white/75">
                      {activeIndex + 1} / {listings.length}
                    </span>
                  )}
                </div>

                <div>
                  <h3
                    onClick={() =>
                      navigate(`/listing/${activeListing.id}`, {
                        state: { listing: activeListing },
                      })
                    }
                    className="text-xl sm:text-2xl font-bold text-white leading-snug cursor-pointer hover:text-[#f3dfa2] transition-colors line-clamp-2"
                  >
                    {title}
                  </h3>
                  {location && (
                    <p className="flex items-center gap-1.5 text-sm text-white/85 mt-1.5">
                      <MapPin className="w-4 h-4 text-[#ce993e] shrink-0" />
                      <span>{location}</span>
                    </p>
                  )}
                </div>

                <div className="text-2xl sm:text-3xl font-extrabold text-[#ce993e] tracking-tight">
                  {price.toLocaleString('en-US')} RWF
                  {isRent && (
                    <span className="text-sm font-medium text-white/80 ml-1">
                      {t('per_month')}
                    </span>
                  )}
                </div>

                {(bedrooms != null || bathrooms != null || garages != null || size) && (
                  <div className="flex flex-wrap gap-2">
                    {bedrooms != null && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                        <BedDouble className="w-3.5 h-3.5 text-[#ce993e]" />
                        {bedrooms} {t('detail_bedrooms') || 'Bedrooms'}
                      </span>
                    )}
                    {bathrooms != null && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                        <Bath className="w-3.5 h-3.5 text-[#ce993e]" />
                        {bathrooms} {t('detail_bathrooms') || 'Bathrooms'}
                      </span>
                    )}
                    {garages != null && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                        <Car className="w-3.5 h-3.5 text-[#ce993e]" />
                        {garages} {t('detail_garages') || 'Garages'}
                      </span>
                    )}
                  </div>
                )}

                {featuresList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {featuresList.map((fKey) => (
                      <span
                        key={fKey}
                        className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/90"
                      >
                        ✓ {tFeature ? tFeature(fKey) : fKey}
                      </span>
                    ))}
                  </div>
                )}

                {desc && (
                  <p className="text-xs sm:text-sm text-white/80 leading-relaxed line-clamp-3">
                    {desc}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() =>
                  navigate(`/listing/${activeListing.id}`, {
                    state: { listing: activeListing },
                  })
                }
                className="flex-1 min-w-[160px] h-11 rounded-[10px] bg-[#ce993e] hover:bg-[#dcb163] text-[#022d10] font-bold text-sm px-5 shadow-md cursor-pointer transition-colors"
              >
                {t('view_property') || 'View Property Details'} →
              </button>
              {listings.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={goPrevListing}
                    aria-label="Previous slide"
                    className="h-11 w-11 rounded-[10px] border border-white/25 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextListing}
                    aria-label="Next slide"
                    className="h-11 w-11 rounded-[10px] border border-white/25 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Slideshow Selector Strip for multiple Featured properties */}
      {listings.length > 1 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {listings.map((item, idx) => {
            const thumb = extractListingGalleryOnly(item)[0] || FALLBACK_IMG;
            const itemTitle = listingTitle(item, lang);
            const itemPrice = listingPrice(item);
            const isActive = idx === activeIndex;
            return (
              <button
                key={`slide-tab-${item.id}`}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setPhotoIndex(0);
                }}
                className={`text-left rounded-[12px] p-2 border transition-all cursor-pointer flex items-center gap-2.5 ${
                  isActive
                    ? 'bg-[#024e1b] text-white border-[#ce993e] shadow-md'
                    : 'bg-white text-brand-ink border-brand-line hover:border-[#ce993e]'
                }`}
              >
                <img
                  src={thumb}
                  alt={itemTitle}
                  className="w-12 h-12 rounded-[8px] object-cover shrink-0 bg-brand-bg-soft"
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-bold truncate ${
                      isActive ? 'text-white' : 'text-brand-ink'
                    }`}
                  >
                    {itemTitle}
                  </div>
                  <div
                    className={`text-[11px] font-bold mt-0.5 truncate ${
                      isActive ? 'text-[#ce993e]' : 'text-brand-green'
                    }`}
                  >
                    {itemPrice.toLocaleString('en-US')} RWF
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
