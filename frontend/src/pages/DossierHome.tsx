import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSearchSuggest } from '../hooks/useSearchSuggest';
import type { Suggestion } from '../api/client';

const DW = {
  bg: '#F7F1E8', paper: '#FCF8EE', ink: '#0E0E10', muted: '#5C5C5C',
  rule: '#1A1A1C', red: '#A82424',
  activeBg: '#EDE6D8',
  serif: '"Fraunces", "Iowan Old Style", Georgia, serif',
  mono: '"JetBrains Mono", "IBM Plex Mono", ui-monospace, monospace',
};

const EXAMPLES = [
  { q: 'SW1A 1AA', hint: 'Westminster' },
  { q: 'M1 1AE', hint: 'Manchester' },
  { q: 'E1 6RF', hint: 'Whitechapel' },
  { q: 'BS8 4QR', hint: 'Clifton' },
  { q: 'St Albans', hint: 'Hertfordshire' },
  { q: 'Coulsdon', hint: 'Croydon' },
];

/* ── Type symbols (monospace glyphs, dossier style) ───────────────────────── */

function typeGlyph(type: string): string {
  if (type === 'station') return '⛉';
  if (type === 'school') return '✎';
  if (type === 'park') return '♣';
  if (type === 'street') return '⌇';
  if (type === 'landmark') return '◎';
  if (type === 'address') return '⌖';
  if (type === 'postcode' || type === 'postcode_district') return '✉';
  if (type === 'borough' || type === 'district' || type === 'county' || type === 'ward') return '◈';
  if (type === 'City' || type === 'Town' || type === 'place') return '⌂';
  return '·';
}

function typeLabel(s: Suggestion): string {
  return s.display_type || s.secondary || '';
}

