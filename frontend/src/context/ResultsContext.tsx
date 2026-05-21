import { createContext, useContext, useState, useEffect, useRef, useCallback, useTransition, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsDesktop } from '../hooks/useIsDesktop';
import { useResultsMap } from '../hooks/useResultsMap';
import type { MapFocusMode } from '../hooks/useResultsMap';
import {
  resolveSearch, fetchAreaTab, fetchBoundary,
  fetchPriceHistory, fetchAqHistory, fetchComparable, fetchWikiSummary,
  fetchMapPois, fetchViewportPois, fetchPriceByType, fetchChoropleth, buildChoroplethUrl, SessionExpiredError,
  fetchPropertyData,
} from '../api/client';
import type { ResolveResponse, AreaResponse, TabName, PersonaId, Metric } from '../types';
import type {
  PriceHistoryResponse, AqHistoryResponse, PriceByTypeResponse, ComparableResponse, ChoroplethResponse,
  MapPoisResponse, PropertyDataResponse, WikiSummaryResponse,
} from '../api/client';
import type { DecisionMode } from '../components/DecisionModeSelector';
import { saveArea, removeSavedArea, isAreaSaved, buildSavedAreaId } from '../utils/savedAreas';
import type { Dispatch, SetStateAction, MutableRefObject } from 'react';

export const ALL_TABS: TabName[] = [
  'Overview',
  'Property & Market',
  'Lifestyle & Connectivity',
  'Environment & Safety',
  'Community & Education',
  'Local Governance',
];

/** Property selection state for P53 single-address drill-down */
export interface SelectedProperty {
  lat: number;
  lon: number;
  postcode: string | null;
  paon: string | null;
  saon: string | null;
  street: string | null;
  uprn: number | null;
  addressDisplay?: string;
}

type ResolvedCodes = NonNullable<ResolveResponse['resolved_codes']>;
type Viewport = { center: [number, number]; zoom: number };

// ── R1: Split into stable data context + volatile UI context ─────────────────
// ResultsDataContext: stable — changes when tab/area/session changes
export interface ResultsDataContextValue {
  // ── Resolved search ──────────────────────────────────────────────────────
  q: string;
  resolved: ResolveResponse | undefined;
  resolving: boolean;
  resolveError: Error | null;
  codes: ResolvedCodes | undefined;
  sessionKey: string | undefined;
  lsoa: string;
  parentName: string;
  areaName: string;

  // ── Tab & persona ─────────────────────────────────────────────────────────
  activeTab: TabName;
  setActiveTab: (tab: TabName) => void;
  persona: PersonaId;
  setPersona: (id: PersonaId) => void;
  decisionMode: DecisionMode;
  handleDecisionModeChange: (mode: DecisionMode) => void;

  // ── Tab data ──────────────────────────────────────────────────────────────
  tabData: AreaResponse | undefined;
  tabLoading: boolean;
  allMetrics: Metric[];

  // ── Supplemental data ─────────────────────────────────────────────────────
  priceHistory: PriceHistoryResponse | undefined | null;
  aqHistory: AqHistoryResponse | undefined | null;
  priceByType: PriceByTypeResponse | undefined | null;
  comparable: ComparableResponse | undefined | null;
  wikiSummary: WikiSummaryResponse | undefined | null;

  // ── Map data (fetched, not UI state) ─────────────────────────────────────
  boundaryData: GeoJSON.Feature | GeoJSON.FeatureCollection | null | undefined;
  effectiveBoundary: GeoJSON.Feature | null;
  effectiveLsoaBoundary: GeoJSON.Feature | null | undefined;
  mapPois: MapPoisResponse | undefined | null;
  mapPoisLoading: boolean;
  choroplethData: ChoroplethResponse | undefined | null;
  choroplethUrl: string | null;

  // ── Property selection (P53) ─────────────────────────────────────────────
  selectedProperty: SelectedProperty | null;
  selectProperty: (prop: SelectedProperty) => void;
  clearProperty: () => void;
  propertyData: PropertyDataResponse | null | undefined;
  propertyLoading: boolean;
  propertyError: boolean;

