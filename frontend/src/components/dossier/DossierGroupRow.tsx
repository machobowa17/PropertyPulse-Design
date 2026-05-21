/**
 * DossierGroupRow — collapsible folder for a metric group.
 *
 * For the "property_prices" group: slot-machine ticker cycles through
 * sub-metric names on mount, then the label becomes a clickable selector.
 * Expanding shows the selected metric's chart directly (no nested table).
 *
 * All other groups: standard collapsed row → expandable sub-metric table.
 */
import { Suspense, lazy, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { Metric, PersonaId } from '../../types';
import type { PriceByTypeResponse, PriceHistoryResponse } from '../../api/client';
import type { DossierGroup } from '../../utils/dossierGroups';
import { formatValue } from '../../utils/tabs';
import { getTakeaway } from '../../utils/personas';
import { REDESIGNED_METRIC_IDS, renderRedesignedDetail } from '../RedesignedDetails';
import { DetailsRenderer } from '../detailDispatcher';
import Sparkline from '../Sparkline';

const TransactionTable = lazy(() => import('../TransactionTable'));
const DossierPriceChart = lazy(() => import('./DossierPriceChart'));

const PRICE_METRIC_IDS = new Set(['avg_price', 'median_price', 'price_per_sqft']);

// Groups that use the slot-machine ticker instead of nested table
const TICKER_GROUP_IDS = new Set(['property_prices']);

const DW = {
  bg: '#F7F1E8', paper: '#FCF8EE', ink: '#0E0E10', muted: '#5C5C5C',
  rule: '#1A1A1C', red: '#A82424', amber: '#946B12', green: '#3F6B4F',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
};

interface Props {
  idx: number;
  group: DossierGroup;
  lead: Metric;
  subs: Metric[];
  expanded: boolean;
  onToggle: () => void;
  persona: PersonaId;
  parentName: string;
  sessionKey?: string;
  priceByTypeData?: PriceByTypeResponse;
  priceHistoryData?: PriceHistoryResponse;
  areaName?: string;
}

function formatComparison(m: Metric): string {
  const c = m.comparison;
  if (!c || c.status !== 'comparable') return '—';
  const pct = c.difference_pct;
  if (pct != null && Math.abs(pct) >= 0.5) {
    const sign = pct > 0 ? '+' : '−';
    return `${sign}${Math.abs(pct).toFixed(0)}%`;
  }
  const abs = c.difference_abs;
  if (abs != null && abs !== 0) {
    const sign = abs > 0 ? '+' : '−';
    if (m.unit === '%' || m.unit.startsWith('% ')) return `${sign}${Math.abs(abs).toFixed(1)}pp`;
    return `${sign}${Math.abs(abs).toFixed(0)}`;
  }
  return '=';
}

function comparisonColor(m: Metric): string {
  const flag = m.comparison_flag;
  const dir = m.interpretation_direction;
  if (!flag || flag === 'equal_to_parent') return DW.muted;
  const isGood = (flag === 'lower_than_parent' && dir === 'lower_is_better')
              || (flag === 'higher_than_parent' && dir === 'higher_is_better');
  const isBad = (flag === 'lower_than_parent' && dir === 'higher_is_better')
             || (flag === 'higher_than_parent' && dir === 'lower_is_better');
  if (isGood) return DW.green;
  if (isBad) return DW.red;
  return DW.muted;
}

export default function DossierGroupRow({ idx, group, lead, subs, expanded, onToggle, persona, parentName, sessionKey, priceByTypeData, priceHistoryData, areaName }: Props) {
  const allMembers = useMemo(() => [lead, ...subs], [lead, subs]);
  const useTicker = TICKER_GROUP_IDS.has(group.id) && allMembers.length > 1;

  // ── Ticker state (slot-machine groups only) ──
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [tickerPhase, setTickerPhase] = useState<'spinning' | 'settled'>('spinning');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  // Current metric (ticker groups use selectedIdx, others use lead)
  const activeMetric = useTicker ? allMembers[selectedIdx] : lead;
  const takeaway = getTakeaway(activeMetric, persona);
  const valueStr = formatValue(activeMetric.local_value, activeMetric.unit);
  const vsStr = formatComparison(activeMetric);
  const vsCol = comparisonColor(activeMetric);

  const trendSeries = activeMetric.trend?.series;
  const sparkData = Array.isArray(trendSeries)
    ? (trendSeries as number[]).filter((v) => typeof v === 'number')
    : null;

  // ── Ticker animation ──
  // Reel height per item (matches font line-height)
  const ITEM_H = 20;
  const [reelOffset, setReelOffset] = useState(0);

  useEffect(() => {
    if (!useTicker) return;
    // Animate: cycle through all items then settle on index 0
    // Total reel: allMembers repeated 2x + settle on 0
    const totalStops = allMembers.length * 2 + 1; // 2 full cycles + land on first
    const msPerStop = 220; // start slow
    let currentStop = 0;
    let timeout: ReturnType<typeof setTimeout>;

    const tick = () => {
      currentStop++;
      if (currentStop >= totalStops) {
        // Settled
        setReelOffset(0);
        setTickerPhase('settled');
        return;
      }
      // Ease: speed up in middle, slow down at end
      const progress = currentStop / totalStops;
      const speed = progress < 0.4
        ? msPerStop * (1 - progress * 1.5)
        : msPerStop * (0.4 + progress * 0.8);
      const itemIdx = currentStop % allMembers.length;
      setReelOffset(itemIdx * ITEM_H);
      timeout = setTimeout(tick, Math.max(60, speed));
    };

    timeout = setTimeout(tick, 600); // initial delay
    return () => clearTimeout(timeout);
  }, [useTicker, allMembers.length]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      // Don't close if clicking inside the anchor or the portal dropdown
      if (dropdownRef.current?.contains(target)) return;
      if (portalRef.current?.contains(target)) return;
      setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dropdownOpen]);

  const handleLabelClick = useCallback((e: React.MouseEvent) => {
    if (!useTicker || tickerPhase !== 'settled') return;
    e.stopPropagation();
    e.preventDefault();
    e.nativeEvent.stopImmediatePropagation();
    setDropdownOpen(prev => !prev);
  }, [useTicker, tickerPhase]);

  const handleSelectMetric = useCallback((e: React.MouseEvent, i: number) => {
    e.stopPropagation();
    e.preventDefault();
    e.nativeEvent.stopImmediatePropagation();
    setSelectedIdx(i);
    setReelOffset(i * ITEM_H);
    setDropdownOpen(false);
  }, []);

  // ── Nested expand state for non-ticker groups ──
  const [expandedMetricId, setExpandedMetricId] = useState<string | null>(null);
  const toggleMetric = useCallback((id: string) => {
    setExpandedMetricId(prev => prev === id ? null : id);
  }, []);

  // ── Render ──
  return (
    <div style={{ borderBottom: `1px solid ${DW.rule}` }}>
      {/* Collapsed group header row */}
      <button
        onClick={(e) => {
          // Don't toggle expand when interacting with the ticker dropdown
          if (useTicker && dropdownRef.current?.contains(e.target as Node)) return;
          onToggle();
        }}
        className="w-full text-left cursor-pointer"
        style={{ background: expanded ? DW.paper : 'transparent', transition: 'background 120ms ease', border: 'none', padding: 0 }}
      >
        {/* Desktop row */}
        <div className="hidden lg:grid" style={{ gridTemplateColumns: '36px 1.8fr 1fr 0.8fr 1fr 28px', alignItems: 'center', padding: '12px 14px', gap: 14 }}>
          <span style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, letterSpacing: '0.06em' }}>{String(idx).padStart(2, '0')}</span>

          {/* Label — ticker reel (spinning) or static name (settled) */}
          {useTicker ? (
            <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.ink, fontWeight: 500 }}>
              {tickerPhase === 'spinning' ? (
                /* Reel animation */
                <span style={{ display: 'inline-block', height: ITEM_H, overflow: 'hidden', verticalAlign: 'bottom' }}>
                  <span style={{
                    display: 'block',
                    transform: `translateY(-${reelOffset}px)`,
                    transition: 'transform 150ms cubic-bezier(0.33, 1, 0.68, 1)',
                  }}>
                    {allMembers.map((m) => (
                      <span key={m.id} style={{ display: 'block', height: ITEM_H, lineHeight: `${ITEM_H}px`, whiteSpace: 'nowrap' }}>
                        {m.name}
                      </span>
                    ))}
                  </span>
                </span>
              ) : (
                /* Settled: static text + dropdown arrow */
                <span
                  onClick={handleLabelClick}
                  ref={dropdownRef as React.RefObject<HTMLSpanElement>}
                  style={{ cursor: 'pointer' }}
                >
                  {activeMetric.name}

                  {/* Portal dropdown — escapes all overflow clipping */}
                  {dropdownOpen && <TickerDropdown
                    anchorRef={dropdownRef}
                    portalRef={portalRef}
                    items={allMembers}
                    selectedIdx={selectedIdx}
                    onSelect={handleSelectMetric}
                  />}
                </span>
              )}
            </span>
          ) : (
            <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.ink, fontWeight: 500 }}>{subs.length === 0 ? lead.name : group.label}</span>
          )}

          <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.red, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{valueStr}</span>
          <span style={{ fontFamily: DW.mono, fontSize: 15, color: vsCol, fontVariantNumeric: 'tabular-nums', opacity: 0.6 }}>{vsStr}</span>
          <span style={{ fontFamily: DW.serif, fontSize: 14, fontStyle: 'italic', color: DW.muted, lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const }}>
            {takeaway?.soWhat || ''}
          </span>
          <span style={{ fontFamily: DW.mono, fontSize: 15, color: DW.muted, textAlign: 'center' }}>{expanded ? '−' : '+'}</span>
        </div>

        {/* Mobile card */}
        <div className="lg:hidden" style={{ padding: '14px 16px', borderLeft: expanded ? `3px solid ${DW.red}` : '3px solid transparent' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
            <span style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted }}>{String(idx).padStart(2, '0')}</span>
            <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.ink, fontWeight: 500, flex: 1 }}>
              {useTicker ? activeMetric.name : (subs.length === 0 ? lead.name : group.label)}
            </span>
            <span style={{ fontFamily: DW.mono, fontSize: 16, color: DW.ink }}>{expanded ? '−' : '+'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 6 }}>
            <span style={{ fontFamily: DW.serif, fontSize: 22, color: DW.red, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{valueStr}</span>
            <span style={{ fontFamily: DW.mono, fontSize: 13, color: vsCol, opacity: 0.7 }}>{vsStr}</span>
            {sparkData && sparkData.length >= 2 && (
              <span style={{ marginLeft: 'auto' }}><Sparkline data={sparkData.map((v, i) => ({ year: i, value: v }))} width={70} height={20} color={DW.red} /></span>
            )}
          </div>
          {takeaway?.soWhat && (
            <p style={{ fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted, margin: 0, lineHeight: 1.45 }}>
              {takeaway.soWhat}
            </p>
          )}
        </div>
      </button>

      {/* Expanded panel */}
      {expanded && (
        <div style={{ borderTop: `1px dashed ${DW.muted}`, background: DW.paper, padding: '8px 14px 14px' }}>
          {useTicker || subs.length === 0 ? (
            /* Ticker groups + singletons: show chart directly (no nested table) */
            <Suspense fallback={null}>
              <SubMetricDetail
                metric={activeMetric}
                parentName={parentName}
                sessionKey={sessionKey}
                priceByTypeData={priceByTypeData}
                priceHistoryData={priceHistoryData}
                areaName={areaName}
              />
            </Suspense>
          ) : (
            /* Multi-member groups: expandable sub-metric table */
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 0, border: `1px solid ${DW.rule}` }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${DW.rule}` }}>
                  <th style={thStyle}>Metric</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Value</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>vs {parentName || 'parent'}</th>
                  <th style={{ ...thStyle, width: 28, textAlign: 'center' }}>±</th>
                </tr>
              </thead>
              <tbody>
                {allMembers.map((m) => {
                  const isOpen = expandedMetricId === m.id;
                  return (
                    <SubMetricRow
                      key={m.id}
                      metric={m}
                      isOpen={isOpen}
                      onToggle={() => toggleMetric(m.id)}
                      parentName={parentName}
                      sessionKey={sessionKey}
                      priceByTypeData={priceByTypeData}
                      priceHistoryData={priceHistoryData}
                      areaName={areaName}
                    />
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ── Table header style ──────────────────────────────────────────
const thStyle: React.CSSProperties = {
  fontFamily: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
  fontSize: 10, color: '#5C5C5C', textTransform: 'uppercase', letterSpacing: '0.12em',
  padding: '7px 10px', fontWeight: 400, textAlign: 'left',
  background: '#FCF8EE', borderBottom: '1px solid #1A1A1C',
};

// ── Sub-metric table row (expandable) — for non-ticker groups ───
function SubMetricRow({ metric: m, isOpen, onToggle, parentName, sessionKey, priceByTypeData, priceHistoryData, areaName }: {
  metric: Metric; isOpen: boolean; onToggle: () => void;
  parentName: string; sessionKey?: string;
  priceByTypeData?: PriceByTypeResponse; priceHistoryData?: PriceHistoryResponse; areaName?: string;
}) {
  const vs = formatComparison(m);
  const vsCol = comparisonColor(m);

  return (
    <>
      <tr
        onClick={onToggle}
        style={{ borderBottom: `1px solid ${DW.rule}`, cursor: 'pointer', background: isOpen ? '#F7F1E8' : 'transparent', transition: 'background 100ms' }}
      >
        <td style={{ fontFamily: DW.serif, fontSize: 13, color: DW.ink, padding: '8px 10px' }}>
          {m.name}
        </td>
        <td style={{ fontFamily: DW.mono, fontSize: 14, color: DW.red, textAlign: 'right', padding: '8px 10px', fontVariantNumeric: 'tabular-nums', fontWeight: 500 }}>
          {formatValue(m.local_value, m.unit)}
        </td>
        <td style={{ fontFamily: DW.mono, fontSize: 13, color: vsCol, textAlign: 'right', padding: '8px 10px', fontVariantNumeric: 'tabular-nums', opacity: 0.7 }}>
          {vs}
        </td>
        <td style={{ fontFamily: DW.mono, fontSize: 14, color: DW.muted, textAlign: 'center', padding: '8px 4px', width: 28 }}>
          {isOpen ? '−' : '+'}
        </td>
      </tr>
      {isOpen && (
        <tr>
          <td colSpan={4} style={{ padding: '8px 10px 16px', background: '#F7F1E8', borderBottom: `1px solid ${DW.rule}` }}>
            <Suspense fallback={null}>
              <SubMetricDetail
                metric={m}
                parentName={parentName}
                sessionKey={sessionKey}
                priceByTypeData={priceByTypeData}
                priceHistoryData={priceHistoryData}
                areaName={areaName}
              />
            </Suspense>
          </td>
        </tr>
      )}
    </>
  );
}

// ── Expanded detail content ─────────────────────────────────────
function SubMetricDetail({ metric, parentName, sessionKey, priceByTypeData, priceHistoryData, areaName }: {
  metric: Metric; parentName: string; sessionKey?: string;
  priceByTypeData?: PriceByTypeResponse; priceHistoryData?: PriceHistoryResponse; areaName?: string;
}) {
  // Priority 1: Redesigned detail renderers
  if (REDESIGNED_METRIC_IDS.has(metric.id)) {
    const rendered = renderRedesignedDetail(metric);
    if (rendered) return <>{rendered}</>;
  }

  // Priority 2: DW price chart
  if (PRICE_METRIC_IDS.has(metric.id) && priceByTypeData && Object.keys(priceByTypeData.by_type).length > 0) {
    return (
      <DossierPriceChart
        data={priceByTypeData}
        overallLocal={priceHistoryData?.local}
        overallRegional={priceHistoryData?.regional}
        regionalName={priceHistoryData?.regional_name}
        areaName={areaName}
        priceField={metric.id === 'median_price' ? 'median_price' : metric.id === 'price_per_sqft' ? 'avg_ppsf' : 'avg_price'}
        byBedrooms={priceHistoryData?.by_bedrooms}
      />
    );
  }

  // Priority 3: Generic detail renderer
  return (
    <div style={{ paddingTop: 4 }}>
      <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 8 }}>
        Fig. · {metric.name}
      </div>
      <DetailsRenderer
        details={metric.details ?? {}}
        unit={metric.unit}
        parentName={parentName}
        areaName={areaName}
      />
      {metric.id === 'transaction_volume' && sessionKey && (
        <Suspense fallback={null}>
          <TransactionTable sessionKey={sessionKey} />
        </Suspense>
      )}
    </div>
  );
}

// ── Portal dropdown for ticker groups ───────────────────────────
function TickerDropdown({ anchorRef, portalRef, items, selectedIdx, onSelect }: {
  anchorRef: React.RefObject<HTMLElement | null>;
  portalRef: React.RefObject<HTMLDivElement | null>;
  items: Metric[];
  selectedIdx: number;
  onSelect: (e: React.MouseEvent, i: number) => void;
}) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    setPos({ top: rect.bottom + 4 + window.scrollY, left: rect.left + window.scrollX });
  }, [anchorRef]);

  if (!pos) return null;

  return createPortal(
    <div ref={portalRef} style={{
      position: 'absolute', top: pos.top, left: pos.left, zIndex: 9999,
      background: DW.paper, border: `1px solid ${DW.rule}`,
      minWidth: 220, display: 'flex', flexDirection: 'column',
      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
    }}>
      {items.map((m, i) => (
        <div
          key={m.id}
          onClick={(e) => onSelect(e, i)}
          style={{
            padding: '8px 14px',
            fontFamily: DW.serif, fontSize: 13,
            color: i === selectedIdx ? DW.red : DW.ink,
            fontWeight: i === selectedIdx ? 500 : 400,
            cursor: 'pointer',
            borderBottom: i < items.length - 1 ? `1px solid ${DW.rule}` : 'none',
            background: i === selectedIdx ? DW.bg : 'transparent',
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = DW.bg; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = i === selectedIdx ? DW.bg : 'transparent'; }}
        >
          {m.name}
        </div>
      ))}
    </div>,
    document.body,
  );
}
