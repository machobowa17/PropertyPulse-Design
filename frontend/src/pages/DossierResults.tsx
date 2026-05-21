import { useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ResultsProvider, useResults, ALL_TABS } from '../context/ResultsContext';
import MapView from '../components/MapView';
import MapLayerControl from '../components/MapLayerControl';
import { ResolvingSkeleton } from '../components/SkeletonCard';
import DossierGroupRow from '../components/dossier/DossierGroupRow';
import DossierSummaryEssay from '../components/dossier/DossierSummaryEssay';

import { groupDossierMetrics } from '../utils/dossierGroups';
import type { TabName } from '../types';

const DW = {
  bg: '#F7F1E8', paper: '#FCF8EE', ink: '#0E0E10', muted: '#5C5C5C',
  rule: '#1A1A1C', red: '#A82424',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
};

// Dossier tab labels (editorial names)
const TAB_LABELS: Record<TabName, string> = {
  'Overview': 'Front page',
  'Property & Market': 'Property',
  'Lifestyle & Connectivity': 'Lifestyle',
  'Environment & Safety': 'Environment',
  'Community & Education': 'Community',
  'Local Governance': 'Governance',
  'Property Detail': 'Property',
};

// Per-tab headline templates
function getHeadline(tab: TabName, areaName: string): { kicker: string; h: React.ReactNode; summary: string } {
  const name = areaName || 'this area';
  const map: Record<TabName, { kicker: string; emphasis: string; summary: string }> = {
    'Overview': { kicker: `Front page · headline metrics`, emphasis: 'weighed', summary: `A summary of ${name} across all themes. Key figures, narrative, and links to each appendix.` },
    'Property & Market': { kicker: 'Property & market', emphasis: 'in rows', summary: `The property market in ${name} — prices, transactions, tenure, EPC ratings, and rental yields.` },
    'Lifestyle & Connectivity': { kicker: 'Lifestyle & connectivity', emphasis: 'at a glance', summary: `How ${name} connects — walkability, broadband, transport, amenities, and noise.` },
    'Environment & Safety': { kicker: 'Environment & safety', emphasis: 'weighed', summary: `Air quality, flood risk, green cover, and crime in ${name}.` },
    'Community & Education': { kicker: 'Community & education', emphasis: 'read closely', summary: `Schools, demographics, deprivation, and health services in ${name}.` },
    'Local Governance': { kicker: 'Governance', emphasis: 'kept honest', summary: `Council tax, planning, recycling, and local authority performance in ${name}.` },
    'Property Detail': { kicker: 'Property detail', emphasis: 'inspected', summary: `Property-specific data — transactions, EPC, flood risk, noise, broadband, and planning.` },
  };
  const t = map[tab];
  return {
    kicker: t.kicker,
    h: <>{name}, <em style={{ color: DW.red }}>{t.emphasis}</em>.</>,
    summary: t.summary,
  };
}

