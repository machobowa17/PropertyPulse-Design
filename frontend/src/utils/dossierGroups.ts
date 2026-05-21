/**
 * Dossier · Warm — Metric Grouping Definitions
 *
 * Organic groupings: most metrics are standalone (singleton) rows.
 * Only truly related metrics are grouped (natural pairs/triples).
 * Frontend-only — no backend changes required.
 */
import type { Metric, TabName } from '../types';

export interface DossierGroup {
  id: string;
  label: string;
  leadId: string;
  memberIds: string[]; // ALL ids including lead
}

export interface GroupedMetric {
  group: DossierGroup;
  lead: Metric;
  subs: Metric[]; // members excluding lead
}

// ── Per-tab grouping definitions ──────────────────────────────────

const PROPERTY_GROUPS: DossierGroup[] = [
  // Prices: natural family (avg, median, ppsf, spread)
  { id: 'property_prices', label: 'Prices', leadId: 'avg_price', memberIds: ['avg_price', 'median_price', 'price_per_sqft', 'price_spread'] },
  // Market Trend: natural triple (YoY, HPI, volume)
  { id: 'property_market_trend', label: 'Market Trend', leadId: 'price_trend_yoy', memberIds: ['price_trend_yoy', 'official_hpi', 'transaction_volume'] },
  // Tenure/Stock: each standalone
  { id: 'property_freehold', label: 'Freehold vs Leasehold', leadId: 'freehold_leasehold', memberIds: ['freehold_leasehold'] },
  { id: 'property_new_build', label: 'New Build', leadId: 'new_build_proportion', memberIds: ['new_build_proportion'] },
  { id: 'property_building', label: 'Building Profile', leadId: 'building_profile', memberIds: ['building_profile'] },
  { id: 'property_tenure', label: 'Housing Tenure', leadId: 'housing_tenure', memberIds: ['housing_tenure'] },
  { id: 'property_type', label: 'Housing Type', leadId: 'housing_type', memberIds: ['housing_type'] },
  // Rents: each standalone
  { id: 'property_rent', label: 'Median Rent', leadId: 'median_rent', memberIds: ['median_rent'] },
  { id: 'property_yield', label: 'Gross Yield', leadId: 'gross_yield', memberIds: ['gross_yield'] },
  { id: 'property_afford', label: 'Affordability', leadId: 'affordability', memberIds: ['affordability'] },
  { id: 'property_invest', label: 'Investment Grade', leadId: 'investment_grade', memberIds: ['investment_grade'] },
  // Energy: already singleton
  { id: 'property_energy', label: 'Energy & EPC', leadId: 'epc_energy_score', memberIds: ['epc_energy_score'] },
];

const LIFESTYLE_GROUPS: DossierGroup[] = [
  // Transport: natural pair (stations + PTAL)
  { id: 'lifestyle_transport', label: 'Transport', leadId: 'stations_in_area', memberIds: ['stations_in_area', 'ptal_score'] },
  // Commuting: standalone
  { id: 'lifestyle_commuting', label: 'Commuting', leadId: 'commute_distance', memberIds: ['commute_distance'] },
  // Connectivity: natural pair (broadband + mobile)
  { id: 'lifestyle_connectivity', label: 'Connectivity', leadId: 'broadband', memberIds: ['broadband', 'mobile_coverage'] },
  // Walkability: standalone
  { id: 'lifestyle_walkability', label: 'Walkability', leadId: 'amenities_15min', memberIds: ['amenities_15min'] },
  // Food Safety: standalone
  { id: 'lifestyle_food_safety', label: 'Food Safety', leadId: 'food_hygiene', memberIds: ['food_hygiene'] },
  // Active Travel: each standalone (cycling ≠ EV chargers)
  { id: 'lifestyle_cycling', label: 'Cycling', leadId: 'cycling', memberIds: ['cycling'] },
  { id: 'lifestyle_ev', label: 'EV Chargers', leadId: 'ev_chargers', memberIds: ['ev_chargers'] },
];

