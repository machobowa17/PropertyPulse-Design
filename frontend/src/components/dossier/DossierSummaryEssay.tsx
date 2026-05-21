import type { Metric, TabName } from '../../types';
import { formatValue } from '../../utils/tabs';
import Sparkline from '../Sparkline';

const DW = {
  bg: '#F7F1E8', paper: '#FCF8EE', ink: '#0E0E10', muted: '#5C5C5C',
  rule: '#1A1A1C', red: '#A82424',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
};

// Headline figures for the left margin
const FIGURE_IDS: { id: string; label: string }[] = [
  { id: 'median_sold_price', label: 'Median sold' },
  { id: 'amenities_walkable', label: 'Walkability' },
  { id: 'crime_rate', label: 'Crime rate' },
  { id: 'no2_annual_mean', label: 'NO₂ annual' },
  { id: 'epc_rating_distribution', label: 'EPC median' },
  { id: 'broadband_speed', label: 'Broadband' },
];

const TAB_TEASERS: { id: TabName; label: string; teaser: string }[] = [
  { id: 'Property & Market', label: 'Property', teaser: 'Prices, transactions, EPC ratings, rental yields.' },
  { id: 'Lifestyle & Connectivity', label: 'Lifestyle', teaser: 'Walkability, broadband, transport, amenities.' },
  { id: 'Environment & Safety', label: 'Environment', teaser: 'Air quality, flood risk, green cover, noise.' },
  { id: 'Community & Education', label: 'Community', teaser: 'Schools, demographics, deprivation, health.' },
  { id: 'Local Governance', label: 'Governance', teaser: 'Council tax, planning, recycling, services.' },
];

interface Props {
  metrics: Metric[];
  areaName: string;
  parentName: string;
  onTabChange: (tab: TabName) => void;
  wikiExtract?: string | null;
}

export default function DossierSummaryEssay({ metrics, areaName, parentName, onTabChange, wikiExtract }: Props) {
  // Extract headline figures from metrics
  const figureMetrics = FIGURE_IDS.map(({ id, label }) => {
    const m = metrics.find(mt => mt.id === id);
    if (!m) return { label, value: '—', sub: '' };
    const val = formatValue(m.local_value, m.unit);
    const c = m.comparison;
    let sub = '';
    if (c?.status === 'comparable' && c.difference_pct != null) {
      const sign = c.difference_pct > 0 ? '↑' : c.difference_pct < 0 ? '↓' : '=';
      sub = `${sign} ${Math.abs(c.difference_pct).toFixed(0)}% vs ${parentName.split(' ')[0] || 'parent'}`;
    }
    return { label, value: val, sub };
  });

  // Get price trend sparkline
  const priceMetric = metrics.find(m => m.id === 'median_sold_price');
  const priceSeries = priceMetric?.trend?.series;
  const sparkData = Array.isArray(priceSeries) ? (priceSeries as number[]).filter(v => typeof v === 'number') : null;

  // Get first initial for drop cap
  const initial = (wikiExtract || areaName)?.[0]?.toUpperCase() || 'T';
  const restOfFirst = wikiExtract
    ? wikiExtract.slice(1)
    : `${areaName.slice(1)} is an area we cover with 84 metrics across six themes. Browse the tabs below for the full data.`;

  return (
    <div className="lg:grid lg:grid-cols-[170px_1fr] lg:gap-7" style={{ padding: '24px 26px 30px' }}>
      {/* LEFT MARGIN: figures */}
      <div>
        <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 10 }}>The figures</div>
        {figureMetrics.map(({ label, value, sub }) => (
          <div key={label} style={{ borderTop: `1px solid ${DW.rule}`, padding: '10px 0' }}>
            <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{label}</div>
            <div style={{ fontFamily: DW.serif, fontSize: 24, fontWeight: 500, lineHeight: 1.05, marginTop: 4, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em' }}>{value}</div>
            {sub && <div style={{ fontFamily: DW.serif, fontSize: 11, color: DW.muted, marginTop: 2 }}>{sub}</div>}
          </div>
        ))}
        {sparkData && sparkData.length >= 2 && (
          <div style={{ borderTop: `1px solid ${DW.rule}`, paddingTop: 10, marginTop: 4 }}>
            <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Trend, 12 mo</div>
            <div style={{ marginTop: 6 }}>
              <Sparkline data={sparkData.map((v, i) => ({ year: i, value: v }))} width={150} height={48} color={DW.red} />
            </div>
          </div>
        )}
      </div>

      {/* NARRATIVE */}
      <div>
        <div style={{ fontFamily: DW.serif, fontSize: 15, lineHeight: 1.65, color: DW.ink }} className="lg:columns-2 lg:gap-7" >
          <p style={{ margin: 0 }}>
            <span style={{ fontFamily: DW.serif, fontSize: 64, float: 'left', lineHeight: 0.82, marginRight: 10, marginTop: 6, color: DW.red, fontWeight: 500 }}>{initial}</span>
            {restOfFirst}
          </p>
        </div>

        {/* Tab teasers */}
        <div style={{ marginTop: 28, paddingTop: 18, borderTop: `3px double ${DW.rule}` }}>
          <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 12 }}>READ ON · BY APPENDIX</div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
            {TAB_TEASERS.map(t => (
              <button
                key={t.id}
                onClick={() => onTabChange(t.id)}
                style={{
                  padding: '12px 14px', textAlign: 'left',
                  background: DW.paper, border: `1px solid ${DW.rule}`,
                  cursor: 'pointer', fontFamily: DW.serif,
                  display: 'flex', flexDirection: 'column', minHeight: 100,
                }}
              >
                <div style={{ fontFamily: DW.serif, fontSize: 12, color: DW.ink, lineHeight: 1.45 }}>{t.teaser}</div>
                <div style={{ marginTop: 'auto', paddingTop: 12, fontFamily: DW.mono, fontSize: 11, color: DW.red, letterSpacing: '0.1em', textTransform: 'uppercase' }}>→ {t.label}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
