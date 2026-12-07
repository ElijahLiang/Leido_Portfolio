// Stop 0: the vermilion cover sheet with "Leido" cut out of it. Through the holes you see the No.01
// poster lying underneath (real DOM, one sheet down the pad). Home.jsx measures the word and hands
// the geometry in as `metrics` (engine.coverMetrics); until the serif has loaded the word is not cut
// at all, so the paper stays whole.
import { memo } from 'react';
import { posters, THEME } from '../works.js';

const MARKS = { about: 'Hi', contact: '@' };
const TABS = posters.filter(poster => poster.id !== 'cover');

function Cover({ metrics, fontsReady, go, onHint }) {
  const { W, H, F, x, base, r, ring, shadow } = metrics;
  const box = { x: -30, y: -30, width: W + 60, height: H + 60 };
  const word = strokeWidth => fontsReady && <text className="cv-nm" x={x} y={base} fontSize={F} fontFamily="Instrument Serif" fill="black" stroke="black" strokeWidth={strokeWidth} strokeLinejoin="round">Leido</text>;
  return <div className="pz pz-cover">
    <svg className="cv-sheet" width="100%" height="100%" aria-hidden="true">
      <defs>
        <filter id="cv-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 .24  0 0 0 0 .18  0 0 0 0 .16  0 0 0 .5 0" />
        </filter>
        {/* the hole is the word grown by r; the paper's own edge sits one ink ring further out */}
        <mask id="cv-cutA" maskUnits="userSpaceOnUse" {...box}><rect {...box} fill="white" />{word(2 * r)}</mask>
        <mask id="cv-cutB" maskUnits="userSpaceOnUse" {...box}><rect {...box} fill="white" />{word(2 * r + 2 * ring)}</mask>
      </defs>
      {/* the sheet's thickness, falling into the holes */}
      <rect {...box} fill="#2a0c04" fillOpacity=".85" mask="url(#cv-cutA)" transform={`translate(${shadow.dx.toFixed(2)} ${shadow.dy.toFixed(2)})`} />
      <rect {...box} fill="#3d2f2b" mask="url(#cv-cutA)" />
      <rect {...box} fill="#d9542f" mask="url(#cv-cutB)" />
      <rect {...box} filter="url(#cv-grain)" mask="url(#cv-cutB)" opacity=".6" />
    </svg>

    <h1 className="sr-only">Leido 的游戏作品集</h1>
    <p className="cv-kicker">Game Design &amp; Creative Development</p>
    <div className="cv-say">
      <p className="cv-big">游戏作品集</p>
      <p className="cv-sub">收录 5 个游戏与交互实验项目，<br />涵盖音乐机制、叙事原型与 AI 角色系统。</p>
    </div>

    {/* index tabs along the pad's foot, one per poster, each in its poster's paper */}
    <nav className="cv-tabs" aria-label="作品目录">
      {TABS.map(poster => <button
        key={poster.id}
        type="button"
        className="cv-tab"
        style={{ '--tab-bg': THEME[poster.id].bg, '--tab-fg': THEME[poster.id].fg }}
        onClick={() => go(poster.start, { jump: true })}
        onPointerEnter={event => { if (event.pointerType === 'mouse') onHint('hover'); }}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) onHint('focus'); }}
      >
        <i>{poster.number ?? MARKS[poster.id]}</i>
        <b>{poster.short}</b>
        {poster.number === '01' && <span className="cv-new">新作</span>}
      </button>)}
    </nav>
    <button type="button" className="cv-cue" onClick={() => go(1)} aria-label="浏览第一个作品">浏览作品 <i aria-hidden="true">↓</i></button>
  </div>;
}

export default memo(Cover);
