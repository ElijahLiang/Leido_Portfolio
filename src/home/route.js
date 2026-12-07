// The homepage's stops and what a URL hash asks for. Pure: no DOM and no import.meta, so
// scripts/check-home.mjs can run it in Node.

// The snap stops of the pad, in order. No.01 owns two: its poster, then its lyre.
export const STOP_IDS = ['cover', 'music-elf', 'music-elf-lyre', 'sky-studio', 'rhythm', 'research', 'museum', 'about', 'contact'];

// The stop where each work's poster starts.
export const NUMBER_STOP = { '01': 1, '02': 3, '03': 4, '04': 5, '05': 6 };

// Hashes people arrive with: the stop ids, the old homepage's anchors and the project pages' names.
const ALIASES = new Map(Object.entries({
  cover: 0, home: 0, top: 0,
  works: 1, 'music-elf': 1,
  lyre: 2, 'music-elf-lyre': 2,
  'sky-studio': 3,
  rhythm: 4, 'rhythm-game-demo': 4,
  research: 5, 'ai-agent-game': 5,
  museum: 6, 'virtual-human': 6, 'embodied-intelligence': 6,
  about: 7,
  contact: 8,
}));

// '#about' → { stop: 7 }. '#open-03' also opens that work's sheet → { stop: 4, open: '03' };
// '#play-02' opens it straight into its mini-game → { stop: 3, open: '02', play: true }.
// Only 01-03 have a mini-game. Anything else, and an empty hash, gives null.
export function resolveHash(hash) {
  const key = String(hash ?? '').replace(/^#/, '').trim().toLowerCase();
  if (ALIASES.has(key)) return { stop: ALIASES.get(key) };
  const sheet = /^(open|play)-(0[1-5])$/.exec(key);
  if (!sheet) return null;
  const [, verb, number] = sheet;
  if (verb === 'open') return { stop: NUMBER_STOP[number], open: number };
  return number <= '03' ? { stop: NUMBER_STOP[number], open: number, play: true } : null;
}
