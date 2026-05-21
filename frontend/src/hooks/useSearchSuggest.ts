import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchSuggestions, type CoverageMetadata, type Suggestion } from '../api/client';

// ── Recent-search persistence ───────────────────────────────────────────────

export interface RecentSearchEntry {
  label: string;
  savedAt: string;
}

const RECENT_SEARCHES_KEY = 'propertypulse_recent_searches_v1';
const MAX_RECENT_SEARCHES = 6;

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function readRecentSearches(): RecentSearchEntry[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is RecentSearchEntry => {
      return !!item && typeof item.label === 'string' && typeof item.savedAt === 'string';
    });
  } catch {
    return [];
  }
}

function writeRecentSearches(entries: RecentSearchEntry[]): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(entries.slice(0, MAX_RECENT_SEARCHES)));
  } catch { /* Safari private browsing or quota exceeded — safe to ignore */ }
}

export function saveRecentSearch(label: string): RecentSearchEntry[] {
  const trimmed = label.trim();
  if (!trimmed) return readRecentSearches();
  const now = new Date().toISOString();
  const existing = readRecentSearches().filter((item) => item.label.toLowerCase() !== trimmed.toLowerCase());
  const next = [{ label: trimmed, savedAt: now }, ...existing].slice(0, MAX_RECENT_SEARCHES);
  writeRecentSearches(next);
  return next;
}

// ── Dropdown item types ─────────────────────────────────────────────────────

export type DropdownItem =
  | { kind: 'recent'; label: string }
  | { kind: 'suggestion'; suggestion: Suggestion };

// ── Hook ────────────────────────────────────────────────────────────────────

export interface UseSearchSuggestReturn {
  query: string;
  setQuery: (v: string) => void;
  suggestions: Suggestion[];
  coverage: CoverageMetadata | null;
  recentSearches: RecentSearchEntry[];
  showDropdown: boolean;
  setShowDropdown: (v: boolean) => void;
  loading: boolean;
  activeIdx: number;
  setActiveIdx: (v: number) => void;
  hasTyped: boolean;
  dropdownItems: DropdownItem[];
  showRecentSearches: boolean;
  showEmptyGuidance: boolean;
  handleChange: (value: string) => void;
  handleKeyDown: (e: React.KeyboardEvent) => void;
  doSearch: (value: string) => void;
  pickSuggestion: (suggestion: Suggestion) => void;
  handleGeolocation: () => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  handleFocus: (e: React.FocusEvent<HTMLInputElement>) => void;
}

interface UseSearchSuggestOpts {
  onNavigate: (searchParams: URLSearchParams) => void;
  initialValue?: string;
  decisionMode?: string;
}

export function useSearchSuggest({ onNavigate, initialValue = '', decisionMode }: UseSearchSuggestOpts): UseSearchSuggestReturn {
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [coverage, setCoverage] = useState<CoverageMetadata | null>(null);
  const [recentSearches, setRecentSearches] = useState<RecentSearchEntry[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [hasTyped, setHasTyped] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    setRecentSearches(readRecentSearches());
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, []);

  useEffect(() => {
    setQuery(initialValue);
  }, [initialValue]);

  const showRecentSearches = query.trim().length < 2 && recentSearches.length > 0;
  const showEmptyGuidance = query.trim().length >= 2 && !loading && suggestions.length === 0 && hasTyped;

  const dropdownItems = useMemo<DropdownItem[]>(() => {
    if (showRecentSearches) {
      return recentSearches.map((item) => ({ kind: 'recent' as const, label: item.label }));
    }
    return suggestions.map((item) => ({ kind: 'suggestion' as const, suggestion: item }));
  }, [recentSearches, showRecentSearches, suggestions]);

  const doSearch = useCallback((value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    ++fetchSeqRef.current;
    const nextRecent = saveRecentSearch(trimmed);
    setRecentSearches(nextRecent);
    const params = new URLSearchParams({ q: trimmed });
    if (decisionMode) params.set('mode', decisionMode);

    onNavigate(params);
    setShowDropdown(false);
    setSuggestions([]);
    setActiveIdx(-1);
  }, [decisionMode, onNavigate]);

  const pickSuggestion = useCallback((suggestion: Suggestion) => {
    const value = suggestion.selection_value || suggestion.label;
    const trimmed = value.trim();
    if (!trimmed) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    ++fetchSeqRef.current;
    const nextRecent = saveRecentSearch(suggestion.label || trimmed);
    setRecentSearches(nextRecent);
    const params = new URLSearchParams({ q: trimmed });
    if (decisionMode) params.set('mode', decisionMode);

    if (suggestion.nom_lat != null && suggestion.nom_lon != null) {
      params.set('lat', String(suggestion.nom_lat));
      params.set('lon', String(suggestion.nom_lon));
      params.set('label', suggestion.label);
      if (suggestion.type) params.set('entity_type', suggestion.type);
    }
    onNavigate(params);
    setShowDropdown(false);
    setSuggestions([]);
    setActiveIdx(-1);
  }, [decisionMode, onNavigate]);

  const handleChange = useCallback((value: string) => {
    setQuery(value);
    setHasTyped(true);
    setActiveIdx(-1);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (value.trim().length < 2) {
      ++fetchSeqRef.current;
      setSuggestions([]);
      setShowDropdown(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    const seq = ++fetchSeqRef.current;
    debounceRef.current = setTimeout(async () => {
      try {
        const result = await fetchSuggestions(value.trim());
        if (seq !== fetchSeqRef.current) return;
        setSuggestions(result.suggestions);
        setCoverage(result.coverage || null);
        setShowDropdown(true);
      } catch {
        if (seq !== fetchSeqRef.current) return;
        setSuggestions([]);
      } finally {
        if (seq === fetchSeqRef.current) setLoading(false);
      }
    }, 200);
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!showDropdown) {
      if (e.key === 'Enter') doSearch(query);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, dropdownItems.length - 1));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, -1));
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0 && activeIdx < dropdownItems.length) {
        const activeItem = dropdownItems[activeIdx];
        if (activeItem.kind === 'recent') {
          doSearch(activeItem.label);
        } else {
          pickSuggestion(activeItem.suggestion);
        }
      } else {
        doSearch(query);
      }
      return;
    }

    if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  }, [showDropdown, activeIdx, dropdownItems, doSearch, pickSuggestion, query]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleGeolocation = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const params = new URLSearchParams({
          q: 'My Location',
          lat: String(pos.coords.latitude),
          lon: String(pos.coords.longitude),
          label: 'My Location',
          entity_type: 'geolocation',
        });
        if (decisionMode) params.set('mode', decisionMode);
    
        onNavigate(params);
      },
      () => { /* Permission denied — silently ignore */ },
      { enableHighAccuracy: false, timeout: 5000 },
    );
  }, [decisionMode, onNavigate]);

  const handleFocus = useCallback((e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
    setRecentSearches(readRecentSearches());
    setShowDropdown(true);
  }, []);

  return {
    query, setQuery,
    suggestions, coverage,
    recentSearches,
    showDropdown, setShowDropdown,
    loading,
    activeIdx, setActiveIdx,
    hasTyped,
    dropdownItems,
    showRecentSearches,
    showEmptyGuidance,
    handleChange,
    handleKeyDown,
    doSearch,
    pickSuggestion,
    handleGeolocation,
    containerRef,
    handleFocus,
  };
}
