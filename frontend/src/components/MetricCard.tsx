import { useState, useRef, useCallback, useEffect, lazy, Suspense } from 'react';
import {
  TrendingUp, TrendingDown, Minus, ArrowUp, ArrowDown, MapPin,
} from 'lucide-react';
import type { Metric, PersonaId } from '../types';
import type { PriceByTypeResponse, PriceHistoryResponse } from '../api/client';
import { formatValue } from '../utils/tabs';
import { getTakeaway } from '../utils/personas';
import { REDESIGNED_METRIC_IDS, renderRedesignedDetail } from './RedesignedDetails';
import { num, rec, fmtTxnVol, METRIC_SOURCES, DetailsRenderer } from './detailDispatcher';

const DistrictPriceHistoryChart = lazy(() => import('./DistrictPriceHistoryChart'));
const TransactionTable        = lazy(() => import('./TransactionTable'));

export const COLOUR_STYLES = {
  green: { bg: 'bg-signal-green-bg', text: 'text-signal-green', border: 'border-signal-green/20', accent: 'border-l-emerald-500' },
  amber: { bg: 'bg-signal-amber-bg', text: 'text-signal-amber', border: 'border-signal-amber/20', accent: 'border-l-amber-500' },
  red: { bg: 'bg-signal-red-bg', text: 'text-signal-red', border: 'border-signal-red/20', accent: 'border-l-red-500' },
  neutral: { bg: 'bg-surface', text: 'text-ink-muted', border: 'border-divider', accent: 'border-l-zinc-300' },
};

interface Props {
  metric: Metric;
  persona: PersonaId;
  parentName: string;
  priceByTypeData?: PriceByTypeResponse;
  priceHistoryData?: PriceHistoryResponse;
  areaName?: string;
  sessionKey?: string;
  isMapActive?: boolean;
  modeMultiplier?: number;
}

interface Trend { direction: 'up' | 'down' | 'flat'; pct: number; }

