import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Plus, Search, Trash2 } from 'lucide-react';
import type { SiteLocationRecord, WebsiteLanguage } from '../../types';
import { getWebsiteStrings } from '../resources/i18n';
import { getGoogleMapsApiKey } from './LocationGoogleMap';

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const DEFAULT_ALGIERS = { lat: 36.7538, lng: 3.0588 };

interface AutocompleteCandidate {
  placeId: string;
  mainText: string;
  secondaryText: string;
  prediction: google.maps.places.PlacePrediction;
}

interface PlacesAutocompleteFieldProps {
  placeholder: string;
  onPlacePicked: (picked: {
    placeId: string;
    name: string;
    formattedAddress: string;
    lat: number;
    lng: number;
  }) => void;
}

const PlacesAutocompleteField: React.FC<PlacesAutocompleteFieldProps> = ({
  placeholder,
  onPlacePicked,
}) => {
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<AutocompleteCandidate[]>([]);
  const [open, setOpen] = useState(false);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  useEffect(() => {
    if (!placesLib || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const AutocompleteSessionToken = placesLib.AutocompleteSessionToken;
        const AutocompleteSuggestion = placesLib.AutocompleteSuggestion;
        if (!AutocompleteSessionToken || !AutocompleteSuggestion) return;

        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        const request: google.maps.places.AutocompleteRequest = {
          input: query.trim(),
          sessionToken: sessionTokenRef.current,
        };
        const { suggestions: raw } =
          await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);

        if (cancelled) return;
        const parsed: AutocompleteCandidate[] = [];
        for (const item of raw || []) {
          const pred = item.placePrediction;
          if (!pred) continue;
          parsed.push({
            placeId: pred.placeId,
            mainText: pred.mainText?.text || pred.text?.text || '',
            secondaryText: pred.secondaryText?.text || '',
            prediction: pred,
          });
        }
        setSuggestions(parsed);
        setOpen(parsed.length > 0);
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, query]);

  const handleSelectCandidate = useCallback(
    async (cand: AutocompleteCandidate) => {
      try {
        const place = cand.prediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });
        const lat = place.location?.lat();
        const lng = place.location?.lng();
        if (typeof lat === 'number' && typeof lng === 'number') {
          onPlacePicked({
            placeId: place.id || cand.placeId,
            name: place.displayName || cand.mainText,
            formattedAddress:
              place.formattedAddress ||
              `${cand.mainText}${cand.secondaryText ? `, ${cand.secondaryText}` : ''}`,
            lat,
            lng,
          });
          setQuery(place.formattedAddress || cand.mainText);
        }
        sessionTokenRef.current = placesLib
          ? new placesLib.AutocompleteSessionToken()
          : null;
      } finally {
        setOpen(false);
      }
    },
    [onPlacePicked, placesLib]
  );

  return (
    <div className="relative">
      <div className="relative flex items-center">
        <Search size={14} className="absolute start-3 opacity-60 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          placeholder={placeholder}
          className="w-full h-9 ps-8 pe-3 text-xs rounded-lg border border-[var(--sq-stroke-card,#E4DCD5)] bg-[var(--atr-card,#fff)] text-[var(--ink,#14110F)]"
        />
      </div>
      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full max-h-48 overflow-y-auto rounded-lg border border-[var(--sq-stroke-card,#E4DCD5)] bg-[var(--atr-pop,#fff)] shadow-lg divide-y divide-black/5">
          {suggestions.map((cand) => (
            <li key={cand.placeId}>
              <button
                type="button"
                onClick={() => handleSelectCandidate(cand)}
                className="w-full text-start px-3 py-2 text-xs hover:bg-black/5 flex flex-col"
              >
                <span className="font-semibold">{cand.mainText}</span>
                {cand.secondaryText && (
                  <span className="text-[11px] opacity-70">{cand.secondaryText}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

interface StudioLocationPickerProps {
  locations: SiteLocationRecord[];
  onChange: (nextLocations: SiteLocationRecord[]) => void;
  lang: WebsiteLanguage;
}

export const StudioLocationPicker: React.FC<StudioLocationPickerProps> = ({
  locations,
  onChange,
  lang,
}) => {
  const s = getWebsiteStrings(lang);
  const apiKey = getGoogleMapsApiKey();
  const [selectedId, setSelectedId] = useState<string>(locations[0]?.id || '');
  const [quotaBlocked, setQuotaBlocked] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaBlocked(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    if (locations.length > 0 && !locations.some((l) => l.id === selectedId)) {
      setSelectedId(locations[0].id);
    }
  }, [locations, selectedId]);

  const activeLocation = useMemo(
    () => locations.find((l) => l.id === selectedId) || locations[0],
    [locations, selectedId]
  );

  const patchLocation = useCallback(
    (id: string, patch: Partial<SiteLocationRecord>) => {
      onChange(
        locations.map((loc) => (loc.id === id ? { ...loc, ...patch } : loc))
      );
    },
    [locations, onChange]
  );

  const addBranch = useCallback(() => {
    const id = `loc-${Date.now().toString(36)}`;
    const next: SiteLocationRecord = {
      id,
      name: `Site ${locations.length + 1}`,
      address: '',
      lat: activeLocation?.lat ?? DEFAULT_ALGIERS.lat,
      lng: activeLocation?.lng ?? DEFAULT_ALGIERS.lng,
    };
    onChange([...locations, next]);
    setSelectedId(id);
  }, [locations, activeLocation, onChange]);

  const removeBranch = useCallback(
    (id: string) => {
      const next = locations.filter((l) => l.id !== id);
      onChange(next);
      if (selectedId === id && next[0]) setSelectedId(next[0].id);
    },
    [locations, selectedId, onChange]
  );

  const center =
    activeLocation && Number.isFinite(activeLocation.lat)
      ? { lat: activeLocation.lat, lng: activeLocation.lng }
      : DEFAULT_ALGIERS;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {locations.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => setSelectedId(loc.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border flex items-center gap-1.5 ${
                loc.id === activeLocation?.id
                  ? 'border-[var(--pri,#E8643F)] bg-[var(--pri,#E8643F)]/10'
                  : 'border-black/10 opacity-75'
              }`}
            >
              <MapPin size={12} />
              <span>{loc.name || loc.address || 'Site'}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={addBranch}
          className="px-2.5 py-1 rounded-md text-xs font-medium border border-black/15 hover:bg-black/5 flex items-center gap-1"
        >
          <Plus size={12} />
          <span>{s.branchSwitcher}</span>
        </button>
      </div>

      {activeLocation && (
        <div className="space-y-2.5 p-3 rounded-xl border border-black/10 bg-black/[0.02]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={activeLocation.name}
              onChange={(e) => patchLocation(activeLocation.id, { name: e.target.value })}
              placeholder={s.addressLabel}
              className="h-9 px-3 text-xs rounded-lg border border-black/15 bg-white text-[#14110F]"
            />
            <input
              type="text"
              value={activeLocation.phone || ''}
              onChange={(e) => patchLocation(activeLocation.id, { phone: e.target.value })}
              placeholder={s.phoneLabel}
              className="h-9 px-3 text-xs rounded-lg border border-black/15 bg-white text-[#14110F]"
            />
          </div>

          <input
            type="text"
            value={activeLocation.address}
            onChange={(e) => patchLocation(activeLocation.id, { address: e.target.value })}
            placeholder={s.addressLabel}
            className="w-full h-9 px-3 text-xs rounded-lg border border-black/15 bg-white text-[#14110F]"
          />

          {apiKey && !quotaBlocked ? (
            <APIProvider
              apiKey={apiKey}
              internalUsageAttributionIds={[GMP_ATTRIBUTION_ID]}
              language={lang}
            >
              <PlacesAutocompleteField
                placeholder={s.studioLocationSearch}
                onPlacePicked={(picked) => {
                  patchLocation(activeLocation.id, {
                    name: activeLocation.name || picked.name,
                    address: picked.formattedAddress,
                    formattedAddress: picked.formattedAddress,
                    placeId: picked.placeId,
                    lat: picked.lat,
                    lng: picked.lng,
                  });
                }}
              />

              <div className="w-full h-[240px] rounded-xl overflow-hidden border border-black/15 mt-2">
                <GoogleMap
                  style={{ width: '100%', height: '100%' }}
                  defaultCenter={center}
                  center={center}
                  defaultZoom={14}
                  mapId="DEMO_MAP_ID"
                  gestureHandling="greedy"
                  onClick={(ev) => {
                    const latLng = ev.detail?.latLng;
                    if (!latLng) return;
                    patchLocation(activeLocation.id, {
                      lat: latLng.lat,
                      lng: latLng.lng,
                    });
                  }}
                >
                  <AdvancedMarker
                    position={center}
                    draggable
                    onDragEnd={(ev) => {
                      const pos = ev.latLng;
                      if (!pos) return;
                      patchLocation(activeLocation.id, {
                        lat: typeof pos.lat === 'function' ? pos.lat() : pos.lat,
                        lng: typeof pos.lng === 'function' ? pos.lng() : pos.lng,
                      });
                    }}
                  />
                </GoogleMap>
              </div>
            </APIProvider>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] flex flex-col gap-1">
                <span>Lat</span>
                <input
                  type="number"
                  step="0.0001"
                  value={activeLocation.lat}
                  onChange={(e) =>
                    patchLocation(activeLocation.id, {
                      lat: Number(e.target.value) || DEFAULT_ALGIERS.lat,
                    })
                  }
                  className="h-8 px-2 text-xs rounded border border-black/15 bg-white"
                />
              </label>
              <label className="text-[11px] flex flex-col gap-1">
                <span>Lng</span>
                <input
                  type="number"
                  step="0.0001"
                  value={activeLocation.lng}
                  onChange={(e) =>
                    patchLocation(activeLocation.id, {
                      lng: Number(e.target.value) || DEFAULT_ALGIERS.lng,
                    })
                  }
                  className="h-8 px-2 text-xs rounded border border-black/15 bg-white"
                />
              </label>
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] pt-1 opacity-80">
            <span className="flex items-center gap-1 font-mono tabular-nums">
              <Crosshair size={12} />
              {s.studioLocationCoords}: {center.lat.toFixed(5)}, {center.lng.toFixed(5)}
            </span>
            {locations.length > 1 && (
              <button
                type="button"
                onClick={() => removeBranch(activeLocation.id)}
                className="text-red-600 hover:underline flex items-center gap-1"
              >
                <Trash2 size={12} />
                <span>{s.studioRemoveAvatar}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
