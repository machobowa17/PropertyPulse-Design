/**
 * detailDispatcher.tsx — Shared chart/detail dispatcher
 *
 * Extracted from MetricCard.tsx so both MetricCard and DossierMetricRow
 * can render the full expanded detail panel for every metric.
 *
 * The `.dossier-warm` CSS ancestor scope handles all colour/font remapping
 * when rendered inside the dossier pages — no code changes needed here.
 */
import { useState, lazy, Suspense } from 'react';
import {
  Stethoscope, Coffee, TrainFront, TreePine, Dumbbell,
} from 'lucide-react';
import { isDossierMode, DW_DONUT } from '../utils/dossierPalette';
import type { SchoolRow, QualitySummary } from './SchoolTable';
import type { NurseryRow, NurserySummary } from './NurseryTable';
import type { CareHomeRow, CareHomeSummary } from './CareHomeTable';

// R3: lazy-load detail components — only parsed when expanded
const NewBuildTrendChart      = lazy(() => import('./NewBuildTrendChart'));
const AmenityRadarChart       = lazy(() => import('./AmenityRadarChart'));
const PriceByTypeChart        = lazy(() => import('./PriceByTypeChart'));
const EpcRatingChart          = lazy(() => import('./EpcRatingChart'));
const PtalGauge               = lazy(() => import('./PtalGauge'));
const DemographicsCards       = lazy(() => import('./DemographicsCards'));
const ImdDeprivationBlock     = lazy(() => import('./ImdDeprivationBlock'));
const CouncilTaxBandGrid      = lazy(() => import('./CouncilTaxBandGrid'));
const RentByBedroomChart      = lazy(() => import('./RentByBedroomChart'));
const BroadbandPanel          = lazy(() => import('./BroadbandPanel'));
const HpiTrendChart           = lazy(() => import('./HpiTrendChart'));
const StationTable            = lazy(() => import('./StationTable'));
const SchoolTable             = lazy(() => import('./SchoolTable'));
const NurseryTable            = lazy(() => import('./NurseryTable'));
const CareHomeTable           = lazy(() => import('./CareHomeTable'));
const SEN2Panel               = lazy(() => import('./SEN2Panel'));
const BuildingProfileChart    = lazy(() => import('./BuildingProfileChart'));

// Runtime-safe accessors for details: Record<string, unknown>
export type D = Record<string, unknown>;
export const num = (d: D, k: string): number | null =>
  typeof d[k] === 'number' ? d[k] : null;
export const str = (d: D, k: string): string | null =>
  typeof d[k] === 'string' ? d[k] : null;
export const bool = (d: D, k: string): boolean | undefined =>
  typeof d[k] === 'boolean' ? d[k] : undefined;
export const arr = (d: D, k: string): D[] =>
  Array.isArray(d[k]) ? (d[k] as D[]) : [];
export const rec = <T,>(d: D, k: string): T | null =>
  d[k] != null && typeof d[k] === 'object' && !Array.isArray(d[k]) ? (d[k] as T) : null;

/** Format transaction_volume: "XX sales (YY/LSOA)" */
export function fmtTxnVol(absolute: number | null, perLsoa: number | null): string {
  if (absolute == null && perLsoa == null) return '—';
  const abs = absolute != null ? absolute.toLocaleString('en-GB') : '—';
  const rate = perLsoa != null ? perLsoa.toLocaleString('en-GB', { maximumFractionDigits: 1 }) : '—';
  return `${abs} sales (${rate}/LSOA)`;
}

