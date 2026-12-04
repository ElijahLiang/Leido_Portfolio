// Cut-paper pieces for the homepage posters. Every drawing is an <svg class="art">, so the shared ink
// line from src/game/ink.css outlines it; only fills are written here. Each piece first draws its own
// silhouette again in the poster's shadow colour, offset down-right: a hard paper shadow that costs
// nothing to move (a drop-shadow filter would repaint on every frame).
import { memo } from 'react';
import { C } from '../game/Art';
import { R, zones } from '../game/world';

const rad = degrees => degrees * Math.PI / 180;

function Art({ w, h, className = '', children, box, style, shade, offset = '6 8' }) {
  return <svg className={`art ${className}`} width={w} height={h} viewBox={box ?? `0 0 ${w} ${h}`} overflow="visible" aria-hidden="true" style={style}>
    {shade && <g className="shade" transform={`translate(${offset})`}>{shade}</g>}
    {children}
  </svg>;
}

function Leaf({ x = 0, y = 0, a = 0, l = 30, w = 9, fill = C.leaf, rib = true }) {
  return <g transform={`translate(${x} ${y}) rotate(${a})`}>
    <path d={`M0 0C${w} ${-l * .3} ${w * .8} ${-l * .8} 0 ${-l}C${-w * .8} ${-l * .8} ${-w} ${-l * .3} 0 0Z`} fill={fill} />
    {rib && <path className="fine" d={`M0 -3V${-l * .8}`} fill="none" />}
  </g>;
}

// ---------- hand-cut frames: clip paths in bounding-box units, outlined with the same path ----------

export const SHAPES = {
  arch: 'M0,1 L0,.36 C0,.16 .22,0 .5,0 C.78,0 1,.16 1,.36 L1,1 Z',
  cloud: 'M.1,.94 C-.03,.92 -.03,.66 .1,.62 C.05,.4 .22,.27 .36,.36 C.4,.1 .68,.04 .75,.28 C.88,.16 1.03,.3 .96,.5 C1.04,.6 1.01,.88 .9,.93 C.78,1 .22,1 .1,.94 Z',
  circle: 'M.5,0 A.5,.5 0 1,1 .5,1 A.5,.5 0 1,1 .5,0 Z',
  cut: 'M.012,.03 L.31,.008 L.62,.022 L.985,0 L1,.36 L.988,.7 L1,.985 L.64,1 L.3,.988 L0,1 L.009,.62 L0,.3 Z',
  tv: 'M.06,0 L.94,0 C.98,0 1,.03 1,.08 L1,.92 C1,.97 .98,1 .94,1 L.06,1 C.02,1 0,.97 0,.92 L0,.08 C0,.03 .02,0 .06,0 Z',
};

export function ClipDefs() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>{Object.entries(SHAPES).map(([name, d]) => <clipPath key={name} id={`ps-${name}`} clipPathUnits="objectBoundingBox"><path d={d} /></clipPath>)}</defs>
  </svg>;
}

// A picture that is held back shows this empty pixel, not nothing: an <img> with no src draws its
// alt text in the frame, and fetches the type for it. Nothing is fetched for it; the alt stays.
export const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

// A picture cut out of the page along `shape`, with a paper mat (`mat` colour) and an ink edge.
// Behind it lies its shadow: the same outline, mat included, in the poster's shadow colour.
// `load` holds the picture back until the poster is close; `sources` adds <source> elements
// (a <picture>), `srcSet`/`sizes` pick a smaller file on small screens.
export function CutImage({ shape = 'cut', src, srcSet, sizes, sources, alt = '', className = '', style, position, children, mat, load = true, priority = false, low = false }) {
  const image = <img
    src={load ? src : BLANK}
    srcSet={load ? srcSet : undefined}
    sizes={srcSet ? sizes : undefined}
    alt={alt}
    draggable="false"
    decoding="async"
    fetchPriority={priority ? 'high' : low ? 'low' : undefined}
    style={position ? { objectPosition: position } : undefined}
  />;
  // Spans throughout, so a cut picture can sit inside a button.
  return <span className={`cut cut-${shape}${mat ? ' cut-matted' : ''} ${className}`} style={style}>
    <span className="cut-shadow" aria-hidden="true">
      <svg viewBox="0 0 1 1" preserveAspectRatio="none"><path d={SHAPES[shape]} /></svg>
    </span>
    <span className="cut-clip" style={{ clipPath: `url(#ps-${shape})` }}>
      {sources && load ? <picture>{sources.map(source => <source key={source.media} media={source.media} srcSet={source.srcSet} />)}{image}</picture> : image}
    </span>
    <svg className="cut-line" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
      {mat
        ? <><path d={SHAPES[shape]} className="cut-mat-ink" /><path d={SHAPES[shape]} className="cut-mat" style={{ stroke: mat }} /></>
        : <path d={SHAPES[shape]} className="cut-edge" />}
    </svg>
    {children}
  </span>;
}