const ENVIRONMENT_GROUPS: DossierGroup[] = [
  // Green Space: natural pair (green spaces + sports)
  { id: 'env_green_space', label: 'Green Space', leadId: 'green_spaces', memberIds: ['green_spaces', 'sports_recreation'] },
  // Crime: natural pair (rate + trend)
  { id: 'env_crime', label: 'Crime', leadId: 'crime_rate', memberIds: ['crime_rate', 'crime_trend'] },
  // Air Quality: natural pair (NO₂ + PM2.5)
  { id: 'env_air_quality', label: 'Air Quality', leadId: 'air_quality_no2', memberIds: ['air_quality_no2', 'air_quality_pm25'] },
  // Flood: standalone
  { id: 'env_flood', label: 'Flood Risk', leadId: 'flood_risk', memberIds: ['flood_risk'] },
  // Noise & Land: each standalone
  { id: 'env_noise', label: 'Noise', leadId: 'noise', memberIds: ['noise'] },
  { id: 'env_traffic', label: 'Traffic', leadId: 'traffic_volume', memberIds: ['traffic_volume'] },
  { id: 'env_land', label: 'Land Designations', leadId: 'land_designations', memberIds: ['land_designations'] },
  { id: 'env_brownfield', label: 'Brownfield Land', leadId: 'brownfield_sites', memberIds: ['brownfield_sites'] },
];

const COMMUNITY_GROUPS: DossierGroup[] = [
  // Schools: primary + secondary + SEN
  { id: 'comm_schools', label: 'Schools', leadId: 'primary_schools', memberIds: ['primary_schools', 'secondary_schools', 'sen2_ehcp'] },
  // Nurseries & Care Homes: standalone rows
  { id: 'comm_nurseries', label: 'Nurseries & Childcare', leadId: 'nurseries', memberIds: ['nurseries'] },
  { id: 'comm_care_homes', label: 'Care Homes (CQC)', leadId: 'care_homes', memberIds: ['care_homes'] },
  // Health: natural pair
  { id: 'comm_health', label: 'Health', leadId: 'nhs_facilities', memberIds: ['nhs_facilities', 'good_health'] },
  // Demographics: broken into standalones + small natural pairs
  { id: 'comm_median_age', label: 'Median Age', leadId: 'median_age', memberIds: ['median_age'] },
  { id: 'comm_pop_density', label: 'Population Density', leadId: 'population_density', memberIds: ['population_density'] },
  { id: 'comm_demographics_overview', label: 'Demographics Overview', leadId: 'demographics_overview', memberIds: ['demographics_overview'] },
  // Cultural: natural pair (ethnicity + born abroad)
  { id: 'comm_cultural', label: 'Cultural Mix', leadId: 'ethnicity', memberIds: ['ethnicity', 'born_abroad'] },
  { id: 'comm_religion', label: 'Religion', leadId: 'religion', memberIds: ['religion'] },
  { id: 'comm_education', label: 'Degree Educated', leadId: 'degree_educated', memberIds: ['degree_educated'] },
  // Economic: natural pair (economically active + earnings)
  { id: 'comm_economy', label: 'Economy', leadId: 'economically_active', memberIds: ['economically_active', 'median_earnings'] },
  // Households: each standalone
  { id: 'comm_hh_composition', label: 'Household Composition', leadId: 'household_composition', memberIds: ['household_composition'] },
  { id: 'comm_hh_size', label: 'Household Size', leadId: 'household_size', memberIds: ['household_size'] },
  { id: 'comm_no_car', label: 'No Car Households', leadId: 'no_car', memberIds: ['no_car'] },
  // Deprivation: IMD overall standalone, sub-domains grouped
  { id: 'comm_deprivation', label: 'Deprivation (IMD)', leadId: 'deprivation', memberIds: ['deprivation'] },
  { id: 'comm_deprivation_domains', label: 'IMD Sub-domains', leadId: 'deprivation_income', memberIds: ['deprivation_income', 'deprivation_employment', 'deprivation_education', 'deprivation_health', 'deprivation_crime', 'deprivation_barriers', 'deprivation_living_environment'] },
];

