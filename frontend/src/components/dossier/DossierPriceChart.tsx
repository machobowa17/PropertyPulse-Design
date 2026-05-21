/**
 * DossierPriceChart — DW-styled price history chart.
 *
 * Editorial Recharts area/line chart matching the reference dossier HTML look
 * (DW.red area fill, mono axis labels, compact 180px height) with the full
 * toggle feature set from the portal's DistrictPriceHistoryChart:
 *   - Price / YoY % mode toggle
 *   - By Type / By Beds dimension toggle
 *   - Multi-select type filter pills (All Types, Detached, Semi, Terraced, Flat)
 *   - Multi-select bedroom filter pills (All Beds, 1–5+)
 *   - Local / Parent overlay toggle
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
import type { PriceByTypeResponse, PriceHistoryPoint, BedroomBreakdownPoint } from '../../api/client';
import { DW, DW_PROPERTY_TYPES, DW_LINES } from '../../utils/dossierPalette';

// ── Palette ─────────────────────────────────────────────────────
const TYPE_LINES = [
  { key: 'Detached',      label: 'Detached',      colour: DW_PROPERTY_TYPES['Detached'] ?? DW.red },
  { key: 'Semi-Detached',  label: 'Semi-det.',     colour: DW_PROPERTY_TYPES['Semi-Detached'] ?? DW.slate },
  { key: 'Terraced',       label: 'Terraced',      colour: DW_PROPERTY_TYPES['Terraced'] ?? DW.amber },
  { key: 'Flat',           label: 'Flat',           colour: DW_PROPERTY_TYPES['Flat'] ?? DW.muted },
] as const;

const BED_LINES = [
  { key: '1', label: '1 bed', colour: DW_LINES[0] },
  { key: '2', label: '2 bed', colour: DW_LINES[1] },
  { key: '3', label: '3 bed', colour: DW_LINES[2] },
  { key: '4', label: '4 bed', colour: DW_LINES[3] },
  { key: '5', label: '5+ bed', colour: DW_LINES[0] },
] as const;

const TYPE_COLOUR_MAP: Record<string, string> = Object.fromEntries(
  TYPE_LINES.map((t) => [t.key, t.colour]),
);

// ── Formatters ──────────────────────────────────────────────────
const fmtPrice = (v: number) => {
  if (v >= 1_000_000) return '£' + (v / 1_000_000).toFixed(1) + 'm';
  if (v >= 1_000) return '£' + (v / 1_000).toFixed(0) + 'k';
  return '£' + Math.round(v);
};
const fmtPct = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}%`;
const fmtAxisPct = (v: number) => `${v > 0 ? '+' : ''}${Number.isInteger(v) ? v : v.toFixed(1)}%`;

// ── Helpers ─────────────────────────────────────────────────────
type ViewMode = 'price' | 'yoy';
type Dimension = 'type' | 'bedrooms';
type Row = Record<string, number | string | null>;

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

function isCalendarYear(y: string): boolean {
  return /^\d{4}$/.test(y);
}

function computeYoy(priceRows: Row[], valueKeys: string[]): Row[] {
  const result: Row[] = [];
  for (let i = 1; i < priceRows.length; i++) {
    const cur = priceRows[i];
    const prev = priceRows[i - 1];
    const row: Row = { year: cur.year };
    for (const key of valueKeys) {
      const curVal = cur[key] as number | undefined;
      const prevVal = prev[key] as number | undefined;
      if (curVal != null && prevVal != null && prevVal !== 0) {
        row[key] = Math.round(((curVal - prevVal) / prevVal) * 1000) / 10;
      } else {
        row[key] = null;
      }
    }
    result.push(row);
  }
  return result;
}

// ── Tooltip ─────────────────────────────────────────────────────
function DWTooltip({ active, payload, label, mode }: {
  active?: boolean;
  payload?: Array<{ dataKey: string; name: string; value: number; color: string; payload: Record<string, unknown> }>;
  label?: string;
  mode: ViewMode;
}) {
  if (!active || !payload?.length) return null;
  const fmtGBP = (v: number) => '£' + v.toLocaleString('en-GB', { maximumFractionDigits: 0 });
  return (
    <div style={{
      background: DW.paper, border: `1px solid ${DW.rule}`, padding: '6px 10px',
      fontFamily: '"Fraunces", Georgia, serif', fontSize: 12, color: DW.ink,
    }}>
      <div style={{ fontFamily: '"JetBrains Mono", monospace', fontSize: 10, color: DW.muted, marginBottom: 3 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
          <span style={{ color: DW.muted, fontSize: 11 }}>{p.name}:</span>
          <span style={{ fontFamily: '"JetBrains Mono", monospace', fontWeight: 600, fontSize: 12 }}>
            {mode === 'price' ? fmtGBP(p.value) : fmtPct(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Toggle pill ─────────────────────────────────────────────────
function Pill({ label, active, colour, onClick }: {
  label: string; active: boolean; colour?: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '3px 10px', fontSize: 11, fontWeight: 500, cursor: 'pointer',
        fontFamily: '"Fraunces", Georgia, serif',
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
interface Props {
  data: PriceByTypeResponse;
  overallLocal?: PriceHistoryPoint[];
  overallRegional?: PriceHistoryPoint[];
  regionalName?: string;
  areaName?: string;
  priceField?: 'avg_price' | 'median_price' | 'avg_ppsf';
  byBedrooms?: BedroomBreakdownPoint[];
}

export default function DossierPriceChart({
  data,
  overallLocal,
  overallRegional,
  regionalName,
  areaName,
  priceField = 'avg_price',
  byBedrooms,
}: Props) {
  const localLabel = areaName ?? 'Local';
  const parentLabel = regionalName ?? 'Parent';

  const [showParent, setShowParent] = useState(false);
  const [mode, setMode] = useState<ViewMode>('price');
  const [dimension, setDimension] = useState<Dimension>('type');
  const [activeTypes, setActiveTypes] = useState<Set<string>>(new Set(['__all']));
  const [activeBeds, setActiveBeds] = useState<Set<string>>(new Set(['__all_beds']));

  const hasBedrooms = !!byBedrooms && byBedrooms.length > 0;

  const toggleType = (key: string) => {
    setActiveTypes((prev) => {
      const next = new Set(prev);
      if (key === '__all') {
        if (next.has('__all') && next.size === 1) return next;
        return new Set(['__all']);
      }
      next.delete('__all');
      if (next.has(key)) { next.delete(key); if (next.size === 0) next.add('__all'); }
      else next.add(key);
      return next;
    });
  };

  const toggleBed = (key: string) => {
    setActiveBeds((prev) => {
      const next = new Set(prev);
      if (key === '__all_beds') {
        if (next.has('__all_beds') && next.size === 1) return next;
        return new Set(['__all_beds']);
      }
      next.delete('__all_beds');
      if (next.has(key)) { next.delete(key); if (next.size === 0) next.add('__all_beds'); }
      else next.add(key);
      return next;
    });
  };

  // ── Available types ─────────────────────────────────────────
  const localTypes = Object.keys(data.by_type).filter((t) => t in TYPE_COLOUR_MAP);
  const parentTypes = data.parent_by_type
    ? Object.keys(data.parent_by_type).filter((t) => t in TYPE_COLOUR_MAP)
    : [];
  const hasParentAvg = !!overallRegional && overallRegional.length > 0;
  const hasParent = parentTypes.length > 0 || hasParentAvg;

  // ── Build price data ────────────────────────────────────────
  const priceData = useMemo((): Row[] => {
    const byYear: Record<string, Record<string, number>> = {};
    for (const [typeName, points] of Object.entries(data.by_type)) {
      for (const point of points) {
        if (!isCalendarYear(point.year)) continue;
        if (!byYear[point.year]) byYear[point.year] = {};
        const v = point[priceField];
        if (v) { byYear[point.year][typeName] = v; byYear[point.year][`__txn_${typeName}`] = point.transactions; }
      }
    }
    if (overallLocal) {
      for (const point of overallLocal) {
        if (!isCalendarYear(point.year)) continue;
        if (!byYear[point.year]) byYear[point.year] = {};
        const v = point[priceField];
        if (v) { byYear[point.year]['__all'] = v; byYear[point.year]['__txn___all'] = point.transactions; }
      }
    }
    if (data.parent_by_type) {
      for (const [typeName, points] of Object.entries(data.parent_by_type)) {
        for (const point of points) {
          if (!isCalendarYear(point.year)) continue;
          if (!byYear[point.year]) byYear[point.year] = {};
          const v = point[priceField];
          if (v) { byYear[point.year][`__p_${typeName}`] = v; }
        }
      }
    }
    if (overallRegional) {
      for (const point of overallRegional) {
        if (!isCalendarYear(point.year)) continue;
        if (!byYear[point.year]) byYear[point.year] = {};
        const v = point[priceField];
        if (v) { byYear[point.year]['__p___all'] = v; }
      }
    }
    return Object.entries(byYear).sort(([a], [b]) => a.localeCompare(b)).map(([year, values]): Row => ({ year, ...values }));
  }, [data, overallLocal, overallRegional, priceField]);

  const yoyData = useMemo(() => {
    const localValueKeys = ['__all', ...localTypes];
    const parentValueKeys = ['__p___all', ...parentTypes.map((t) => `__p_${t}`)];
    return computeYoy(priceData, [...localValueKeys, ...parentValueKeys]);
  }, [priceData, localTypes, parentTypes]);

  // ── Bedroom data ────────────────────────────────────────────
  const bedroomPriceData = useMemo((): Row[] => {
    if (!byBedrooms?.length) return [];
    const byYear: Record<string, Record<string, number>> = {};
    for (const point of byBedrooms) {
      if (!isCalendarYear(point.year)) continue;
      if (!byYear[point.year]) byYear[point.year] = {};
      const bedKey = `bed_${point.bedrooms}`;
      const bedValue = priceField === 'median_price' ? (point.median_price ?? point.avg_price)
                     : priceField === 'avg_ppsf' ? (point.avg_ppsf ?? point.avg_price)
                     : point.avg_price;
      if (bedValue != null) { byYear[point.year][bedKey] = bedValue; }
    }
    if (overallLocal) {
      for (const point of overallLocal) {
        if (!isCalendarYear(point.year)) continue;
        if (!byYear[point.year]) byYear[point.year] = {};
        const v = point[priceField];
        if (v) { byYear[point.year]['__all_beds'] = v; }
      }
    }
    return Object.entries(byYear).sort(([a], [b]) => a.localeCompare(b)).map(([year, values]): Row => ({ year, ...values }));
  }, [byBedrooms, overallLocal, priceField]);

  const bedroomYoyData = useMemo(() => {
    if (!bedroomPriceData.length) return [];
    const keys = ['__all_beds', ...BED_LINES.map(b => `bed_${b.key}`)];
    return computeYoy(bedroomPriceData, keys);
  }, [bedroomPriceData]);

  // ── Visible keys + scale ────────────────────────────────────
  const visibleKeys = useMemo(() => {
    const keys: string[] = [];
    if (dimension === 'bedrooms') {
      for (const bedKey of activeBeds) {
        keys.push(bedKey === '__all_beds' ? '__all_beds' : `bed_${bedKey}`);
      }
    } else {
      for (const typeKey of activeTypes) {
        keys.push(typeKey === '__all' ? '__all' : typeKey);
        if (showParent) keys.push(typeKey === '__all' ? '__p___all' : `__p_${typeKey}`);
      }
    }
    return keys;
  }, [dimension, activeTypes, activeBeds, showParent]);

  const stableScale = useMemo(() => {
    const source = dimension === 'bedrooms'
      ? (mode === 'price' ? bedroomPriceData : bedroomYoyData)
      : (mode === 'price' ? priceData : yoyData);
    const vals: number[] = [];
    for (const row of source) {
      for (const key of visibleKeys) {
        const v = row[key];
        if (v != null && typeof v === 'number' && !isNaN(v)) vals.push(v);
      }
    }
    if (!vals.length) return niceScale(0, 100, 5);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    return niceScale(mode === 'price' ? Math.max(0, lo) : lo, hi, 5);
  }, [mode, dimension, priceData, yoyData, bedroomPriceData, bedroomYoyData, visibleKeys]);

  // ── Chart data ──────────────────────────────────────────────
  const chartData = useMemo(() => {
    if (dimension === 'bedrooms') {
      const source = mode === 'price' ? bedroomPriceData : bedroomYoyData;
      return source.map((row) => {
        const filtered: Row = { year: row.year };
        for (const bedKey of activeBeds) {
          const dk = bedKey === '__all_beds' ? '__all_beds' : `bed_${bedKey}`;
          if (row[dk] != null) filtered[dk] = row[dk];
        }
        return filtered;
      });
    }
    const source = mode === 'price' ? priceData : yoyData;
    return source.map((row) => {
      const filtered: Row = { year: row.year };
      for (const typeKey of activeTypes) {
        const lk = typeKey === '__all' ? '__all' : typeKey;
        if (row[lk] != null) filtered[lk] = row[lk];
        if (showParent) {
          const pk = typeKey === '__all' ? '__p___all' : `__p_${typeKey}`;
          if (row[pk] != null) filtered[pk] = row[pk];
        }
      }
      return filtered;
    });
  }, [dimension, priceData, yoyData, bedroomPriceData, bedroomYoyData, mode, showParent, activeTypes, activeBeds]);

  // ── Build lines ─────────────────────────────────────────────
  // The "aggregate" key gets an Area (filled), everything else gets a Line.
  const aggregateKey = dimension === 'bedrooms'
    ? (activeBeds.has('__all_beds') ? '__all_beds' : null)
    : (activeTypes.has('__all') ? '__all' : null);

  const lines: Array<{ dataKey: string; name: string; colour: string; dashed?: boolean }> = [];
  if (dimension === 'bedrooms') {
    for (const bedKey of activeBeds) {
      if (bedKey === '__all_beds') {
        lines.push({ dataKey: '__all_beds', name: `${localLabel}: All Beds`, colour: DW.ink });
      } else {
        const cfg = BED_LINES.find(b => b.key === bedKey);
        lines.push({ dataKey: `bed_${bedKey}`, name: `${localLabel}: ${cfg?.label ?? bedKey}`, colour: cfg?.colour ?? DW.muted });
      }
    }
  } else {
    for (const typeKey of activeTypes) {
      if (typeKey === '__all') {
        lines.push({ dataKey: '__all', name: `${localLabel}: All Types`, colour: DW.ink });
      } else if (localTypes.includes(typeKey)) {
        lines.push({ dataKey: typeKey, name: `${localLabel}: ${typeKey}`, colour: TYPE_COLOUR_MAP[typeKey] ?? DW.muted });
      }
      if (showParent) {
        if (typeKey === '__all' && hasParentAvg) {
          lines.push({ dataKey: '__p___all', name: `${parentLabel}: All Types`, colour: DW.ink, dashed: true });
        } else if (typeKey !== '__all' && parentTypes.includes(typeKey)) {
          lines.push({ dataKey: `__p_${typeKey}`, name: `${parentLabel}: ${typeKey}`, colour: TYPE_COLOUR_MAP[typeKey] ?? DW.muted, dashed: true });
        }
      }
    }
  }

  if (priceData.length < 2) return null;

  const metricLabel = priceField === 'median_price' ? 'Median' : priceField === 'avg_ppsf' ? 'Price/Sqft' : 'Average';
  const yAxisW = mode === 'price' ? 58 : 50;

  return (
    <div style={{ paddingTop: 8 }}>
      {/* Fig label */}
      <div style={{
        fontFamily: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
        fontSize: 11, color: DW.muted, letterSpacing: '0.14em', textTransform: 'uppercase' as const,
        marginBottom: 10,
      }}>
        Fig. · {metricLabel} Sale Price History
        {priceData.length > 0 && (
          <span style={{ fontSize: 10, opacity: 0.7 }}> (since {priceData[0].year})</span>
        )}
      </div>

      {/* Toggle controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap' as const, alignItems: 'center', gap: 8, marginBottom: 10 }}>
        {/* Geography */}
        {dimension === 'type' && hasParent && (
          <PillGroup>
            <Pill label={localLabel} active={true} colour={DW.ink} onClick={() => {}} />
            <Pill label={parentLabel} active={showParent} colour={DW.muted} onClick={() => setShowParent(p => !p)} />
          </PillGroup>
        )}

        {/* Mode */}
        <PillGroup>
          <Pill label="Price" active={mode === 'price'} onClick={() => setMode('price')} />
          <Pill label="YoY %" active={mode === 'yoy'} onClick={() => setMode('yoy')} />
        </PillGroup>

        {/* Dimension */}
        {hasBedrooms && (
          <PillGroup>
            <Pill label="By Type" active={dimension === 'type'} onClick={() => setDimension('type')} />
            <Pill label="By Beds" active={dimension === 'bedrooms'} onClick={() => setDimension('bedrooms')} />
          </PillGroup>
        )}

        {/* Type filter */}
        {dimension === 'type' && (
          <PillGroup>
            <Pill label="All Types" active={activeTypes.has('__all')} onClick={() => toggleType('__all')} />
            {TYPE_LINES.map(({ key, label, colour }) => (
              <Pill key={key} label={label} active={activeTypes.has(key)} colour={colour} onClick={() => toggleType(key)} />
            ))}
          </PillGroup>
        )}

        {/* Bed filter */}
        {dimension === 'bedrooms' && (
          <PillGroup>
            <Pill label="All Beds" active={activeBeds.has('__all_beds')} onClick={() => toggleBed('__all_beds')} />
            {BED_LINES.map(({ key, label, colour }) => (
              <Pill key={key} label={label} active={activeBeds.has(key)} colour={colour} onClick={() => toggleBed(key)} />
            ))}
          </PillGroup>
        )}
      </div>

      {/* Chart */}
      <div style={{ height: 180 }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
            {/* DW grid — subtle dashed lines */}
            <XAxis
              dataKey="year"
              tick={{ fontSize: 9, fill: DW.muted, fontFamily: '"JetBrains Mono", monospace' }}
              tickLine={false}
              axisLine={{ stroke: DW.rule, strokeOpacity: 0.2 }}
            />
            <YAxis
              domain={[stableScale.min, stableScale.max]}
              ticks={stableScale.ticks}
              width={yAxisW}
              tick={{ fontSize: 9, fill: DW.muted, fontFamily: '"JetBrains Mono", monospace' }}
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

            {/* Line for every non-aggregate series */}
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