export default function DossierHome() {
  const navigate = useNavigate();

  const onNavigate = useCallback((params: URLSearchParams) => {
    navigate(`/results?${params.toString()}`);
  }, [navigate]);

  const {
    query,
    suggestions,
    recentSearches,
    showDropdown,
    loading,
    activeIdx, setActiveIdx,
    dropdownItems,
    showRecentSearches,
    showEmptyGuidance,
    handleChange,
    handleKeyDown,
    doSearch,
    pickSuggestion,
    handleGeolocation,
    containerRef,
    handleFocus,
  } = useSearchSuggest({ onNavigate });

  return (
    <div style={{ background: DW.bg, color: DW.ink, fontFamily: DW.serif, minHeight: '100dvh', padding: '20px 28px' }}>
      {/* Top mast */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 32, height: 32, border: `2px solid ${DW.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: DW.serif, fontSize: 16, fontWeight: 600 }}>P</div>
          <div>
            <div style={{ fontFamily: DW.mono, fontSize: 16, letterSpacing: '0.1em', fontWeight: 600 }}>PROPERTYPULSE</div>
            <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, letterSpacing: '0.08em' }}>v3.2 · ENGLAND + WALES (partial)</div>
          </div>
        </div>
        <div className="hidden sm:flex" style={{ gap: 12, alignItems: 'center', fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          <span style={{ cursor: 'pointer', borderBottom: `1px solid ${DW.muted}` }}>Saved areas</span>
          <span>·</span>
          <span style={{ cursor: 'pointer', borderBottom: `1px solid ${DW.muted}` }}>About</span>
          <span>·</span>
          <span style={{ cursor: 'pointer', borderBottom: `1px solid ${DW.muted}` }}>Data sources</span>
        </div>
      </div>

      {/* Document body */}
      <div style={{ background: DW.paper, border: `2px solid ${DW.ink}` }}>
        {/* Doc header */}
        <div className="hidden sm:flex" style={{ padding: '14px 28px', borderBottom: `1px solid ${DW.ink}`, justifyContent: 'space-between', alignItems: 'center', fontFamily: DW.mono, fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
          <span style={{ display: 'flex', gap: 18, color: DW.muted }}>
            <span><span style={{ color: DW.muted }}>Ref</span> <span style={{ color: DW.ink }}>—</span> awaiting query</span>
            <span><span style={{ color: DW.muted }}>Sample</span> <span style={{ color: DW.ink }}>12-month rolling</span></span>
            <span><span style={{ color: DW.muted }}>Coverage</span> <span style={{ color: DW.ink }}>84 metrics</span></span>
          </span>
        </div>

        {/* Hero */}
        <div className="px-6 py-10 sm:px-14 sm:py-16 lg:grid lg:grid-cols-[1fr_320px] lg:gap-14">
          <div>
            <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.red, textTransform: 'uppercase', letterSpacing: '0.18em', marginBottom: 18 }}>
              —— Subject —— awaiting query ——
            </div>
            <h1 style={{ fontFamily: DW.serif, fontSize: 'clamp(50px, 8vw, 92px)', fontWeight: 400, margin: 0, letterSpacing: '-0.03em', lineHeight: 0.96 }}>
              Move with <em style={{ color: DW.red }}>certainty</em>.
            </h1>
            <p style={{ fontFamily: DW.serif, fontSize: 'clamp(15px, 2vw, 21px)', fontStyle: 'italic', color: DW.muted, margin: '22px 0 0', maxWidth: '46ch', lineHeight: 1.45 }}>
              The right home isn't just about the property — it's about the life that comes with the address.
            </p>

            {/* Search — fully wired with autocomplete */}
            <div ref={containerRef} style={{ marginTop: 40, maxWidth: 640, position: 'relative' }}>
              <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 10 }}>
                Enter a postcode, town, ward or address
              </div>
              <form
                onSubmit={(e) => { e.preventDefault(); doSearch(query); }}
                style={{ display: 'flex', gap: 0, border: `2px solid ${DW.ink}`, background: DW.bg, position: 'relative' }}
              >
                <span style={{ padding: '14px 14px 14px 18px', fontFamily: DW.mono, fontSize: 18, color: DW.muted, alignSelf: 'center' }}>⌕</span>
                <input
                  value={query}
                  onChange={(e) => handleChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={handleFocus}
                  placeholder="BS8 4QR · St Albans · 14 Alma Road · …"
                  style={{
                    flex: 1, padding: '14px 6px',
                    fontFamily: DW.serif, fontSize: 'clamp(18px, 2.5vw, 24px)', fontWeight: 500,
                    color: DW.ink, background: 'transparent', border: 'none', outline: 'none',
                    letterSpacing: '-0.01em', minWidth: 0,
                  }}
                />
                {loading && (
                  <span style={{ alignSelf: 'center', padding: '0 8px', fontFamily: DW.mono, fontSize: 11, color: DW.muted, letterSpacing: '0.08em' }}>…</span>
                )}
                {typeof navigator !== 'undefined' && navigator.geolocation && (
                  <button
                    type="button"
                    onClick={handleGeolocation}
                    title="Use my location"
                    style={{
                      alignSelf: 'center', padding: '8px 10px', background: 'transparent', border: 'none',
                      cursor: 'pointer', fontFamily: DW.mono, fontSize: 14, color: DW.muted,
                    }}
                  >
                    ◎
                  </button>
                )}
                <button
                  type="submit"
                  style={{
                    padding: '0 24px', fontFamily: DW.mono, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase',
                    background: DW.ink, color: DW.paper, border: 'none', cursor: 'pointer', fontWeight: 600,
                  }}
                >
                  Read ►
                </button>
              </form>

              {/* ── Dropdown ─────────────────────────────────────────── */}
              {showDropdown && (dropdownItems.length > 0 || showEmptyGuidance) && (
                <div style={{
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
                  marginTop: 2,
                  background: DW.paper, border: `2px solid ${DW.ink}`,
                  maxHeight: 380, overflowY: 'auto',
                }}>
                  {/* Recent searches header */}
                  {showRecentSearches && (
                    <div style={{
                      padding: '8px 16px', fontFamily: DW.mono, fontSize: 10,
                      textTransform: 'uppercase', letterSpacing: '0.14em',
                      color: DW.muted, borderBottom: `1px solid ${DW.ink}`,
                    }}>
                      Recent searches
                    </div>
                  )}

                  {/* Recent search items */}
                  {showRecentSearches && recentSearches.map((item, i) => (
                    <div
                      key={`${item.label}-${item.savedAt}`}
                      onMouseDown={() => doSearch(item.label)}
                      onMouseEnter={() => setActiveIdx(i)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '10px 16px', cursor: 'pointer',
                        background: i === activeIdx ? DW.activeBg : 'transparent',
                        borderBottom: `1px solid ${DW.ink}20`,
                      }}
                    >
                      <span style={{ fontFamily: DW.mono, fontSize: 13, color: DW.muted }}>↺</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontFamily: DW.serif, fontSize: 15, fontWeight: 500, color: DW.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Suggestion items */}
                  {!showRecentSearches && suggestions.map((s, i) => (
                    <div
                      key={`${s.label}-${s.area || ''}-${i}`}
                      onMouseDown={() => pickSuggestion(s)}
                      onMouseEnter={() => setActiveIdx(i)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '10px 16px', cursor: 'pointer',
                        background: i === activeIdx ? DW.activeBg : 'transparent',
                        borderBottom: `1px solid ${DW.ink}20`,
                      }}
                    >
                      <span style={{ fontFamily: DW.mono, fontSize: 14, color: DW.muted, width: 18, textAlign: 'center', flexShrink: 0 }}>
                        {typeGlyph(s.type)}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                          <span style={{ fontFamily: DW.serif, fontSize: 15, fontWeight: 500, color: DW.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {s.display_label || s.label}
                          </span>
                          {typeLabel(s) && (
                            <span style={{ fontFamily: DW.mono, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.1em', color: DW.muted, flexShrink: 0 }}>
                              {typeLabel(s)}
                            </span>
                          )}
                        </div>
                        {s.display_context && (
                          <div style={{ fontFamily: DW.serif, fontSize: 12, fontStyle: 'italic', color: DW.muted, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {s.display_context}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Empty guidance */}
                  {showEmptyGuidance && (
                    <div style={{ padding: '14px 16px' }}>
                      <div style={{ fontFamily: DW.mono, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: DW.ink, marginBottom: 6 }}>
                        No direct matches
                      </div>
                      <p style={{ fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted, lineHeight: 1.5, margin: 0 }}>
                        Try a full postcode, a nearby town, a London borough, a district, a ward, or a county name.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Example chips */}
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px 14px' }}>
                <span style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.12em' }}>Try ·</span>
                {EXAMPLES.map(({ q, hint }) => (
                  <span
                    key={q}
                    onClick={() => doSearch(q)}
                    style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'baseline', gap: 6, borderBottom: `1px dotted ${DW.muted}`, paddingBottom: 1 }}
                  >
                    <span style={{ fontFamily: DW.mono, fontSize: 12, color: DW.ink, fontWeight: 500 }}>{q}</span>
                    <span style={{ fontFamily: DW.serif, fontSize: 12, fontStyle: 'italic', color: DW.muted }}>{hint}</span>
                  </span>
                ))}
              </div>

            </div>
          </div>

          {/* Right rail — what you get */}
          <div className="hidden lg:block" style={{ paddingTop: 12 }}>
            <div style={{ fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 14 }}>What you get</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {([
                ['84', 'metrics across 6 themes'],
                ['100%', 'England postcodes covered'],
                ['15', 'open data sources'],
                ['£0', 'free, no account needed'],
              ] as const).map(([v, l]) => (
                <div key={l} style={{ borderTop: `1px solid ${DW.rule}`, paddingTop: 8 }}>
                  <span style={{ fontFamily: DW.serif, fontSize: 32, fontWeight: 500, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', marginRight: 10 }}>{v}</span>
                  <span style={{ fontFamily: DW.serif, fontSize: 13, fontStyle: 'italic', color: DW.muted }}>{l}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 22, padding: '12px 14px', background: DW.ink, color: DW.paper }}>
              <div style={{ fontFamily: DW.mono, fontSize: 11, color: 'rgba(247,244,236,0.65)', textTransform: 'uppercase', letterSpacing: '0.14em', marginBottom: 6 }}>Coverage</div>
              <div style={{ fontFamily: DW.mono, fontSize: 12, lineHeight: 1.6 }}>
                <div><span style={{ color: 'rgba(247,244,236,0.6)' }}>● LIVE</span> · England</div>
                <div><span style={{ color: 'rgba(247,244,236,0.6)' }}>◐ PARTIAL</span> · Wales</div>
                <div><span style={{ color: 'rgba(247,244,236,0.6)' }}>○ PLANNED</span> · Scotland</div>
                <div><span style={{ color: 'rgba(247,244,236,0.6)' }}>— PARKED</span> · Northern Ireland</div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile coverage + stats */}
        <div className="lg:hidden" style={{ padding: '18px 18px 22px', borderTop: `1px solid ${DW.ink}`, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px 18px' }}>
          {([['84', 'metrics · 6 themes'], ['100%', 'England covered'], ['15', 'open data sources'], ['£0', 'free, no account']] as const).map(([v, l]) => (
            <div key={l} style={{ borderTop: `1px solid ${DW.ink}`, paddingTop: 6 }}>
              <span style={{ fontFamily: DW.serif, fontSize: 24, fontWeight: 500, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', marginRight: 8 }}>{v}</span>
              <span style={{ fontFamily: DW.serif, fontSize: 12, fontStyle: 'italic', color: DW.muted }}>{l}</span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 28px', fontFamily: DW.mono, fontSize: 11, color: DW.muted, textTransform: 'uppercase', letterSpacing: '0.08em', display: 'flex', justifyContent: 'space-between', borderTop: `1px solid ${DW.ink}`, flexWrap: 'wrap', gap: 8 }}>
          <span>Sources · ONS · HM Land Registry · DfE · Defra · Police.uk · Ofcom · TfL · NHS Digital · OS · EA</span>
          <span>OGL v3 · ODbL · Crown Copyright</span>
        </div>
      </div>
    </div>
  );
}
