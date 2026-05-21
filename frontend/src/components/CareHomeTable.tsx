import { Fragment, useState, useCallback, useMemo } from 'react';
import {
  ChevronRight, ChevronDown, MapPin,
  Phone, ExternalLink, Building,
} from 'lucide-react';

export interface CareHomeRow {
  cqc_location_id: string;
  name: string;
  address?: string | null;
  postcode?: string | null;
  phone?: string | null;
  website?: string | null;
  service_types?: string | null;
  specialisms?: string | null;
  provider_name?: string | null;
  la_name?: string | null;
  beds?: number | null;
  cqc_rating?: string | null;
  rating_safe?: string | null;
  rating_effective?: string | null;
  rating_caring?: string | null;
  rating_responsive?: string | null;
  rating_well_led?: string | null;
  last_inspection?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  distance_m?: number | null;
}

export interface CareHomeSummary {
  total?: number;
  outstanding?: number;
  good?: number;
  requires_improvement?: number;
  inadequate?: number;
  not_inspected?: number;
  avg_beds?: number | null;
}

interface Props {
  careHomes: CareHomeRow[];
  summary?: CareHomeSummary | null;
}

const CQC_STYLES: Record<string, { bg: string; text: string }> = {
  Outstanding:            { bg: 'bg-emerald-100', text: 'text-emerald-800' },
  Good:                   { bg: 'bg-blue-100',    text: 'text-blue-800' },
  'Requires Improvement': { bg: 'bg-amber-100',   text: 'text-amber-800' },
  Inadequate:             { bg: 'bg-red-100',      text: 'text-red-800' },
};

const TYPE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'nursing', label: 'With Nursing' },
  { key: 'residential', label: 'Residential' },
] as const;

const SORT_OPTIONS = [
  { key: 'distance', label: 'Distance' },
  { key: 'cqc', label: 'CQC Rating' },
  { key: 'beds', label: 'Beds' },
  { key: 'name', label: 'Name' },
] as const;

const CQC_RANK: Record<string, number> = {
  Outstanding: 1,
  Good: 2,
  'Requires Improvement': 3,
  Inadequate: 4,
};

function CqcBadge({ rating }: { rating: string | null | undefined }) {
  if (!rating) return <span className="text-xs text-ink-faint">Not rated</span>;
  const style = CQC_STYLES[rating];
  if (!style) return <span className="text-xs text-ink-faint">{rating}</span>;
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium ${style.bg} ${style.text}`}>
      {rating}
    </span>
  );
}

function isNursing(home: CareHomeRow): boolean {
  return (home.service_types ?? '').toLowerCase().includes('with nursing');
}

function CareHomeDetail({ home }: { home: CareHomeRow }) {
  const specialismsList = (home.specialisms ?? '').split('|').map(s => s.trim()).filter(Boolean);

  return (
    <div className="p-3 bg-surface-secondary/50 border-t border-border-base space-y-2">
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-ink-faint">Type</span>
          <p className="font-medium text-ink-base">
            {isNursing(home) ? 'Nursing Home' : 'Residential Home'}
          </p>
        </div>
        {home.cqc_rating && (
          <div>
            <span className="text-ink-faint">CQC Overall</span>
            <p><CqcBadge rating={home.cqc_rating} /></p>
          </div>
        )}
        {home.beds != null && (
          <div>
            <span className="text-ink-faint">Beds</span>
            <p className="font-medium text-ink-base">{home.beds}</p>
          </div>
        )}
        {home.last_inspection && (
          <div>
            <span className="text-ink-faint">Last Inspection</span>
            <p className="font-medium text-ink-base">
              {new Date(home.last_inspection).toLocaleDateString('en-GB', {
                day: 'numeric', month: 'short', year: 'numeric',
              })}
            </p>
          </div>
        )}
        {home.provider_name && (
          <div className="col-span-2">
            <span className="text-ink-faint">Provider</span>
            <p className="font-medium text-ink-base">{home.provider_name}</p>
          </div>
        )}
      </div>

      {/* CQC Sub-ratings */}
      {(home.rating_safe || home.rating_effective || home.rating_caring || home.rating_responsive || home.rating_well_led) && (
        <div className="pt-1 border-t border-border-base/50 space-y-1">
          <p className="text-xs text-ink-faint font-medium">CQC Sub-ratings</p>
          <div className="grid grid-cols-2 gap-1 text-xs">
            {home.rating_safe && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Safe</span>
                <CqcBadge rating={home.rating_safe} />
              </div>
            )}
            {home.rating_effective && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Effective</span>
                <CqcBadge rating={home.rating_effective} />
              </div>
            )}
            {home.rating_caring && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Caring</span>
                <CqcBadge rating={home.rating_caring} />
              </div>
            )}
            {home.rating_responsive && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Responsive</span>
                <CqcBadge rating={home.rating_responsive} />
              </div>
            )}
            {home.rating_well_led && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Well-led</span>
                <CqcBadge rating={home.rating_well_led} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Specialisms */}
      {specialismsList.length > 0 && (
        <div className="pt-1 border-t border-border-base/50">
          <p className="text-xs text-ink-faint font-medium mb-1">Specialisms</p>
          <div className="flex flex-wrap gap-1">
            {specialismsList.map((s, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded bg-surface-secondary text-xs text-ink-muted">
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Contact & location */}
      <div className="flex flex-wrap gap-2 pt-1 border-t border-border-base/50">
        {home.postcode && (
          <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
            <MapPin className="w-3 h-3" /> {home.postcode}
          </span>
        )}
        {home.phone && (
          <a href={`tel:${home.phone}`} className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-brand-primary">
            <Phone className="w-3 h-3" /> {home.phone}
          </a>
        )}
        {home.website && (
          <a
            href={home.website.startsWith('http') ? home.website : `https://${home.website}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-brand-primary"
          >
            <ExternalLink className="w-3 h-3" /> Website
          </a>
        )}
      </div>
    </div>
  );
}