const GOVERNANCE_GROUPS: DossierGroup[] = [
  // Council: each standalone (they're quite different)
  { id: 'gov_council_tax', label: 'Council Tax', leadId: 'council_tax', memberIds: ['council_tax'] },
  { id: 'gov_local_authority', label: 'Local Authority', leadId: 'local_authority', memberIds: ['local_authority'] },
  { id: 'gov_party', label: 'Controlling Party', leadId: 'controlling_party', memberIds: ['controlling_party'] },
  { id: 'gov_finance', label: 'Financial Health', leadId: 'financial_health', memberIds: ['financial_health'] },
  // Utilities: natural triple (water + electricity + gas)
  { id: 'gov_utilities', label: 'Utilities', leadId: 'water_company', memberIds: ['water_company', 'electricity_dno', 'gas_gdn'] },
];

const PROPERTY_DETAIL_GROUPS: DossierGroup[] = [
  { id: 'prop_transactions', label: 'Transaction History', leadId: 'prop_transactions', memberIds: ['prop_transactions'] },
  { id: 'prop_epc', label: 'Energy Performance', leadId: 'prop_epc', memberIds: ['prop_epc'] },
  { id: 'prop_flood', label: 'Flood Risk', leadId: 'prop_flood', memberIds: ['prop_flood'] },
  { id: 'prop_noise', label: 'Noise Levels', leadId: 'prop_noise', memberIds: ['prop_noise'] },
  { id: 'prop_broadband', label: 'Broadband', leadId: 'prop_broadband', memberIds: ['prop_broadband'] },
  { id: 'prop_crime', label: 'Crime in Area', leadId: 'prop_crime', memberIds: ['prop_crime'] },
  { id: 'prop_parcel', label: 'Land Parcel', leadId: 'prop_parcel', memberIds: ['prop_parcel'] },
  { id: 'prop_llc', label: 'Local Land Charges', leadId: 'prop_llc', memberIds: ['prop_llc'] },
  { id: 'prop_listed_building', label: 'Listed Building', leadId: 'prop_listed_building', memberIds: ['prop_listed_building'] },
  { id: 'prop_radon', label: 'Radon Risk', leadId: 'prop_radon', memberIds: ['prop_radon'] },
  { id: 'prop_mp', label: 'Local MP', leadId: 'prop_mp', memberIds: ['prop_mp'] },
  { id: 'prop_geology', label: 'Ground Stability', leadId: 'prop_geology', memberIds: ['prop_geology'] },
];

const DOSSIER_GROUPS: Record<string, DossierGroup[]> = {
  'Property & Market': PROPERTY_GROUPS,
  'Lifestyle & Connectivity': LIFESTYLE_GROUPS,
  'Environment & Safety': ENVIRONMENT_GROUPS,
  'Community & Education': COMMUNITY_GROUPS,
  'Local Governance': GOVERNANCE_GROUPS,
  'Property Detail': PROPERTY_DETAIL_GROUPS,
};

/**
 * Groups a flat metric array into DossierGroup rows for the given tab.
 * Any metric not in a defined group becomes a singleton row (graceful fallback).
 */
export function groupDossierMetrics(metrics: Metric[], tabName: TabName | string): GroupedMetric[] {
  const groups = DOSSIER_GROUPS[tabName];
  if (!groups) return metrics.map(m => ({ group: { id: m.id, label: m.name, leadId: m.id, memberIds: [m.id] }, lead: m, subs: [] }));

  // Build lookup: metricId → Metric
  const byId = new Map<string, Metric>();
  for (const m of metrics) byId.set(m.id, m);

  // Track which metrics are claimed by a group
  const claimed = new Set<string>();

  const result: GroupedMetric[] = [];

  for (const group of groups) {
    const lead = byId.get(group.leadId);
    if (!lead) continue; // Lead metric not present in data — skip group

    const subs: Metric[] = [];
    for (const id of group.memberIds) {
      claimed.add(id);
      if (id === group.leadId) continue;
      const m = byId.get(id);
      if (m) subs.push(m);
    }

    result.push({ group, lead, subs });
  }

  // Fallback: any unclaimed metrics become singleton groups
  for (const m of metrics) {
    if (!claimed.has(m.id)) {
      result.push({ group: { id: m.id, label: m.name, leadId: m.id, memberIds: [m.id] }, lead: m, subs: [] });
    }
  }

  return result;
}
