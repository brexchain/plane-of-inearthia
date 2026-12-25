/**
 * Crisp architectural plan & cross-section SVG blueprints for the Site Inspector.
 * Drawn as high-contrast cartographic survey plates with toggleable astronomical alignments.
 */
import type { BlueprintKind } from '../data/ancientSiteDetails';

interface Props {
  kind: BlueprintKind;
  mode: 'plan' | 'section';
  showAlignments: boolean;
  scaleM: number;
}

const GOLD = '#f5c558';
const AMBER = '#fbbf24';
const CYAN = '#38bdf8';
const STONE = '#cbd5e1';
const EARTH = '#8c6d4e';
const DARK = '#0c1320';
const SAND = '#3a2d1e';
const GRID = 'rgba(148,163,184,0.12)';
const ALIGN = '#fde047';

function GridBg() {
  return (
    <g>
      <rect width="600" height="360" fill={DARK} />
      {Array.from({ length: 13 }).map((_, i) => (
        <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={360} stroke={GRID} strokeWidth={1} />
      ))}
      {Array.from({ length: 8 }).map((_, i) => (
        <line key={`h${i}`} x1={0} y1={i * 50} x2={600} y2={i * 50} stroke={GRID} strokeWidth={1} />
      ))}
    </g>
  );
}

function ScaleCompass({ scaleM }: { scaleM: number }) {
  return (
    <g fontFamily="ui-monospace, monospace" fontSize="10" fill="#cbd5e1">
      {/* North arrow */}
      <g transform="translate(556, 38)">
        <circle r="18" fill="rgba(15,23,42,0.85)" stroke="rgba(148,163,184,0.4)" />
        <polygon points="0,-13 4,2 0,-1 -4,2" fill={GOLD} />
        <text y="-21" textAnchor="middle" fill={GOLD} fontWeight="bold" fontSize="10">N</text>
      </g>
      {/* Scale bar */}
      <g transform="translate(24, 336)">
        <line x1="0" y1="0" x2="110" y2="0" stroke="#e2e8f0" strokeWidth="1.5" />
        <line x1="0" y1="-5" x2="0" y2="4" stroke="#e2e8f0" strokeWidth="1.5" />
        <line x1="55" y1="-4" x2="55" y2="4" stroke="#e2e8f0" strokeWidth="1" />
        <line x1="110" y1="-5" x2="110" y2="4" stroke="#e2e8f0" strokeWidth="1.5" />
        <text x="0" y="-8" fill="#cbd5e1">0</text>
        <text x="55" y="-8" textAnchor="middle" fill="#94a3b8">{Math.round(scaleM / 2)} m</text>
        <text x="110" y="-8" textAnchor="end" fill="#e2e8f0">{scaleM} m</text>
      </g>
    </g>
  );
}

function PyramidPlan({ x, y, s, label, sub }: { x: number; y: number; s: number; label: string; sub?: string }) {
  const h = s / 2;
  return (
    <g>
      <rect x={x - h} y={y - h} width={s} height={s} fill="#4b3a25" stroke={GOLD} strokeWidth={1.6} />
      <polygon points={`${x - h},${y - h} ${x + h},${y - h} ${x},${y}`} fill="rgba(253,230,138,0.22)" />
      <polygon points={`${x - h},${y - h} ${x - h},${y + h} ${x},${y}`} fill="rgba(180,140,70,0.16)" />
      <polygon points={`${x + h},${y + h} ${x + h},${y - h} ${x},${y}`} fill="rgba(15,23,42,0.35)" />
      <polygon points={`${x + h},${y + h} ${x - h},${y + h} ${x},${y}`} fill="rgba(15,23,42,0.5)" />
      <line x1={x - h} y1={y - h} x2={x + h} y2={y + h} stroke={GOLD} strokeOpacity={0.7} />
      <line x1={x + h} y1={y - h} x2={x - h} y2={y + h} stroke={GOLD} strokeOpacity={0.7} />
      <circle cx={x} cy={y} r="2.2" fill={GOLD} />
      <text x={x} y={y + h + 14} textAnchor="middle" fontSize="11" fontWeight="600" fill="#fef3c7">{label}</text>
      {sub && <text x={x} y={y + h + 26} textAnchor="middle" fontSize="9.5" fill="#94a3b8">{sub}</text>}
    </g>
  );
}