  // ── Saved areas ───────────────────────────────────────────────────────────
  isSaved: boolean;
  toggleSave: () => void;

  // ── Viewport ──────────────────────────────────────────────────────────────
  isDesktop: boolean;
}

// ResultsUIContext: volatile — changes on every scroll, pan, layer toggle
export interface ResultsUIContextValue {
  showMap: boolean;
  setShowMap: Dispatch<SetStateAction<boolean>>;
  visibleLayers: Record<string, boolean>;
  activeChoropleth: string | null;
  mapFocusMode: MapFocusMode;
  activeMapMetricId: string | null;
  autoFollowEnabled: boolean;
  setAutoFollowEnabled: Dispatch<SetStateAction<boolean>>;
  focusLabel: string | null;
  focusReason: string | null;
  mapViewportRef: MutableRefObject<Viewport | null>;
  handleViewportChange: (vp: Viewport) => void;
  handleLayerToggle: (key: string) => void;
  handleMetricMapFocus: (metricId: string, source?: 'click' | 'scroll') => void;
  setMetricElementRef: (metricId: string, node: HTMLDivElement | null) => void;
  mapFlyToRef: MutableRefObject<((lng: number, lat: number, zoom?: number) => void) | null>;
  mapHighlightRef: MutableRefObject<((lng: number, lat: number, props?: Record<string, unknown>) => void) | null>;
  clearMapHighlight: () => void;
  handleBboxChange: (bbox: [number, number, number, number], zoom: number) => void;
}

// Combined type for backward-compatible useResults()
export type ResultsContextValue = ResultsDataContextValue & ResultsUIContextValue;

const ResultsDataContext = createContext<ResultsDataContextValue | null>(null);
const ResultsUIContext = createContext<ResultsUIContextValue | null>(null);
// Legacy single-context kept for backward compatibility (reads from both)
const ResultsContext = createContext<ResultsContextValue | null>(null);

