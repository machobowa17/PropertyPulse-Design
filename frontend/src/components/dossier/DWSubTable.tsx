/**
 * DWSubTable — inline sub-metric table for expanded DossierGroupRow.
 * Pure inline styles matching the Dossier · Warm editorial palette.
 */
import type { Metric } from '../../types';
import { formatValue } from '../../utils/tabs';

const DW = {
  ink: '#0E0E10', muted: '#5C5C5C', rule: '#1A1A1C',
  red: '#A82424', amber: '#946B12', green: '#3F6B4F',
  paper: '#FCF8EE',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
};

function vsLabel(m: Metric): string {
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

function vsColor(m: Metric): string {
  const flag = m.comparison_flag;
  const dir = m.interpretation_direction;
  if (!flag || flag === 'equal_to_parent') return DW.muted;
  const isGood = (flag === 'lower_than_parent' && dir === 'lower_is_better')
              || (flag === 'higher_than_parent' && dir === 'higher_is_better');
  const isBad = (flag === 'lower_than_parent' && dir === 'higher_is_better')
             || (flag === 'higher_than_parent' && dir === 'lower_is_better');
  if (isGood) return DW.green;
  if (isBad) return DW.amber;
  return DW.muted;
}

interface Props {
  metrics: Metric[]; // all members (lead + subs)
  parentName: string;
}

export default function DWSubTable({ metrics, parentName }: Props) {
  if (metrics.length === 0) return null;

  const parentShort = parentName.split(' ')[0] || 'parent';

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', border: `1px solid ${DW.rule}`, marginBottom: 16 }}>
      <thead>
        <tr style={{ borderBottom: `1px solid ${DW.rule}`, background: DW.paper }}>
          <th style={{ ...hd, textAlign: 'left', paddingLeft: 12 }}>Metric</th>
          <th style={{ ...hd, textAlign: 'right' }}>Value</th>
          <th style={{ ...hd, textAlign: 'right', paddingRight: 12 }}>vs {parentShort}</th>
        </tr>
      </thead>
      <tbody>
        {metrics.map((m) => (
          <tr key={m.id} style={{ borderBottom: `1px solid ${DW.rule}` }}>
            <td style={{ ...cell, fontFamily: DW.serif, fontSize: 13, color: DW.ink, paddingLeft: 12 }}>{m.name}</td>
            <td style={{ ...cell, fontFamily: DW.mono, fontSize: 14, color: DW.ink, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {formatValue(m.local_value, m.unit)}
            </td>
            <td style={{ ...cell, fontFamily: DW.mono, fontSize: 13, color: vsColor(m), textAlign: 'right', paddingRight: 12, fontVariantNumeric: 'tabular-nums' }}>
              {vsLabel(m)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const hd: React.CSSProperties = {
  fontFamily: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
  fontSize: 10,
  color: '#5C5C5C',
  textTransform: 'uppercase',
  letterSpacing: '0.12em',
  padding: '8px 6px',
  fontWeight: 400,
};

const cell: React.CSSProperties = {
  padding: '8px 6px',
};
