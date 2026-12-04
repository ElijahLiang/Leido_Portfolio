// What a visitor has done, kept in this browser: sound on or off, and which works' mini-games they
// have cleared. The homepage and /games share it.
const KEY = 'leido-home-v1';
const PLANET_KEY = 'leido-planet-v1'; // the old planet homepage's store, read once to move it over

// Each mini-game's work number.
export const numberOfGame = { lyre: '01', wind: '02', fire: '03', reel: '04', tune: '05' };

function load() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) return JSON.parse(saved);
    const planet = JSON.parse(localStorage.getItem(PLANET_KEY));
    if (!planet) return {};
    // The planet named its achievements after the games; keep the cleared ones and the sound setting.
    const moved = {
      muted: Boolean(planet.muted),
      cleared: [...new Set((Array.isArray(planet.achievements) ? planet.achievements : []).map(id => numberOfGame[id]).filter(Boolean))],
    };
    localStorage.setItem(KEY, JSON.stringify(moved));
    return moved;
  } catch {
    return {};
  }
}

// { muted: boolean, cleared: ['01', …] }
export function readProgress() {
  const data = load() ?? {};
  return {
    muted: Boolean(data.muted),
    cleared: Array.isArray(data.cleared) ? data.cleared.filter(number => typeof number === 'string') : [],
  };
}

export function saveProgress(patch) {
  const next = { ...readProgress(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* fine without it */ }
  return next;
}

export function markCleared(number) {
  const progress = readProgress();
  if (!number || progress.cleared.includes(number)) return progress;
  return saveProgress({ cleared: [...progress.cleared, number] });
}
