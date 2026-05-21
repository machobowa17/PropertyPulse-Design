/**
 * HpiTrendChart — DW-styled HPI / price trend chart.
 *
 * Matches the DossierPriceChart editorial style:
 *   - Pill/PillGroup toggle controls
 *   - DW tooltip, grid, axis styling
 *   - Local / Parent comparison toggle
 *   - Price / YoY % mode toggle
 *   - Multi-select type filter (All Types, Detached, Semi, Terraced, Flat)
 */
import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { DW } from '../utils/dossierPalette';

interface HpiPoint {
  year: number;
  avg_price: number | null;
  yoy_pct: number | null;
  detached: number | null;
  semi: number | null;
  terraced: number | null;
  flat: number | null;
}

interface ParentPoint {
  year: number;
  avg_price: number | null;
  yoy_pct: number | null;
}

interface Props {
  series: HpiPoint[];
  parentSeries?: ParentPoint[];
  parentLabel?: string;
  areaName?: string;
}

type ViewMode = 'price' | 'yoy';

// ── Palette ─────────────────────────────────────────────────────
const TYPE_LINES = [
  { key: 'detached', label: 'Detached', colour: DW.red },
  { key: 'semi', label: 'Semi-det.', colour: DW.slate },
  { key: 'terraced', label: 'Terraced', colour: DW.amber },
  { key: 'flat', label: 'Flat', colour: DW.muted },
] as const;

// ── Formatters ──────────────────────────────────────────────────
const fmtPrice = (v: number) => {
  if (v >= 1_000_000) return '£' + (v / 1_000_000).toFixed(1) + 'm';
  if (v >= 1_000) return '£' + (v / 1_000).toFixed(0) + 'k';
  return '£' + Math.round(v);
};
const fmtPct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
const fmtAxisPct = (v: number) => `${v > 0 ? '+' : ''}${Number.isInteger(v) ? v : v.toFixed(1)}%`;

// ── Helpers ─────────────────────────────────────────────────────
function niceScale(lo: number, hi: number, targetTicks: number) {
  if (lo === hi) { lo -= 1; hi += 1; }
  const range = hi - lo;
  const rawStep = range / Math.max(targetTicks - 1, 1);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / mag;
  let niceStep: number;
  if (residual <= 1.5) niceStep = mag;
  else if (residual <= 3.5) niceStep = 2 * mag;
  else if (residual <= 7.5) niceStep = 5 * mag;
  else niceStep = 10 * mag;
  const niceMin = Math.floor(lo / niceStep) * niceStep;
  const niceMax = Math.ceil(hi / niceStep) * niceStep;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + niceStep * 0.01; v += niceStep) {
    ticks.push(Math.round(v * 1e6) / 1e6);
  }
  return { min: niceMin, max: niceMax, ticks };
}

/** Compute YoY % change from price series */
function computeYoy(series: HpiPoint[]): Record<string, number | null>[] {
  const result: Record<string, number | null>[] = [];
  for (let i = 0; i < series.length; i++) {
    const cur = series[i];
    const prev = i > 0 ? series[i - 1] : null;
    const row: Record<string, number | null> = {
      year: cur.year,
      avg_price: cur.yoy_pct,
    };
    for (const { key } of TYPE_LINES) {
      const curVal = cur[key as keyof HpiPoint] as number | null;
      const prevVal = prev ? (prev[key as keyof HpiPoint] as number | null) : null;
      if (curVal != null && prevVal != null && prevVal !== 0) {
        row[key] = Math.round(((curVal - prevVal) / prevVal) * 1000) / 10;
      } else {
        row[key] = null;
      }
    }
    result.push(row);
  }
  return result.slice(1);
}