// ---------- small pieces ----------

const starPoints = (outer, inner) => Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? inner : outer, a = rad(i * 36);
  return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
}).join(' L');
const STAR = `M${starPoints(17, 7.6)}Z`;

export function Star({ fill = C.honey, className = '', style }) {
  return <Art w={40} h={40} box="-20 -20 40 40" className={`ps-star ${className}`} style={style} shade={<path d={STAR} />} offset="3 4">
    <path className="thin twinkle" d={STAR} fill={fill} />
  </Art>;
}

// A prize rosette: sixteen scallops round a paper middle, two ribbon tails.
const SCALLOP = (() => {
  const point = i => { const a = rad(i * 22.5); return `${(40 + Math.sin(a) * 32).toFixed(2)} ${(40 - Math.cos(a) * 32).toFixed(2)}`; };
  return `M${point(0)}${Array.from({ length: 16 }, (_, i) => `A6.6 6.6 0 0 1 ${point(i + 1)}`).join('')}Z`;
})();
const TAIL_L = 'M30 62L20 104L33 95L40 108L46 64Z';
const TAIL_R = 'M50 62L60 104L47 95L40 108L34 64Z';
export function Rosette({ label = '新作', className = '', fill = C.clay, style }) {
  return <span className={`rosette ${className}`} style={style}>
    <Art w={80} h={108} shade={<><path d={TAIL_L} /><path d={TAIL_R} /><path d={SCALLOP} /></>}>
      <path d={TAIL_L} fill={fill} />
      <path d={TAIL_R} fill={C.honey} />
      <path d={SCALLOP} fill={fill} />
      <circle cx="40" cy="40" r="25" fill={C.cream} />
      <circle className="fine" cx="40" cy="40" r="21" fill="none" strokeDasharray="2.5 3" />
    </Art>
    <b>{label}</b>
  </span>;
}

const CLOUD = 'M18 74C2 74 0 50 18 46C14 24 40 14 56 28C64 6 100 2 112 26C124 14 150 20 150 40C170 38 180 56 170 74Z';
export function Cloud({ className = '', fill = C.cream, style }) {
  return <Art w={180} h={80} className={`ps-cloud ${className}`} style={style} shade={<path d={CLOUD} />}>
    <path d={CLOUD} fill={fill} />
    <path className="thin" d="M70 50q10-12 22 0q-8 8-14 2" fill="none" />
  </Art>;
}

// The sun turns slowly about its own middle (the spin sits on an inner group, so the piece itself
// can still stand up from its foot).
export function Sun({ className = '', style }) {
  const rays = fill => Array.from({ length: 12 }, (_, i) => <ellipse key={i} className="thin" rx="10" ry="22" cy="-58" transform={`rotate(${i * 30})`} fill={fill ?? (i % 2 ? C.honey : C.clay)} />);
  return <Art w={170} h={170} box="-85 -85 170 170" className={className} style={style} shade={<>{rays('')}<circle r="42" /></>}>
    <g className="sun-spin">
      {rays()}
      <circle r="42" fill={C.honey} />
      <path className="thin" d="M-18 -4q6-6 12 0M6 -4q6-6 12 0M-10 14q10 8 20 0" fill="none" />
      <ellipse className="ns" cx="-24" cy="10" rx="6" ry="3.5" fill={C.rose} /><ellipse className="ns" cx="24" cy="10" rx="6" ry="3.5" fill={C.rose} />
    </g>
  </Art>;
}

