// Google Places address search, shared by the quote wizard (NewSubmission) and the address forms
// (components/address/AddressFields). Moved out of NewSubmission.tsx so the address forms no longer
// import the whole quote page.
import { useEffect, useRef, useState } from 'react';

// ── Google Places Autocomplete ────────────────────────────────────────────────
// Provided by the local or deployed frontend environment; never hardcode this value.
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

function loadGoogleMapsScript(cb: () => void) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  if (w.google?.maps?.places) { cb(); return; }

  // Queue callbacks — only one script tag, multiple callers
  if (w.__gmapsCbs) { w.__gmapsCbs.push(cb); return; }
  w.__gmapsCbs = [cb];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  w.__gmapsReady = () => { (w.__gmapsCbs as any[]).forEach((fn: () => void) => fn()); delete w.__gmapsCbs; };

  const key = GOOGLE_MAPS_API_KEY;
  if (!key) {
    console.error('[InsureEdge] VITE_GOOGLE_MAPS_API_KEY missing from .env.local — restart dev server after adding it');
    w.__gmapsCbs = undefined;
    return;
  }
  const s = document.createElement('script');
  s.id = 'gmaps-script';
  s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places&v=weekly&loading=async&callback=__gmapsReady`;
  s.async = true;
  s.onerror = () => console.error('[InsureEdge] Google Maps script failed to load — check API key and billing');
  document.head.appendChild(s);
}

export interface GooglePlaceFields {
  addressLine1: string; addressLine2?: string; city: string; state: string;
  county: string; zip: string; country: string;
  latitude: string; longitude: string;
}

export function GoogleAddressAutocomplete({ onSelect, disabled = false, clearToken = 0, placeholder }: { onSelect: (f: GooglePlaceFields) => void; disabled?: boolean; clearToken?: number; placeholder?: string }) {
  const [query, setQuery] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const detRef  = useRef<any>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuery('');
    setSuggestions([]);
    setOpen(false);
  }, [clearToken]);

  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) { setApiStatus('error'); return; }
    loadGoogleMapsScript(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const w = window as any;
      void w.google.maps.importLibrary('places')
        .then((places: any) => {
          if (!places.AutocompleteSuggestion) throw new Error('The Places Autocomplete Data API is unavailable.');
          setApiStatus('ready');
        })
        .catch((error: unknown) => {
          console.error('[InsureEdge] Google Maps Places initialization failed:', error);
          setApiStatus('error');
        });
    });
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleChange = (val: string) => {
    if (disabled) return;
    setQuery(val);
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!val.trim() || val.length < 2) { setSuggestions([]); setOpen(false); return; }
    timerRef.current = setTimeout(async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gmp = (window as any).google?.maps?.places;
      if (!gmp) return;
      try {
        const { suggestions } = await gmp.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: val,
          includedRegionCodes: ['US', 'CA'],
        });
        if (suggestions?.length) { setSuggestions(suggestions); setOpen(true); }
        else { setSuggestions([]); setOpen(false); }
      } catch (e) {
        console.error('[InsureEdge] AutocompleteSuggestion error:', e);
        setSuggestions([]); setOpen(false);
      }
    }, 250);
  };

  const handleSelect = async (suggestion: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gmp = (window as any).google?.maps?.places;
    const pred = suggestion.placePrediction;
    setQuery(pred.text?.text ?? pred.mainText?.text ?? '');
    setOpen(false);
    setSuggestions([]);
    try {
      const place = pred.toPlace();
      await place.fetchFields({ fields: ['addressComponents', 'location'] });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const comps: any[] = place.addressComponents ?? [];
      const get  = (t: string) => comps.find((c: any) => c.types?.includes(t))?.longText  ?? '';
      const getS = (t: string) => comps.find((c: any) => c.types?.includes(t))?.shortText ?? '';
      onSelect({
        addressLine1: [get('street_number'), get('route')].filter(Boolean).join(' '),
        addressLine2: get('subpremise'),
        city:         get('locality') || get('sublocality_level_1') || get('postal_town'),
        state:        get('administrative_area_level_1'),
        county:       get('administrative_area_level_2'),
        zip:          get('postal_code'),
        country:      getS('country') === 'US' ? 'United States' : get('country'),
        latitude:     String(place.location?.lat() ?? ''),
        longitude:    String(place.location?.lng() ?? ''),
      });
    } catch (e) {
      console.error('[InsureEdge] Place fetchFields error:', e);
      // Fallback: use legacy PlacesService if new API fails
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (!detRef.current && gmp?.PlacesService) detRef.current = new gmp.PlacesService(document.createElement('div'));
      if (!detRef.current) return;
      detRef.current.getDetails(
        { placeId: pred.placeId, fields: ['address_components', 'geometry'] },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (place: any, status: string) => {
          if (status !== 'OK' || !place) return;
          const comps: any[] = place.address_components ?? [];
          const get  = (t: string) => comps.find((c: any) => c.types.includes(t))?.long_name  ?? '';
          const getS = (t: string) => comps.find((c: any) => c.types.includes(t))?.short_name ?? '';
          onSelect({
            addressLine1: [get('street_number'), get('route')].filter(Boolean).join(' '),
            addressLine2: get('subpremise'),
            city:         get('locality') || get('sublocality_level_1') || get('postal_town'),
            state:        get('administrative_area_level_1'),
            county:       get('administrative_area_level_2'),
            zip:          get('postal_code'),
            country:      getS('country') === 'US' ? 'United States' : get('country'),
            latitude:     String(place.geometry?.location?.lat() ?? ''),
            longitude:    String(place.geometry?.location?.lng() ?? ''),
          });
        }
      );
    }
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <input type="search"
        value={query}
        onChange={e => handleChange(e.target.value)}
        placeholder={apiStatus === 'ready' ? (placeholder ?? '') : ''}
        autoComplete="off"
        disabled={disabled}
        style={{ width: '100%', boxSizing: 'border-box' }}
      />
      {open && suggestions.length > 0 && (
        <div className="google-suggestions">
          {suggestions.map((s: any) => {
            const pred = s.placePrediction;
            return (
            <div
              key={pred?.placeId ?? Math.random()}
              onMouseDown={() => handleSelect(s)}
              className="google-suggestion-item">
              <span className="google-suggestion-pin" aria-hidden="true">&#9679;</span>
              <span className="google-suggestion-main">{pred?.mainText?.text}</span>
              {pred?.secondaryText?.text && (
                <span className="google-suggestion-secondary">{pred.secondaryText.text}</span>
              )}
            </div>
          );})}
          <div className="google-suggestions-powered">powered by <span>Google</span></div>
        </div>
      )}
    </div>
  );
}