// ── DW Tooltip ─────────────────────────────────────────────────
function DWTooltip({ active, payload, label, mode }: {
  active?: boolean;
  payload?: Array<{ dataKey: string; name: string; value: number; color: string }>;
  label?: string;
  mode: ViewMode;
}) {
  if (!active || !payload?.length) return null;
  const fmtGBP = (v: number) => '£' + v.toLocaleString('en-GB', { maximumFractionDigits: 0 });
  return (
    <div style={{
      background: DW.paper, border: `1px solid ${DW.rule}`, padding: '6px 10px',
      fontFamily: DW.serif, fontSize: 12, color: DW.ink,
    }}>
      <div style={{ fontFamily: DW.mono, fontSize: 10, color: DW.muted, marginBottom: 3 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
          <span style={{ color: DW.muted, fontSize: 11 }}>{p.name}:</span>
          <span style={{ fontFamily: DW.mono, fontWeight: 600, fontSize: 12 }}>
            {mode === 'price' ? fmtGBP(p.value) : fmtPct(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Toggle pill (matches DossierPriceChart) ─────────────────────
function Pill({ label, active, colour, onClick }: {
  label: string; active: boolean; colour?: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '3px 10px', fontSize: 11, fontWeight: 500, cursor: 'pointer',
        fontFamily: DW.serif,
        background: active ? (colour ?? DW.ink) : DW.paper,
        color: active ? DW.paper : DW.muted,
        border: `1px solid ${DW.rule}`, borderLeft: 'none',
        transition: 'background 100ms, color 100ms',
      }}
    >
      {label}
    </button>
  );
}

function PillGroup({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'inline-flex', borderLeft: `1px solid ${DW.rule}` }}>
      {children}
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────
export default function HpiTrendChart({ series, parentSeries, parentLabel, areaName }: Props) {
  const localLabel = areaName ?? 'Local';
  const parentLbl = parentLabel ?? 'Parent';

  const [mode, setMode] = useState<ViewMode>('price');
  const [activeTypes, setActiveTypes] = useState<Set<string>>(new Set(['avg_price']));
  const [showParent, setShowParent] = useState(false);

  const hasParent = !!parentSeries?.length;

  const toggleType = (key: string) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (key === 'avg_price') {
        if (next.has('avg_price') && next.size === 1) return next;
        return new Set(['avg_price']);
      }
      next.delete('avg_price');
      if (next.has(key)) {
        next.delete(key);
        if (next.size === 0) next.add('avg_price');
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Build parent lookup by year
  const parentByYear = useMemo(() => {
    const map = new Map<number, ParentPoint>();
    if (parentSeries) {
      for (const p of parentSeries) map.set(p.year, p);
    }
    return map;
  }, [parentSeries]);

  const priceData = useMemo(() =>
    series.map((p) => ({
      year: String(p.year),
      avg_price: p.avg_price,
      detached: p.detached,
      semi: p.semi,
      terraced: p.terraced,
      flat: p.flat,
      parent_avg_price: parentByYear.get(p.year)?.avg_price ?? null,
    })),
  [series, parentByYear]);

  const yoyData = useMemo(() =>
    computeYoy(series).map((p) => ({
      year: String(p.year),
      avg_price: p.avg_price,
      detached: p.detached,
      semi: p.semi,
      terraced: p.terraced,
      flat: p.flat,
      parent_avg_price: parentByYear.get(Number(p.year))?.yoy_pct ?? null,
    })),
  [series, parentByYear]);

  // Visible keys for scale computation
  const visibleKeys = useMemo(() => {
    const keys = [...Array.from(activeTypes)];
    if (showParent) keys.push('parent_avg_price');
    return keys;
  }, [activeTypes, showParent]);

  const stableScale = useMemo(() => {
    const source = mode === 'price' ? priceData : yoyData;
    const vals: number[] = [];
    for (const row of source) {
      for (const key of visibleKeys) {
        const v = row[key as keyof typeof row];
        if (v != null && typeof v === 'number' && !isNaN(v)) vals.push(v);
      }
    }
    if (!vals.length) return niceScale(0, 100, 5);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return niceScale(mode === 'price' ? Math.max(0, lo) : lo, hi, 5);
  }, [mode, priceData, yoyData, visibleKeys]);

  const chartData = mode === 'price' ? priceData : yoyData;

  // Build line descriptors — aggregate key gets Area fill, rest get Lines
  const aggregateKey = activeTypes.has('avg_price') ? 'avg_price' : null;

  const lines: Array<{ dataKey: string; name: string; colour: string; dashed?: boolean }> = [];
  for (const typeKey of activeTypes) {
    if (typeKey === 'avg_price') {
      lines.push({ dataKey: 'avg_price', name: `${localLabel}: All Types`, colour: DW.ink });
    } else {
      const cfg = TYPE_LINES.find(t => t.key === typeKey);
      if (cfg) lines.push({ dataKey: cfg.key, name: `${localLabel}: ${cfg.label}`, colour: cfg.colour });
    }
  }
  if (showParent && hasParent) {
    lines.push({ dataKey: 'parent_avg_price', name: `${parentLbl}: All Types`, colour: DW.ink, dashed: true });
  }

  if (series.length < 2) return null;

  const yAxisW = mode === 'price' ? 58 : 50;

  return (
    <div style={{ paddingTop: 8 }}>
      {/* Toggle controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap' as const, alignItems: 'center', gap: 8, marginBottom: 10 }}>
        {/* Geography — Local / Parent */}
        {hasParent && (
          <PillGroup>
            <Pill label={localLabel} active={true} colour={DW.ink} onClick={() => {}} />
            <Pill label={parentLbl} active={showParent} colour={DW.muted} onClick={() => setShowParent(p => !p)} />
          </PillGroup>
        )}

        {/* Mode — Price / YoY % */}
        <PillGroup>
          <Pill label="Price" active={mode === 'price'} onClick={() => setMode('price')} />
          <Pill label="YoY %" active={mode === 'yoy'} onClick={() => setMode('yoy')} />
        </PillGroup>

        {/* Type filter */}
        <PillGroup>
          <Pill label="All Types" active={activeTypes.has('avg_price')} onClick={() => toggleType('avg_price')} />
          {TYPE_LINES.map(({ key, label, colour }) => (
            <Pill key={key} label={label} active={activeTypes.has(key)} colour={colour} onClick={() => toggleType(key)} />
          ))}
        </PillGroup>
      </div>

      {/* Chart */}
      <div style={{ height: 180 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
            <XAxis
              dataKey="year"
              tick={{ fontSize: 9, fill: DW.muted, fontFamily: DW.mono }}
              tickLine={false}
              axisLine={{ stroke: DW.rule, strokeOpacity: 0.2 }}
            />
            <YAxis
              domain={[stableScale.min, stableScale.max]}
              ticks={stableScale.ticks}
              width={yAxisW}
              tick={{ fontSize: 9, fill: DW.muted, fontFamily: DW.mono }}
              tickFormatter={mode === 'price' ? fmtPrice : fmtAxisPct}
              tickLine={false}
              axisLine={false}
              allowDataOverflow
            />
            <Tooltip content={<DWTooltip mode={mode} />} />
            {mode === 'yoy' && stableScale.min < 0 && stableScale.max > 0 && (
              <ReferenceLine y={0} stroke={DW.muted} strokeDasharray="3 3" />
            )}

            {/* Area fill on aggregate key */}
            {aggregateKey && (
              <Area
                dataKey={aggregateKey}
                name={lines.find(l => l.dataKey === aggregateKey)?.name ?? ''}
                stroke={DW.red}
                strokeWidth={1.6}
                fill={DW.red}
                fillOpacity={0.08}
                dot={{ r: 2.2, fill: DW.red, strokeWidth: 0 }}
                activeDot={{ r: 3.5, fill: DW.red, stroke: DW.paper, strokeWidth: 1.5 }}
                connectNulls
                isAnimationActive={false}
              />
            )}

            {/* Lines for non-aggregate series */}
            {lines.filter(l => l.dataKey !== aggregateKey).map(({ dataKey, name, colour, dashed }) => (
              <Line
                key={dataKey}
                type="monotone"
                dataKey={dataKey}
                name={name}
                stroke={colour}
                strokeWidth={1.6}
                strokeDasharray={dashed ? '6 3' : undefined}
                strokeOpacity={dashed ? 0.6 : 1}
                dot={{ r: 2.2, fill: colour, strokeWidth: 0 }}
                activeDot={{ r: 3.5, fill: colour, stroke: DW.paper, strokeWidth: 1.5 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