const MOON = 'M14 -48A50 50 0 1 0 14 48A60 60 0 0 1 14 -48Z';
export function Moon({ className = '', style }) {
  return <Art w={120} h={120} box="-60 -60 120 120" className={className} style={style} shade={<path d={MOON} />}>
    <path d={MOON} fill={C.cream} />
    <circle className="thin" cx="-22" cy="-6" r="5" fill={C.stone} /><circle className="thin" cx="-12" cy="22" r="3.5" fill={C.stone} />
  </Art>;
}

export function Birds({ className = '', style }) {
  return <Art w={120} h={50} className={className} style={style}>
    <path d="M6 30q10-12 20 0q10-12 20 0M60 14q8-10 16 0q8-10 16 0M84 40q6-8 12 0q6-8 12 0" fill="none" />
  </Art>;
}

// A floating island: a grass cap on a cone of rock, a lantern pole on top.
const ROCK = 'M14 58C40 74 70 70 110 72C150 70 186 74 206 58C196 96 150 130 124 182C118 190 104 190 98 182C70 128 26 98 14 58Z';
const GRASS = 'M4 54C10 34 54 26 110 28C168 26 212 34 216 54C210 68 170 72 110 72C50 72 8 68 4 54Z';
export function Island({ className = '', rock = '#9b7fc0', grass = C.leaf, style, lantern = false }) {
  return <Art w={220} h={190} className={`ps-island ${className}`} style={style} shade={<><path d={ROCK} /><path d={GRASS} /></>}>
    <path d={ROCK} fill={rock} />
    <path className="thin" d="M60 92q20 14 44 8M120 118q14 6 26-4M92 146q10 6 22 0" fill="none" />
    <path d={GRASS} fill={grass} />
    <path className="ns" d={GRASS} fill="url(#pat-meadow)" />
    {lantern && <g>
      <path className="thin" d="M150 40V-10" fill="none" />
      <rect x="140" y="-10" width="20" height="24" rx="6" fill={C.honey} />
      <path className="thin" d="M140 2H160" fill="none" />
    </g>}
    <Leaf x={58} y={40} a={-30} l={18} w={6} fill={C.leafDark} /><Leaf x={64} y={40} a={20} l={16} w={6} />
  </Art>;
}

// Grandmother's lace umbrella with the little light hanging on in the wind.
const CANOPY = 'M2 30Q4 4 32 2Q60 4 62 30Q55 24 47 30Q40 24 32 30Q24 24 17 30Q10 24 2 30Z';
const LIGHT = 'M24 96c3-6 12-6 15-1c6-1 10 5 7 10c4 4 1 11-5 10c-2 6-11 7-15 2c-6 2-11-4-8-9c-5-4-2-11 6-12z';
export function Umbrella({ className = '', style }) {
  return <Art w={64} h={130} className={`ps-umbrella ${className}`} style={style} shade={<><path d={CANOPY} /><path d={LIGHT} /></>}>
    <path d="M32 28V84q0 9-8 9" fill="none" />
    <path d={CANOPY} fill={C.lilac} />
    <path className="ns" d={CANOPY} fill="url(#pat-dots)" />
    <path className="thin" d="M32 2L17 30M32 2L47 30" fill="none" />
    <circle className="thin" cx="32" cy="1" r="2.5" fill={C.honey} />
    <g>
      <path d={LIGHT} fill="#efd3e6" />
      <circle className="ns" cx="27" cy="106" r="1.8" fill={C.ink} /><circle className="ns" cx="36" cy="106" r="1.8" fill={C.ink} />
    </g>
  </Art>;
}

const FLAME = 'M60 4C80 36 108 54 102 92C98 128 84 166 60 166C34 166 16 130 16 96C16 66 34 56 38 30C46 46 50 52 54 52C56 32 52 18 60 4Z';
export function Flame({ className = '', outer = '#e0582a', mid = C.honey, core = C.cream, style }) {
  return <Art w={120} h={170} className={`ps-flame ${className}`} style={style} shade={<path d={FLAME} />}>
    <g className="flame-lick">
      <path d={FLAME} fill={outer} />
      <path d="M60 52C74 72 86 84 82 106C80 126 72 152 60 152C46 152 36 132 36 110C36 92 48 86 50 70C54 78 58 78 60 52Z" fill={mid} />
      <path className="thin" d="M60 100C66 110 70 118 68 130C66 140 54 140 52 130C50 120 58 116 60 100Z" fill={core} />
    </g>
  </Art>;
}