function TrendBadge({ trend, direction }: { trend: Trend; direction?: Metric['interpretation_direction'] }) {
  const pct = typeof trend.pct === 'number' && Number.isFinite(trend.pct) ? trend.pct : 0;
  const label = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
  // Determine semantic color: "up" is good for higher_is_better, bad for lower_is_better
  let colorClass = 'text-ink-faint'; // flat / neutral
  if (trend.direction === 'up') {
    colorClass = direction === 'lower_is_better' ? 'text-amber-600' : 'text-blue-600';
  } else if (trend.direction === 'down') {
    colorClass = direction === 'lower_is_better' ? 'text-blue-600' : 'text-amber-600';
  }
  const Arrow = trend.direction === 'up' ? ArrowUp : trend.direction === 'down' ? ArrowDown : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${colorClass}`}>
      <Arrow className="w-3 h-3" />{trend.direction === 'flat' ? '0%' : label}
    </span>
  );
}

/** Interpretation-aware colour for parent comparison.
 * lower_is_better + lower_than_parent → green (good)
 * higher_is_better + higher_than_parent → green (good)
 * Otherwise uses amber for worse, neutral for equal/unknown */
function comparisonColor(
  flag: Metric['comparison_flag'],
  direction?: Metric['interpretation_direction'],
): 'green' | 'amber' | 'neutral' {
  if (!flag || !direction || direction === 'neutral') return 'neutral';
  const isGood =
    (direction === 'lower_is_better' && flag === 'lower_than_parent') ||
    (direction === 'higher_is_better' && flag === 'higher_than_parent');
  const isBad =
    (direction === 'lower_is_better' && flag === 'higher_than_parent') ||
    (direction === 'higher_is_better' && flag === 'lower_than_parent');
  if (isGood) return 'green';
  if (isBad) return 'amber';
  return 'neutral';
}

export default function MetricCard({ metric, persona, parentName, priceByTypeData, priceHistoryData, areaName, sessionKey, isMapActive, modeMultiplier }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [detailsReady, setDetailsReady] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const takeaway = getTakeaway(metric, persona);
  const takeawayText = takeaway?.soWhat
    ? takeaway.watchOut && takeaway.watchOut !== 'None'
      ? `${takeaway.soWhat} — ${takeaway.watchOut.charAt(0).toLowerCase()}${takeaway.watchOut.slice(1)}`
      : takeaway.soWhat
    : '';
  // Prefer nested trend object from contract; fall back to details.trend for backward compat
  const trendNested = metric.trend?.status === 'trended' && metric.trend.direction
    ? { direction: metric.trend.direction, pct: typeof metric.trend.value === 'number' ? metric.trend.value : 0 }
    : null;
  const trend: Trend | undefined = trendNested ?? (metric.details ? rec<Trend>(metric.details, 'trend') ?? undefined : undefined);
  const colours = COLOUR_STYLES[takeaway?.colour ?? 'neutral'];
  const hasDetails = metric.details && Object.keys(metric.details).length > 0;
  const handleToggle = useCallback(() => {
    if (!hasDetails) return;
    const opening = !expanded;
    setExpanded(opening);
    if (opening && detailsRef.current && window.innerWidth < 1024) {
      detailsRef.current.addEventListener('transitionend', function scrollOnce() {
        detailsRef.current?.removeEventListener('transitionend', scrollOnce);
        detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }, [expanded, hasDetails]);

  // Defer chart mount until expand animation settles (prevents Recharts -1 width/height)
  useEffect(() => {
    if (!expanded) { setDetailsReady(false); return; }
    const el = detailsRef.current;
    if (!el) { setDetailsReady(true); return; }
    const onEnd = () => setDetailsReady(true);
    el.addEventListener('transitionend', onEnd, { once: true });
    // Fallback if transitionend doesn't fire (e.g. reduced motion)
    const fallback = setTimeout(onEnd, 250);
    return () => { el.removeEventListener('transitionend', onEnd); clearTimeout(fallback); };
  }, [expanded]);

  const ComparisonIcon = metric.comparison_flag === 'higher_than_parent'
    ? TrendingUp
    : metric.comparison_flag === 'lower_than_parent'
    ? TrendingDown
    : Minus;
  const compColour = comparisonColor(metric.comparison_flag, metric.interpretation_direction);
  const compColourClass = compColour === 'green'
    ? 'text-emerald-600'
    : compColour === 'amber'
    ? 'text-amber-600'
    : 'text-ink-faint';

  return (
    <div
      className={`
        rounded-2xl bg-white transition-all duration-200 overflow-hidden
        ${expanded ? 'shadow-md ring-1 ring-brand-200/50 bg-brand-50/30 border-l-2 border-l-brand-500' : 'shadow-sm hover:shadow-md hover:-translate-y-px'}
      `}
    >
      {/* ═══ Metric Row (prototype inline style) ═══ */}
      <button
        onClick={handleToggle}
        aria-expanded={hasDetails ? expanded : undefined}
        aria-label={hasDetails ? `${metric.name} — ${expanded ? 'collapse' : 'expand'} details` : metric.name}
        className={`w-full flex items-center gap-4 px-5 py-3.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:rounded-xl hover:bg-surface-warm/50 active:scale-[0.995] transition-all duration-200 ${hasDetails ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {/* Metric name + decision question */}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-ink truncate flex items-center gap-1.5">
            {metric.name}
            {isMapActive && <MapPin size={13} className="text-brand-500 shrink-0" />}
            {modeMultiplier != null && modeMultiplier > 1 && (
              <span className="text-[9px] font-medium px-1 py-0.5 rounded bg-emerald-50 text-emerald-600 shrink-0">Prioritised</span>
            )}
            {modeMultiplier != null && modeMultiplier < 1 && modeMultiplier > 0 && (
              <span className="text-[9px] font-medium px-1 py-0.5 rounded bg-amber-50 text-amber-600 shrink-0">Lower priority</span>
            )}
          </div>
          {metric.decision_question && <div className="text-[11px] text-ink-faint truncate">{metric.decision_question}</div>}
        </div>

        {/* Local value + trend */}
        <div className="text-right shrink-0">
          <div className="text-lg font-bold font-mono text-ink tabular-nums">
            {metric.id === 'transaction_volume' && metric.details
              ? fmtTxnVol(num(metric.details, 'local_absolute'), metric.local_value as number | null)
              : formatValue(metric.local_value, metric.unit)}
          </div>
          {trend && metric.id !== 'avg_price' && metric.id !== 'transaction_volume' && <TrendBadge trend={trend} direction={metric.interpretation_direction} />}
        </div>

        {/* Parent comparison */}
        <div className="w-28 text-right shrink-0 hidden sm:block">
          {metric.parent_value != null ? (
            <span className={`inline-flex items-center gap-1.5 text-sm ${compColourClass}`}>
              <ComparisonIcon className="w-3.5 h-3.5 shrink-0" />
              {metric.id === 'transaction_volume' && metric.details
                ? fmtTxnVol(num(metric.details, 'parent_absolute'), metric.parent_value as number | null)
                : formatValue(metric.parent_value, metric.unit)}
            </span>
          ) : (
            <span className="text-ink-faint">—</span>
          )}
        </div>

        {/* Takeaway pill (merged So What + Watch Out) */}
        <div className="w-44 shrink-0 hidden lg:block">
          {takeawayText && takeaway ? (
            <span className={`group/pill relative inline-block px-2.5 py-1 rounded-lg text-xs font-medium ${colours.bg} ${colours.text} border ${colours.border} max-w-full truncate cursor-default`}>
              {takeawayText}
              <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 rounded-lg bg-gray-900 text-white text-[11px] font-normal leading-snug px-3 py-2 shadow-xl opacity-0 group-hover/pill:opacity-100 transition-opacity duration-150 whitespace-normal">
                <span className="block"><span className="font-semibold text-white/70">So what:</span> {takeaway.soWhat}</span>
                {takeaway.watchOut && takeaway.watchOut !== 'None' && (
                  <span className="block mt-0.5"><span className="font-semibold text-white/70">Watch out:</span> {takeaway.watchOut}</span>
                )}
                <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
              </span>
            </span>
          ) : null}
        </div>

        {/* Chevron */}
        <svg className={`w-4 h-4 text-ink-faint shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
      </button>

      {/* Mobile-only: parent comparison + takeaway pill below the row */}
      {(metric.parent_value != null || takeawayText) && (
        <div className="sm:hidden flex flex-wrap gap-2 px-5 pb-3 -mt-1">
          {metric.parent_value != null && (
            <span className={`inline-flex items-center gap-1 text-xs ${compColourClass}`}>
              <ComparisonIcon className="w-3 h-3" />
              {formatValue(metric.parent_value, metric.unit)}
              <span className="opacity-60">({parentName})</span>
            </span>
          )}
        </div>
      )}
      {takeawayText && takeaway && (
        <div className="lg:hidden flex flex-wrap gap-2 px-5 pb-3 -mt-1">
          <span className={`group/pill relative px-2.5 py-1 rounded-lg text-xs font-medium ${colours.bg} ${colours.text} border ${colours.border} cursor-default`}>
            {takeawayText}
            <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 rounded-lg bg-gray-900 text-white text-[11px] font-normal leading-snug px-3 py-2 shadow-xl opacity-0 group-hover/pill:opacity-100 transition-opacity duration-150 whitespace-normal">
              <span className="block"><span className="font-semibold text-white/70">So what:</span> {takeaway.soWhat}</span>
              {takeaway.watchOut && takeaway.watchOut !== 'None' && (
                <span className="block mt-0.5"><span className="font-semibold text-white/70">Watch out:</span> {takeaway.watchOut}</span>
              )}
              <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
            </span>
          </span>
        </div>
      )}

      {/* ═══ Expanded details (shared) ═══ */}
      <div
        ref={detailsRef}
        className="grid transition-[grid-template-rows,opacity] duration-200 ease-out"
        style={{ gridTemplateRows: expanded && metric.details ? '1fr' : '0fr', opacity: expanded && metric.details ? 1 : 0, visibility: expanded && metric.details ? 'visible' : 'hidden' }}
      >
        <div className="overflow-hidden">
          {detailsReady && <Suspense fallback={null}>
            <div className="px-4 lg:px-5 pb-4 pt-3 border-t border-divider/50 bg-surface-warm/30">
              {/* Priority 1: Redesigned detail renderers (prototype-approved) */}
              {REDESIGNED_METRIC_IDS.has(metric.id) && renderRedesignedDetail(metric)}
              {/* Priority 2: Price charts for price metrics */}
              {!REDESIGNED_METRIC_IDS.has(metric.id) && priceByTypeData && Object.keys(priceByTypeData.by_type).length > 0 && (
                <DistrictPriceHistoryChart
                  data={priceByTypeData}
                  overallLocal={priceHistoryData?.local}
                  overallRegional={priceHistoryData?.regional}
                  regionalName={priceHistoryData?.regional_name}
                  areaName={areaName}
                  priceField={metric.id === 'median_price' ? 'median_price' : metric.id === 'price_per_sqft' ? 'avg_ppsf' : 'avg_price'}
                  byBedrooms={priceHistoryData?.by_bedrooms}
                />
              )}
              {/* Priority 3: Existing detail renderers (SchoolTable, StationTable, etc.) */}
              {!REDESIGNED_METRIC_IDS.has(metric.id) && !(priceByTypeData && Object.keys(priceByTypeData.by_type).length > 0) && (
                <DetailsRenderer
                  details={metric.details ?? {}}
                  unit={metric.unit}
                  parentName={parentName}
                />
              )}
              {metric.id === 'transaction_volume' && sessionKey && expanded && (
                <Suspense fallback={null}>
                  <TransactionTable sessionKey={sessionKey} />
                </Suspense>
              )}
              {/* Quality flags (deduplicated against data notes) */}
              {(() => {
                // Collect all _note texts from details to avoid showing them twice
                const noteTexts = new Set<string>();
                if (metric.details) {
                  for (const [k, v] of Object.entries(metric.details)) {
                    if (k.endsWith('_note') && typeof v === 'string') noteTexts.add(v);
                  }
                }
                const flags = metric.quality_flags?.filter(f => !noteTexts.has(f)) ?? [];
                const fallback = metric.quality_notes && !noteTexts.has(metric.quality_notes) ? metric.quality_notes : null;
                if (flags.length === 0 && !fallback) return null;
                return (
                  <div className="mt-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200/60 text-[11px] text-amber-800">
                    {flags.length > 0
                      ? flags.map((flag, i) => <p key={i}>{flag}</p>)
                      : fallback}
                  </div>
                );
              })()}
              {METRIC_SOURCES[metric.id] && (
                <div className="mt-3 flex items-center gap-1.5">
                  <span className="text-[10px] text-ink-faint">Source:</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface border border-divider text-[10px] text-ink-faint font-medium">
                    {METRIC_SOURCES[metric.id].label}
                    <span className="text-ink-faint/50">·</span>
                    <span className="text-brand-600">{METRIC_SOURCES[metric.id].licence}</span>
                  </span>
                </div>
              )}
            </div>
          </Suspense>}
        </div>
      </div>
    </div>
  );
}


/* DataNotes, DetailsRenderer, NhsFacilitiesDetail, renderDetailsContent
   moved to ./detailDispatcher.tsx — shared by MetricCard + DossierMetricRow */