function DossierInner() {
  const {
    q, resolving, resolveError, resolved, codes, sessionKey,
    activeTab, setActiveTab, persona,
    tabData, tabLoading, allMetrics,
    areaName, parentName,
    comparable, wikiSummary,
    priceByType, priceHistory,
    selectedProperty, selectProperty, clearProperty,
    propertyData, propertyLoading,
  } = useResults();

  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Property Detail is a first-class tab — derive panel state from activeTab
  const needsDisambiguation = resolved?.type === 'address' && !selectedProperty
    && (resolved as any)?.alternatives && (resolved as any).alternatives.length > 0;
  const propertyPanelActive = activeTab === 'Property Detail';

  const toggleMetric = useCallback((id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  }, []);

  // Reset expanded when tab changes
  const handleTabChange = useCallback((tab: TabName) => {
    setExpandedId(null);
    setActiveTab(tab);
  }, [setActiveTab]);

  const handlePropertyTabClick = useCallback(() => {
    setActiveTab('Property Detail');
  }, [setActiveTab]);

  const metrics = tabData?.metrics || [];
  const groups = useMemo(() => groupDossierMetrics(metrics, activeTab), [metrics, activeTab]);
  const heads = getHeadline(activeTab, areaName);

  // Property detail metrics — same pipeline as area tabs
  const propMetrics = propertyData?.metrics || [];
  const propGroups = useMemo(
    () => groupDossierMetrics(propMetrics, 'Property Detail'),
    [propMetrics],
  );

  // Disambiguation: multiple flats at same address
  const alternatives = resolved?.alternatives;
  const primaryProperty = resolved?.property;
  const needsPropertyDisambiguation = needsDisambiguation && primaryProperty && alternatives && alternatives.length > 0;

  // Build address display for property header
  const propertyAddress = useMemo(() => {
    if (!selectedProperty) return '';
    const parts: string[] = [];
    if (selectedProperty.saon) parts.push(selectedProperty.saon);
    if (selectedProperty.paon) parts.push(selectedProperty.paon);
    if (selectedProperty.street) parts.push(selectedProperty.street);
    if (selectedProperty.postcode) parts.push(selectedProperty.postcode);
    return selectedProperty.addressDisplay || parts.join(', ');
  }, [selectedProperty]);

  // Comparable areas from context
  const comparableAreas = comparable?.comparable || [];

  return (
    <div className="dossier-warm" style={{ background: DW.bg, color: DW.ink, fontFamily: DW.serif, minHeight: '100dvh', padding: '18px 28px' }}>
      {/* Top mast */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
          <Link to="/" style={{ fontFamily: DW.serif, fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em', textDecoration: 'none', color: DW.ink }}>The PropertyPulse</Link>
          <span className="hidden sm:inline" style={{ fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted }}>An area despatch</span>
        </div>
        <div className="hidden sm:flex" style={{ gap: 12, alignItems: 'center', fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          <span>{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
      </div>

      {/* Resolve status */}
      {resolving && <ResolvingSkeleton />}
      {resolveError && (
        <div style={{ maxWidth: 600, margin: '60px auto', padding: 24, background: DW.paper, border: `2px solid ${DW.ink}`, textAlign: 'center' }}>
          <p style={{ fontFamily: DW.serif, fontSize: 18 }}>Could not resolve "{q}".</p>
          <p style={{ fontFamily: DW.serif, fontSize: 14, color: DW.muted, fontStyle: 'italic' }}>Try a valid UK postcode or place name.</p>
        </div>
      )}

      {codes && sessionKey && (
        <div style={{ background: DW.paper, border: `2px solid ${DW.ink}` }}>
          {/* Headline */}
          <div style={{ padding: '24px 28px 18px', borderBottom: `1px solid ${DW.rule}`, minHeight: 200 }}>
            <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 10 }}>
              —— {heads.kicker} ——
            </div>
            <h1 style={{ fontFamily: DW.serif, fontSize: 'clamp(34px, 5vw, 56px)', fontWeight: 400, margin: 0, letterSpacing: '-0.025em', lineHeight: 0.98 }}>
              {heads.h}
            </h1>
            <div style={{ marginTop: 14, fontFamily: DW.serif, fontSize: 15, fontStyle: 'italic', color: DW.muted, maxWidth: '72ch', lineHeight: 1.55 }}>
              {heads.summary}
            </div>
          </div>

          {/* Compare strip */}
          {comparableAreas.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 16px', borderBottom: `2px solid ${DW.ink}`, fontFamily: DW.mono, fontSize: 11, flexWrap: 'wrap' }}>
              <span style={{ color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.12em' }}>COMPARE ·</span>
              {comparableAreas.slice(0, 6).map((c) => (
                <span key={c.lad_name} style={{ display: 'flex', alignItems: 'baseline', gap: 6, borderBottom: `1px dotted ${DW.muted}`, paddingBottom: 1 }}>
                  <span style={{ fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.ink }}>{c.lad_name}</span>
                  <span style={{ color: DW.muted, fontSize: 10 }}>{Math.round(c.similarity_pct)}%</span>
                </span>
              ))}
            </div>
          )}

          {/* Tab bar */}
          <div style={{ display: 'flex', borderTop: `1px solid ${DW.rule}`, borderBottom: `1px solid ${DW.rule}` }} className="overflow-x-auto scrollbar-none">
            {ALL_TABS.map(tab => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => handleTabChange(tab)}
                  style={{
                    flex: 1, padding: '12px 8px', minWidth: 'max-content',
                    fontFamily: DW.serif, fontSize: 15,
                    fontStyle: isActive ? 'italic' : 'normal',
                    fontWeight: isActive ? 500 : 400,
                    background: isActive ? DW.ink : 'transparent',
                    color: isActive ? DW.paper : DW.ink,
                    border: 'none', borderRight: `1px solid ${DW.rule}`,
                    cursor: 'pointer', textAlign: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {TAB_LABELS[tab]}
                </button>
              );
            })}
            {(selectedProperty || needsDisambiguation) && (
              <button
                onClick={handlePropertyTabClick}
                style={{
                  padding: '12px 16px', minWidth: 'max-content',
                  fontFamily: DW.serif, fontSize: 15,
                  fontStyle: propertyPanelActive ? 'italic' : 'normal',
                  fontWeight: propertyPanelActive ? 500 : 400,
                  background: propertyPanelActive ? DW.red : 'transparent',
                  color: propertyPanelActive ? DW.paper : DW.red,
                  border: 'none',
                  cursor: 'pointer', textAlign: 'center',
                  whiteSpace: 'nowrap',
                }}
              >
                ⌖ Property
              </button>
            )}
          </div>

          {/* Body: metrics + map — CSS grid with clean vertical separation */}
          <div className="hidden lg:grid" style={{ gridTemplateColumns: '1.6fr 1fr', minHeight: 880 }}>
            {/* Left — metrics, essay, or property */}
            <div style={{ minWidth: 0, borderRight: `1px solid ${DW.rule}` }}>
              {propertyPanelActive ? (
                <PropertyMetricsPanel
                  needsDisambiguation={!!needsPropertyDisambiguation}
                  primaryProperty={primaryProperty}
                  alternatives={alternatives}
                  selectProperty={selectProperty}
                  selectedProperty={selectedProperty}
                  clearProperty={clearProperty}
                  propertyLoading={propertyLoading}
                  propertyAddress={propertyAddress}
                  propGroups={propGroups}
                  expandedId={expandedId}
                  toggleMetric={toggleMetric}
                  persona={persona}
                  parentName={parentName}
                  sessionKey={sessionKey}
                  areaName={areaName}
                />
              ) : tabLoading ? (
                <div style={{ padding: 40, textAlign: 'center', fontFamily: DW.mono, fontSize: 11, color: DW.muted }}>Loading…</div>
              ) : activeTab === 'Overview' ? (
                <DossierSummaryEssay
                  metrics={allMetrics}
                  areaName={areaName}
                  parentName={parentName}
                  onTabChange={handleTabChange}
                  wikiExtract={wikiSummary?.summary?.extract}
                />
              ) : (
                <>
                  {/* Column header */}
                  <div style={{
                    display: 'grid', gridTemplateColumns: '36px 1.8fr 1fr 0.8fr 1fr 28px',
                    padding: '10px 14px', gap: 14,
                    fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.12em',
                    borderBottom: `2px solid ${DW.rule}`, background: DW.paper,
                  }}>
                    <span>№</span><span>Metric</span><span>Value</span><span>vs {parentName || 'parent'}</span><span>Takeaway</span>
                    <span style={{ textAlign: 'center' }}>±</span>
                  </div>
                  {groups.map((g, i) => (
                    <DossierGroupRow
                      key={g.group.id}
                      idx={i + 1}
                      group={g.group}
                      lead={g.lead}
                      subs={g.subs}
                      expanded={expandedId === g.group.id}
                      onToggle={() => toggleMetric(g.group.id)}
                      persona={persona}
                      parentName={parentName}
                      sessionKey={sessionKey}
                      priceByTypeData={priceByType ?? undefined}
                      priceHistoryData={priceHistory ?? undefined}
                      areaName={areaName}
                    />
                  ))}
                </>
              )}
            </div>

            {/* Right — map with DW styling */}
            <div style={{ padding: 16, background: DW.paper, display: 'flex', flexDirection: 'column' }}>
              <div style={{ position: 'sticky', top: 16, height: 'calc(75vh - 24px)' }}>
                <DossierMapWrapper />
              </div>
            </div>
          </div>

          {/* Mobile: stacked (metrics then map) */}
          <div className="lg:hidden">
            <div>
              {propertyPanelActive ? (
                <PropertyMetricsPanel
                  needsDisambiguation={!!needsPropertyDisambiguation}
                  primaryProperty={primaryProperty}
                  alternatives={alternatives}
                  selectProperty={selectProperty}
                  selectedProperty={selectedProperty}
                  clearProperty={clearProperty}
                  propertyLoading={propertyLoading}
                  propertyAddress={propertyAddress}
                  propGroups={propGroups}
                  expandedId={expandedId}
                  toggleMetric={toggleMetric}
                  persona={persona}
                  parentName={parentName}
                  sessionKey={sessionKey}
                  areaName={areaName}
                />
              ) : tabLoading ? (
                <div style={{ padding: 40, textAlign: 'center', fontFamily: DW.mono, fontSize: 11, color: DW.muted }}>Loading…</div>
              ) : activeTab === 'Overview' ? (
                <DossierSummaryEssay
                  metrics={allMetrics}
                  areaName={areaName}
                  parentName={parentName}
                  onTabChange={handleTabChange}
                  wikiExtract={wikiSummary?.summary?.extract}
                />
              ) : (
                <>
                  {groups.map((g, i) => (
                    <DossierGroupRow
                      key={g.group.id}
                      idx={i + 1}
                      group={g.group}
                      lead={g.lead}
                      subs={g.subs}
                      expanded={expandedId === g.group.id}
                      onToggle={() => toggleMetric(g.group.id)}
                      persona={persona}
                      parentName={parentName}
                      sessionKey={sessionKey}
                      priceByTypeData={priceByType ?? undefined}
                      priceHistoryData={priceHistory ?? undefined}
                      areaName={areaName}
                    />
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Footer */}
          <div style={{ padding: '12px 28px', borderTop: `1px solid ${DW.rule}`, fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.1em', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span>Sources · ONS · HM Land Registry · DfE · Defra · Police.uk · NHS Digital</span>
            <span>Last refreshed {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Property metrics — same DossierGroupRow pipeline as all other tabs */
function PropertyMetricsPanel({ needsDisambiguation, primaryProperty, alternatives, selectProperty, selectedProperty, clearProperty, propertyLoading, propertyAddress, propGroups, expandedId, toggleMetric, persona, parentName, sessionKey, areaName }: {
  needsDisambiguation: boolean;
  primaryProperty: any;
  alternatives: any;
  selectProperty: (p: any) => void;
  selectedProperty: any;
  clearProperty: () => void;
  propertyLoading: boolean;
  propertyAddress: string;
  propGroups: import('../utils/dossierGroups').GroupedMetric[];
  expandedId: string | null;
  toggleMetric: (id: string) => void;
  persona: import('../types').PersonaId;
  parentName: string;
  sessionKey: string | undefined;
  areaName: string;
}) {
  // Disambiguation: multiple units at same address
  if (needsDisambiguation && primaryProperty) {
    const allOptions = [
      { ...primaryProperty, saon: primaryProperty.saon ?? null },
      ...(alternatives || []),
    ];
    return (
      <div>
        <div style={{
          fontFamily: DW.mono, fontSize: 10, color: DW.muted, textTransform: 'uppercase',
          letterSpacing: '0.14em', padding: '10px 14px', borderBottom: `1px solid ${DW.rule}`,
          background: DW.paper,
        }}>
          Select address
        </div>
        <div style={{ padding: '12px 14px', borderBottom: `1px solid ${DW.rule}` }}>
          <h2 style={{ fontFamily: DW.serif, fontSize: 20, fontWeight: 400, color: DW.ink, margin: '0 0 4px', letterSpacing: '-0.02em' }}>
            Multiple units at {primaryProperty.paon} {primaryProperty.street?.replace(/\b\w/g, (c: string) => c.toUpperCase())}
          </h2>
          <p style={{ fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted, margin: 0 }}>Select which property to inspect.</p>
        </div>
        {allOptions.map((opt: any, i: number) => {
          const label = [opt.saon, opt.paon, opt.street?.replace(/\b\w/g, (c: string) => c.toUpperCase()), opt.postcode].filter(Boolean).join(', ');
          return (
            <button
              key={i}
              onClick={() => selectProperty({
                lat: opt.lat, lon: opt.lon, postcode: opt.postcode,
                paon: opt.paon, saon: opt.saon ?? null, street: opt.street,
                uprn: null, addressDisplay: label,
              })}
              style={{
                display: 'block', width: '100%', textAlign: 'left',
                padding: '10px 14px', background: 'transparent',
                border: 'none', borderBottom: `1px solid ${DW.rule}`, cursor: 'pointer',
                fontFamily: DW.serif, fontSize: 14, color: DW.ink,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    );
  }

  if (!selectedProperty) return null;

  if (propertyLoading || propGroups.length === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center', fontFamily: DW.mono, fontSize: 11, color: DW.muted }}>
        Loading property…
      </div>
    );
  }

  return (
    <div>
      {/* Property address header */}
      <div style={{ padding: '12px 14px', borderBottom: `1px solid ${DW.rule}`, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontFamily: DW.mono, fontSize: 10, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 4 }}>
            Property report
          </div>
          <div style={{ fontFamily: DW.serif, fontSize: 18, fontWeight: 400, color: DW.ink, letterSpacing: '-0.02em' }}>
            {propertyAddress}
          </div>
        </div>
        <button
          onClick={clearProperty}
          style={{
            background: 'transparent', border: `1px solid ${DW.rule}`, cursor: 'pointer',
            padding: '2px 8px', fontFamily: DW.mono, fontSize: 12, color: DW.muted, flexShrink: 0,
          }}
          title="Back to area view"
        >
          ×
        </button>
      </div>

      {/* Column header — same as every other tab */}
      <div style={{
        display: 'grid', gridTemplateColumns: '36px 1.8fr 1fr 0.8fr 1fr 28px',
        padding: '10px 14px', gap: 14,
        fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.12em',
        borderBottom: `2px solid ${DW.rule}`, background: DW.paper,
      }}>
        <span>№</span><span>Metric</span><span>Value</span><span></span><span>Takeaway</span>
        <span style={{ textAlign: 'center' }}>±</span>
      </div>

      {/* Metric rows — identical DossierGroupRow */}
      {propGroups.map((g, i) => (
        <DossierGroupRow
          key={g.group.id}
          idx={i + 1}
          group={g.group}
          lead={g.lead}
          subs={g.subs}
          expanded={expandedId === g.group.id}
          onToggle={() => toggleMetric(g.group.id)}
          persona={persona}
          parentName={parentName}
          sessionKey={sessionKey}
          areaName={areaName}
        />
      ))}

      {/* Back to area link */}
      <button
        onClick={clearProperty}
        style={{
          display: 'block', width: '100%', padding: '14px 14px', background: 'transparent',
          border: 'none', borderBottom: `1px solid ${DW.rule}`, cursor: 'pointer',
          fontFamily: DW.serif, fontSize: 14, color: DW.red, textAlign: 'center',
        }}
      >
        View area data for {selectedProperty?.postcode || 'this location'} →
      </button>
    </div>
  );
}

/** DW-styled map — rounded corners, black border, warm tint (via CSS filter) */
function DossierMapWrapper() {
  const {
    resolved, effectiveBoundary, effectiveLsoaBoundary,
    mapPois, mapPoisLoading, activeTab, visibleLayers, lsoa,
    mapViewportRef, handleViewportChange, handleBboxChange,
    choroplethData, choroplethUrl, activeChoropleth,
    mapFocusMode, focusLabel, focusReason,
    handleLayerToggle, autoFollowEnabled, setAutoFollowEnabled,
    mapFlyToRef, mapHighlightRef, selectProperty, propertyData,
  } = useResults();

  const selectedParcelFeature = useMemo<GeoJSON.Feature | null>(() => {
    if (!propertyData?.parcel?.geojson) return null;
    return { type: 'Feature', properties: {}, geometry: propertyData.parcel.geojson };
  }, [propertyData?.parcel?.geojson]);

  if (!resolved?.coordinates?.lat) return null;

  return (
    <div data-dossier-map-wrap style={{
      position: 'relative', height: '100%',
      borderRadius: 12, overflow: 'hidden',
      background: '#F0E8D5', border: `1px solid ${DW.rule}`,
    }}>
      <MapView
        lat={resolved.coordinates.lat}
        lon={resolved.coordinates.lon!}
        boundary={effectiveBoundary}
        lsoaBoundary={effectiveLsoaBoundary}
        pois={mapPois}
        activeTab={activeTab}
        visibleLayers={visibleLayers}
        searchLsoa={lsoa !== '_' ? lsoa : undefined}
        initialViewport={mapViewportRef.current}
        onViewportChange={handleViewportChange}
        choroplethData={activeChoropleth ? choroplethData : null}
        choroplethUrl={activeChoropleth ? choroplethUrl : null}
        activeChoropleth={activeChoropleth}
        onMapReady={(flyTo) => { mapFlyToRef.current = flyTo; }}
        onHighlightReady={(cb) => { mapHighlightRef.current = cb; }}
        onPropertySelect={selectProperty}
        selectedPropertyParcel={selectedParcelFeature}
        onBboxChange={handleBboxChange}
      />
      <MapLayerControl
        activeTab={activeTab}
        visibleLayers={visibleLayers}
        onToggle={handleLayerToggle}
        soldPricesSince={mapPois?.sold_prices_since}
        focusMode={mapFocusMode}
        focusLabel={focusLabel}
        focusReason={focusReason}
        autoFollowEnabled={autoFollowEnabled}
        onAutoFollowToggle={() => setAutoFollowEnabled((v) => !v)}
        searchType={resolved?.type}
      />
      {(mapPoisLoading || (activeChoropleth && !choroplethData)) && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 5,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(252,248,238,0.3)', backdropFilter: 'blur(1px)',
          borderRadius: 12, pointerEvents: 'none',
        }}>
          <div style={{
            padding: '4px 12px', borderRadius: 99,
            background: 'rgba(252,248,238,0.9)', fontSize: 11,
            fontFamily: DW.mono, color: DW.muted,
          }}>
            {activeChoropleth && !choroplethData ? 'Loading heatmap…' : 'Loading…'}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DossierResults() {
  return (
    <ResultsProvider>
      <DossierInner />
    </ResultsProvider>
  );
}