// The laurel sprig tucked under the No.01 rosette.
export function Laurel({ className = '', style }) {
  const leaves = fill => Array.from({ length: 7 }, (_, i) => {
    const t = i / 6, y = 210 - t * 180, x = 92 - Math.sin(t * 2.2) * 40 - t * 10;
    return <g key={i}>
      <Leaf x={x} y={y} a={-58 + t * 10} l={34 - t * 6} w={11} fill={fill ?? (i % 2 ? C.leaf : C.leafDark)} rib={!fill} />
      <Leaf x={x} y={y} a={44 - t * 6} l={32 - t * 6} w={10} fill={fill ?? (i % 2 ? C.leafDark : C.leaf)} rib={!fill} />
    </g>;
  });
  return <Art w={150} h={230} className={`ps-laurel ${className}`} style={style} shade={<>{leaves('')}<circle cx="58" cy="16" r="6" /></>}>
    <path className="thin" d="M100 226C60 190 40 130 56 20" fill="none" />
    {leaves()}
    <circle className="thin" cx="58" cy="16" r="6" fill={C.honey} />
  </Art>;
}

// ---------- 智械 ----------

export function Robot({ className = '', style }) {
  return <Art w={260} h={300} className={`ps-robot ${className}`} style={style} shade={<>
    <circle cx="130" cy="12" r="11" /><rect x="26" y="50" width="208" height="180" rx="38" />
    <rect x="8" y="112" width="20" height="56" rx="8" /><rect x="232" y="112" width="20" height="56" rx="8" /><path d="M60 230h140l-16 60H76Z" />
  </>}>
    <path className="thin" d="M130 50V14" fill="none" />
    <circle cx="130" cy="12" r="11" fill="#ff7eb6" />
    <rect x="26" y="50" width="208" height="180" rx="38" fill={C.cream} />
    <rect x="26" y="50" width="208" height="180" rx="38" fill="url(#pat-stripes)" className="ns" />
    <rect x="8" y="112" width="20" height="56" rx="8" fill={C.honey} />
    <rect x="232" y="112" width="20" height="56" rx="8" fill={C.honey} />
    <rect x="52" y="82" width="156" height="92" rx="22" fill="#2b2156" />
    <g className="robot-eyes">
      <rect className="ns" x="78" y="108" width="34" height="34" rx="8" fill="#ff7eb6" />
      <path className="ns robot-glitch" d="M150 108h34v10h-12v8h12v16h-34v-12h10v-8h-10z" fill="#7df0ff" />
    </g>
    <path className="thin" d="M88 198h84M100 198v14M116 198v14M132 198v14M148 198v14M164 198v14M88 212h84" fill="none" />
    <path d="M60 230h140l-16 60H76Z" fill="#9b86d6" />
    <path className="thin" d="M92 252h76M98 270h64" fill="none" />
  </Art>;
}

// ---------- 鸿山博物馆 ----------

export function Column({ className = '', style }) {
  return <Art w={80} h={214} className={`ps-column ${className}`} style={style} shade={<>
    <rect x="4" y="198" width="72" height="16" rx="3" /><rect x="14" y="30" width="52" height="168" /><path d="M2 30Q2 16 16 16H64Q78 16 78 30Z" /><rect x="8" y="6" width="64" height="10" rx="2" />
  </>}>
    <rect x="4" y="198" width="72" height="16" rx="3" fill={C.stone} />
    <rect x="14" y="30" width="52" height="168" fill={C.cream} />
    {[24, 34, 46, 56].map(x => <path key={x} className="thin" d={`M${x} 34V194`} fill="none" />)}
    <path d="M2 30Q2 16 16 16H64Q78 16 78 30Z" fill={C.stone} />
    <circle className="thin" cx="12" cy="26" r="6" fill={C.cream} /><circle className="thin" cx="68" cy="26" r="6" fill={C.cream} />
    <rect x="8" y="6" width="64" height="10" rx="2" fill={C.stone} />
  </Art>;
}

// ---------- 联系我 ----------

