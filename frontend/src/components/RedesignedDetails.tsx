/**
 * Redesigned detail renderers — ported from the Prototype page.
 *
 * These provide custom visualisations for 14 specific metrics that the
 * prototype's UX review approved. They override the generic fallback
 * grid that MetricCard would otherwise render.
 */
import type { Metric } from '../types';
import { isDossierMode, DW } from '../utils/dossierPalette';

// ─── Generic Bar Component ──────────────────────────────────────────
export function GenericBars({ bands, details, sorted }: {
  bands: { key: string; label: string; color: string }[];
  details: Record<string, unknown>;
  sorted?: boolean;
}) {
  const dw = isDossierMode();
  let entries = bands
    .map((b, idx) => ({ ...b, value: typeof details[b.key] === 'number' ? details[b.key] as number : null, idx }))
    .filter(e => e.value != null && e.value > 0);
  if (entries.length === 0) return null;
  if (sorted) entries = [...entries].sort((a, b) => b.value! - a.value!);
  const maxVal = Math.max(...entries.map(e => e.value!));
  return (
    <div className="space-y-2">
      {entries.map(e => (
        <div key={e.key} className="flex items-center gap-2">
          <span className="w-20 text-xs text-ink-muted text-right shrink-0 truncate">{e.label}</span>
          <div className={`flex-1 h-5 rounded overflow-hidden ${dw ? '' : 'bg-divider/40'}`} style={dw ? { backgroundColor: 'rgba(26,26,28,0.08)' } : undefined}>
            {dw ? (
              <div className="h-full rounded" style={{ width: `${(e.value! / maxVal) * 100}%`, backgroundColor: DW.red, opacity: 0.78 }} />
            ) : (
              <div className={`h-full rounded ${e.color}`} style={{ width: `${(e.value! / maxVal) * 100}%` }} />
            )}
          </div>
          <span className="w-12 text-xs text-ink tabular-nums text-right">{e.value!.toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

// ─── Crime Breakdown ────────────────────────────────────────────────
export function CrimeBreakdown({ details }: { details: Record<string, unknown> }) {
  const dw = isDossierMode();
  const skipKeys = new Set(['rolling_12m_crimes', 'months_with_data', 'resident_population', 'high_footfall_note', 'data_unavailable_note', 'detail_unit']);
  const entries = Object.entries(details)
    .filter(([k, v]) => !skipKeys.has(k) && typeof v === 'number' && !k.endsWith('_note'))
    .map(([k, v]) => ({ label: k.replace(/_/g, ' ').replace(/^(.)/, c => c.toUpperCase()), count: v as number }))
    .sort((a, b) => b.count - a.count);
  if (entries.length === 0) return null;
  const maxCount = entries[0].count;
  const total = entries.reduce((s, e) => s + e.count, 0);
  return (
    <div className="space-y-2">
      <div className="text-xs text-ink-faint mb-2">{total.toLocaleString()} crimes in rolling 12 months</div>
      {entries.map(e => (
        <div key={e.label} className="flex items-center gap-2">
          <span className="w-20 text-xs text-ink-muted text-right shrink-0 truncate">{e.label}</span>
          <div className={`flex-1 h-5 rounded overflow-hidden ${dw ? '' : 'bg-divider/40'}`} style={dw ? { backgroundColor: 'rgba(26,26,28,0.08)' } : undefined}>
            <div className={`h-full rounded ${dw ? '' : 'bg-rose-400/70'}`} style={{ width: `${(e.count / maxCount) * 100}%`, ...(dw ? { backgroundColor: DW.red } : {}) }} />
          </div>
          <span className="w-12 text-xs text-ink tabular-nums text-right">{e.count.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Range Chart (for price_spread) ─────────────────────────────────
export function RangeChart({ min, max, p10, p25, p50, p75, p90 }: {
  min: number; max: number; p10: number; p25?: number; p50?: number; p75?: number; p90: number;
}) {
  const dw = isDossierMode();
  const range = max - min || 1;
  const pos = (v: number) => ((v - min) / range) * 100;
  const fmt = (v: number) => '£' + (v >= 1000000 ? (v / 1000000).toFixed(1) + 'M' : (v / 1000).toFixed(0) + 'K');
  const median = p50 ?? (min + max) / 2;
  return (
    <div className="py-3">
      <div className="relative h-10 mx-2">
        <div className="absolute top-1/2 -translate-y-1/2 h-1 bg-divider rounded-full" style={{ left: '0%', width: '100%' }} />
        <div className={`absolute top-1/2 -translate-y-1/2 h-3 rounded-full ${dw ? '' : 'bg-brand-300/50'}`} style={{ left: `${pos(p10)}%`, width: `${pos(p90) - pos(p10)}%`, ...(dw ? { backgroundColor: 'rgba(168,36,36,0.25)' } : {}) }} />
        {p25 != null && p75 != null && (
          <div className={`absolute top-1/2 -translate-y-1/2 h-5 rounded-full ${dw ? '' : 'bg-brand-500'}`} style={{ left: `${pos(p25)}%`, width: `${pos(p75) - pos(p25)}%`, ...(dw ? { backgroundColor: DW.red } : {}) }} />
        )}
        <div className="absolute top-1/2 -translate-y-1/2 w-0.5 h-7 bg-ink" style={{ left: `${pos(median)}%` }} />
      </div>
      <div className="flex justify-between text-xs text-ink-faint mt-1 mx-2">
        <span>{fmt(min)}</span>
        <span className="text-ink font-medium">Median: {fmt(median)}</span>
        <span>{fmt(max)}</span>
      </div>
      <div className="flex justify-center gap-4 text-xs text-ink-faint mt-1">
        <span>P10: {fmt(p10)}</span>
        {p25 != null && <span>P25: {fmt(p25)}</span>}
        {p75 != null && <span>P75: {fmt(p75)}</span>}
        <span>P90: {fmt(p90)}</span>
      </div>
    </div>
  );
}

// ─── Noise Scale ────────────────────────────────────────────────────
export function NoiseScale({ road, rail, air, band }: {
  road?: number | null; rail?: number | null; air?: number | null; band?: string | null;
}) {
  const levels = [
    { label: 'Road', db: road },
    { label: 'Rail', db: rail },
    { label: 'Air', db: air },
  ].filter(l => l.db != null);
  const getColor = (db: number) => {
    if (db <= 40) return 'bg-signal-green';
    if (db <= 55) return 'bg-amber-400';
    if (db <= 65) return 'bg-amber-500';
    return 'bg-signal-red';
  };
  const getLabel = (db: number) => {
    if (db <= 40) return 'Quiet';
    if (db <= 55) return 'Moderate';
    if (db <= 65) return 'Noticeable';
    return 'Loud';
  };
  return (
    <div className="space-y-3">
      {band && <div className="text-sm text-ink-muted">Overall: <span className="text-ink font-medium">{band}</span></div>}
      {levels.map(l => (
        <div key={l.label}>
          <div className="flex justify-between text-sm mb-1">
            <span className="text-ink-muted">{l.label}</span>
            <span className="text-ink font-medium">{l.db!.toFixed(0)} dB <span className="text-xs text-ink-faint">({getLabel(l.db!)})</span></span>
          </div>
          <div className="h-3 rounded-full bg-divider/40 overflow-hidden">
            <div className={`h-full rounded-full ${getColor(l.db!)} transition-all`} style={{ width: `${Math.min((l.db! / 80) * 100, 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Air Quality Gauge ──────────────────────────────────────────────
export function AirQualityGauge({ value, unit, whoLimit, exceedsWho }: {
  value: number | string | null;
  unit: string;
  whoLimit?: number;
  exceedsWho?: boolean;
}) {
  const numVal = typeof value === 'number' ? value : parseFloat(String(value));
  if (isNaN(numVal)) return null;
  const maxScale = (whoLimit ?? 40) * 2;
  const pct = Math.min((numVal / maxScale) * 100, 100);
  const color = exceedsWho ? 'bg-signal-red' : numVal < (whoLimit ?? 40) * 0.5 ? 'bg-signal-green' : 'bg-amber-500';
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-ink-muted">{unit}</span>
        <span className="text-ink font-semibold">{numVal.toFixed(1)} µg/m³</span>
      </div>
      <div className="relative h-4 rounded-full bg-divider/40 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
        {whoLimit != null && (
          <div className="absolute top-0 h-full border-r-2 border-dashed border-ink/40" style={{ left: `${Math.min((whoLimit / maxScale) * 100, 100)}%` }} title={`WHO guideline: ${whoLimit}`} />
        )}
      </div>
      <div className="text-xs mt-0.5 text-ink-faint">
        WHO guideline: {whoLimit} µg/m³ {exceedsWho ? <span className="text-signal-red font-medium">— Exceeded</span> : <span className="text-signal-green">— Within limit</span>}
      </div>
    </div>
  );
}

// ─── Governance Detail ──────────────────────────────────────────────
export function GovernanceDetail({ metric }: { metric: Metric }) {
  const d = metric.details;
  if (!d) return null;

  if (metric.id === 'controlling_party') {
    const dw = isDossierMode();
    const breakdown = d.party_breakdown as { party: string; authority_count: number }[] | undefined;
    const controls = d.authority_controls as { lad_name: string; controlling_party: string; majority_seats?: number; total_seats?: number }[] | undefined;
    const partyColor = (party: string): string => {
      const p = party.toLowerCase();
      if (dw) {
        if (p.includes('labour')) return DW.red;
        if (p.includes('conservative')) return DW.slate;
        if (p.includes('lib')) return DW.amber;
        if (p.includes('green')) return DW.green;
        return DW.muted;
      }
      if (p.includes('labour')) return '#ef4444';
      if (p.includes('conservative')) return '#3b82f6';
      if (p.includes('lib')) return '#f59e0b';
      if (p.includes('green')) return '#10b981';
      return '#6b7280';
    };
    return (
      <div className="space-y-3">
        {breakdown && breakdown.length > 0 && (
          <div>
            <div className="text-xs text-ink-faint uppercase tracking-wider mb-2">Party Breakdown</div>
            {breakdown.map(p => {
              const maxSeats = Math.max(...breakdown.map(b => b.authority_count));
              return (
                <div key={p.party} className="flex items-center gap-2 mb-1.5">
                  <span className="w-28 text-xs text-ink-muted truncate text-right">{p.party}</span>
                  <div className={`flex-1 h-4 rounded overflow-hidden ${dw ? '' : 'bg-divider/40'}`} style={dw ? { backgroundColor: 'rgba(26,26,28,0.08)' } : undefined}>
                    <div className="h-full rounded" style={{ width: `${(p.authority_count / maxSeats) * 100}%`, backgroundColor: partyColor(p.party) }} />
                  </div>
                  <span className="w-8 text-xs text-ink tabular-nums">{p.authority_count}</span>
                </div>
              );
            })}
          </div>
        )}
        {controls && controls.length > 0 && (
          <div>
            <div className="text-xs text-ink-faint uppercase tracking-wider mb-2">Council Control</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {controls.map(c => (
                <div key={c.lad_name} className="flex justify-between text-xs bg-surface-warm rounded-lg px-3 py-1.5">
                  <span className="text-ink">{c.lad_name}</span>
                  <span className="text-ink-muted">{c.controlling_party}{c.total_seats ? ` (${c.majority_seats}/${c.total_seats})` : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (metric.id === 'local_authority') {
    const authorities = d.authorities as string[] | undefined;
    const regions = d.regions as string[] | undefined;
    const counties = d.counties as string[] | undefined;
    return (
      <div className="space-y-2">
        {authorities && authorities.length > 0 && (
          <div>
            <div className="text-xs text-ink-faint uppercase tracking-wider mb-1">Authorities</div>
            <div className="flex flex-wrap gap-1.5">
              {authorities.map(a => <span key={a} className="px-2.5 py-1 rounded-lg bg-surface-warm text-xs text-ink border border-divider">{a}</span>)}
            </div>
          </div>
        )}
        {counties && counties.length > 0 && (
          <div>
            <div className="text-xs text-ink-faint uppercase tracking-wider mb-1">Counties</div>
            <div className="flex flex-wrap gap-1.5">
              {counties.map(c => <span key={c} className="px-2.5 py-1 rounded-lg bg-surface-warm text-xs text-ink border border-divider">{c}</span>)}
            </div>
          </div>
        )}
        {regions && regions.length > 0 && (
          <div>
            <div className="text-xs text-ink-faint uppercase tracking-wider mb-1">Regions</div>
            <div className="flex flex-wrap gap-1.5">
              {regions.map(r => <span key={r} className="px-2.5 py-1 rounded-lg bg-surface-warm text-xs text-ink border border-divider">{r}</span>)}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (metric.id === 'water_company') {
    const providers = d.providers as string[] | undefined;
    const authProviders = d.authority_providers as { lad_name: string; water_company: string }[] | undefined;
    const performance = d.performance as Record<string, Record<string, Record<string, number>>> | undefined;
    const sectorAvg = d.sector_averages as Record<string, number> | undefined;
    const dossier = isDossierMode();

    // Metric display config: key → { label, unit, direction, format }
    const PERF_METRICS: { key: string; label: string; unit: string; lowerBetter: boolean; fmt: (v: number) => string }[] = [
      { key: 'avg_household_bill', label: 'Avg. household bill', unit: '/yr', lowerBetter: true, fmt: v => `£${Math.round(v)}` },
      { key: 'cmex_score', label: 'Customer satisfaction (C-MeX)', unit: '/100', lowerBetter: false, fmt: v => v.toFixed(1) },
      { key: 'water_quality_cri', label: 'Water quality (CRI)', unit: '', lowerBetter: true, fmt: v => v.toFixed(2) },
      { key: 'supply_interruptions', label: 'Supply interruptions', unit: '/yr', lowerBetter: true, fmt: v => {
        // Value is decimal days — convert to human-readable
        const totalSecs = Math.round(v * 24 * 3600);
        if (totalSecs >= 3600) {
          const h = Math.floor(totalSecs / 3600);
          const m = Math.floor((totalSecs % 3600) / 60);
          return m > 0 ? `${h} hr ${m} min` : `${h} hr`;
        }
        const m = Math.floor(totalSecs / 60);
        const s = totalSecs % 60;
        return s > 0 ? `${m} min ${s} sec` : `${m} min`;
      }},
      { key: 'pollution_incidents', label: 'Pollution incidents', unit: '/10K km', lowerBetter: true, fmt: v => v.toFixed(1) },
      { key: 'sewer_flooding', label: 'Internal sewer flooding', unit: '/10K', lowerBetter: true, fmt: v => v.toFixed(2) },
      { key: 'leakage_reduction', label: 'Leakage reduction', unit: '%', lowerBetter: false, fmt: v => v.toFixed(1) },
      { key: 'mains_repairs', label: 'Mains repairs', unit: '/1K km', lowerBetter: true, fmt: v => v.toFixed(1) },
      { key: 'sewer_collapses', label: 'Sewer collapses', unit: '/1K km', lowerBetter: true, fmt: v => v.toFixed(1) },
    ];

    // Get trend arrow for a metric (compare latest year vs previous year)
    const getTrend = (yearData: Record<string, number>, lowerBetter: boolean): { arrow: string; color: string } | null => {
      const years = Object.keys(yearData).sort();
      if (years.length < 2) return null;
      const latest = yearData[years[years.length - 1]];
      const prev = yearData[years[years.length - 2]];
      if (latest == null || prev == null) return null;
      const diff = latest - prev;
      if (Math.abs(diff) < 0.001) return null;
      const improving = lowerBetter ? diff < 0 : diff > 0;
      return {
        arrow: improving ? '▲' : '▼',
        color: improving ? (dossier ? DW.green : '#059669') : (dossier ? DW.red : '#dc2626'),
      };
    };

    return (
      <div className="space-y-3">
        {providers && providers.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {providers.map(p => <span key={p} className="px-2.5 py-1 rounded-lg bg-brand-50 text-xs text-brand-700 border border-brand-200" style={dossier ? { background: `rgba(168,36,36,0.08)`, color: DW.red, borderColor: 'rgba(168,36,36,0.2)' } : undefined}>{p}</span>)}
          </div>
        )}
        {authProviders && authProviders.length > 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {authProviders.map(ap => (
              <div key={ap.lad_name} className="flex justify-between text-xs bg-surface-warm rounded-lg px-3 py-1.5">
                <span className="text-ink">{ap.lad_name}</span>
                <span className="text-brand-600" style={dossier ? { color: DW.red } : undefined}>{ap.water_company}</span>
              </div>
            ))}
          </div>
        )}
        {performance && providers && providers.map(company => {
          const compPerf = performance[company];
          if (!compPerf || Object.keys(compPerf).length === 0) return null;
          const latestYear = Object.keys(compPerf[Object.keys(compPerf)[0]] || {}).sort().pop() || '';
          return (
            <div key={company} className="mt-2">
              {providers.length > 1 && (
                <p className="text-xs font-semibold mb-1.5" style={dossier ? { fontFamily: DW.serif, color: DW.ink } : undefined}>{company}</p>
              )}
              <p className="text-[10px] mb-1.5" style={{ color: dossier ? DW.muted : '#6b7280' }}>
                Ofwat performance report {latestYear}
              </p>
              <div className="space-y-0.5">
                {PERF_METRICS.map(pm => {
                  const yearData = compPerf[pm.key];
                  if (!yearData) return null;
                  const years = Object.keys(yearData).sort();
                  const latestVal = yearData[years[years.length - 1]];
                  if (latestVal == null) return null;
                  const trend = getTrend(yearData, pm.lowerBetter);
                  const avg = sectorAvg?.[pm.key];
                  // Is this company better or worse than sector average?
                  let avgColor: string | undefined;
                  if (avg != null) {
                    const betterThanAvg = pm.lowerBetter ? latestVal < avg : latestVal > avg;
                    avgColor = betterThanAvg ? (dossier ? DW.green : '#059669') : (dossier ? DW.red : '#dc2626');
                  }
                  return (
                    <div key={pm.key} className="flex items-center justify-between text-xs rounded-lg px-3 py-1.5 bg-surface-warm">
                      <span className="text-ink truncate mr-2">{pm.label}</span>
                      <span className="flex items-center gap-1 font-medium tabular-nums whitespace-nowrap" style={dossier ? { fontFamily: DW.mono, color: DW.ink } : undefined}>
                        <span style={avgColor ? { color: avgColor } : undefined}>{pm.fmt(latestVal)}</span>
                        {avg != null && (
                          <span className="text-[10px] opacity-50 font-normal ml-1">vs {pm.fmt(avg)} avg</span>
                        )}
                        {trend && <span style={{ color: trend.color, fontSize: '8px', marginLeft: '2px' }}>{trend.arrow}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (metric.id === 'prop_nsip') {
    const projects = d.projects as { name: string; type: string; stage: string; applicant?: string; location?: string; description?: string; distance_km: number; date_application?: string; date_decision?: string }[] | undefined;
    const dossier = isDossierMode();
    if (!projects || projects.length === 0) return null;

    const stageColor = (stage: string) => {
      if (stage === 'Post-decision' || stage === 'Decision') return dossier ? DW.muted : '#6b7280';
      if (stage === 'Examination' || stage === 'Pre-examination') return dossier ? DW.red : '#dc2626';
      return dossier ? '#b45309' : '#d97706'; // Pre-application, Recommendation
    };

    return (
      <div className="space-y-1.5">
        <p className="text-[10px]" style={{ color: dossier ? DW.muted : '#6b7280' }}>
          Planning Inspectorate register — projects within 5 km
        </p>
        {projects.map((p, i) => (
          <div key={i} className="rounded-lg bg-surface-warm px-3 py-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-ink truncate" style={dossier ? { fontFamily: DW.serif, color: DW.ink } : undefined}>{p.name}</p>
                <p className="text-[10px] mt-0.5" style={{ color: dossier ? DW.muted : '#6b7280' }}>
                  {p.type} · <span style={{ color: stageColor(p.stage) }}>{p.stage}</span> · {p.distance_km} km away
                </p>
              </div>
            </div>
            {p.description && (
              <p className="text-[10px] mt-1 leading-relaxed" style={{ color: dossier ? DW.muted : '#6b7280' }}>
                {p.description.length > 200 ? p.description.slice(0, 200) + '…' : p.description}
              </p>
            )}
          </div>
        ))}
      </div>
    );
  }

  return null;
}

// ─── Set of metrics that have redesigned detail renderers ───────────
export const REDESIGNED_METRIC_IDS = new Set([
  'ethnicity', 'religion', 'crime_rate', 'price_spread',
  'noise', 'air_quality_no2', 'air_quality_pm25', 'traffic_volume', 'food_hygiene', 'brownfield_sites',
  'median_age', 'household_composition', 'household_size', 'commute_distance',
  'controlling_party', 'local_authority', 'water_company',
  // Property-detail metrics
  'prop_transactions', 'prop_epc', 'prop_flood', 'prop_noise',
  'prop_broadband', 'prop_crime', 'prop_parcel', 'prop_llc',
  'prop_listed_building', 'prop_radon', 'prop_mp', 'prop_geology',
  'prop_nsip',
  'prop_coastal_erosion',
]);

// ─── Main dispatcher: returns redesigned JSX or null ────────────────
export function renderRedesignedDetail(metric: Metric): React.ReactNode | null {
  const d = metric.details;
  if (!d) return null;

  if (metric.id === 'ethnicity') {
    return <GenericBars bands={[
      { key: 'pct_white', label: 'White', color: 'bg-blue-500' },
      { key: 'pct_asian', label: 'Asian', color: 'bg-emerald-500' },
      { key: 'pct_black', label: 'Black', color: 'bg-purple-500' },
      { key: 'pct_mixed', label: 'Mixed', color: 'bg-amber-500' },
      { key: 'pct_other', label: 'Other', color: 'bg-slate-500' },
    ]} details={d as Record<string, unknown>} sorted />;
  }

  if (metric.id === 'religion') {
    const skipKeys = new Set(['detail_unit']);
    const items = Object.entries(d)
      .filter(([k, v]) => !skipKeys.has(k) && typeof v === 'number' && (v as number) > 0)
      .sort((a, b) => (b[1] as number) - (a[1] as number));
    const colors = ['bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500', 'bg-slate-500', 'bg-pink-500'];
    return <GenericBars bands={items.map(([k], idx) => ({ key: k, label: k, color: colors[idx % colors.length] }))} details={d as Record<string, unknown>} />;
  }

  if (metric.id === 'crime_rate') return <CrimeBreakdown details={d as Record<string, unknown>} />;

  if (metric.id === 'price_spread') {
    const min_price = d.min_price as number | undefined;
    const max_price = d.max_price as number | undefined;
    const p10 = d.p10 as number | undefined;
    const p90 = d.p90 as number | undefined;
    if (min_price != null && max_price != null && p10 != null && p90 != null) {
      return <RangeChart min={min_price} max={max_price} p10={p10} p25={d.p25 as number | undefined} p50={d.p50 as number | undefined} p75={d.p75 as number | undefined} p90={p90} />;
    }
  }

  if (metric.id === 'noise') return <NoiseScale road={d.road_db as number | null} rail={d.rail_db as number | null} air={d.air_db as number | null} band={d.noise_band as string | null} />;
  if (metric.id === 'air_quality_no2') return <AirQualityGauge value={metric.local_value} unit="NO\u2082" whoLimit={d.who_limit as number | undefined} exceedsWho={d.exceeds_who as boolean | undefined} />;
  if (metric.id === 'air_quality_pm25') return <AirQualityGauge value={metric.local_value} unit="PM2.5" whoLimit={d.who_limit as number | undefined} exceedsWho={d.exceeds_who as boolean | undefined} />;
  if (metric.id === 'traffic_volume') return <PropKeyValue rows={trafficVolumeRows(d as Record<string, unknown>)} />;
  if (metric.id === 'food_hygiene') return <PropKeyValue rows={foodHygieneRows(d as Record<string, unknown>)} />;
  if (metric.id === 'brownfield_sites') return <PropKeyValue rows={brownfieldRows(d as Record<string, unknown>)} />;

  if (metric.id === 'median_age') return <GenericBars bands={[{ key: '0–15 years', label: '0–15', color: 'bg-sky-500' }, { key: '16–64 years', label: '16–64', color: 'bg-brand-500' }, { key: '65+ years', label: '65+', color: 'bg-amber-500' }]} details={d as Record<string, unknown>} />;
  if (metric.id === 'household_composition') return <GenericBars bands={[{ key: 'pct_families', label: 'Families', color: 'bg-emerald-500' }, { key: 'pct_singles', label: 'Singles', color: 'bg-sky-500' }, { key: 'pct_sharers', label: 'Sharers', color: 'bg-purple-500' }]} details={d as Record<string, unknown>} />;
  if (metric.id === 'household_size') return <GenericBars bands={[{ key: '1 person', label: '1 person', color: 'bg-sky-500' }, { key: '2 people', label: '2 people', color: 'bg-brand-500' }, { key: '3–4 people', label: '3–4', color: 'bg-emerald-500' }, { key: '5+ people', label: '5+', color: 'bg-amber-500' }]} details={d as Record<string, unknown>} />;
  if (metric.id === 'commute_distance') return <GenericBars bands={[{ key: 'Under 2 km', label: '<2 km', color: 'bg-emerald-500' }, { key: '2–10 km', label: '2–10 km', color: 'bg-sky-500' }, { key: '10–30 km', label: '10–30 km', color: 'bg-brand-500' }, { key: '30+ km', label: '30+ km', color: 'bg-purple-500' }, { key: 'Work from home', label: 'WFH', color: 'bg-amber-500' }]} details={d as Record<string, unknown>} />;

  if (metric.id === 'controlling_party' || metric.id === 'local_authority' || metric.id === 'water_company') return <GovernanceDetail metric={metric} />;

  // ─── Property-detail renderers ──────────────────────────────────────
  if (metric.id === 'prop_transactions') return <PropTransactions details={d as Record<string, unknown>} />;
  if (metric.id === 'prop_epc') return <PropEpc details={d as Record<string, unknown>} />;
  if (metric.id === 'prop_flood') return <PropKeyValue rows={propFloodRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_noise') return <PropKeyValue rows={propNoiseRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_broadband') return <PropKeyValue rows={propBroadbandRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_crime') return <PropCrime details={d as Record<string, unknown>} />;
  if (metric.id === 'prop_parcel') return <PropKeyValue rows={propParcelRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_llc') return <PropLlc details={d as Record<string, unknown>} />;
  if (metric.id === 'prop_listed_building') return <PropKeyValue rows={propListedBuildingRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_radon') return <PropKeyValue rows={propRadonRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_mp') return <PropKeyValue rows={propMpRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_geology') return <PropKeyValue rows={propGeologyRows(d as Record<string, unknown>)} />;
  if (metric.id === 'prop_nsip') return <GovernanceDetail metric={metric} />;
  if (metric.id === 'prop_coastal_erosion') return <PropKeyValue rows={propCoastalErosionRows(d as Record<string, unknown>)} />;

  return null;
}

// ─── Property detail helpers ──────────────────────────────────────────

const PROP_TYPES: Record<string, string> = { D: 'Detached', S: 'Semi-detached', T: 'Terraced', F: 'Flat / Maisonette', O: 'Other' };
const DUR_MAP: Record<string, string> = { F: 'Freehold', L: 'Leasehold', U: 'Unknown' };

function fmtDate(d: unknown): string {
  if (typeof d !== 'string' || !d) return '—';
  try { return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return d; }
}

function fmtPrice(p: unknown): string {
  if (typeof p !== 'number') return '—';
  return `£${p.toLocaleString('en-GB')}`;
}

function fmtCost(c: unknown): string {
  if (typeof c !== 'number') return '—';
  return `£${Math.round(c).toLocaleString('en-GB')}/yr`;
}

/** Generic key-value list for simple sections */
function PropKeyValue({ rows }: { rows: { label: string; value: string }[] }) {
  const dw = isDossierMode();
  return (
    <div className="space-y-1">
      {rows.map(r => (
        <div key={r.label} className="flex justify-between text-sm gap-4">
          <span className={dw ? '' : 'text-ink-muted'} style={dw ? { fontFamily: DW.mono, fontSize: 12, color: DW.muted } : undefined}>{r.label}</span>
          <span className={dw ? '' : 'font-medium text-ink'} style={dw ? { fontFamily: DW.serif, fontSize: 14, color: DW.ink, fontWeight: 500 } : undefined}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Transaction history table */
function PropTransactions({ details }: { details: Record<string, unknown> }) {
  const dw = isDossierMode();
  const txns = Array.isArray(details.transactions) ? details.transactions as Record<string, unknown>[] : [];
  if (txns.length === 0) return <div className="text-sm text-ink-faint" style={dw ? { fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted } : undefined}>No transaction history found.</div>;

  const sorted = [...txns].sort((a, b) => String(b.date_of_transfer || '').localeCompare(String(a.date_of_transfer || '')));

  return (
    <div className="space-y-1">
      {sorted.map((txn, i) => {
        const prev = sorted[i + 1];
        const price = typeof txn.price === 'number' ? txn.price : null;
        const prevPrice = prev && typeof prev.price === 'number' ? prev.price : null;
        const pctChange = price && prevPrice ? ((price - prevPrice) / prevPrice * 100) : null;
        const typeLabel = [
          txn.property_type ? (PROP_TYPES[String(txn.property_type)] || txn.property_type) : '',
          txn.duration ? (DUR_MAP[String(txn.duration)] || txn.duration) : '',
        ].filter(Boolean).join(' · ');

        return (
          <div key={String(txn.transaction_id || i)} className="flex items-baseline justify-between text-sm gap-4" style={dw ? { borderBottom: `1px solid ${DW.rule}`, padding: '6px 0' } : { borderBottom: '1px solid #e5e7eb', paddingBottom: 6 }}>
            <div>
              <span style={dw ? { fontFamily: DW.serif, fontSize: 15, color: DW.ink, fontWeight: 500 } : { fontWeight: 600 }}>{fmtPrice(price)}</span>
              {pctChange != null && (
                <span style={{ marginLeft: 6, fontSize: 12, color: pctChange >= 0 ? (dw ? DW.green : '#16a34a') : (dw ? DW.red : '#dc2626') }}>
                  {pctChange >= 0 ? '+' : ''}{pctChange.toFixed(0)}%
                </span>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={dw ? { fontFamily: DW.mono, fontSize: 11, color: DW.muted } : { fontSize: 12, color: '#6b7280' }}>{fmtDate(txn.date_of_transfer)}</div>
              {typeLabel && <div style={dw ? { fontFamily: DW.mono, fontSize: 10, color: DW.muted } : { fontSize: 11, color: '#9ca3af' }}>{typeLabel}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** EPC detail view */
function PropEpc({ details }: { details: Record<string, unknown> }) {
  const dw = isDossierMode();
  const epc = details.epc as Record<string, unknown> | null;
  if (!epc) return <div style={dw ? { fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted } : undefined} className="text-sm text-ink-faint">No EPC data available.</div>;

  const rows: { label: string; value: string }[] = [];
  if (epc.property_type) rows.push({ label: 'Property type', value: String(epc.property_type) });
  if (epc.built_form) rows.push({ label: 'Built form', value: String(epc.built_form) });
  if (epc.construction_age_band) rows.push({ label: 'Construction age', value: String(epc.construction_age_band) });
  if (epc.tenure) rows.push({ label: 'Tenure', value: String(epc.tenure) });
  if (epc.total_floor_area) rows.push({ label: 'Floor area', value: `${epc.total_floor_area} m²` });
  if (epc.number_habitable_rooms) rows.push({ label: 'Habitable rooms', value: String(epc.number_habitable_rooms) });
  if (epc.walls_description) rows.push({ label: 'Walls', value: String(epc.walls_description) });
  if (epc.roof_description) rows.push({ label: 'Roof', value: String(epc.roof_description) });
  if (epc.main_heating_description) rows.push({ label: 'Heating', value: String(epc.main_heating_description) });
  if (epc.main_fuel) rows.push({ label: 'Fuel', value: String(epc.main_fuel) });
  if (typeof epc.heating_cost_current === 'number') rows.push({ label: 'Heating cost', value: fmtCost(epc.heating_cost_current) });
  if (typeof epc.hot_water_cost_current === 'number') rows.push({ label: 'Hot water cost', value: fmtCost(epc.hot_water_cost_current) });
  if (typeof epc.lighting_cost_current === 'number') rows.push({ label: 'Lighting cost', value: fmtCost(epc.lighting_cost_current) });
  if (typeof epc.co2_emissions_current === 'number') rows.push({ label: 'CO₂ emissions', value: `${epc.co2_emissions_current} tonnes/yr` });
  if (epc.lodgement_date) rows.push({ label: 'Lodgement date', value: fmtDate(epc.lodgement_date) });

  return <PropKeyValue rows={rows} />;
}

function noiseLabel(db: number): string {
  if (db < 55) return 'quiet';
  if (db < 65) return 'moderate';
  if (db < 75) return 'noisy';
  return 'very noisy';
}

function propFloodRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const zone = d.flood_zone;
  if (!zone) return [{ label: 'Flood zone', value: 'Zone 1 (Low probability)' }];
  return [
    { label: 'Flood zone', value: String(zone) },
    { label: 'Risk', value: String(zone).includes('3') ? 'High probability' : String(zone).includes('2') ? 'Medium probability' : 'Low probability' },
  ];
}

function propNoiseRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (typeof d.road_db === 'number') rows.push({ label: 'Road noise', value: `${d.road_db.toFixed(0)} dB (${noiseLabel(d.road_db)})` });
  if (typeof d.rail_db === 'number') rows.push({ label: 'Rail noise', value: `${d.rail_db.toFixed(0)} dB (${noiseLabel(d.rail_db)})` });
  if (rows.length === 0) rows.push({ label: 'Noise', value: 'No data available' });
  return rows;
}

function propBroadbandRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (typeof d.avg_download === 'number') rows.push({ label: 'Avg download', value: `${d.avg_download.toFixed(0)} Mbps` });
  if (typeof d.avg_upload === 'number') rows.push({ label: 'Avg upload', value: `${d.avg_upload.toFixed(0)} Mbps` });
  if (typeof d.superfast_pct === 'number') rows.push({ label: 'Superfast', value: `${d.superfast_pct.toFixed(0)}%` });
  if (typeof d.gigabit_pct === 'number') rows.push({ label: 'Gigabit', value: `${d.gigabit_pct.toFixed(0)}%` });
  if (typeof d.fttp_pct === 'number') rows.push({ label: 'Full fibre (FTTP)', value: `${d.fttp_pct.toFixed(0)}%` });
  if (rows.length === 0) rows.push({ label: 'Broadband', value: 'No data available' });
  return rows;
}

function propParcelRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (d.inspire_id) rows.push({ label: 'INSPIRE ID', value: String(d.inspire_id) });
  if (d.authority) rows.push({ label: 'Authority', value: String(d.authority) });
  if (rows.length === 0) rows.push({ label: 'Parcel', value: 'No INSPIRE boundary found' });
  return rows;
}

function propListedBuildingRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const buildings = Array.isArray(d.buildings) ? d.buildings as { name: string; grade: string; listing_date: string | null; distance_m: number | null }[] : [];
  if (buildings.length === 0) {
    rows.push({ label: 'Status', value: 'No listed buildings within 50m' });
    return rows;
  }
  const nearest = buildings[0];
  rows.push({ label: 'Grade', value: `Grade ${nearest.grade}` });
  if (nearest.name) rows.push({ label: 'Building', value: nearest.name });
  if (nearest.listing_date) rows.push({ label: 'Listed', value: nearest.listing_date });
  if (nearest.distance_m != null && nearest.distance_m > 2) rows.push({ label: 'Distance', value: `${nearest.distance_m.toFixed(0)}m away` });
  if (buildings.length > 1) rows.push({ label: 'Also nearby', value: `${buildings.length - 1} other listed building${buildings.length > 2 ? 's' : ''}` });
  return rows;
}

function propRadonRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const cls = d.radon_class;
  if (!cls) {
    rows.push({ label: 'Radon risk', value: 'No data for this location' });
    return rows;
  }
  rows.push({ label: 'Risk level', value: String(cls) });
  if (d.max_radon_pct != null) rows.push({ label: 'Homes affected', value: `Up to ${d.max_radon_pct}% above action level` });
  if (d.description) rows.push({ label: 'Details', value: String(d.description) });
  return rows;
}

function propMpRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (!d.mp_name) {
    rows.push({ label: 'MP', value: 'No data for this postcode' });
    return rows;
  }
  rows.push({ label: 'MP', value: String(d.mp_name) });
  if (d.party) rows.push({ label: 'Party', value: String(d.party) });
  if (d.constituency) rows.push({ label: 'Constituency', value: String(d.constituency) });
  if (d.email) rows.push({ label: 'Email', value: String(d.email) });
  return rows;
}

function propGeologyRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const risk = d.shrink_swell_risk;
  if ((!risk || risk === 'Unknown') && !d.bedrock_formation) {
    rows.push({ label: 'Ground stability', value: 'No data for this location' });
    return rows;
  }
  if (risk && risk !== 'Unknown') rows.push({ label: 'Shrink-swell risk', value: String(risk) });
  if (d.bedrock_formation) rows.push({ label: 'Bedrock', value: `${d.bedrock_formation} (${d.bedrock_type})` });
  if (d.superficial_formation) rows.push({ label: 'Surface deposits', value: `${d.superficial_formation} (${d.superficial_type})` });
  if (d.bedrock_period) rows.push({ label: 'Geological period', value: String(d.bedrock_period) });
  if (d.source) rows.push({ label: 'Source', value: String(d.source) });
  return rows;
}

function propCoastalErosionRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (d.risk_band) rows.push({ label: 'Risk band', value: String(d.risk_band) });
  if (d.distance_m != null) rows.push({ label: 'Distance to erosion zone', value: `${d.distance_m}m` });
  if (d.frontage_name) rows.push({ label: 'Coastline section', value: String(d.frontage_name) });
  if (d.defence_type) rows.push({ label: 'Defence type', value: String(d.defence_type) });
  if (d.smp_policy_lt) rows.push({ label: 'Long-term SMP policy', value: String(d.smp_policy_lt) });
  if (d.smp_policy_mt) rows.push({ label: 'Medium-term SMP policy', value: String(d.smp_policy_mt) });
  const nfi2105 = d.erosion_nfi_2105_m as number | undefined;
  if (nfi2105 != null && nfi2105 > 0) rows.push({ label: 'Predicted erosion (no intervention, 2105)', value: `${nfi2105}m` });
  const smp2105 = d.erosion_smp_2105_m as number | undefined;
  if (smp2105 != null && smp2105 > 0) rows.push({ label: 'Predicted erosion (with SMP, 2105)', value: `${smp2105}m` });
  const nfi2055 = d.erosion_nfi_2055_m as number | undefined;
  if (nfi2055 != null && nfi2055 > 0) rows.push({ label: 'Predicted erosion (no intervention, 2055)', value: `${nfi2055}m` });
  const smp2055 = d.erosion_smp_2055_m as number | undefined;
  if (smp2055 != null && smp2055 > 0) rows.push({ label: 'Predicted erosion (with SMP, 2055)', value: `${smp2055}m` });
  return rows;
}

function trafficVolumeRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (d.median_traffic != null) rows.push({ label: 'Median traffic', value: `${Number(d.median_traffic).toLocaleString()} vehicles/day` });
  if (d.avg_traffic != null) rows.push({ label: 'Mean traffic', value: `${Number(d.avg_traffic).toLocaleString()} vehicles/day` });
  if (d.max_traffic != null) rows.push({ label: 'Busiest road', value: d.busiest_road ? `${d.busiest_road}: ${Number(d.max_traffic).toLocaleString()} vehicles/day` : `${Number(d.max_traffic).toLocaleString()} vehicles/day` });
  if (d.count_points != null) rows.push({ label: 'Count points', value: String(d.count_points) });
  if (d.avg_cars != null) rows.push({ label: 'Cars & taxis (avg)', value: `${Number(d.avg_cars).toLocaleString()}/day` });
  if (d.avg_lgvs != null) rows.push({ label: 'Light goods vehicles (avg)', value: `${Number(d.avg_lgvs).toLocaleString()}/day` });
  if (d.avg_hgvs != null) rows.push({ label: 'Heavy goods vehicles (avg)', value: `${Number(d.avg_hgvs).toLocaleString()}/day` });
  if (d.avg_buses != null) rows.push({ label: 'Buses & coaches (avg)', value: `${Number(d.avg_buses).toLocaleString()}/day` });
  return rows;
}

function foodHygieneRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (d.pct_good != null) rows.push({ label: 'Rated Good or better (3+)', value: `${Number(d.pct_good).toFixed(1)}%` });
  if (d.total_rated != null) rows.push({ label: 'Establishments inspected', value: Number(d.total_rated).toLocaleString() });
  if (d.rating_5 != null) rows.push({ label: '★★★★★ (5)', value: Number(d.rating_5).toLocaleString() });
  if (d.rating_4 != null) rows.push({ label: '★★★★☆ (4)', value: Number(d.rating_4).toLocaleString() });
  if (d.rating_3 != null) rows.push({ label: '★★★☆☆ (3)', value: Number(d.rating_3).toLocaleString() });
  if (d.rating_2 != null) rows.push({ label: '★★☆☆☆ (2)', value: Number(d.rating_2).toLocaleString() });
  if (d.rating_1 != null) rows.push({ label: '★☆☆☆☆ (1)', value: Number(d.rating_1).toLocaleString() });
  if (d.rating_0 != null && Number(d.rating_0) > 0) rows.push({ label: '☆☆☆☆☆ (0)', value: Number(d.rating_0).toLocaleString() });
  const worst = Array.isArray(d.worst_rated) ? d.worst_rated as { name: string; rating: number; type: string }[] : [];
  if (worst.length > 0) {
    rows.push({ label: 'Lowest-rated', value: worst.map(w => `${w.name} (${w.rating})`).join(', ') });
  }
  return rows;
}

function brownfieldRows(d: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (d.site_count != null) rows.push({ label: 'Sites', value: Number(d.site_count).toLocaleString() });
  if (d.total_hectares != null && Number(d.total_hectares) > 0) rows.push({ label: 'Total area', value: `${Number(d.total_hectares).toFixed(1)} hectares` });
  if (d.total_dwellings != null && Number(d.total_dwellings) > 0) rows.push({ label: 'Dwelling capacity', value: `~${Number(d.total_dwellings).toLocaleString()} homes` });
  if (d.permissioned != null && Number(d.permissioned) > 0) rows.push({ label: 'Permissioned', value: `${Number(d.permissioned).toLocaleString()} sites` });
  if (d.deliverable_count != null && Number(d.deliverable_count) > 0) rows.push({ label: 'Deliverable (5 yr)', value: `${Number(d.deliverable_count).toLocaleString()} sites` });
  return rows;
}

/** Crime breakdown for property-level */
function PropCrime({ details }: { details: Record<string, unknown> }) {
  const dw = isDossierMode();
  const total = typeof details.total_12m === 'number' ? details.total_12m : null;
  const categories = Array.isArray(details.categories) ? details.categories as { category: string; count: number }[] : [];

  if (total == null && categories.length === 0) {
    return <div style={dw ? { fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted } : undefined} className="text-sm text-ink-faint">No crime data available.</div>;
  }

  const maxCount = categories.length > 0 ? categories[0].count : 1;
  return (
    <div className="space-y-1">
      {total != null && (
        <div className="text-sm" style={dw ? { fontFamily: DW.serif, fontSize: 14, color: DW.ink, fontWeight: 500, marginBottom: 4 } : { fontWeight: 600 }}>
          {total.toLocaleString('en-GB')} crimes in the last 12 months
        </div>
      )}
      {categories.map((c, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-24 text-xs text-right shrink-0 truncate capitalize" style={dw ? { fontFamily: DW.serif, color: DW.ink } : undefined}>{c.category.replace(/-/g, ' ')}</span>
          <div className="flex-1 h-4 overflow-hidden" style={dw ? { backgroundColor: 'rgba(26,26,28,0.08)' } : { backgroundColor: '#f3f4f6' }}>
            <div style={{ width: `${(c.count / maxCount) * 100}%`, height: '100%', backgroundColor: dw ? DW.red : '#3b82f6', opacity: 0.7 }} />
          </div>
          <span className="w-10 text-xs tabular-nums text-right" style={dw ? { fontFamily: DW.mono, color: DW.muted } : undefined}>{c.count.toLocaleString('en-GB')}</span>
        </div>
      ))}
    </div>
  );
}

/** Local land charges list */
function PropLlc({ details }: { details: Record<string, unknown> }) {
  const dw = isDossierMode();
  const charges = Array.isArray(details.charges) ? details.charges as { charge_type: string; authority?: string; valid_from?: string }[] : [];
  if (charges.length === 0) {
    return <div style={dw ? { fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted } : undefined} className="text-sm text-ink-faint">No local land charges registered.</div>;
  }

  return (
    <div className="space-y-1">
      {charges.map((c, i) => (
        <div key={i} className="text-sm" style={dw ? { borderBottom: `1px solid ${DW.rule}`, padding: '4px 0' } : { borderBottom: '1px solid #e5e7eb', paddingBottom: 4 }}>
          <span style={dw ? { fontFamily: DW.serif, fontSize: 13, color: DW.ink } : undefined}>{c.charge_type.replace(/_/g, ' ')}</span>
          {c.authority && <span style={{ marginLeft: 6, fontSize: 11, color: dw ? DW.muted : '#9ca3af' }}>({c.authority})</span>}
          {c.valid_from && <span style={{ marginLeft: 6, fontSize: 11, color: dw ? DW.muted : '#9ca3af' }}>from {fmtDate(c.valid_from)}</span>}
        </div>
      ))}
    </div>
  );
}
