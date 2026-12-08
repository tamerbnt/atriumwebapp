import React, { useEffect, useMemo, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
} from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import type { SiteLocationRecord, WebsiteLanguage } from '../../types';
import { getWebsiteStrings } from '../resources/i18n';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const DEFAULT_ALGIERS_CENTER = { lat: 36.7538, lng: 3.0588 };

export function getGoogleMapsApiKey(): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (metaEnv?.VITE_GOOGLE_MAPS_API_KEY || '').trim();
}

export function buildGoogleMapsDirectionsUrl(loc?: Partial<SiteLocationRecord> | null): string {
  if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
    const query = encodeURIComponent(`${loc.lat},${loc.lng}`);
    const pid = loc.placeId ? `&query_place_id=${encodeURIComponent(loc.placeId)}` : '';
    return `https://www.google.com/maps/search/?api=1&query=${query}${pid}`;
  }
  const addressQuery = encodeURIComponent(loc?.address || loc?.name || 'Algiers Algeria');
  return `https://www.google.com/maps/search/?api=1&query=${addressQuery}`;
}

interface LocationGoogleMapProps {
  locations: SiteLocationRecord[];
  activeLocationId?: string;
  onSelectLocation?: (id: string) => void;
  lang: WebsiteLanguage;
  accentHex: string;
  heightPx?: number;
}

export const LocationGoogleMap: React.FC<LocationGoogleMapProps> = ({
  locations,
  activeLocationId,
  onSelectLocation,
  lang,
  accentHex,
  heightPx = 360,
}) => {
  const s = getWebsiteStrings(lang);
  const apiKey = getGoogleMapsApiKey();
  const [quotaBlocked, setQuotaBlocked] = useState(false);
  const [infoOpenId, setInfoOpenId] = useState<string | null>(null);

  useEffect(() => {
    const onQuota = () => setQuotaBlocked(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const validLocations = useMemo(
    () =>
      locations.filter(
        (loc) =>
          Number.isFinite(loc.lat) &&
          Number.isFinite(loc.lng) &&
          Math.abs(loc.lat) <= 90 &&
          Math.abs(loc.lng) <= 180
      ),
    [locations]
  );

  const primaryLocation =
    validLocations.find((l) => l.id === activeLocationId) ||
    validLocations[0] ||
    locations[0];

  const center = primaryLocation && Number.isFinite(primaryLocation.lat)
    ? { lat: primaryLocation.lat, lng: primaryLocation.lng }
    : DEFAULT_ALGIERS_CENTER;

  const directionsHref = buildGoogleMapsDirectionsUrl(primaryLocation);

  if (!apiKey || quotaBlocked || validLocations.length === 0) {
    return (
      <div
        className="w-full rounded-[14px] border p-5 flex flex-col justify-between gap-4"
        style={{
          height: `${heightPx}px`,
          borderColor: 'var(--mod-line, #E4DCD5)',
          background: 'var(--mod-card-bg, #FFFFFF)',
        }}
      >
        <div className="space-y-2 text-start">
          <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: accentHex }}>
            <MapPin size={16} />
            <span>{primaryLocation?.name || s.addressLabel}</span>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--mod-fg, #14110F)' }}>
            {primaryLocation?.formattedAddress || primaryLocation?.address || s.mapFallbackNote}
          </p>
          {primaryLocation && Number.isFinite(primaryLocation.lat) && Number.isFinite(primaryLocation.lng) && (
            <p className="text-xs font-mono opacity-75 tabular-nums">
              {primaryLocation.lat.toFixed(5)}, {primaryLocation.lng.toFixed(5)}
            </p>
          )}
        </div>

        <a
          href={directionsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn b1 sm inline-flex items-center gap-2 self-start no-underline"
        >
          <Navigation size={14} />
          <span>{s.directionsCta}</span>
        </a>
      </div>
    );
  }

  return (
    <div
      className="w-full rounded-[14px] overflow-hidden border relative"
      style={{
        height: `${heightPx}px`,
        borderColor: 'var(--mod-line, #E4DCD5)',
      }}
    >
      <APIProvider
        apiKey={apiKey}
        internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
        language={lang}
      >
        <GoogleMap
          style={{ width: '100%', height: '100%' }}
          defaultCenter={center}
          center={center}
          defaultZoom={14}
          mapId="DEMO_MAP_ID"
          gestureHandling="cooperative"
          disableDefaultUI={false}
        >
          {validLocations.map((loc) => (
            <React.Fragment key={loc.id}>
              <AdvancedMarker
                position={{ lat: loc.lat, lng: loc.lng }}
                title={loc.name}
                onClick={() => {
                  setInfoOpenId(loc.id);
                  onSelectLocation?.(loc.id);
                }}
              />
              {infoOpenId === loc.id && (
                <InfoWindow
                  position={{ lat: loc.lat, lng: loc.lng }}
                  onCloseClick={() => setInfoOpenId(null)}
                >
                  <div className="text-xs text-[#14110F] max-w-[220px] space-y-1 p-1">
                    <div className="font-semibold">{loc.name}</div>
                    <div>{loc.formattedAddress || loc.address}</div>
                    <a
                      href={buildGoogleMapsDirectionsUrl(loc)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline"
                      style={{ color: accentHex }}
                    >
                      {s.directionsCta}
                    </a>
                  </div>
                </InfoWindow>
              )}
            </React.Fragment>
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
};
