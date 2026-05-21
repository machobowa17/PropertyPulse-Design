/**
 * Dossier · Warm chart palette.
 *
 * Used by chart components when rendered inside the `.dossier-warm` scope.
 * The isDossier() helper checks for the ancestor class at call time.
 */

/** Core DW palette */
export const DW = {
  bg: '#F7F1E8',
  paper: '#FCF8EE',
  ink: '#0E0E10',
  rule: '#1A1A1C',
  muted: '#5C5C5C',
  red: '#A82424',
  amber: '#946B12',
  green: '#3F6B4F',
  slate: '#3F5A75',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
} as const;

/** Donut/pie chart colours — ONLY use for segments needing differentiation */
export const DW_DONUT = [DW.red, DW.slate, DW.green, DW.amber, DW.muted] as const;

/** Multi-line chart colours — for HPI, price-by-type, or any multi-series line chart */
export const DW_LINES = [DW.red, DW.slate, DW.green, DW.amber] as const;

/** Property type colours — warm earth tones */
export const DW_PROPERTY_TYPES: Record<string, string> = {
  'Detached': DW.red,
  'Semi-det.': DW.slate,
  'Semi-Detached': DW.slate,
  'Terraced': DW.amber,
  'Flat': DW.muted,
};

/** Choropleth ramp — warm sand-to-burgundy */
export const DW_CHOROPLETH = ['#F0EAD8', '#E8C8B0', '#D88A6A', '#B14A3A', '#7A2A20'] as const;

/** Chart grid/axis colours */
export const DW_GRID = {
  stroke: 'rgba(26,26,28,0.15)',
  strokeDash: '2 4',
  tick: DW.muted,
  tooltip: {
    bg: DW.paper,
    border: `1px solid ${DW.rule}`,
    text: DW.ink,
  },
} as const;

/** Heating fuel colours (BuildingProfileChart) */
export const DW_FUEL = {
  gas: DW.red,
  electric: DW.slate,
  oil: DW.amber,
  district: DW.green,
  other: DW.muted,
} as const;

/** Construction age ramp — warm progression */
export const DW_AGE = {
  pre1900: '#7A2A20',
  '1900_1929': '#8C3A2A',
  '1930_1949': '#A04830',
  '1950_1966': DW.red,
  '1967_1982': DW.amber,
  '1983_2002': '#6B4E3D',
  post2002: DW.slate,
} as const;

/** Fabric condition colours */
export const DW_FABRIC = {
  windows: DW.red,
  walls: DW.slate,
  roof: DW.amber,
} as const;

/** Property form colours */
export const DW_FORM = {
  detached: DW.red,
  semi: DW.slate,
  terraced: DW.amber,
} as const;

/** PTAL band colours — warm ramp from muted to green */
export const DW_PTAL = {
  '0': '#D4CFC4',
  '1a': '#C4A882',
  '1b': DW.amber,
  '2': '#B08040',
  '3': '#8B6B3D',
  '4': DW.slate,
  '5': DW.green,
  '6a': '#2D5A3E',
  '6b': '#1A3C2A',
} as const;

/** IMD deprivation decile colours — warm red (deprived) to green (affluent) */
export const DW_IMD: Record<number, { colour: string; bg: string; label: string }> = {
  1: { colour: '#7A2A20', bg: 'rgba(122,42,32,0.08)', label: 'Very high deprivation' },
  2: { colour: DW.red, bg: 'rgba(168,36,36,0.08)', label: 'High deprivation' },
  3: { colour: '#B04A30', bg: 'rgba(176,74,48,0.08)', label: 'High deprivation' },
  4: { colour: DW.amber, bg: 'rgba(148,107,18,0.08)', label: 'Above average deprivation' },
  5: { colour: '#8B6B3D', bg: 'rgba(139,107,61,0.08)', label: 'Slightly above average' },
  6: { colour: DW.slate, bg: 'rgba(63,90,117,0.08)', label: 'Slightly below average' },
  7: { colour: '#4A7060', bg: 'rgba(74,112,96,0.08)', label: 'Below average deprivation' },
  8: { colour: DW.green, bg: 'rgba(63,107,79,0.08)', label: 'Low deprivation' },
  9: { colour: '#2D5A3E', bg: 'rgba(45,90,62,0.08)', label: 'Low deprivation' },
  10: { colour: '#1A3C2A', bg: 'rgba(26,60,42,0.08)', label: 'Very low deprivation' },
};

/** EPC band colours — kept as external standard (unchanged) */
export const DW_EPC = {
  A: '#008054', B: '#19b459', C: '#8dce46',
  D: '#ffd500', E: '#fcaa65', F: '#ef8023', G: '#e9153b',
} as const;

/** Chart band colours for grouped EPC (A-B, C, D, E-G) — warmer than standard */
export const DW_EPC_GROUPS = {
  ab: DW.green,
  c: DW.slate,
  d: DW.amber,
  eg: DW.red,
} as const;

/** Map POI colours */
export const DW_POI = {
  school: DW.red,
  station: DW.slate,
  ev_charger: DW.green,
  amenity: DW.amber,
  park: DW.green,
  sports_recreation: '#6B4E3D',
  nhs_facility: '#7A2A20',
  sold_price: DW.slate,
} as const;

/**
 * Check if the current rendering context is inside the dossier.
 * Uses a simple DOM check for the `.dossier-warm` ancestor class.
 */
export function isDossierMode(): boolean {
  return typeof document !== 'undefined' && document.querySelector('.dossier-warm') !== null;
}
