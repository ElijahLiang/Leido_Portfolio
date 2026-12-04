// Shared drawing bits: the palette, the pattern fills, the astronaut and the bar icons.
// Every drawing is an <svg class="art">; CSS (src/game/ink.css) gives all of its shapes
// the same warm-ink line, so only fills are written here. `thin`, `fine` and `ns` (no
// stroke) adjust the line; `hl` draws a paper-white highlight.
export const C = {
  ink: '#3d2f2b', cream: '#fbf5e8', paper: '#f3e7cf', wood: '#b47c55', bark: '#8a5a3c',
  leaf: '#8fb07e', leafDark: '#638a5c', moss: '#4f7350', clay: '#cf6e52', rose: '#e9a596',
  honey: '#e8bb5e', sky: '#a9cbd3', lilac: '#b6a4d0', plum: '#7c5c86', night: '#2b3454', stone: '#d8cfbb',
};

function Art({ w, h, className = '', children, box }) {
  return <svg className={`art ${className}`} width={w} height={h} viewBox={box ?? `0 0 ${w} ${h}`} overflow="visible" aria-hidden="true">{children}</svg>;
}

// Shared fills, referenced by url(#…) from any drawing on the page.
export function ArtDefs() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <pattern id="pat-diamond" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M8 0L16 8L8 16L0 8Z" fill="none" stroke="#fbf5e8" strokeWidth="1.4" /><circle cx="8" cy="8" r="1.6" fill="#fbf5e8" /></pattern>
      <pattern id="pat-dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.6" fill="#3d2f2b" opacity=".28" /><circle cx="11" cy="11" r="1.2" fill="#fbf5e8" opacity=".8" /></pattern>
      <pattern id="pat-stripes" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="5" height="12" fill="#fbf5e8" opacity=".55" /></pattern>
      <pattern id="pat-pebbles" width="60" height="44" patternUnits="userSpaceOnUse"><ellipse cx="12" cy="12" rx="6" ry="4" fill="#3d2f2b" opacity=".16" /><ellipse cx="42" cy="30" rx="4" ry="3" fill="#fbf5e8" opacity=".35" /><circle cx="30" cy="8" r="1.6" fill="#3d2f2b" opacity=".25" /><circle cx="52" cy="10" r="1.2" fill="#3d2f2b" opacity=".25" /><path d="M18 34q4-3 8 0" fill="none" stroke="#3d2f2b" strokeOpacity=".22" strokeWidth="1.4" /></pattern>
      <pattern id="pat-meadow" width="34" height="30" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="2.4" fill="#fbf5e8" opacity=".75" /><circle cx="8" cy="8" r="1" fill="#e8bb5e" /><path d="M22 24q2-5 6-6q-1 5-6 6z" fill="#4f7350" opacity=".35" /></pattern>
      <pattern id="pat-fair" width="24" height="20" patternUnits="userSpaceOnUse"><path d="M0 10l6-6l6 6l6-6l6 6" fill="none" stroke="#fbf5e8" strokeOpacity=".6" strokeWidth="2" /></pattern>
      <pattern id="pat-museum" width="40" height="22" patternUnits="userSpaceOnUse"><path d="M0 1H40M0 12H40M20 1V12M0 12V22" fill="none" stroke="#3d2f2b" strokeOpacity=".18" strokeWidth="1.6" /></pattern>
      <pattern id="pat-night" width="40" height="34" patternUnits="userSpaceOnUse"><path d="M10 6l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4z" fill="#f3d993" opacity=".7" /><circle cx="30" cy="24" r="1.4" fill="#fbf5e8" opacity=".6" /></pattern>
    </defs>
  </svg>;
}

// ---------- the player ----------

export function Astronaut() {
  return <div className="astronaut" aria-hidden="true">
    <div className="sprite">
      <Art w={96} h={108} className="astronaut-art">
        <g className="scarf">
          <path d="M44 50C34 47 26 54 16 51C10 49 6 45 2 47C6 53 12 58 19 59C29 60 36 57 45 57Z" fill={C.clay} />
          <path className="hl fine" d="M14 53q5 2 10 1M27 53q5 2 10 0" fill="none" />
        </g>
        <rect x="18" y="49" width="17" height="29" rx="6" fill={C.stone} />
        <path className="thin" d="M22 58h9M22 64h9" fill="none" />
        <g className="leg leg-back">
          <rect x="37" y="76" width="12" height="22" rx="5" fill="#ece3d2" />
          <rect x="34" y="94" width="18" height="9" rx="4.5" fill={C.bark} />
        </g>
        <rect x="29" y="45" width="40" height="40" rx="15" fill={C.cream} />
        <path className="thin" d="M31 72H67" fill="none" />
        <rect className="thin" x="44" y="69" width="9" height="6" rx="2" fill={C.honey} />
        <circle className="thin" cx="58" cy="58" r="5" fill={C.sky} />
        <path className="ns" d="M58 55l1 2.2 2.3.3-1.7 1.6.5 2.3-2.1-1.1-2.1 1.1.5-2.3-1.7-1.6 2.3-.3z" fill={C.cream} />
        <g className="leg leg-front">
          <rect x="49" y="76" width="12" height="22" rx="5" fill={C.cream} />
          <rect x="47" y="94" width="18" height="9" rx="4.5" fill={C.bark} />
        </g>
        <g className="arm">
          <rect x="57" y="51" width="11" height="23" rx="5.5" fill={C.cream} />
          <circle cx="62.5" cy="75" r="5.5" fill={C.honey} />
        </g>
        <rect x="33" y="45" width="32" height="8" rx="4" fill={C.honey} />
        <path className="thin" d="M37 8L33 -1" fill="none" />
        <circle cx="32.5" cy="-2.5" r="3.8" fill={C.clay} />
        <circle cx="49" cy="28" r="24" fill={C.cream} />
        <path className="thin" d="M27 34q22 10 44 0" fill="none" />
        <rect x="42" y="14" width="31" height="25" rx="12" fill="#d5e6e7" />
        <circle className="ns" cx="54" cy="27" r="2.1" fill={C.ink} />
        <circle className="ns" cx="65" cy="27" r="2.1" fill={C.ink} />
        <ellipse className="ns" cx="51" cy="32" rx="3" ry="1.8" fill={C.rose} />
        <ellipse className="ns" cx="68.5" cy="32" rx="2.6" ry="1.8" fill={C.rose} />
        <path className="thin" d="M58 32q1.6 1.6 3.2 0" fill="none" />
        <path className="hl thin" d="M47 20q5-4 11-3" fill="none" />
      </Art>
    </div>
  </div>;
}

// ---------- small drawn icons for the homepage bar ----------

export function Icon({ name }) {
  const shapes = {
    sound: <><path d="M3 9h4l5-4v14l-5-4H3z" /><path d="M15 8q3 4 0 8M18 5q6 7 0 14" fill="none" /></>,
    mute: <><path d="M3 9h4l5-4v14l-5-4H3z" /><path d="M15 9l6 6M21 9l-6 6" fill="none" /></>,
  };
  return <svg className={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true">{shapes[name]}</svg>;
}
