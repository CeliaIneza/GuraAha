import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { analyticsApi } from '../api/analytics';

export const AnalyticsTracker = () => {
  const location = useLocation();
  const lastTrackedRef = useRef('');

  useEffect(() => {
    const fullPath = `${location.pathname}${location.search || ''}`;
    if (lastTrackedRef.current === fullPath) return;
    lastTrackedRef.current = fullPath;

    const listingMatch = location.pathname.match(/^\/listing\/([0-9a-f-]{36})$/i);
    if (listingMatch) {
      analyticsApi.track({
        eventType: 'listing_view',
        path: location.pathname,
        listingId: listingMatch[1],
      });
    }

    analyticsApi.track({
      eventType: 'page_view',
      path: location.pathname || '/',
      metadata: location.search ? { query: location.search } : {},
    });
  }, [location.pathname, location.search]);

  return null;
};
