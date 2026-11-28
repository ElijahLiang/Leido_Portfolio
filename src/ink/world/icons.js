// The interface's icons, drawn as the world is: one character a pixel, anything but '.' is ink.
// `icon(name, size)` gives an SVG `size` CSS pixels to the art pixel, filled with the current colour.
const ART = {
  // a four-pointed star: something collected
  star: ['....X....', '....X....', '...XXX...', '..XXXXX..', 'XXXXXXXXX', '..XXXXX..', '...XXX...', '....X....', '....X....'],
  // a compass rose: the star map
  map: ['.....X.....', '....XXX....', '...XX.XX...', '..XX...XX..', '.XX..X..XX.', 'XX..XXX..XX', '.XX..X..XX.', '..XX...XX..', '...XX.XX...', '....XXX....', '.....X.....'],
  // up, on a flame: the jet
  jet: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', '...XXX...', '...XXX...', '...XXX...', '.........', '..X.X.X..', '...X.X...'],
  // an open book: a design write-up
  doc: ['.XXXX.XXXX.', 'X....X....X', 'X.XX.X.XX.X', 'X....X....X', 'X.XX.X.XX.X', 'X....X....X', 'X.XX.X.XX.X', 'XXXXXXXXXXX', '....XXX....'],
  // a screen with a play mark: a demo
  demo: ['XXXXXXXXXXX', 'X.........X', 'X...X.....X', 'X...XXX...X', 'X...XXXXX.X', 'X...XXX...X', 'X...X.....X', 'X.........X', 'XXXXXXXXXXX'],
  // a notice
  about: ['..XXX..', '..XXX..', '.......', '.XXXX..', '..XXX..', '..XXX..', '..XXX..', '..XXX..', '.XXXXX.'],
  // an invader: a secret found
  egg: ['..X.....X..', '...X...X...', '..XXXXXXX..', '.XX.XXX.XX.', 'XXXXXXXXXXX', 'X.XXXXXXX.X', 'X.X.....X.X', '...XX.XX...'],
  // a roof: home
  home: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', '.XX...XX.', '.XX.X.XX.', '.XX.X.XX.'],
  close: ['XX.....XX', 'XXX...XXX', '.XXX.XXX.', '..XXXXX..', '...XXX...', '..XXXXX..', '.XXX.XXX.', 'XXX...XXX', 'XX.....XX'],
  right: ['...X...', '...XX..', 'XXXXXX.', 'XXXXXXX', 'XXXXXX.', '...XX..', '...X...'],
  play: ['X....', 'XXX..', 'XXXX.', 'XXXXX', 'XXXX.', 'XXX..', 'X....'],
  // a speaker, sounding and silenced
  sound: ['....X......', '...XX...X..', 'XXXXX.X..X.', 'XXXXX..X.X.', 'XXXXX..X.X.', 'XXXXX..X.X.', 'XXXXX.X..X.', '...XX...X..', '....X......'],
  mute: ['....X......', '...XX......', 'XXXXX.X...X', 'XXXXX..X.X.', 'XXXXX...X..', 'XXXXX..X.X.', 'XXXXX.X...X', '...XX......', '....X......'],
  // four ways: drag to walk
  move: ['....X....', '...XXX...', '....X....', '.X.....X.', 'XXX.X.XXX', '.X.....X.', '....X....', '...XXX...', '....X....'],
  // a touch: tap to go
  tap: ['..XXX..', '.X...X.', 'X..X..X', 'X.XXX.X', 'X..X..X', '.X...X.', '..XXX..']
};
ART.left = ART.right.map(row => [...row].reverse().join(''));

const SVG = 'http://www.w3.org/2000/svg';

// Sprites are icons in more than one colour: each character names an entry of `colors`.
export const SPRITES = {
  // the astronaut, seen from behind, pack on its back
  astronaut: {
    colors: { W: '#fff6d6', S: '#dde2de', V: '#3a94a6', O: '#c9523a', G: '#7d8796', D: '#55362a' },
    rows: ['...WWWWW...', '..WWWWWWW..', '..WVVVVVW..', '..WVVVVVW..', '..WWWWWWW..', '...OOOOO...', '.SGGGGGGGS.', '.SGGGGGGGS.', '.SGGGGGGGS.', '..WWWWWWW..', '..WW...WW..', '..DD...DD..']
  },
  flame: { colors: { Y: '#ffe08a', O: '#ee8a4a' }, rows: ['..YYY..', '..YYY..', '.OYYYO.', '..OYO..', '...O...'] },
  // an island to fly to: a tree, grass, rock tapering away beneath
  island: {
    colors: { T: '#4f8f4a', L: '#8cc35a', B: '#55362a', G: '#8cc35a', H: '#4f8f4a', P: '#4a3d5e', Q: '#322a45' },
    rows: ['.......LLL.......', '......LLTLL......', '......TLLTT......', '.......TBT.......', '....GGGGBGGGG....', '..GGGGGGGGGGGGG..', '.HHGGHHGGGHHGGHH.', '..PPPPPPPPPPPPP..', '...PPQPPPPPQPP...', '....QPPPPPPPQ....', '.....QPPPPPQ.....', '......QQPQQ......', '.......QQQ.......', '........Q........']
  }
};
export function sprite(name, size = 3) {
  const { rows, colors } = SPRITES[name], width = rows[0].length, svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', `0 0 ${width} ${rows.length}`);
  svg.setAttribute('width', width * size);
  svg.setAttribute('height', rows.length * size);
  svg.setAttribute('aria-hidden', 'true');
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      if (row[x] === '.') continue;
      let end = x;
      while (end < width && row[end] === row[x]) end++;
      const rect = document.createElementNS(SVG, 'rect');
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', end - x);
      rect.setAttribute('height', 1);
      rect.setAttribute('fill', colors[row[x]]);
      svg.append(rect);
      x = end - 1;
    }
  });
  return svg;
}
export function icon(name, size = 3) {
  const rows = ART[name], width = rows[0].length, svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', `0 0 ${width} ${rows.length}`);
  svg.setAttribute('width', width * size);
  svg.setAttribute('height', rows.length * size);
  svg.setAttribute('aria-hidden', 'true');
  // one rect for each run of ink along a row
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      if (row[x] === '.') continue;
      let end = x;
      while (end < width && row[end] !== '.') end++;
      const rect = document.createElementNS(SVG, 'rect');
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', end - x);
      rect.setAttribute('height', 1);
      svg.append(rect);
      x = end;
    }
  });
  return svg;
}