/** Per-metric data source badge: label + licence */
export const METRIC_SOURCES: Record<string, { label: string; licence: string }> = {
  // Property & Market
  avg_price:              { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  median_price:           { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  transaction_volume:     { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  freehold_leasehold:     { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  new_build_proportion:   { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  price_trend_yoy:        { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  price_per_sqft:         { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  median_rent:            { label: 'VOA Private Rental Market', licence: 'OGL v3' },
  gross_yield:            { label: 'VOA / HM Land Registry', licence: 'OGL v3' },
  affordability:          { label: 'ONS ASHE + HM Land Registry', licence: 'OGL v3' },
  median_earnings:        { label: 'ONS ASHE', licence: 'OGL v3' },
  investment_grade:       { label: 'HM Land Registry / ONS', licence: 'OGL v3' },
  epc_rating:             { label: 'MHCLG EPC Register', licence: 'OGL v3' },
  epc_energy_score:       { label: 'MHCLG EPC Register', licence: 'OGL v3' },
  building_profile:       { label: 'MHCLG EPC Register', licence: 'OGL v3' },
  // Lifestyle & Connectivity
  nearest_station:        { label: 'NaPTAN / Network Rail', licence: 'OGL v3' },
  ptal:                   { label: 'TfL / NaPTAN', licence: 'OGL v3' },
  ptal_score:             { label: 'TfL / NaPTAN', licence: 'OGL v3' },
  cycling:                { label: 'Sustrans / OSM', licence: 'OGL v3 / ODbL' },
  broadband:              { label: 'Ofcom Connected Nations', licence: 'OGL v3' },
  mobile_coverage:        { label: 'Ofcom Connected Nations', licence: 'OGL v3' },
  ev_chargers:            { label: 'DfT EVCD Register', licence: 'OGL v3' },
  amenities_15min:        { label: 'OpenStreetMap', licence: 'ODbL' },
  commute_distance:       { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  // Environment & Safety
  flood_risk:             { label: 'EA Flood Map for Planning', licence: 'OGL v3' },
  air_quality_no2:        { label: 'DEFRA AURN', licence: 'OGL v3' },
  air_quality_pm25:       { label: 'DEFRA AURN', licence: 'OGL v3' },
  noise:                  { label: 'DEFRA Strategic Noise Mapping', licence: 'OGL v3' },
  nearest_park:           { label: 'OS Open Greenspace', licence: 'OGL v3' },
  green_cover:            { label: 'OS Open Greenspace', licence: 'OGL v3' },
  green_spaces:           { label: 'OS Open Greenspace', licence: 'OGL v3' },
  parks_1km:              { label: 'OS Open Greenspace', licence: 'OGL v3' },
  sports_recreation:      { label: 'OS Open Greenspace', licence: 'OGL v3' },
  crime_rate:             { label: 'Home Office Crime Statistics', licence: 'OGL v3' },
  crime_trend:            { label: 'Home Office Crime Statistics', licence: 'OGL v3' },
  // Community & Education
  demographics_overview:  { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  population_density:     { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  median_age:             { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  household_composition:  { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  housing_tenure:         { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  housing_type:           { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  good_health:            { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  economically_active:    { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  degree_educated:        { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  no_car:                 { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  born_abroad:            { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  ethnicity:              { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  religion:               { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  primary_schools:        { label: 'Ofsted / Get Information About Schools', licence: 'OGL v3' },
  secondary_schools:      { label: 'Ofsted / Get Information About Schools', licence: 'OGL v3' },
  nurseries:              { label: 'Ofsted Childcare Provider Inspections', licence: 'OGL v3' },
  care_homes:             { label: 'CQC Care Directory', licence: 'OGL v3' },
  sen2_ehcp:              { label: 'DfE SEN2 Returns (2024)', licence: 'OGL v3' },
  deprivation:            { label: 'MHCLG English Indices of Deprivation 2025', licence: 'OGL v3' },
  area_persona:           { label: 'Census 2021 / MHCLG IMD', licence: 'OGL v3' },
  nhs_facilities:         { label: 'NHS ODS / CQC', licence: 'OGL v3' },
  // Local Governance
  council_tax:            { label: 'MHCLG Council Tax Levels', licence: 'OGL v3' },
  local_authority:        { label: 'ONS Geographies', licence: 'OGL v3' },
  controlling_party:      { label: 'Electoral Commission', licence: 'OGL v3' },
  water_company:          { label: 'Ofwat / Environment Agency', licence: 'OGL v3' },
  financial_health:       { label: 'MHCLG S114 Notices', licence: 'OGL v3' },
  electricity_dno:        { label: 'Ofgem / Energy Networks Association', licence: 'OGL v3' },
  gas_gdn:                { label: 'Ofgem / Energy Networks Association', licence: 'OGL v3' },
  // Missing from original list
  official_hpi:           { label: 'ONS UK House Price Index', licence: 'OGL v3' },
  price_spread:           { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  epc_rating_c_plus:      { label: 'MHCLG EPC Register', licence: 'OGL v3' },
  esg_score:              { label: 'MHCLG EPC / DEFRA / EA', licence: 'OGL v3' },
  land_designations:      { label: 'HM Land Registry LLC', licence: 'OGL v3' },
  stations_in_area:       { label: 'NaPTAN / Network Rail', licence: 'OGL v3' },
  fifteen_min_score:      { label: 'OpenStreetMap / NaPTAN', licence: 'OGL v3 / ODbL' },
  connectivity_index:     { label: 'Derived from NaPTAN / Ofcom', licence: 'OGL v3' },
  commuter_connectivity:  { label: 'Derived from MOTIS routing', licence: 'OGL v3' },
  household_size:         { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  wfh:                    { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  outstanding_schools_walk: { label: 'Ofsted / MOTIS', licence: 'OGL v3' },
  // Overview tab (same sources as parent metrics)
  overview_avg_price:     { label: 'HM Land Registry PPD', licence: 'OGL v3' },
  overview_council_tax:   { label: 'MHCLG Council Tax Levels', licence: 'OGL v3' },
  overview_nearest_station: { label: 'NaPTAN / Network Rail', licence: 'OGL v3' },
  overview_broadband:     { label: 'Ofcom Connected Nations', licence: 'OGL v3' },
  overview_crime_rate:    { label: 'Home Office Crime Statistics', licence: 'OGL v3' },
  overview_air_quality:   { label: 'DEFRA AURN', licence: 'OGL v3' },
  overview_median_age:    { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  overview_deprivation:   { label: 'MHCLG English Indices of Deprivation', licence: 'OGL v3' },
  overview_pop_density:   { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
  overview_degree_educated: { label: 'Census 2021 (ONS)', licence: 'OGL v3' },
};

/** Render _note entries from details (deduplicated by text) */
export function DataNotes({ details }: { details: Record<string, unknown> }) {
  const seen = new Set<string>();
  const notes = Object.entries(details).filter(([k, v]) => {
    if (!k.endsWith('_note') || typeof v !== 'string') return false;
    if (seen.has(v)) return false;
    seen.add(v);
    return true;
  });
  if (notes.length === 0) return null;
  return (
    <div className="mt-3">
      {notes.map(([key, value]) => (
        <p key={key} className="text-[11px] text-ink-muted italic px-1">{String(value)}</p>
      ))}
    </div>
  );
}

/** NHS facilities with type filter toggles and scrollable table */
export function NhsFacilitiesDetail({ details }: { details: Record<string, unknown> }) {
  const [activeType, setActiveType] = useState<string | null>(null);
  const typeSummary = rec<Record<string, { count: number; nearest_m: number | null }>>(details, 'type_summary');
  const TYPE_ORDER = ['GP', 'Hospital', 'Pharmacy', 'Dentist', 'Optician', 'Care Home'];
  const summaryEntries = typeSummary
    ? [...TYPE_ORDER.filter((t) => t in typeSummary), ...Object.keys(typeSummary).filter((t) => !TYPE_ORDER.includes(t))]
        .map((t) => ({ type: t, ...typeSummary[t] }))
    : [];

  const allFacilities = arr(details, 'facilities');
  const filtered = activeType
    ? allFacilities.filter((f) => String(f.type) === activeType)
    : allFacilities;

  return (
    <div className="space-y-3 mt-2">
      {summaryEntries.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setActiveType(null)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
              activeType === null
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-surface text-ink-muted border-divider hover:border-brand-300'
            }`}
          >
            All ({allFacilities.length})
          </button>
          {summaryEntries.map(({ type, count }) => (
            <button
              key={type}
              onClick={() => setActiveType(activeType === type ? null : type)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                activeType === type
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-surface text-ink-muted border-divider hover:border-brand-300'
              }`}
            >
              {type} ({count})
            </button>
          ))}
        </div>
      )}
      <div className="max-h-[260px] overflow-y-auto space-y-1.5">
        {filtered.map((f, i) => (
          <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-surface">
            <Stethoscope className="w-4 h-4 text-brand-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <span className="text-sm text-ink truncate block">{String(f.name)}</span>
              {f.type != null && <span className="text-xs text-ink-faint">{String(f.type)}</span>}
            </div>
            {f.distance_m != null && <span className="text-xs text-ink-muted shrink-0">{Number(f.distance_m).toLocaleString()}m</span>}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-xs text-ink-faint text-center py-3">No facilities of this type</div>
        )}
      </div>
    </div>
  );
}

/** Render details object as sub-rows or list, always appending data notes */
export function DetailsRenderer({ details, unit, parentName, areaName }: { details: Record<string, unknown>; unit: string; parentName: string; areaName?: string }) {
  const content = renderDetailsContent(details, unit, parentName, areaName);
  const notes = <DataNotes details={details} />;
  if (!content) return notes;
  return <>{content}{notes}</>;
}

/** Main dispatcher — routes details dict to the correct chart component */
export function renderDetailsContent(details: Record<string, unknown>, unit: string, parentName: string, areaName?: string): React.ReactNode {
  if (Array.isArray(details.schools)) {
    const allSchools = arr(details, 'all_schools') as unknown as SchoolRow[];
    const summary = details.summary as QualitySummary | undefined;
    if (allSchools.length > 0) {
      return (
        <Suspense fallback={null}>
          <SchoolTable schools={allSchools} summary={summary} />
        </Suspense>
      );
    }

    const qualityPct = num(details, 'quality_pct');
    const parentQualityPct = num(details, 'parent_quality_pct');
    const goodCount = num(details, 'good_count');
    const totalInArea = num(details, 'total_in_area');
    return (
      <div className="space-y-2 mt-2">
        {qualityPct != null && (
          <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-brand-50/50 border border-brand-100/60">
            <span className="text-sm font-semibold text-brand-700">{qualityPct.toFixed(0)}% Outstanding/Good</span>
            {goodCount != null && totalInArea != null && (
              <span className="text-xs text-ink-muted">({goodCount} of {totalInArea})</span>
            )}
            {parentQualityPct != null && (
              <span className="text-xs text-ink-faint">vs {parentQualityPct.toFixed(0)}% area avg</span>
            )}
          </div>
        )}
        <div className="max-h-[260px] overflow-y-auto space-y-1.5">
          {arr(details, 'schools').map((s, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-surface">
              <div className="w-7 h-7 rounded-lg bg-brand-50 flex items-center justify-center text-xs font-bold text-brand-600">
                {i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-ink truncate">{String(s.name)}</div>
                <div className="flex flex-wrap gap-2 mt-0.5">
                  {s.ofsted ? <span className="text-xs px-1.5 py-0.5 rounded bg-brand-50 text-brand-700">{String(s.ofsted)}</span> : null}
                  {s.distance_m != null && <span className="text-xs text-ink-faint">{Number(s.distance_m).toLocaleString()}m</span>}
                  {s.ks2_reading != null && <span className="text-xs text-ink-muted">Reading: {Number(s.ks2_reading).toFixed(1)}</span>}
                  {s.ks2_maths != null && <span className="text-xs text-ink-muted">Maths: {Number(s.ks2_maths).toFixed(1)}</span>}
                  {s.progress_8 != null && <span className="text-xs text-ink-muted">P8: {Number(s.progress_8).toFixed(2)}</span>}
                  {s.attainment_8 != null && <span className="text-xs text-ink-muted">A8: {Number(s.attainment_8).toFixed(1)}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (Array.isArray(details.nurseries)) {
    const allNurseries = arr(details, 'nurseries') as unknown as NurseryRow[];
    const nurserySummary = details.nursery_summary as NurserySummary | undefined;
    if (allNurseries.length > 0) {
      return (
        <Suspense fallback={null}>
          <NurseryTable nurseries={allNurseries} summary={nurserySummary} />
        </Suspense>
      );
    }
  }

  // Care Home table (CQC)
  if (Array.isArray(details.care_homes)) {
    const allCareHomes = arr(details, 'care_homes') as unknown as CareHomeRow[];
    const careHomeSummary = details.care_home_summary as CareHomeSummary | undefined;
    if (allCareHomes.length > 0) {
      return (
        <Suspense fallback={null}>
          <CareHomeTable careHomes={allCareHomes} summary={careHomeSummary} />
        </Suspense>
      );
    }
  }

  // SEN2 EHCP data
  if (details.pct_within_20wk != null && details.total_ehcps != null) {
    return (
      <Suspense fallback={null}>
        <SEN2Panel details={details as Record<string, unknown> & { pct_within_20wk: number }} />
      </Suspense>
    );
  }

  if (Array.isArray(details.stations)) {
    const allStations = arr(details, 'all_stations');
    const modeCounts = rec<Record<string, number>>(details, 'mode_counts') ?? rec<Record<string, number>>(details, 'mode_counts_1km');
    const isAreaMode = details.bus_stops != null;

    if (allStations.length > 0) {
      return (
        <Suspense fallback={null}>
          <StationTable
            stations={allStations as unknown as { name: string; type: string; category: string; atco_code: string; street?: string; indicator?: string; locality?: string; parent_locality?: string; suburb?: string; status?: string; distance_m?: number }[]}
            modeCounts={modeCounts}
            isArea={isAreaMode}
          />
        </Suspense>
      );
    }

    const stations = arr(details, 'stations');
    return (
      <div className="space-y-2 mt-2">
        <div className="max-h-[260px] overflow-y-auto space-y-1.5">
          {stations.map((s, i) => {
            const sType = String(s.type ?? '');
            const isBus = sType.startsWith('B') || sType === 'FBT';
            const StopIcon = isBus ? Coffee : TrainFront;
            return (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-surface">
                <StopIcon className={`w-4 h-4 shrink-0 ${isBus ? 'text-amber-600' : 'text-brand-600'}`} />
                <span className="text-sm text-ink flex-1 truncate">{String(s.name)}</span>
                {s.distance_m != null && <span className="text-xs text-ink-muted shrink-0">{Number(s.distance_m).toLocaleString()}m</span>}
              </div>
            );
          })}
        </div>
        {details.bus_stops_500m != null && (
          <div className="text-xs text-ink-muted mt-1">Bus stops within 500m: {String(details.bus_stops_500m)}</div>
        )}
        {details.bus_stops != null && (
          <div className="text-xs text-ink-muted mt-1">Bus stops in area: {String(details.bus_stops)}</div>
        )}
      </div>
    );
  }

  // Sports & recreation
  if (Array.isArray(details.facilities) && !details.type_summary) {
    const facilities = arr(details, 'facilities');
    const typeCountEntries = Object.entries(details).filter(
      ([k, v]) => k.endsWith('_count') && typeof v === 'number'
    );
    return (
      <div className="space-y-3 mt-2">
        {typeCountEntries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {typeCountEntries.map(([k, v]) => (
              <span key={k} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border border-divider text-xs text-ink-muted font-medium">
                {k.replace(/_count$/, '').replace(/_/g, ' ').replace(/^(.)/, c => c.toUpperCase())}: {String(v)}
              </span>
            ))}
          </div>
        )}
        {facilities.length > 0 && (
          <div className="max-h-[260px] overflow-y-auto space-y-1.5">
            {facilities.map((f, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-surface">
                <Dumbbell className="w-4 h-4 text-brand-500 shrink-0" />
                <span className="text-sm text-ink flex-1 truncate">{String(f.name)}</span>
                {f.type != null && <span className="text-xs text-ink-faint shrink-0">{String(f.type)}</span>}
                {f.distance_m != null && <span className="text-xs text-ink-muted shrink-0">{Number(f.distance_m).toLocaleString()}m</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Parks list
  if (Array.isArray(details.parks)) {
    return (
      <div className="mt-2">
        <div className="max-h-[260px] overflow-y-auto space-y-1.5">
          {arr(details, 'parks').map((p, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-surface">
              <TreePine className="w-4 h-4 text-signal-green shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-sm text-ink truncate block">{String(p.name)}</span>
                {p.type != null && <span className="text-xs text-ink-faint">{String(p.type)}</span>}
              </div>
              {p.area_ha != null && <span className="text-xs text-ink-muted shrink-0">{Number(p.area_ha).toFixed(1)} ha</span>}
              {p.distance_m != null && <span className="text-xs text-ink-muted shrink-0">{Number(p.distance_m).toLocaleString()}m</span>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // NHS facilities
  if (Array.isArray(details.facilities)) {
    return <NhsFacilitiesDetail details={details} />;
  }

  // Demographics overview cards
  if (details.cards && typeof details.cards === 'object' && !Array.isArray(details.cards)) {
    return <DemographicsCards cards={rec<Record<string, { label: string; value: number | null; unit: string; parent?: number | null }>>(details, 'cards')!} />;
  }

  // IMD deprivation block
  if (details.decile != null) {
    return (
      <ImdDeprivationBlock
        decile={num(details, 'decile')!}
        rank={num(details, 'rank')}
        parentAvgDecile={num(details, 'parent_avg_decile')}
        income={num(details, 'income')}
        employment={num(details, 'employment')}
        education={num(details, 'education')}
        health={num(details, 'health')}
        crime={num(details, 'crime')}
        barriers={num(details, 'barriers')}
        livingEnvironment={num(details, 'living_environment')}
      />
    );
  }

  // Flood risk
  if (details.flood_level != null) {
    const z3 = num(details, 'zone_3_pct');
    const z2 = num(details, 'zone_2_pct');
    const pz3 = num(details, 'parent_zone_3_pct');
    const totalLsoas = num(details, 'total_lsoas');
    return (
      <div className="space-y-2 mt-2">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-surface">
            <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">Risk Level</div>
            <div className="text-sm font-semibold text-ink mt-0.5">{String(details.flood_level)}</div>
          </div>
          {z3 != null && (
            <div className="p-2.5 rounded-xl bg-surface">
              <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">Zone 3 (High)</div>
              <div className="text-sm font-semibold text-ink mt-0.5">{z3.toFixed(1)}% of LSOAs</div>
              {pz3 != null && <div className="text-[10px] text-ink-faint mt-0.5">vs {pz3.toFixed(1)}% region</div>}
            </div>
          )}
          {z2 != null && (
            <div className="p-2.5 rounded-xl bg-surface">
              <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">Zone 2 (Medium)</div>
              <div className="text-sm font-semibold text-ink mt-0.5">{z2.toFixed(1)}% of LSOAs</div>
            </div>
          )}
          {totalLsoas != null && (
            <div className="p-2.5 rounded-xl bg-surface">
              <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">LSOAs Assessed</div>
              <div className="text-sm font-semibold text-ink mt-0.5">{totalLsoas}</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // PTAL gauge
  if (details.band != null) {
    return (
      <PtalGauge
        band={str(details, 'band') ?? ''}
        ptaiScore={num(details, 'ptai_score')}
        parentAvgPtai={num(details, 'parent_avg_ptai')}
        busStops640m={num(details, 'bus_stops_640m')}
        heavyStops960m={num(details, 'heavy_stops_960m')}
        tflData={bool(details, 'tfl_data')}
      />
    );
  }

  // HPI trend chart
  if (Array.isArray(details.hpi_series) && details.hpi_series.length > 0) {
    return (
      <HpiTrendChart
        series={details.hpi_series as Array<{ year: number; avg_price: number | null; yoy_pct: number | null; detached: number | null; semi: number | null; terraced: number | null; flat: number | null }>}
        parentSeries={Array.isArray(details.parent_series) ? details.parent_series as Array<{ year: number; avg_price: number | null; yoy_pct: number | null }> : undefined}
        parentLabel={parentName || undefined}
        areaName={areaName}
      />
    );
  }

  // Price by property type chart
  if (details.detached != null || details.semi != null || details.terraced != null || details.flat != null) {
    return (
      <PriceByTypeChart
        detached={num(details, 'detached')}
        semi={num(details, 'semi')}
        terraced={num(details, 'terraced')}
        flat={num(details, 'flat')}
        ukMedian={num(details, 'uk_median')}
        parentMedian={num(details, 'parent_median')}
      />
    );
  }

  // EPC rating chart
  if (details.pct_ab != null || details.pct_c != null || details.avg_energy_score != null) {
    return (
      <EpcRatingChart
        pctAb={num(details, 'pct_ab')}
        pctC={num(details, 'pct_c')}
        pctD={num(details, 'pct_d')}
        pctEg={num(details, 'pct_eg')}
        avgScore={num(details, 'avg_energy_score')}
        parentAvgScore={num(details, 'parent_avg_score')}
        parentRatings={rec<Record<string, number | null>>(details, 'parent_ratings')}
        cPlusPct={num(details, 'c_plus_pct')}
        parentCPlusPct={num(details, 'parent_c_plus_pct')}
      />
    );
  }

  // Building Profile
  if (details.avg_co2 != null || details.avg_energy_kwh != null) {
    return (
      <BuildingProfileChart
        avgCo2={num(details, 'avg_co2')}
        avgEnergyKwh={num(details, 'avg_energy_kwh')}
        avgHeatingCost={num(details, 'avg_heating_cost')}
        avgHotwaterCost={num(details, 'avg_hotwater_cost')}
        avgLightingCost={num(details, 'avg_lighting_cost')}
        heatGasPct={num(details, 'heat_gas_pct')}
        heatElectricPct={num(details, 'heat_electric_pct')}
        heatOilPct={num(details, 'heat_oil_pct')}
        heatDistrictPct={num(details, 'heat_district_pct')}
        heatOtherPct={num(details, 'heat_other_pct')}
        heatNonePct={num(details, 'heat_none_pct')}
        pctMainsGas={num(details, 'pct_mains_gas')}
        pctSolar={num(details, 'pct_solar')}
        agePre1900Pct={num(details, 'age_pre1900_pct')}
        age1900_1929Pct={num(details, 'age_1900_1929_pct')}
        age1930_1949Pct={num(details, 'age_1930_1949_pct')}
        age1950_1966Pct={num(details, 'age_1950_1966_pct')}
        age1967_1982Pct={num(details, 'age_1967_1982_pct')}
        age1983_2002Pct={num(details, 'age_1983_2002_pct')}
        agePost2002Pct={num(details, 'age_post2002_pct')}
        windowsGoodPct={num(details, 'windows_good_pct')}
        windowsVpoorPct={num(details, 'windows_vpoor_pct')}
        windowsPoorPct={num(details, 'windows_poor_pct')}
        windowsAvgPct={num(details, 'windows_avg_pct')}
        wallsGoodPct={num(details, 'walls_good_pct')}
        wallsVpoorPct={num(details, 'walls_vpoor_pct')}
        roofGoodPct={num(details, 'roof_good_pct')}
        roofVpoorPct={num(details, 'roof_vpoor_pct')}
        glazeSinglePct={num(details, 'glaze_single_pct')}
        glazeDoublePct={num(details, 'glaze_double_pct')}
        glazeTriplePct={num(details, 'glaze_triple_pct')}
        avgMultiGlazePct={num(details, 'avg_multi_glaze_pct')}
      />
    );
  }

  // Rent by bedroom + yield
  if (details['1bed'] != null || details['rent_1bed'] != null) {
    const isRentCard = details['yield_1bed'] != null || details['rent_1bed'] == null;
    return (
      <RentByBedroomChart
        rent1bed={isRentCard ? num(details, '1bed')      : num(details, 'rent_1bed')}
        rent2bed={isRentCard ? num(details, '2bed')      : num(details, 'rent_2bed')}
        rent3bed={isRentCard ? num(details, '3bed')      : num(details, 'rent_3bed')}
        rent4bed={isRentCard ? num(details, '4bed')      : num(details, 'rent_4bed')}
        yield1bed={isRentCard ? num(details, 'yield_1bed') : num(details, '1bed')}
        yield2bed={isRentCard ? num(details, 'yield_2bed') : num(details, '2bed')}
        yield3bed={isRentCard ? num(details, 'yield_3bed') : num(details, '3bed')}
        yield4bed={isRentCard ? num(details, 'yield_4bed') : num(details, '4bed')}
      />
    );
  }

  // Council tax band grid
  if (details.band_a != null || details.band_d != null) {
    const bands = {
      band_a: num(details, 'band_a'),
      band_b: num(details, 'band_b'),
      band_c: num(details, 'band_c'),
      band_d: num(details, 'band_d'),
      band_e: num(details, 'band_e'),
      band_f: num(details, 'band_f'),
      band_g: num(details, 'band_g'),
      band_h: num(details, 'band_h'),
    };
    const parents = {
      parent_a: num(details, 'parent_a'),
      parent_b: num(details, 'parent_b'),
      parent_c: num(details, 'parent_c'),
      parent_d: num(details, 'parent_d'),
      parent_e: num(details, 'parent_e'),
      parent_f: num(details, 'parent_f'),
      parent_g: num(details, 'parent_g'),
      parent_h: num(details, 'parent_h'),
    };
    return <CouncilTaxBandGrid bands={bands} parents={parents} />;
  }

  // Broadband panel
  if (details.full_fibre_pct != null || details.superfast_pct != null || details.gigabit_pct != null) {
    return (
      <BroadbandPanel
        fullFibrePct={num(details, 'full_fibre_pct')}
        superfastPct={num(details, 'superfast_pct')}
        gigabitPct={num(details, 'gigabit_pct')}
        parentFullFibrePct={num(details, 'parent_full_fibre_pct')}
        parentSuperfastPct={num(details, 'parent_superfast_pct')}
        parentGigabitPct={num(details, 'parent_gigabit_pct')}
      />
    );
  }

  // Amenity radar chart
  if (details.counts && typeof details.counts === 'object' && !Array.isArray(details.counts)) {
    return (
      <AmenityRadarChart
        counts={rec<Record<string, number>>(details, 'counts')!}
        nearest={Array.isArray(details.nearest) ? details.nearest as Array<{ type: string; name: string; distance_m?: number }> : undefined}
      />
    );
  }

  // New build trend chart
  if (Array.isArray(details.nb_trend)) {
    return (
      <NewBuildTrendChart
        trend={arr(details, 'nb_trend') as Array<{ year: number; new_builds: number; total: number; pct: number }>}
      />
    );
  }

  // Transaction volume YoY summary
  if (typeof details.yoy_summary === 'string') {
    return (
      <div className="mt-2 text-xs text-ink-muted">
        {details.yoy_summary}
      </div>
    );
  }

  // Breakdown table: freehold/leasehold, housing tenure, housing stock
  if (str(details, 'breakdown_type') === 'tenure_table' && Array.isArray(details.breakdown)) {
    const rows = details.breakdown as { label: string; count: number | null; pct: number | null; parent_pct: number | null; avg_price?: number | null }[];
    const countLabel = str(details, 'count_label') || '#';
    const hasAvgPrice = rows.some((r) => r.avg_price != null);
    const freeholdPremium = typeof details.freehold_premium === 'number' ? details.freehold_premium : null;
    const BAR_COLOURS_DEFAULT = ['#2563eb', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#6b7280'];
    const BAR_COLOURS = isDossierMode() ? [...DW_DONUT] : BAR_COLOURS_DEFAULT;
    const barSegments = rows.filter((r) => r.pct != null && r.pct > 0);
    return (
      <div className="space-y-3 mt-2">
        {barSegments.length > 0 && (
          <div>
            <div className="flex h-5 rounded-full overflow-hidden">
              {barSegments.map((row, i) => (
                <div
                  key={row.label}
                  style={{ width: `${row.pct}%`, backgroundColor: BAR_COLOURS[i % BAR_COLOURS.length] }}
                  className="flex items-center justify-center text-[10px] font-semibold text-white min-w-[28px] transition-all"
                  title={`${row.label}: ${row.pct?.toFixed(1)}%`}
                >
                  {(row.pct ?? 0) >= 12 ? `${row.pct?.toFixed(0)}%` : ''}
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-1.5 flex-wrap">
              {barSegments.map((row, i) => (
                <div key={row.label} className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: BAR_COLOURS[i % BAR_COLOURS.length] }} />
                  {row.label}
                </div>
              ))}
            </div>
          </div>
        )}
        {freeholdPremium != null && freeholdPremium > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200/60 text-xs">
            <span className="font-semibold text-amber-800">{freeholdPremium.toFixed(1)}×</span>
            <span className="text-amber-700">freehold premium — freehold properties cost {freeholdPremium.toFixed(1)}× more than leasehold on average</span>
          </div>
        )}
        <div className="overflow-x-auto rounded-xl border border-divider">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-surface">
                <th className="text-left px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Type</th>
                <th className="text-right px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">{countLabel}</th>
                <th className="text-right px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">%</th>
                {hasAvgPrice && (
                  <th className="text-right px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Avg Price</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-divider/50">
              {rows.map((row) => (
                <tr key={row.label} className="hover:bg-brand-50/30 transition-colors">
                  <td className="px-3 py-2 font-medium text-ink">{row.label}</td>
                  <td className="px-3 py-2 text-right text-ink-muted tabular-nums">
                    {row.count != null ? row.count.toLocaleString('en-GB') : '—'}
                  </td>
                  <td className="px-3 py-2 text-right text-ink tabular-nums">
                    {row.pct != null ? (
                      <div>
                        <span className="font-semibold">{row.pct.toFixed(1)}%</span>
                        {row.parent_pct != null && (
                          <div className="text-[10px] text-ink-faint leading-tight">vs {row.parent_pct.toFixed(1)}% for {parentName}</div>
                        )}
                      </div>
                    ) : '—'}
                  </td>
                  {hasAvgPrice && (
                    <td className="px-3 py-2 text-right text-ink tabular-nums font-semibold">
                      {row.avg_price != null ? '£' + row.avg_price.toLocaleString('en-GB', { maximumFractionDigits: 0 }) : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Fly-Tipping: rich breakdown (waste types, land types, sizes, enforcement)
  if (Array.isArray(details.waste_type_breakdown)) {
    const wasteRows = details.waste_type_breakdown as { label: string; count: number; pct: number }[];
    const landRows = (details.land_type_breakdown || []) as { label: string; count: number; pct: number }[];
    const sizeRows = (details.size_breakdown || []) as { label: string; count: number; pct: number }[];
    const totalInc = num(details, 'total_incidents');
    const period = str(details, 'period');
    const enfTotal = num(details, 'enforcement_actions');
    const enfRows = (details.enforcement_breakdown || []) as { label: string; count: number; pct: number }[];
    const BAR_COLOURS = isDossierMode() ? [...DW_DONUT] : ['#2563eb', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#6b7280'];

    const BreakdownTable = ({ title, rows: bRows }: { title: string; rows: { label: string; count: number; pct: number }[] }) => {
      if (!bRows.length) return null;
      return (
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-faint mb-1.5">{title}</div>
          <div className="flex h-4 rounded-full overflow-hidden mb-1.5">
            {bRows.map((r, i) => (
              <div
                key={r.label}
                style={{ width: `${r.pct}%`, backgroundColor: BAR_COLOURS[i % BAR_COLOURS.length] }}
                className="flex items-center justify-center text-[9px] font-semibold text-white min-w-[20px] transition-all"
                title={`${r.label}: ${r.pct.toFixed(1)}%`}
              >
                {r.pct >= 15 ? `${r.pct.toFixed(0)}%` : ''}
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-divider">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-surface">
                  <th className="text-left px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Type</th>
                  <th className="text-right px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">Count</th>
                  <th className="text-right px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-faint">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider/50">
                {bRows.map((r, i) => (
                  <tr key={r.label} className="hover:bg-brand-50/30 transition-colors">
                    <td className="px-3 py-1.5 text-ink">
                      <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: BAR_COLOURS[i % BAR_COLOURS.length] }} />
                      {r.label}
                    </td>
                    <td className="px-3 py-1.5 text-right text-ink-muted tabular-nums">{r.count.toLocaleString('en-GB')}</td>
                    <td className="px-3 py-1.5 text-right text-ink font-semibold tabular-nums">{r.pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-4 mt-2">
        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-surface">
            <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">Total incidents</div>
            <div className="text-sm font-semibold text-ink mt-0.5">{totalInc != null ? totalInc.toLocaleString('en-GB') : '—'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-surface">
            <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">Period</div>
            <div className="text-sm font-semibold text-ink mt-0.5">{period || '—'}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-surface">
            <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">Enforcement actions</div>
            <div className="text-sm font-semibold text-ink mt-0.5">{enfTotal != null ? enfTotal.toLocaleString('en-GB') : '—'}</div>
          </div>
        </div>

        {/* Waste type breakdown */}
        <BreakdownTable title="By waste type" rows={wasteRows} />

        {/* Land type breakdown */}
        <BreakdownTable title="By land type" rows={landRows} />

        {/* Size breakdown */}
        <BreakdownTable title="By incident size" rows={sizeRows} />

        {/* Enforcement breakdown */}
        {enfRows.length > 0 && <BreakdownTable title="Enforcement breakdown" rows={enfRows} />}
      </div>
    );
  }

  // Generic fallback: key-value grid
  const detailUnit = typeof details.detail_unit === 'string' ? details.detail_unit : null;
  const entries = Object.entries(details).filter(([k, v]) => v !== null && v !== undefined && !k.endsWith('_note') && k !== 'trend' && k !== 'detail_unit');
  if (entries.length === 0) return null;

  return (
    <div className="space-y-2 mt-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {entries.map(([key, value]) => {
          if (typeof value === 'object') return null;
          const label = key.replace(/_/g, ' ').replace(/pct /g, '% ').replace(/^(.)/, (c) => c.toUpperCase());
          const isGbp = unit === 'GBP' || unit === 'GBP/year' || unit === 'GBP/month';
          const isPct = detailUnit === '%' || String(key).includes('pct');
          const display = typeof value === 'number'
            ? isGbp
              ? '£' + value.toLocaleString('en-GB', { maximumFractionDigits: 0 })
              : isPct
              ? value.toFixed(1) + '%'
              : value.toLocaleString('en-GB', { maximumFractionDigits: 1 })
            : typeof value === 'boolean'
            ? value ? 'Yes' : 'No'
            : String(value);

          return (
            <div key={key} className="p-2.5 rounded-xl bg-surface">
              <div className="text-[11px] text-ink-faint uppercase tracking-wide font-medium">{label}</div>
              <div className="text-sm font-semibold text-ink mt-0.5">{display}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
