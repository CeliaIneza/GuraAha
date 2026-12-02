import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed, MapPin, RotateCcw } from 'lucide-react';
import { getCoordsForLocationNames } from '../data/rwandaDistrictCoords';

function createBrandPinIcon() {
  return L.divIcon({
    className: 'guraaha-custom-pin',
    html: `<div style="width:30px;height:30px;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-100%);">
      <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#024e1b" stroke="#ce993e" stroke-width="2"/>
        <circle cx="14" cy="14" r="5.5" fill="#ce993e"/>
      </svg>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export const PropertyMap = ({
  latitude,
  longitude,
  zoom,
  district,
  province,
  title,
  interactive = false,
  onChange,
  height = '320px',
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const hasExactCoords =
    latitude !== null &&
    latitude !== undefined &&
    latitude !== '' &&
    !isNaN(Number(latitude)) &&
    longitude !== null &&
    longitude !== undefined &&
    longitude !== '' &&
    !isNaN(Number(longitude));

  const areaCenter = getCoordsForLocationNames(district, province);
  const centerCoords = hasExactCoords
    ? [Number(latitude), Number(longitude)]
    : areaCenter.coords;
  const effectiveZoom = zoom || (hasExactCoords ? 15 : areaCenter.zoom);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: centerCoords,
      zoom: effectiveZoom,
      scrollWheelZoom: interactive,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    if (interactive) {
      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        onChangeRef.current?.({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          mapZoom: map.getZoom(),
        });
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, [interactive]);

  // Keep map view, marker, and approximate circle synchronized
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (markerRef.current) {
      map.removeLayer(markerRef.current);
      markerRef.current = null;
    }
    if (circleRef.current) {
      map.removeLayer(circleRef.current);
      circleRef.current = null;
    }

    const pinIcon = createBrandPinIcon();

    if (hasExactCoords) {
      const marker = L.marker([Number(latitude), Number(longitude)], {
        icon: pinIcon,
        draggable: interactive,
      }).addTo(map);

      if (title) {
        marker.bindTooltip(title, { direction: 'top', offset: [0, -34] });
      }

      if (interactive) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeRef.current?.({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
            mapZoom: map.getZoom(),
          });
        });
      }
      markerRef.current = marker;
      map.setView([Number(latitude), Number(longitude)], zoom || 15);
    } else {
      map.setView(areaCenter.coords, areaCenter.zoom);
      if (!interactive) {
        circleRef.current = L.circle(areaCenter.coords, {
          color: '#ce993e',
          fillColor: '#024e1b',
          fillOpacity: 0.14,
          weight: 2,
          radius: 1800,
        }).addTo(map);
      }
    }

    setTimeout(() => {
      map.invalidateSize();
    }, 150);
  }, [hasExactCoords, latitude, longitude, zoom, district, province, interactive, title, areaCenter]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange?.({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          mapZoom: 16,
        });
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      {interactive && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-brand-ink-soft flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#024e1b] shrink-0" />
            <span>
              Click on the map or drag the pin to set exact location (optional).
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#024e1b]/30 bg-[#E7F2EA] text-[#024e1b] font-semibold hover:bg-[#024e1b] hover:text-white transition-colors cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>Use my GPS</span>
            </button>
            {hasExactCoords && (
              <button
                type="button"
                onClick={() => onChange?.({ latitude: null, longitude: null })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-brand-line bg-white text-brand-ink-soft hover:text-red-600 font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear pin</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        style={{ height }}
        className="w-full rounded-[12px] border border-brand-line overflow-hidden z-10 bg-brand-bg-soft"
      />

      {interactive && hasExactCoords && (
        <div className="text-[11px] font-mono text-[#024e1b] bg-[#E7F2EA]/70 border border-[#024e1b]/20 px-3 py-1.5 rounded-lg inline-flex items-center gap-2">
          <span>Pinned coordinates:</span>
          <b>
            {Number(latitude).toFixed(6)}, {Number(longitude).toFixed(6)}
          </b>
        </div>
      )}
    </div>
  );
};