export function ResultsProvider({ children }: { children: React.ReactNode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const rawMode = searchParams.get('mode');
  const coordLat = searchParams.get('lat') ? parseFloat(searchParams.get('lat')!) : undefined;
  const coordLon = searchParams.get('lon') ? parseFloat(searchParams.get('lon')!) : undefined;
  const coordLabel = searchParams.get('label') || undefined;
  const coordEntityType = searchParams.get('entity_type') || undefined;
  const queryClient = useQueryClient();

  const rawTab = searchParams.get('tab');
  const initialTab = ALL_TABS.find((t) => t === rawTab) ?? 'Overview';
  const [activeTab, setActiveTabRaw] = useState<TabName>(initialTab);
  const [, startTransition] = useTransition();
  const setActiveTab = useCallback((tab: TabName) => {
    startTransition(() => setActiveTabRaw(tab));
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === 'Overview' || tab === 'Property Detail') {
        next.delete('tab');
      } else {
        next.set('tab', tab);
      }
      return next;
    }, { replace: true });
  }, [startTransition, setSearchParams]);
  const [persona, setPersona] = useState<PersonaId>('family');
  const [decisionMode, setDecisionMode] = useState<DecisionMode>(
    rawMode === 'rent' || rawMode === 'invest' ? rawMode : 'buy',
  );
  const handleDecisionModeChange = (mode: DecisionMode) => {
    setDecisionMode(mode);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('mode', mode);
      return next;
    }, { replace: true });
  };
  const [isSaved, setIsSaved] = useState(false);

  const isDesktop = useIsDesktop();

  // Resolve — pass coordinates when coming from a Nominatim suggestion or geolocation
  const coordOpts = coordLat != null && coordLon != null
    ? { lat: coordLat, lon: coordLon, label: coordLabel, entityType: coordEntityType }
    : undefined;
  const { data: resolved, isLoading: resolving, error: resolveError } = useQuery({
    queryKey: ['resolve', q, coordLat, coordLon],
    queryFn: () => resolveSearch(q, coordOpts),
    enabled: !!q,
  });

  const codes = resolved?.resolved_codes;
  const sessionKey = resolved?.session_key;
  const lsoa = codes?.lsoa || '_';
  const parentName = codes?.parent || 'England';
  const areaName = (resolved as any)?.entity_name
    || (resolved?.type === 'postcode' || resolved?.type === 'postcode_district' ? q.toUpperCase() : q);

  // Refresh saved-area state when area or decision mode changes
  useEffect(() => {
    if (!areaName) return;
    setIsSaved(isAreaSaved(areaName, decisionMode));
  }, [areaName, decisionMode]);

  // Sync saved-area state across browser tabs via storage events
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'propertypulse_saved_areas_v2' && areaName) {
        setIsSaved(isAreaSaved(areaName, decisionMode));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [areaName, decisionMode]);

  const toggleSave = () => {
    if (!areaName) return;
    if (isSaved) {
      removeSavedArea(buildSavedAreaId(areaName, decisionMode));
    } else {
      saveArea({
        query: q,
        areaName,
        parentName,
        sessionKey: sessionKey ?? null,
        decisionMode,
        persona,
        notes: [],
      });
    }
    setIsSaved((prev) => !prev);
  };

  // ── Property selection state (P53) ────────────────────────────────────────
  const [selectedProperty, setSelectedProperty] = useState<SelectedProperty | null>(null);

  const selectProperty = useCallback((prop: SelectedProperty) => {
    setSelectedProperty(prop);
    setActiveTab('Property Detail');
  }, [setActiveTab]);

  const clearProperty = useCallback(() => {
    setSelectedProperty(null);
    // Switch back to Overview when property is dismissed
    setActiveTab('Overview');
  }, [setActiveTab]);

  // Fetch property-specific data (parcel, flood, noise, broadband, LLC)
  const { data: propertyData, isLoading: propertyLoading, isError: propertyError } = useQuery({
    queryKey: ['propertyData', sessionKey, selectedProperty?.lat, selectedProperty?.lon, selectedProperty?.paon, selectedProperty?.saon, selectedProperty?.uprn],
    queryFn: () => fetchPropertyData(
      sessionKey!,
      selectedProperty!.lat,
      selectedProperty!.lon,
      selectedProperty!.postcode,
      selectedProperty!.paon,
      selectedProperty!.saon,
      selectedProperty!.street,
      selectedProperty!.uprn,
      codes?.lsoa,
    ),
    enabled: !!sessionKey && !!selectedProperty,
  });

  // If resolve returns property data (address search), auto-select it —
  // UNLESS there are alternatives needing disambiguation (e.g. multiple flats).
  useEffect(() => {
    if (resolved?.type === 'address' && resolved?.property) {
      // If alternatives exist (multiple flats), don't auto-select — show disambiguation picker
      if (resolved.alternatives && resolved.alternatives.length > 0) {
        setSelectedProperty(null);
        startTransition(() => setActiveTabRaw('Property Detail'));
      } else {
        const p = resolved.property;
        setSelectedProperty({
          lat: p.lat,
          lon: p.lon,
          postcode: p.postcode,
          paon: p.paon,
          saon: p.saon ?? null,
          street: p.street,
          uprn: p.uprn ?? null,
          addressDisplay: p.address_display,
        });
        startTransition(() => setActiveTabRaw('Property Detail'));
      }
    } else if (resolved && resolved.type !== 'address') {
      setSelectedProperty(null);
    }
  }, [resolved, startTransition]);

  // Pre-fetch remaining tabs with staggered delays to avoid a 4-request burst.
  // Adjacent tab fires immediately; others stagger at 2s intervals.
  useEffect(() => {
    if (!sessionKey) return;
    const otherTabs = ALL_TABS.filter((t) => t !== activeTab);
    const timers: ReturnType<typeof setTimeout>[] = [];
    otherTabs.forEach((tab, i) => {
      const delay = i === 0 ? 0 : i * 2000;
      const timer = setTimeout(() => {
        queryClient.prefetchQuery({
          queryKey: ['area', sessionKey, tab],
          queryFn: () => fetchAreaTab(sessionKey, tab),
          staleTime: 5 * 60 * 1000,
        });
      }, delay);
      timers.push(timer);
    });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  // Fetch boundary
  const { data: boundaryData } = useQuery({
    queryKey: ['boundary', sessionKey],
    queryFn: () => fetchBoundary(sessionKey!),
    enabled: !!sessionKey,
  });

  const effectiveBoundary: GeoJSON.Feature | null = boundaryData
    ? (boundaryData.type === 'FeatureCollection'
        ? ((boundaryData as GeoJSON.FeatureCollection).features.find(
            (f: GeoJSON.Feature) => f.properties?.layer !== 'lsoa'
          ) ?? (boundaryData as GeoJSON.FeatureCollection).features[0] ?? null)
        : (boundaryData as GeoJSON.Feature))
    : null;
  const effectiveLsoaBoundary = (
    boundaryData &&
    'type' in boundaryData &&
    boundaryData.type === 'FeatureCollection' &&
    'features' in boundaryData &&
    (boundaryData as GeoJSON.FeatureCollection).features.length > 1
  ) ? (boundaryData as GeoJSON.FeatureCollection).features.find(
    (f: GeoJSON.Feature) => f.properties?.layer === 'lsoa'
  ) ?? null : null;

  // Fetch tab data — R14: on 410 (session expired), invalidate resolve to get fresh session key
  const { data: tabData, isLoading: tabLoading } = useQuery({
    queryKey: ['area', sessionKey, activeTab],
    queryFn: () => fetchAreaTab(sessionKey!, activeTab),
    enabled: !!sessionKey && activeTab !== 'Property Detail',
    retry: (failureCount, error) => {
      if (error instanceof SessionExpiredError) {
        queryClient.invalidateQueries({ queryKey: ['resolve', q] });
        return false; // don't retry — new session key will re-trigger
      }
      return failureCount < 2;
    },
  });

  // allMetrics: on Overview tab, combine metrics from all cached data tabs for holistic persona scoring
  const allMetrics = useMemo(() => {
    if (activeTab !== 'Overview') return tabData?.metrics ?? [];
    const combined: Metric[] = [];
    for (const tab of ALL_TABS.filter(t => t !== 'Overview')) {
      const cached = queryClient.getQueryData<AreaResponse>(['area', sessionKey, tab]);
      if (cached?.metrics) combined.push(...cached.metrics);
    }
    return combined;
  }, [activeTab, sessionKey, tabData, queryClient]);

  // Fetch price history (Property tab)
  const { data: priceHistory } = useQuery({
    queryKey: ['priceHistory', sessionKey],
    queryFn: () => fetchPriceHistory(sessionKey!),
    enabled: !!sessionKey && activeTab === 'Property & Market',
  });

  // Fetch AQ history (Environment tab)
  const { data: aqHistory } = useQuery({
    queryKey: ['aqHistory', sessionKey],
    queryFn: () => fetchAqHistory(sessionKey!),
    enabled: !!sessionKey && activeTab === 'Environment & Safety',
  });

  // Fetch price breakdown by property type
  const { data: priceByType } = useQuery({
    queryKey: ['priceByType', sessionKey],
    queryFn: () => fetchPriceByType(sessionKey!),
    enabled: !!sessionKey && activeTab === 'Property & Market',
  });

  // Fetch comparable areas (Overview + Property tabs)
  const { data: comparable } = useQuery({
    queryKey: ['comparable', sessionKey],
    queryFn: () => fetchComparable(sessionKey!),
    enabled: !!sessionKey && (activeTab === 'Overview' || activeTab === 'Property & Market'),
  });

  // Fetch Wikipedia summary (Overview tab)
  const { data: wikiSummary } = useQuery({
    queryKey: ['wikiSummary', sessionKey],
    queryFn: () => fetchWikiSummary(sessionKey!),
    enabled: !!sessionKey && activeTab === 'Overview',
  });

  // Map Property Detail → Property & Market for backend POI calls
  const poiTab = activeTab === 'Property Detail' ? 'Property & Market' : activeTab;

  // Fetch map POIs based on active tab (boundary-scoped)
  const { data: boundaryPois, isFetching: mapPoisLoading } = useQuery({
    queryKey: ['mapPois', sessionKey, poiTab],
    queryFn: () => fetchMapPois(sessionKey!, poiTab),
    enabled: !!sessionKey && (
      activeTab === 'Property & Market' ||
      activeTab === 'Community & Education' ||
      activeTab === 'Lifestyle & Connectivity' ||
      activeTab === 'Environment & Safety' ||
      activeTab === 'Property Detail'
    ),
    placeholderData: (prev) => prev,
  });

  // ── Viewport-based POI loading (dynamic on pan/zoom) ──────────────
  const [viewportBbox, setViewportBbox] = useState<[number, number, number, number] | null>(null);
  const [viewportZoom, setViewportZoom] = useState<number>(13);
  const bboxDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBboxChange = useCallback((bbox: [number, number, number, number], zoom: number) => {
    if (bboxDebounceRef.current) clearTimeout(bboxDebounceRef.current);
    bboxDebounceRef.current = setTimeout(() => {
      setViewportBbox(bbox);
      setViewportZoom(zoom);
    }, 400);
  }, []);

  // Reset viewport POIs on tab change
  useEffect(() => {
    setViewportBbox(null);
  }, [activeTab]);

  const TAB_HAS_POIS = activeTab === 'Property & Market' ||
    activeTab === 'Community & Education' ||
    activeTab === 'Lifestyle & Connectivity' ||
    activeTab === 'Environment & Safety' ||
    activeTab === 'Property Detail';

  const { data: viewportPois } = useQuery({
    queryKey: ['viewportPois', poiTab, viewportBbox, Math.floor(viewportZoom)],
    queryFn: () => fetchViewportPois(poiTab, viewportBbox!, viewportZoom),
    enabled: !!viewportBbox && TAB_HAS_POIS,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  // Merge boundary + viewport POIs (boundary takes priority for dedup)
  const mapPois = useMemo<MapPoisResponse | undefined | null>(() => {
    if (!boundaryPois && !viewportPois) return undefined;
    if (!viewportPois) return boundaryPois;
    if (!boundaryPois) return viewportPois;

    const seen = new Set<string>();
    const merged: GeoJSON.Feature[] = [];

    // Dedup key: Points by coordinate, Polygons by reference/name
    const dedupKey = (f: GeoJSON.Feature): string | null => {
      const cat = f.properties?.category ?? '';
      if (f.geometry?.type === 'Point') {
        const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
        return `${cat}:${lon.toFixed(5)}:${lat.toFixed(5)}`;
      }
      // Polygon/MultiPolygon — use reference or name
      const ref = f.properties?.reference ?? f.properties?.name ?? '';
      return ref ? `${cat}:${ref}` : null;
    };

    // Boundary POIs first — richer properties (in_ward, dist_m)
    for (const f of boundaryPois.features) {
      const key = dedupKey(f);
      if (key) seen.add(key);
      merged.push(f);
    }

    // Viewport POIs — only add if not already in boundary set
    for (const f of viewportPois.features) {
      const key = dedupKey(f);
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      merged.push(f);
    }

    return {
      type: 'FeatureCollection' as const,
      features: merged,
      sold_prices_since: boundaryPois.sold_prices_since,
    } as MapPoisResponse;
  }, [boundaryPois, viewportPois]);

  // Map state — call useResultsMap BEFORE choropleth query (activeChoropleth comes from hook)
  const mapState = useResultsMap({ allMetrics, activeTab, isDesktop, sessionKey, q, searchType: resolved?.type });

  // Ref for map flyTo function — populated by MapView's onMapReady callback
  const mapFlyToRef = useRef<((lng: number, lat: number, zoom?: number) => void) | null>(null);
  // Ref for map temporary highlight marker — shows a marker at coordinates, removed on clear
  const mapHighlightRef = useRef<((lng: number, lat: number, props?: Record<string, unknown>) => void) | null>(null);
  const clearMapHighlight = useCallback(() => { mapHighlightRef.current?.(0, 0); }, []);

  // Fly map to property when selected (P53)
  useEffect(() => {
    if (selectedProperty && mapFlyToRef.current) {
      mapFlyToRef.current(selectedProperty.lon, selectedProperty.lat, 17);
      mapHighlightRef.current?.(selectedProperty.lon, selectedProperty.lat, { title: 'Selected property' });
    }
  }, [selectedProperty]);

  // Lazy-fetch choropleth data only when a heatmap layer is active
  const choroplethLayer = mapState.activeChoropleth?.replace('choropleth_', '') || null;
  const { data: choroplethData } = useQuery({
    queryKey: ['choropleth', sessionKey, choroplethLayer],
    queryFn: () => fetchChoropleth(sessionKey!, choroplethLayer!),
    enabled: !!sessionKey && !!choroplethLayer,
  });
  // R2: URL for MapLibre off-thread fetch (parsed in worker, not main thread)
  const choroplethUrl = sessionKey && choroplethLayer ? buildChoroplethUrl(sessionKey, choroplethLayer) : null;

  // R1: split into stable data + volatile UI — memoized to prevent unnecessary re-renders
  const dataValue: ResultsDataContextValue = useMemo(() => ({
    q,
    resolved,
    resolving,
    resolveError: resolveError as Error | null,
    codes,
    sessionKey,
    lsoa,
    parentName,
    areaName,
    activeTab,
    setActiveTab,
    persona,
    setPersona,
    decisionMode,
    handleDecisionModeChange,
    tabData,
    tabLoading,
    allMetrics,
    priceHistory,
    aqHistory,
    priceByType,
    comparable,
    wikiSummary,
    boundaryData,
    effectiveBoundary,
    effectiveLsoaBoundary,
    mapPois,
    mapPoisLoading,
    choroplethData,
    choroplethUrl,
    selectedProperty,
    selectProperty,
    clearProperty,
    propertyData,
    propertyLoading,
    propertyError,
    isSaved,
    toggleSave,
    isDesktop,
  }), [
    q, resolved, resolving, resolveError, codes, sessionKey, lsoa, parentName, areaName,
    activeTab, setActiveTab, persona, setPersona, decisionMode, handleDecisionModeChange,
    tabData, tabLoading, allMetrics, priceHistory, aqHistory, priceByType, comparable, wikiSummary,
    boundaryData, effectiveBoundary, effectiveLsoaBoundary, mapPois, mapPoisLoading,
    choroplethData, choroplethUrl,
    selectedProperty, selectProperty, clearProperty, propertyData, propertyLoading, propertyError,
    isSaved, toggleSave, isDesktop,
  ]);

  const uiValue: ResultsUIContextValue = useMemo(
    () => ({ ...mapState, mapFlyToRef, mapHighlightRef, clearMapHighlight, handleBboxChange }),
    [mapState, mapFlyToRef, mapHighlightRef, clearMapHighlight, handleBboxChange],
  );

  const combinedValue: ResultsContextValue = useMemo(
    () => ({ ...dataValue, ...uiValue }),
    [dataValue, uiValue],
  );

  return (
    <ResultsDataContext.Provider value={dataValue}>
      <ResultsUIContext.Provider value={uiValue}>
        <ResultsContext.Provider value={combinedValue}>
          {children}
        </ResultsContext.Provider>
      </ResultsUIContext.Provider>
    </ResultsDataContext.Provider>
  );
}

/** Backward-compatible combined context — use for existing consumers */
export function useResults(): ResultsContextValue {
  const ctx = useContext(ResultsContext);
  if (!ctx) throw new Error('useResults must be used within ResultsProvider');
  return ctx;
}

/** Stable data context — subscribe only to session/tab/data changes */
export function useResultsData(): ResultsDataContextValue {
  const ctx = useContext(ResultsDataContext);
  if (!ctx) throw new Error('useResultsData must be used within ResultsProvider');
  return ctx;
}

/** Volatile UI context — subscribe to map interaction changes */
export function useResultsUI(): ResultsUIContextValue {
  const ctx = useContext(ResultsUIContext);
  if (!ctx) throw new Error('useResultsUI must be used within ResultsProvider');
  return ctx;
}