const HULL = 'M50 4C78 30 82 90 76 168H24C18 90 22 30 50 4Z';
const FIN_L = 'M24 146L6 176Q4 186 14 182L30 168Z';
const FIN_R = 'M76 146L94 176Q96 186 86 182L70 168Z';
export function Rocket({ className = '', style }) {
  return <Art w={100} h={196} className={`ps-rocket ${className}`} style={style} shade={<><path d={FIN_L} /><path d={FIN_R} /><path d={HULL} /></>}>
    <path d={FIN_L} fill={C.clay} />
    <path d={FIN_R} fill={C.clay} />
    <path d={HULL} fill={C.cream} />
    <path d="M50 4C62 15 70 30 74 46H26C30 30 38 15 50 4Z" fill={C.clay} />
    <path d="M50 4C62 15 70 30 74 46H26C30 30 38 15 50 4Z" fill="url(#pat-dots)" className="ns" />
    <circle cx="50" cy="86" r="18" fill={C.honey} />
    <circle cx="50" cy="86" r="12" fill={C.lilac} />
    <path className="hl thin" d="M44 81q4-4 10-3" fill="none" />
    <path d="M24 128H76V142H24Z" fill={C.sky} />
    <path d="M24 128H76V142H24Z" fill="url(#pat-diamond)" className="ns" />
    <g className="ps-rocket-flame">
      <path d="M30 170C30 196 40 214 50 240C60 214 70 196 70 170Z" fill={C.clay} />
      <path className="thin" d="M38 170C38 188 44 202 50 220C56 202 62 188 62 170Z" fill={C.honey} />
    </g>
  </Art>;
}

// ---------- the planet: the full stop of "Leido.", then the page dial ----------

// The old planet game's PlanetBody (once in src/game/Art.jsx), without its 150 rim sprouts: at 50 to
// 170px across each sprout is under a pixel, and they were over half of the homepage's elements.
const TURF = { meadow: '#a3c48b', fair: '#e6c180', museum: '#bcc7a8', night: '#6f9098' };
const point = (angle, r) => `${(Math.sin(rad(angle)) * r).toFixed(1)} ${(-Math.cos(rad(angle)) * r).toFixed(1)}`;
// A stretch of the crust: a scalloped grass edge down to an inner arc.
function scallopBand(start, end, inner) {
  const steps = Math.round((end - start) / 1.5);
  let d = `M${point(start, R - 4)}`;
  for (let i = 0; i < steps; i++) {
    const a = start + (i + .5) * (end - start) / steps, b = start + (i + 1) * (end - start) / steps;
    d += ` Q${point(a, R + 12)} ${point(b, R - 4)}`;
  }
  return `${d} L${point(end, inner)} A${inner} ${inner} 0 0 0 ${point(start, inner)} Z`;
}
const PLANET_STAR = `M${Array.from({ length: 10 }, (_, i) => point(i * 36, i % 2 ? 7.6 : 17)).join(' L')}Z`;

export const PaperPlanet = memo(function PaperPlanet() {
  return <svg className="planet-body art" viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`} aria-hidden="true">
    <circle r={R - 40} fill="#d9ab80" />
    <circle r={R - 40} fill="url(#pat-pebbles)" className="ns" />
    <circle r={R - 150} fill="#c99470" />
    <circle className="thin" r={R - 168} fill="none" strokeDasharray="2 10" />
    <circle r={R - 300} fill="#b47e5c" />
    <circle r={R - 300} fill="url(#pat-pebbles)" className="ns" />
    <circle r={R - 480} fill="#9e6c4f" />
    {Array.from({ length: 16 }, (_, i) => <ellipse key={i} rx="46" ry="150" cy={-300} transform={`rotate(${i * 22.5})`} fill={i % 2 ? C.honey : C.clay} />)}
    <circle r="200" fill={C.cream} />
    {Array.from({ length: 8 }, (_, i) => <Leaf key={i} a={i * 45} l={150} w={42} fill={i % 2 ? C.leaf : C.leafDark} />)}
    <circle r="60" fill={C.honey} />
    <path d={PLANET_STAR} transform="scale(2.4)" fill={C.clay} />
    {zones.map(zone => <g key={zone.id}>
      <path d={scallopBand(zone.from, zone.to, R - 58)} fill={TURF[zone.world]} />
      <path d={scallopBand(zone.from, zone.to, R - 58)} fill={`url(#pat-${zone.world})`} className="ns" />
    </g>)}
  </svg>;
});
