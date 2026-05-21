import { Suspense, lazy } from 'react';
import type { Metric, PersonaId } from '../../types';
import type { PriceByTypeResponse, PriceHistoryResponse } from '../../api/client';
import { formatValue } from '../../utils/tabs';
import { getTakeaway } from '../../utils/personas';
import { REDESIGNED_METRIC_IDS, renderRedesignedDetail } from '../RedesignedDetails';
import { DetailsRenderer } from '../detailDispatcher';
import Sparkline from '../Sparkline';

const TransactionTable = lazy(() => import('../TransactionTable'));
const DossierPriceChart = lazy(() => import('./DossierPriceChart'));

const DW = {
  bg: '#F7F1E8', paper: '#FCF8EE', ink: '#0E0E10', muted: '#5C5C5C',
  rule: '#1A1A1C', red: '#A82424', amber: '#946B12', green: '#3F6B4F',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
};

const PRICE_METRIC_IDS = new Set(['avg_price', 'median_price', 'price_per_sqft']);

interface Props {
  idx: number;
  metric: Metric;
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

export default function DossierMetricRow({ idx, metric, expanded, onToggle, persona, parentName, sessionKey, priceByTypeData, priceHistoryData, areaName }: Props) {
  const takeaway = getTakeaway(metric, persona);
  const valueStr = formatValue(metric.local_value, metric.unit);
  const vsStr = formatComparison(metric);
  const vsColor = comparisonColor(metric);

  // Trend series for sparkline
  const trendSeries = metric.trend?.series;
  const sparkData = Array.isArray(trendSeries)
    ? (trendSeries as number[]).filter((v) => typeof v === 'number')
    : null;

  return (
    <div style={{ borderBottom: `1px solid ${DW.rule}` }}>
      {/* Collapsed row — desktop: 7-col grid, mobile: stacked */}
      <button
        onClick={onToggle}
        className="w-full text-left cursor-pointer"
        style={{ background: expanded ? DW.paper : 'transparent', transition: 'background 120ms ease', border: 'none', padding: 0 }}
      >
        {/* Desktop row */}
        <div className="hidden lg:grid" style={{ gridTemplateColumns: '36px 1.8fr 1fr 0.8fr 1fr 28px', alignItems: 'center', padding: '12px 14px', gap: 14 }}>
          <span style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, letterSpacing: '0.06em' }}>{String(idx).padStart(2, '0')}</span>
          <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.ink, fontWeight: 500 }}>{metric.name}</span>
          <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.red, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{valueStr}</span>
          <span style={{ fontFamily: DW.mono, fontSize: 15, color: vsColor, fontVariantNumeric: 'tabular-nums', opacity: 0.6 }}>{vsStr}</span>
          <span style={{ fontFamily: DW.serif, fontSize: 14, fontStyle: 'italic', color: DW.muted, lineHeight: 1.4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const }}>
            {takeaway?.soWhat || ''}
          </span>
          <span style={{ fontFamily: DW.mono, fontSize: 15, color: DW.muted, textAlign: 'center' }}>{expanded ? '−' : '+'}</span>
        </div>

        {/* Mobile card */}
        <div className="lg:hidden" style={{ padding: '14px 16px', borderLeft: expanded ? `3px solid ${DW.red}` : '3px solid transparent' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
            <span style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted }}>{String(idx).padStart(2, '0')}</span>
            <span style={{ fontFamily: DW.serif, fontSize: 15, color: DW.ink, fontWeight: 500, flex: 1 }}>{metric.name}</span>
            <span style={{ fontFamily: DW.mono, fontSize: 16, color: DW.ink }}>{expanded ? '−' : '+'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 6 }}>
            <span style={{ fontFamily: DW.serif, fontSize: 22, color: DW.red, fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{valueStr}</span>
            <span style={{ fontFamily: DW.mono, fontSize: 13, color: vsColor, opacity: 0.7 }}>{vsStr}</span>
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

      {/* Expanded detail panel */}
      {expanded && (
        <div style={{ padding: '8px 16px 22px', background: DW.paper, borderTop: `1px dashed ${DW.muted}` }} className="lg:px-16">
          <Suspense fallback={null}>
            <DossierExpandedContent
              metric={metric}
              parentName={parentName}
              sessionKey={sessionKey}
              priceByTypeData={priceByTypeData}
              priceHistoryData={priceHistoryData}
              areaName={areaName}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}

// Expanded content — full-width chart/detail (no side panel)
function DossierExpandedContent({ metric, parentName, sessionKey, priceByTypeData, priceHistoryData, areaName }: {
  metric: Metric; parentName: string; sessionKey?: string;
  priceByTypeData?: PriceByTypeResponse; priceHistoryData?: PriceHistoryResponse; areaName?: string;
}) {
  // Priority 1: Redesigned detail renderers (prototype-approved)
  if (REDESIGNED_METRIC_IDS.has(metric.id)) {
    const rendered = renderRedesignedDetail(metric);
    if (rendered) return <>{rendered}</>;
  }

  // Priority 2: DW price chart for price metrics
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

  return (
    <div style={{ paddingTop: 12 }}>
      <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 10 }}>
        Fig. · {metric.name}
      </div>
      <DetailsRenderer
        details={metric.details ?? {}}
        unit={metric.unit}
        parentName={parentName}
        areaName={areaName}
      />
      {/* Transaction table for transaction_volume */}
      {metric.id === 'transaction_volume' && sessionKey && (
        <Suspense fallback={null}>
          <TransactionTable sessionKey={sessionKey} />
        </Suspense>
      )}
    </div>
  );
}