export function SiteBlueprint({ kind, mode, showAlignments, scaleM }: Props) {
  if (mode === 'section') {
    return (
      <svg viewBox="0 0 600 360" className="h-auto w-full rounded-xl border border-white/10" role="img" aria-label="Architectural cross-section blueprint">
        <GridBg />
        {kind === 'giza' && (
          <g>
            {/* Desert bedrock */}
            <rect x="0" y="290" width="600" height="70" fill="#322518" />
            <line x1="0" y1="290" x2="600" y2="290" stroke={GOLD} strokeOpacity={0.5} />
            {/* Khufu Pyramid triangle */}
            <polygon points="90,290 300,66 510,290" fill="#4f3d29" stroke={GOLD} strokeWidth={2} />
            {/* Internal chambers */}
            <line x1="210" y1="218" x2="255" y2="245" stroke={CYAN} strokeWidth={2.5} />
            <line x1="255" y1="245" x2="255" y2="306" stroke={CYAN} strokeWidth={2} strokeDasharray="4 3" />
            <rect x="242" y="302" width="26" height="12" fill={DARK} stroke={CYAN} strokeWidth={1.5} />
            {/* Ascending passage & Grand Gallery */}
            <line x1="234" y1="232" x2="292" y2="195" stroke={CYAN} strokeWidth={3} />
            <line x1="292" y1="195" x2="342" y2="160" stroke={GOLD} strokeWidth={6} />
            {/* Queen's chamber */}
            <rect x="286" y="205" width="24" height="16" fill={DARK} stroke={GOLD} strokeWidth={1.5} />
            <line x1="274" y1="213" x2="286" y2="213" stroke={GOLD} strokeWidth={2} />
            {/* King's chamber */}
            <rect x="342" y="152" width="38" height="22" fill={DARK} stroke="#fb7185" strokeWidth={2} />
            {/* Relieving chambers */}
            {[143, 136, 129, 122].map((yy) => (
              <line key={yy} x1="342" y1={yy} x2="380" y2={yy} stroke="#fb7185" strokeOpacity={0.7} strokeWidth={1.5} />
            ))}
            {showAlignments && (
              <g stroke={ALIGN} strokeWidth={1.4} strokeDasharray="5 4">
                <line x1="360" y1="152" x2="465" y2="48" />
                <line x1="342" y1="156" x2="180" y2="40" />
                <text x="470" y="45" fill={ALIGN} stroke="none" fontSize="10">Orion’s Belt (south shaft)</text>
                <text x="172" y="36" textAnchor="end" fill={ALIGN} stroke="none" fontSize="10">Polar star (north shaft)</text>
              </g>
            )}
            {/* Labels */}
            <g fontSize="10.5" fill="#e2e8f0">
              <text x="392" y="167" fill="#fda4af" fontWeight="600">King’s Chamber (granite)</text>
              <text x="392" y="180" fontSize="9.5" fill="#94a3b8">+ 5 relieving chambers</text>
              <text x="275" y="154" textAnchor="end" fill={GOLD}>Grand Gallery (47 m)</text>
              <text x="280" y="236" textAnchor="end" fill={GOLD}>Queen’s Chamber</text>
              <text x="275" y="312" fill={CYAN}>Subterranean Chamber</text>
              <text x="530" y="182" fill="#cbd5e1" fontSize="11">146.6 m</text>
              <line x1="522" y1="66" x2="522" y2="290" stroke="#94a3b8" strokeDasharray="3 3" />
              <text x="300" y="340" textAnchor="middle" fill="#cbd5e1">Base 230.4 m · Slope 51°50′</text>
            </g>
          </g>
        )}

        {kind === 'stonehenge' && (
          <g>
            <rect x="0" y="275" width="600" height="85" fill="#1e2d1f" />
            <line x1="0" y1="275" x2="600" y2="275" stroke="#86efac" strokeOpacity={0.5} />
            {/* Outer sarsen circle uprights + lintels */}
            {[95, 145, 455, 505].map((x) => (
              <rect key={x} x={x} y={168} width={22} height={107} fill="#94a3b8" stroke="#e2e8f0" strokeWidth={1.2} rx={2} />
            ))}
            <rect x="90" y="148" width="84" height="22" fill="#cbd5e1" stroke="#f8fafc" strokeWidth={1.2} rx={2} />
            <rect x="450" y="148" width="84" height="22" fill="#cbd5e1" stroke="#f8fafc" strokeWidth={1.2} rx={2} />
            {/* Inner Bluestones */}
            {[200, 232, 368, 400].map((x) => (
              <rect key={x} x={x} y={208} width={14} height={67} fill="#38bdf8" fillOpacity={0.6} stroke="#7dd3fc" strokeWidth={1} rx={2} />
            ))}
            {/* Great central Trilithon */}
            <rect x="262" y="102" width="28" height="173" fill="#cbd5e1" stroke="#fff" strokeWidth={1.5} rx={3} />
            <rect x="312" y="114" width="28" height="161" fill="#cbd5e1" stroke="#fff" strokeWidth={1.5} rx={3} />
            <rect x="252" y="76" width="98" height="28" fill="#e2e8f0" stroke="#fff" strokeWidth={1.5} rx={3} />
            {/* Buried stone sockets */}
            {[262, 312].map((x) => (
              <rect key={`b${x}`} x={x} y={275} width={28} height={34} fill="#64748b" stroke="#94a3b8" strokeDasharray="3 2" />
            ))}
            {showAlignments && (
              <g>
                <line x1="20" y1="68" x2="300" y2="275" stroke={ALIGN} strokeWidth={1.8} strokeDasharray="6 4" />
                <circle cx="38" cy="80" r="10" fill={GOLD} fillOpacity={0.8} />
                <text x="58" y="84" fill={ALIGN} fontSize="10.5">Midsummer sunrise ray</text>
              </g>
            )}
            <text x="300" y="62" textAnchor="middle" fill="#fef08a" fontSize="11" fontWeight="600">Great Trilithon (~7.3 m above turf, 2.4 m buried)</text>
            <text x="132" y="138" textAnchor="middle" fill="#cbd5e1" fontSize="10">Sarsen ring (4.1 m)</text>
            <text x="392" y="198" textAnchor="middle" fill="#7dd3fc" fontSize="10">Bluestones</text>
            <text x="360" y="338" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Mortise-and-tenon locked lintels over chalk bedrock</text>
          </g>
        )}

        {kind === 'carnac' && (
          <g>
            <rect x="0" y="275" width="600" height="85" fill="#212d20" />
            <line x1="0" y1="275" x2="600" y2="275" stroke="#86efac" strokeOpacity={0.45} />
            {Array.from({ length: 18 }).map((_, i) => {
              const t = i / 17;
              const h = 115 * (1 - t * 0.72) + Math.sin(i * 1.7) * 6;
              const x = 42 + i * 30;
              return <polygon key={i} points={`${x - 7},275 ${x - 5},${275 - h} ${x + 4},${275 - h - 4} ${x + 8},275`} fill="#94a3b8" stroke="#e2e8f0" strokeWidth={1} />;
            })}
            <text x="58" y="135" fill={GOLD} fontSize="11" fontWeight="600">West head (~4 m granite)</text>
            <text x="550" y="220" textAnchor="end" fill="#cbd5e1" fontSize="10.5">East tail (~0.8–1.2 m)</text>
            <text x="300" y="325" textAnchor="middle" fill="#cbd5e1" fontSize="11">Systematic height taper across 1,165 m of Le Ménec rows (over 3,000 stones total)</text>
          </g>
        )}

        {(kind === 'nazca' || kind === 'atacama' || kind === 'pintados' || kind === 'sajama') && (
          <g>
            {kind === 'atacama' || kind === 'pintados' ? (
              <>
                <polygon points="0,300 180,100 450,80 600,260 600,360 0,360" fill="#4f3723" stroke={GOLD} strokeOpacity={0.5} />
                <line x1="170" y1="112" x2="430" y2="100" stroke={GOLD} strokeWidth={4} strokeDasharray="16 8" />
                <line x1="210" y1="168" x2="395" y2="156" stroke="#f8fafc" strokeWidth={3} strokeDasharray="10 6" />
                <line x1="240" y1="220" x2="370" y2="212" stroke={GOLD} strokeWidth={4} strokeDasharray="12 6" />
                <text x="300" y="64" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="600">Cerro / Hillside Sloped Canvas</text>
                <text x="300" y="318" textAnchor="middle" fill="#e2e8f0" fontSize="11">Dark basalt rocks stacked + pale caliche soil scraped clean for maximum sun contrast</text>
              </>
            ) : (
              <>
                <rect x="40" y="190" width="520" height="45" fill="#e2d0b4" />
                <rect x="40" y="166" width="160" height="24" fill="#6d4329" />
                <rect x="400" y="166" width="160" height="24" fill="#6d4329" />
                <rect x="40" y="235" width="520" height="65" fill="#3a2c20" />
                <line x1="200" y1="190" x2="400" y2="190" stroke={GOLD} strokeWidth={2.5} />
                <text x="120" y="152" textAnchor="middle" fill="#fdba74" fontSize="11">Dark iron-oxide pebbles</text>
                <text x="300" y="152" textAnchor="middle" fill="#fef08a" fontSize="11" fontWeight="600">Cleared geoglyph trench (~15–30 cm)</text>
                <text x="480" y="152" textAnchor="middle" fill="#fdba74" fontSize="11">Dark desert varnish</text>
                <text x="300" y="216" textAnchor="middle" fill="#1e293b" fontSize="11" fontWeight="600">Pale gypsum/clay subsoil</text>
                <text x="300" y="330" textAnchor="middle" fill="#cbd5e1" fontSize="11">Virtually zero rain + calm boundary wind preserves lines for 2,000+ years</text>
              </>
            )}
          </g>
        )}

        {kind !== 'giza' && kind !== 'stonehenge' && kind !== 'carnac' && kind !== 'nazca' && kind !== 'atacama' && kind !== 'pintados' && kind !== 'sajama' && (
          <g>
            <rect x="0" y="275" width="600" height="85" fill={SAND} />
            <line x1="0" y1="275" x2="600" y2="275" stroke={GOLD} strokeOpacity={0.5} />
            {kind === 'maya-pyramid' && (
              <>
                <polygon points="100,275 130,245 145,245 170,215 185,215 210,185 225,185 250,155 265,155 265,120 335,120 335,155 350,155 375,185 390,185 415,215 430,215 455,245 470,245 500,275" fill="#52402b" stroke={GOLD} strokeWidth={1.8} />
                <polygon points="195,275 260,180 340,180 405,275" fill="none" stroke={CYAN} strokeWidth={1.5} strokeDasharray="5 4" />
                <ellipse cx="300" cy="316" rx="95" ry="22" fill="#0e3a5c" stroke={CYAN} strokeWidth={1.5} />
                <text x="300" y="108" textAnchor="middle" fill={GOLD} fontSize="11">Summit Temple (365 steps total)</text>
                <text x="300" y="232" textAnchor="middle" fill={CYAN} fontSize="10">Earlier inner pyramid</text>
                <text x="300" y="320" textAnchor="middle" fill="#bae6fd" fontSize="10.5">Subterranean Cenote</text>
              </>
            )}
            {kind === 'meroe' && (
              <>
                <polygon points="210,275 265,92 320,275" fill="#7c4a2e" stroke={GOLD} strokeWidth={1.8} />
                <rect x="322" y="220" width="44" height="55" fill="#6b3d24" stroke={GOLD} strokeWidth={1.4} />
                <line x1="344" y1="275" x2="265" y2="318" stroke={CYAN} strokeWidth={2.5} />
                <rect x="242" y="308" width="38" height="22" fill={DARK} stroke={CYAN} strokeWidth={1.5} />
                <text x="265" y="78" textAnchor="middle" fill={GOLD} fontSize="11">Steep ~70° Nubian slope</text>
                <text x="378" y="250" fill="#fde68a" fontSize="10">East offering chapel</text>
                <text x="260" y="346" textAnchor="middle" fill={CYAN} fontSize="10">Subterranean burial shaft</text>
              </>
            )}
            {kind === 'gobekli' && (
              <>
                <ellipse cx="300" cy="245" rx="200" ry="30" fill="#463726" stroke={GOLD} />
                <rect x="245" y="110" width="20" height="145" fill="#cbd5e1" stroke="#fff" />
                <rect x="233" y="96" width="44" height="24" fill="#e2e8f0" stroke="#fff" />
                <rect x="335" y="110" width="20" height="145" fill="#cbd5e1" stroke="#fff" />
                <rect x="323" y="96" width="44" height="24" fill="#e2e8f0" stroke="#fff" />
                <text x="300" y="74" textAnchor="middle" fill={GOLD} fontSize="11">Twin T-Shaped Limestone Pillars (5.5 m, ~16 tonnes)</text>
              </>
            )}
            {kind !== 'maya-pyramid' && kind !== 'meroe' && kind !== 'gobekli' && (
              <>
                <polygon points="100,275 180,220 260,165 340,165 420,220 500,275" fill="#52402b" stroke={GOLD} strokeWidth={1.8} />
                <rect x="275" y="110" width="50" height="55" fill="#7c6346" stroke={GOLD} strokeWidth={1.5} />
                <text x="300" y="92" textAnchor="middle" fill={GOLD} fontSize="11">Monumental Elevation Profile</text>
              </>
            )}
          </g>
        )}
        <ScaleCompass scaleM={scaleM} />
      </svg>
    );
  }

  // ── PLAN VIEWS (Top-down archaeological surveys)
  return (
    <svg viewBox="0 0 600 360" className="h-auto w-full rounded-xl border border-white/10" role="img" aria-label="Archaeological plan view blueprint">
      <GridBg />

      {kind === 'giza' && (
        <g>
          {showAlignments && (
            <g stroke={ALIGN} strokeOpacity={0.65} strokeDasharray="5 4" strokeWidth={1.2}>
              <line x1="120" y1="305" x2="465" y2="55" />
              <line x1="395" y1="20" x2="395" y2="340" />
              <line x1="40" y1="100" x2="540" y2="100" />
              <text x="387" y="34" textAnchor="end" fill={ALIGN} stroke="none" fontSize="9.5">True North (±0.05°)</text>
              <text x="208" y="314" fill={ALIGN} stroke="none" fontSize="9.5">SE–NW diagonal axis</text>
            </g>
          )}
          <PyramidPlan x={395} y={100} s={98} label="Khufu (Great Pyramid)" sub="230 × 230 m · 138.5 m" />
          <PyramidPlan x={275} y={192} s={88} label="Khafre" sub="215 × 215 m" />
          <PyramidPlan x={175} y={266} s={48} label="Menkaure" sub="105 m" />
          {/* Queens' pyramids */}
          {[78, 100, 122].map((yy) => (
            <rect key={yy} x={456} y={yy - 8} width={16} height={16} fill="#5b4730" stroke={GOLD} strokeWidth={1} />
          ))}
          <text x="464" y="145" textAnchor="middle" fontSize="9.5" fill="#cbd5e1">Queens’</text>
          {/* Great Sphinx & Causeway */}
          <line x1="319" y1="192" x2="478" y2="235" stroke="#a88b63" strokeWidth={6} strokeOpacity={0.45} />
          <rect x="468" y="226" width="44" height="16" rx={6} fill="#b58d58" stroke={GOLD} strokeWidth={1.3} />
          <circle cx="508" cy="234" r="6" fill="#d4aa70" stroke={GOLD} />
          <text x="492" y="258" textAnchor="middle" fontSize="10.5" fill="#fde68a" fontWeight="600">Great Sphinx</text>
        </g>
      )}

      {kind === 'stonehenge' && (
        <g transform="translate(300,185)">
          {/* Outer henge bank & ditch */}
          <circle r="138" fill="rgba(52,84,56,0.28)" stroke="#86efac" strokeWidth={4} strokeDasharray="340 20" transform="rotate(-140)" />
          <circle r="122" fill="none" stroke="#94a3b8" strokeOpacity={0.35} strokeDasharray="3 8" strokeWidth={2} />
          <text x="-134" y="114" fontSize="9.5" fill="#86efac">56 Aubrey Holes & Bank (110 m)</text>
          {/* Avenue leading NE */}
          <polygon points="48,-95 95,-185 135,-165 88,-72" fill="rgba(134,239,172,0.12)" stroke="#86efac" strokeOpacity={0.5} strokeWidth={1.2} />
          {/* Heel Stone */}
          <circle cx="110" cy="-148" r="7" fill="#e2e8f0" stroke={GOLD} strokeWidth={1.5} />
          <text x="124" y="-144" fontSize="10" fill={GOLD}>Heel Stone</text>
          {/* Outer Sarsen Ring */}
          {Array.from({ length: 24 }).map((_, i) => {
            const a = (i / 24) * Math.PI * 2;
            return <rect key={i} x={Math.cos(a) * 68 - 4} y={Math.sin(a) * 68 - 3} width={8} height={6} transform={`rotate(${(a * 180) / Math.PI}, ${Math.cos(a) * 68}, ${Math.sin(a) * 68})`} fill="#cbd5e1" stroke="#fff" strokeWidth={0.7} />;
          })}
          {/* Inner Bluestone Circle */}
          {Array.from({ length: 18 }).map((_, i) => {
            const a = (i / 18) * Math.PI * 2;
            return <circle key={i} cx={Math.cos(a) * 50} cy={Math.sin(a) * 50} r={2.5} fill={CYAN} />;
          })}
          {/* 5 Trilithon Horseshoe opening NE */}
          {[-145, -185, 135, 95, 55].map((deg) => {
            const a = ((deg + 90) * Math.PI) / 180;
            return <rect key={deg} x={Math.cos(a) * 32 - 8} y={Math.sin(a) * 32 - 4} width={16} height={8} transform={`rotate(${deg + 180}, ${Math.cos(a) * 32}, ${Math.sin(a) * 32})`} fill={GOLD} />;
          })}
          {/* Altar stone */}
          <rect x="-11" y="-4" width="22" height="8" transform="rotate(-38)" fill="#fb7185" />
          {showAlignments && (
            <g>
              <line x1="-165" y1="138" x2="175" y2="-148" stroke={ALIGN} strokeWidth={2} strokeDasharray="7 4" />
              <text x="150" y="-114" fill={ALIGN} fontSize="10" fontWeight="600">Summer Solstice Sunrise (NE)</text>
              <text x="-260" y="130" fill="#fdba74" fontSize="10">Winter Solstice Sunset (SW)</text>
            </g>
          )}
        </g>
      )}

      {kind === 'carnac' && (
        <g>
          {/* Three major alignment zones */}
          {[
            { name: 'Le Ménec (1,099 stones · 1,165 m)', y0: 66, rows: 11, x0: 55, x1: 255 },
            { name: 'Kermario (1,029 stones · tallest 4 m)', y0: 158, rows: 10, x0: 210, x1: 420 },
            { name: 'Kerlescan (594 stones)', y0: 242, rows: 9, x0: 365, x1: 545 },
          ].map((g) => (
            <g key={g.name}>
              <text x={g.x0} y={g.y0 - 10} fontSize="10.5" fill={GOLD} fontWeight="600">{g.name}</text>
              {Array.from({ length: g.rows }).map((_, r) => {
                const yy = g.y0 + r * 6;
                return Array.from({ length: 16 }).map((__, c) => {
                  const xx = g.x0 + (c / 15) * (g.x1 - g.x0);
                  const sz = 2.6 - (c / 15) * 1.1;
                  return <circle key={`${r}-${c}`} cx={xx} cy={yy - c * 0.4} r={sz} fill={STONE} />;
                });
              })}
            </g>
          ))}
          {showAlignments && (
            <g stroke={ALIGN} strokeOpacity={0.65} strokeDasharray="6 4" strokeWidth={1.3}>
              <line x1="40" y1="95" x2="560" y2="275" />
              <line x1="40" y1="125" x2="560" y2="65" />
              <text x="530" y="56" textAnchor="end" fill={ALIGN} stroke="none" fontSize="9.5">ENE solstice axis</text>
            </g>
          )}
        </g>
      )}

      {kind === 'nazca' && (
        <g>
          {/* Desert trapezoids & straight processional rays */}
          <polygon points="80,260 220,75 268,90 128,280" fill="rgba(251,191,36,0.12)" stroke={GOLD} strokeOpacity={0.55} />
          <polygon points="360,295 495,120 538,145 415,310" fill="rgba(251,191,36,0.1)" stroke={GOLD} strokeOpacity={0.45} />
          <line x1="30" y1="160" x2="575" y2="210" stroke={ALIGN} strokeOpacity={showAlignments ? 0.8 : 0.25} strokeDasharray={showAlignments ? '6 4' : undefined} />
          <line x1="120" y1="30" x2="480" y2="335" stroke={ALIGN} strokeOpacity={showAlignments ? 0.65 : 0.2} strokeDasharray="4 4" />
          {/* Stylized Hummingbird geoglyph */}
          <g transform="translate(275,152) scale(1.1)" fill="none" stroke="#fef08a" strokeWidth={2.2} strokeLinecap="round">
            <path d="M-42,-16 L-12,-4 Q0,-18 14,-8 L36,-22 M14,-8 Q24,6 6,16 L18,48 M6,16 L-10,28 L-4,44 M-12,-4 Q-16,12 -4,18" />
            <circle cx="-18" cy="-8" r="2.2" fill="#fef08a" />
          </g>
          <text x="275" y="232" textAnchor="middle" fill="#fde68a" fontSize="10.5" fontWeight="600">Hummingbird (93 m)</text>
          {/* Stylized Spiral Monkey */}
          <g transform="translate(450,185) scale(0.95)" fill="none" stroke="#fdba74" strokeWidth={2}>
            <circle cx="0" cy="-24" r="9" />
            <path d="M0,-15 L0,16 M-20,-4 L0,-6 L22,-18 M0,16 L-16,32 M0,16 L16,32 M0,10 Q32,12 36,-4 Q38,-18 24,-18 Q18,-18 18,-10" />
          </g>
          <text x="450" y="242" textAnchor="middle" fill="#fdba74" fontSize="10">Monkey (93 m · spiral tail)</text>
          {/* Condor glyph */}
          <g transform="translate(132,175) scale(0.9)" fill="none" stroke="#bae6fd" strokeWidth={2}>
            <path d="M-52,0 Q-20,-24 0,-8 Q20,-24 52,0 Q20,16 0,24 Q-20,16 -52,0 Z" />
            <path d="M0,-8 L0,-32 L-8,-30" />
          </g>
          <text x="132" y="220" textAnchor="middle" fill="#bae6fd" fontSize="10">Condor (134 m)</text>
          {showAlignments && <text x="300" y="42" textAnchor="middle" fill={ALIGN} fontSize="10">Ceremonial straight rays linked to solstice azimuths & underground aquifers (puquios)</text>}
        </g>
      )}

      {kind === 'atacama' && (
        <g>
          {/* Cerro Unitas contour rings */}
          {[140, 110, 82].map((r, i) => (
            <ellipse key={r} cx="300" cy="182" rx={r * 1.45} ry={r * 0.92} fill="none" stroke={EARTH} strokeOpacity={0.55 - i * 0.1} strokeDasharray="4 4" />
          ))}
          {/* Atacama Giant stylized geometric silhouette (119 m) */}
          <g transform="translate(300,178)" fill="none" stroke={GOLD} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            {/* Crown rays */}
            {[-70, -35, 0, 35, 70].map((deg) => {
              const a = ((deg - 90) * Math.PI) / 180;
              return <line key={deg} x1={Math.cos(a) * 24} y1={-62 + Math.sin(a) * 18} x2={Math.cos(a) * 46} y2={-62 + Math.sin(a) * 34} stroke={ALIGN} strokeWidth={2.5} />;
            })}
            {/* Trapezoid head */}
            <rect x="-24" y="-82" width="48" height="36" fill="rgba(245,197,88,0.16)" />
            <circle cx="-10" cy="-66" r="3" fill={GOLD} />
            <circle cx="10" cy="-66" r="3" fill={GOLD} />
            <line x1="-10" y1="-55" x2="10" y2="-55" />
            {/* Body */}
            <path d="M-42,-42 L42,-42 L28,36 L-28,36 Z" fill="rgba(245,197,88,0.14)" />
            {/* Arms + ceremonial staff */}
            <line x1="-42" y1="-34" x2="-74" y2="-16" />
            <line x1="42" y1="-34" x2="72" y2="-22" />
            <line x1="72" y1="-64" x2="72" y2="28" stroke={CYAN} strokeWidth={2.5} />
            {/* Legs */}
            <line x1="-18" y1="36" x2="-22" y2="96" />
            <line x1="18" y1="36" x2="22" y2="96" />
            <line x1="-30" y1="96" x2="-14" y2="96" />
            <line x1="14" y1="96" x2="30" y2="96" />
          </g>
          <text x="300" y="38" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="600">Gigante de Atacama — 119 m tall (Cerro Unitas, Chile)</text>
          {showAlignments && <text x="300" y="308" textAnchor="middle" fill={ALIGN} fontSize="10">Crown rays act as solar/lunar calendar markers predicting Andean rainy seasons</text>}
        </g>
      )}

      {kind === 'pintados' && (
        <g>
          <path d="M25,290 Q180,255 300,265 T575,235" fill="none" stroke={EARTH} strokeWidth={2} />
          {/* Caravan llama silhouettes */}
          {[95, 165, 235, 315].map((x, i) => (
            <g key={x} transform={`translate(${x}, ${175 - i * 8})`} fill="none" stroke={GOLD} strokeWidth={2.2}>
              <path d="M-16,0 L16,0 L18,-18 L24,-22 M-14,0 L-14,18 M-8,0 L-8,18 M10,0 L10,18 M16,0 L16,18" />
            </g>
          ))}
          {/* Geometric diamonds & solar wheel */}
          {[415, 495].map((x) => (
            <polygon key={x} points={`${x},120 ${x + 28},155 ${x},190 ${x - 28},155`} fill="rgba(245,197,88,0.14)" stroke={GOLD} strokeWidth={2} />
          ))}
          <text x="300" y="54" textAnchor="middle" fill={GOLD} fontSize="12" fontWeight="600">Pintados Geoglyphs — 66 Hillside Panels (Atacama, Chile)</text>
          <text x="300" y="316" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">Caravan trail markers visible kilometres across the Pampa del Tamarugal</text>
        </g>
      )}

      {kind === 'sajama' && (
        <g transform="translate(300,180)">
          {/* Radial network of ultra-straight lines around Nevado Sajama */}
          {Array.from({ length: 28 }).map((_, i) => {
            const a = (i / 28) * Math.PI * 2;
            const len = 110 + (i % 3) * 42;
            return <line key={i} x1={Math.cos(a) * 18} y1={Math.sin(a) * 18} x2={Math.cos(a) * len} y2={Math.sin(a) * len} stroke={i % 4 === 0 ? ALIGN : GOLD} strokeOpacity={0.55} strokeWidth={i % 4 === 0 ? 1.8 : 1} />;
          })}
          {/* Secondary shrine hubs */}
          {[[-125, -45], [140, 28], [-65, 92], [88, -76]].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r={5} fill={CYAN} />
              <line x1={cx} y1={cy} x2={0} y2={0} stroke={CYAN} strokeOpacity={0.45} strokeDasharray="3 3" />
            </g>
          ))}
          <circle r="18" fill="#4f3723" stroke={GOLD} strokeWidth={2} />
          <text y="4" textAnchor="middle" fontSize="8.5" fill={GOLD} fontWeight="bold">SAJAMA</text>
          <text y="-146" textAnchor="middle" fontSize="11" fill="#fef08a" fontWeight="600">~16,000 km Radial Sacred Line Web</text>
        </g>
      )}

      {(kind === 'maya-pyramid' || kind === 'meroe' || kind === 'angkor' || kind === 'gobekli' || kind === 'machu-picchu' || kind === 'moai' || kind === 'petra' || kind === 'generic-ring' || kind === 'generic-grid' || kind === 'generic-mounds') && (
        <g>
          {kind === 'angkor' ? (
            <g transform="translate(300,180)">
              <rect x="-185" y="-128" width="370" height="256" fill="rgba(56,189,248,0.16)" stroke={CYAN} strokeWidth={3} />
              <rect x="-142" y="-92" width="284" height="184" fill="rgba(15,23,42,0.75)" stroke={GOLD} strokeWidth={1.6} />
              <rect x="-78" y="-56" width="156" height="112" fill="rgba(245,197,88,0.12)" stroke={GOLD} strokeWidth={1.5} />
              {[[0, 0], [-42, -32], [42, -32], [-42, 32], [42, 32]].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={i === 0 ? 14 : 9} fill={GOLD} fillOpacity={0.7} stroke="#fff" />
              ))}
              <line x1="-235" y1="0" x2="-78" y2="0" stroke="#e2e8f0" strokeWidth={5} />
              {showAlignments && <line x1="-245" y1="0" x2="245" y2="0" stroke={ALIGN} strokeWidth={1.6} strokeDasharray="6 4" />}
              <text x="0" y="-140" textAnchor="middle" fill={CYAN} fontSize="10.5">Outer Moat (1.5 × 1.3 km) & 5 Lotus Towers</text>
            </g>
          ) : kind === 'gobekli' ? (
            <g transform="translate(300,180)">
              {[[-95, 10, 62], [65, -18, 72], [20, 74, 48]].map(([cx, cy, r], i) => (
                <g key={i}>
                  <circle cx={cx} cy={cy} r={r} fill="rgba(245,197,88,0.08)" stroke={GOLD} strokeWidth={2} />
                  {Array.from({ length: 10 }).map((_, j) => {
                    const a = (j / 10) * Math.PI * 2;
                    return <rect key={j} x={cx! + Math.cos(a) * (r! - 6) - 4} y={cy! + Math.sin(a) * (r! - 6) - 4} width={8} height={8} fill={STONE} />;
                  })}
                  <rect x={cx! - 18} y={cy! - 6} width={10} height={18} fill={GOLD} />
                  <rect x={cx! + 8} y={cy! - 6} width={10} height={18} fill={GOLD} />
                </g>
              ))}
              <text y="-130" textAnchor="middle" fill={GOLD} fontSize="11" fontWeight="600">Pre-Pottery Neolithic Circular T-Pillar Enclosures (c. 9500 BC)</text>
            </g>
          ) : kind === 'maya-pyramid' ? (
            <g transform="translate(300,180)">
              <PyramidPlan x={0} y={0} s={155} label="Stepped Temple Plan" sub="91 steps per face + summit = 365 days" />
              {[-1, 1].map((d) => (
                <g key={d}>
                  <rect x={d * 78 - 10} y={-14} width={20} height={28} fill={AMBER} />
                  <rect x={-14} y={d * 78 - 10} width={28} height={20} fill={AMBER} />
                </g>
              ))}
              {showAlignments && <line x1="-170" y1="90" x2="170" y2="-90" stroke={ALIGN} strokeWidth={1.8} strokeDasharray="6 4" />}
            </g>
          ) : (
            <g transform="translate(300,180)">
              <circle r="110" fill="none" stroke={GOLD} strokeOpacity={0.35} strokeWidth={2} />
              <circle r="70" fill="rgba(245,197,88,0.08)" stroke={GOLD} strokeWidth={1.8} />
              <rect x="-32" y="-32" width="64" height="64" fill="rgba(56,189,248,0.14)" stroke={CYAN} strokeWidth={1.8} />
              {showAlignments && <line x1="-180" y1="45" x2="180" y2="-45" stroke={ALIGN} strokeWidth={1.6} strokeDasharray="6 4" />}
              <text y="-130" textAnchor="middle" fill={GOLD} fontSize="11" fontWeight="600">Survey Plan Overview</text>
            </g>
          )}
        </g>
      )}

      <ScaleCompass scaleM={scaleM} />
    </svg>
  );
}