export default function CareHomeTable({ careHomes, summary }: Props) {
  const [selectedType, setSelectedType] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('distance');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let result = careHomes;
    if (selectedType === 'nursing') {
      result = result.filter(h => isNursing(h));
    } else if (selectedType === 'residential') {
      result = result.filter(h => !isNursing(h));
    }
    return [...result].sort((a, b) => {
      switch (sortBy) {
        case 'distance':
          return (a.distance_m ?? 99999) - (b.distance_m ?? 99999);
        case 'cqc': {
          const ra = CQC_RANK[a.cqc_rating ?? ''] ?? 9;
          const rb = CQC_RANK[b.cqc_rating ?? ''] ?? 9;
          return ra - rb;
        }
        case 'beds':
          return (b.beds ?? 0) - (a.beds ?? 0);
        case 'name':
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });
  }, [careHomes, selectedType, sortBy]);

  const typeCounts = useMemo(() => {
    let nursing = 0;
    let residential = 0;
    for (const h of careHomes) {
      if (isNursing(h)) nursing++;
      else residential++;
    }
    return { all: careHomes.length, nursing, residential };
  }, [careHomes]);

  const toggleExpand = useCallback((id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  }, []);

  if (!careHomes.length) {
    return (
      <div className="text-center py-6 text-sm text-ink-faint">
        No care homes found in this area
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Summary Bar */}
      {summary && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="font-medium text-ink-base">{summary.total} care homes</span>
          {(summary.outstanding ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
              {summary.outstanding} Outstanding
            </span>
          )}
          {(summary.good ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
              {summary.good} Good
            </span>
          )}
          {(summary.requires_improvement ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
              {summary.requires_improvement} RI
            </span>
          )}
          {(summary.inadequate ?? 0) > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800">
              {summary.inadequate} Inadequate
            </span>
          )}
          {summary.avg_beds != null && (
            <span className="text-ink-muted">avg {summary.avg_beds} beds</span>
          )}
        </div>
      )}

      {/* Type Filter Pills */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {TYPE_FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setSelectedType(f.key)}
            className={`shrink-0 px-2 py-1 rounded-full text-xs font-medium transition-colors ${
              selectedType === f.key
                ? 'bg-brand-primary text-white'
                : 'bg-surface-secondary text-ink-muted hover:bg-surface-tertiary'
            }`}
          >
            {f.label}
            {typeCounts[f.key as keyof typeof typeCounts] ? ` (${typeCounts[f.key as keyof typeof typeCounts]})` : ''}
          </button>
        ))}
      </div>

      {/* Sort */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-ink-faint">Sort:</span>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className="text-xs bg-surface-secondary border border-border-base rounded px-1.5 py-0.5"
        >
          {SORT_OPTIONS.map(o => (
            <option key={o.key} value={o.key}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Care Home List */}
      <div className="max-h-[400px] overflow-y-auto space-y-0.5">
        {filtered.map((home, idx) => {
          const isExpanded = expandedId === home.cqc_location_id;
          const nursing = isNursing(home);

          return (
            <Fragment key={home.cqc_location_id}>
              <button
                onClick={() => toggleExpand(home.cqc_location_id)}
                className={`w-full text-left px-2 py-1.5 rounded transition-colors ${
                  isExpanded ? 'bg-surface-secondary' : 'hover:bg-surface-secondary/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  {/* Rank */}
                  <span className="text-xs text-ink-faint w-5 text-right shrink-0">
                    {idx + 1}
                  </span>

                  {/* Icon */}
                  <span className="shrink-0">
                    <Building className={`w-3.5 h-3.5 ${nursing ? 'text-teal-600' : 'text-slate-500'}`} />
                  </span>

                  {/* Name + type */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-ink-base truncate">
                      {home.name}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <span>{nursing ? 'Nursing' : 'Residential'}</span>
                      {home.beds != null && (
                        <span className="text-ink-faint">{home.beds} beds</span>
                      )}
                    </div>
                  </div>

                  {/* CQC Badge */}
                  <div className="shrink-0">
                    <CqcBadge rating={home.cqc_rating} />
                  </div>

                  {/* Distance */}
                  {home.distance_m != null && (
                    <span className="shrink-0 text-xs text-ink-faint w-12 text-right">
                      {home.distance_m < 1000
                        ? `${home.distance_m}m`
                        : `${(home.distance_m / 1000).toFixed(1)}km`}
                    </span>
                  )}

                  {/* Expand chevron */}
                  <span className="shrink-0 text-ink-faint">
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              </button>

              {isExpanded && <CareHomeDetail home={home} />}
            </Fragment>
          );
        })}
      </div>

      {/* Footer */}
      <div className="text-xs text-ink-faint pt-1 border-t border-border-base">
        Showing {filtered.length} of {careHomes.length} care homes
      </div>
    </div>
  );
}
