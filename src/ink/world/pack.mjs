// Saves a baked world as one compact file, and brings it back.
//
// Baking the islands in the browser takes seconds on a laptop and far longer on a phone. The work
// is the same every time, so it is done once when the site is built (scripts/bake-world.mjs) and
// the page downloads the result instead.
//
// A file is a little-endian u32 header length, a JSON header, then the sections it lists, each
// gzipped. Before gzip every column is turned into bytes that repeat: numbers that change little
// are kept as the difference from the one before, and multi-byte numbers are split into planes
// (all the low bytes, then all the high ones). Nothing here needs more than gzip to read back.
//   - where each splat is: one grid for the whole world, STEP apart (within 1e-4 of where it was
//     made, the tolerance of Ink Studio's own splat codec), as the step from the splat before
//   - its shape: Ink Studio's axial covariance (an axis and two sizes, exactly as its splat codec
//     makes and reads them, so the floats are the same bit for bit). The axis is nearly always the
//     surface normal the splat already carries (its form, else its facing), so only the difference
//     from that is kept
//   - its colour: one of the world's few colours, ranked by how often each is used for the splat's
//     ramp and light band, so the rank is nearly always 0
//   - which way it faces (`world.pix`): the two smaller components and a small correction to the
//     largest, which a unit vector all but fixes; or, as for its form, how many splats back the
//     same one last appeared
//   - what is solid (`world.solid`, see solid.mjs): a bit a cell, then the heights the tops of
//     things reach
// Everything but the positions reads back exactly as version 2 did (and the positions within the
// same 1e-4), so the page draws the same world from about two thirds of the bytes. `pack` can also
// trade a little exactness for size (see its options). Runs in Node and in the browser: the caller
// supplies gzip and gunzip. (`K`, Ink Studio's kit, is no longer needed; it stays in the arguments
// so the callers need not change.)
const VERSION = 3;
// what a world is besides its per-splat arrays: plain data, kept as it is
const META = ['ramps', 'rampOff', 'pats', 'bg', 'seed', 'pal', 'palName', 'dither', 'fog', 'outline', 'radius', 'cam', 'detail', 'look'];
const STRIDE = 16; // numbers a splat row
const COV = [4, 5, 6, 8, 9, 10]; // where its covariance is in a row; 7 is its colour, 0..2 where it is
const OTHER = [3, 11, 12, 13, 14, 15]; // opacity, then what it does (kind and flags) and how
const STEP = 1 / 6000; // the position grid
const COVARIANCE_ERROR = 0.004; // the splat codec's default
const LIT = 40000; // how lit a splat is, 0..1.6, as a u16
const UNIT = 32767; // a component of a unit vector, as an i16
const FORM = 32000; // the two form numbers are -1..1, or 9 for "none"
const NONE = 32767;
const REACH = 16; // how far back a repeated facing or form is looked for
const BANDS = 8; // light bands a ramp is split into, to rank colours

const zig = v => (v << 1) ^ (v >> 31);
const unzig = z => (z >>> 1) ^ -(z & 1);
const bytesOf = array => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
const concat = parts => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of parts) { out.set(bytesOf(part), at); at += part.byteLength; }
  return out;
};
// the low `size` bytes of each number, a plane a byte
function planes(values, size) {
  const n = values.length, out = new Uint8Array(n * size);
  for (let k = 0; k < size; k++) for (let i = 0, at = k * n; i < n; i++) out[at + i] = values[i] >>> (8 * k);
  return out;
}
function unplane(bytes, n, size) {
  const out = new Uint32Array(n), p0 = bytes.subarray(0, n), p1 = bytes.subarray(n, 2 * n), p2 = bytes.subarray(2 * n, 3 * n), p3 = bytes.subarray(3 * n, 4 * n);
  if (size === 1) out.set(p0);
  else if (size === 2) for (let i = 0; i < n; i++) out[i] = p0[i] | p1[i] << 8;
  else if (size === 3) for (let i = 0; i < n; i++) out[i] = p0[i] | p1[i] << 8 | p2[i] << 16;
  else for (let i = 0; i < n; i++) out[i] = (p0[i] | p1[i] << 8 | p2[i] << 16 | p3[i] << 24) >>> 0;
  return out;
}
const sizeOf = values => { let max = 0; for (const v of values) if (v > max) max = v; return max < 256 ? 1 : max < 65536 ? 2 : max < 16777216 ? 3 : 4; };
const lightBand = (ramp, lit, scale) => ramp * 64 + Math.min(63, Math.floor((lit / scale) * BANDS));

// ---- Ink Studio's axial covariance, as its splat codec (src/splat-codec.js, version 1) makes and reads it
const AXIS_LEVELS = 2047, LOG_STEPS = 512, LOG_ORIGIN = -64;
const fractionalPowers = Float64Array.from({ length: LOG_STEPS }, (_, i) => 2 ** (i / LOG_STEPS));
const integerPowers = Float64Array.from({ length: 65536 / LOG_STEPS }, (_, i) => 2 ** (LOG_ORIGIN + i));
const variance = log => integerPowers[log >>> 9] * fractionalPowers[log & (LOG_STEPS - 1)];
function octDirection(u, v, direction) {
  let x = u * (2 / AXIS_LEVELS) - 1, y = v * (2 / AXIS_LEVELS) - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) { const oldX = x; x = (1 - Math.abs(y)) * Math.sign(x || 1); y = (1 - Math.abs(oldX)) * Math.sign(y || 1); }
  const scale = 1 / Math.sqrt(x * x + y * y + z * z);
  direction[0] = x * scale; direction[1] = y * scale; direction[2] = z * scale;
}
// an axis word (u | v << 11) for a direction; an axis has no sign
function axisWord(x, y, z) {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
  if (sum) { x /= sum; y /= sum; z /= sum; }
  if (z < 0) { x = -x; y = -y; }
  return Math.round((x * 0.5 + 0.5) * AXIS_LEVELS) | Math.round((y * 0.5 + 0.5) * AXIS_LEVELS) << 11;
}
// -> false, or [axis word, log size across, log size along] in `result`
function axialWords(data, index, direction, result) {
  const a = data[index + 4], b = data[index + 5], c = data[index + 6], d = data[index + 8], e = data[index + 9], f = data[index + 10];
  const trace = a + d + f, normSquared = a * a + d * d + f * f + 2 * (b * b + c * c + e * e), mean = trace / 3;
  const spread = Math.sqrt(Math.max(0, 1.5 * (normSquared - trace * mean)));
  const aa = a - mean, dd = d - mean, ff = f - mean;
  const sign = aa * (dd * ff - e * e) - b * (b * ff - c * e) + c * (b * e - c * dd) < 0 ? -1 : 1;
  const plane = mean - (sign * spread) / 3, axis = mean + sign * spread * (2 / 3);
  const lp = Math.round((Math.log2(plane) - LOG_ORIGIN) * LOG_STEPS), la = Math.round((Math.log2(axis) - LOG_ORIGIN) * LOG_STEPS);
  if (!(lp >= 0 && lp <= 65535 && la >= 0 && la <= 65535)) return false;
  const dx = a - plane, dy = d - plane, dz = f - plane;
  let x = dx, y = b, z = c;
  if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) >= Math.abs(dz)) { x = b; y = dy; z = e; }
  else if (Math.abs(dz) > Math.abs(dx)) { x = c; y = e; z = dz; }
  const word = axisWord(x, y, z);
  octDirection(word & AXIS_LEVELS, word >>> 11, direction);
  [x, y, z] = direction;
  const across = variance(lp), along = variance(la), delta = along - across;
  const ex = Math.fround(across + delta * x * x) - a, ey = Math.fround(across + delta * y * y) - d, ez = Math.fround(across + delta * z * z) - f;
  const exy = Math.fround(delta * x * y) - b, exz = Math.fround(delta * x * z) - c, eyz = Math.fround(delta * y * z) - e;
  const errorSquared = ex * ex + ey * ey + ez * ez + 2 * (exy * exy + exz * exz + eyz * eyz);
  if (!(errorSquared <= COVARIANCE_ERROR * COVARIANCE_ERROR * normSquared)) return false;
  const axialVariance = x * (a * x + b * y + c * z) + y * (b * x + d * y + e * z) + z * (c * x + e * y + f * z);
  if (Math.abs(along - axialVariance) > Math.min(along, axialVariance) * 0.01) return false;
  result[0] = word; result[1] = lp; result[2] = la;
  return true;
}
function writeAxial(data, index, word, lp, la, direction) {
  octDirection(word & AXIS_LEVELS, word >>> 11, direction);
  const across = variance(lp), along = variance(la), delta = along - across, [x, y, z] = direction;
  data[index + 4] = across + delta * x * x; data[index + 5] = delta * x * y; data[index + 6] = delta * x * z;
  data[index + 8] = across + delta * y * y; data[index + 9] = delta * y * z; data[index + 10] = across + delta * z * z;
}
// octahedral with z up, both halves (for facingBits)
function unfoldZ(u, v, out) {
  let x = u, y = v;
  const z = 1 - Math.abs(u) - Math.abs(v);
  if (z < 0) { x = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1); y = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1); }
  const length = Math.hypot(x, y, z);
  out[0] = x / length; out[1] = y / length; out[2] = z / length;
}
// the axis a splat most likely has, from what is read before it: its form if it has one, else its facing (-1: neither)
function likelyAxis(form, facing, i) {
  const fa = form[i * 2], fb = form[i * 2 + 1];
  if (fa !== NONE) {
    // (form is octahedral with y up, as the builder writes it)
    const a = fa / FORM, b = fb / FORM, y = 1 - Math.abs(a) - Math.abs(b);
    return y < 0 ? axisWord((1 - Math.abs(b)) * (a >= 0 ? 1 : -1), y, (1 - Math.abs(a)) * (b >= 0 ? 1 : -1)) : axisWord(a, y, b);
  }
  const x = facing[i * 3], y = facing[i * 3 + 1], z = facing[i * 3 + 2];
  return x || y || z ? axisWord(x / UNIT, y / UNIT, z / UNIT) : -1;
}

// a list of `width` numbers a splat, each one either how far back the same numbers last were (1..REACH) or 0 and new
function repeats(values, width, n) {
  const back = new Uint8Array(n), fresh = [];
  for (let i = 0; i < n; i++) {
    let found = 0;
    for (let k = 1; k <= REACH && k <= i && !found; k++) {
      let same = true;
      for (let c = 0; c < width && same; c++) same = values[(i - k) * width + c] === values[i * width + c];
      if (same) found = k;
    }
    back[i] = found;
    if (!found) fresh.push(i);
  }
  return { back, fresh };
}

// `options` may trade exactness for size (measured: neither changes what the page draws more than the
// position grid already does): litBits (16: as version 2 kept it, 40000 steps a unit; 12: 4095 steps over
// 0..1.6) and facingBits (0: exact; 10: octahedral, within 0.23 degrees)
export function pack(world, K, gzip, { litBits = 16, facingBits = 0 } = {}) {
  const n = world.count, pix = world.pix, data = world.data;
  const sections = [], header = { version: VERSION, count: n };
  const litScale = litBits >= 16 ? LIT : ((1 << litBits) - 1) / 1.6;
  header.lit = litScale;
  const put = (name, ...parts) => sections.push([name, concat(parts)]);

  // ---- how each splat is coloured per pixel (`world.pix`, eight floats): read first, the rows are predicted from it
  const ramp = new Uint8Array(n), pat = new Uint8Array(n), lit = new Uint16Array(n), facing = new Int16Array(n * 3), form = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    if (pix[o] > 255 || pix[o + 2] > 255 || pix[o + 1] < 0 || pix[o + 1] * litScale > 65535) throw new RangeError('A splat does not fit the packed pattern columns');
    ramp[i] = pix[o]; lit[i] = Math.round(pix[o + 1] * litScale); pat[i] = pix[o + 2];
    for (let k = 0; k < 3; k++) facing[i * 3 + k] = Math.round(pix[o + 3 + k] * UNIT);
    for (let k = 0; k < 2; k++) form[i * 2 + k] = pix[o + 6 + k] === 9 ? NONE : Math.round(pix[o + 6 + k] * FORM);
  }
  put('ramp', ramp);
  put('pat', pat);
  put('lit', planes(lit, 2));
  {
    const { back, fresh } = repeats(form, 2, n);
    put('form', back, Int16Array.from(fresh.flatMap(i => [form[i * 2], form[i * 2 + 1]])));
    header.form = fresh.length;
  }
  if (facingBits) {
    // octahedral: two numbers of `facingBits`, zigzagged (both 0 and a mark of 1 in `none`: no facing); the reader's
    // facing (rounded back to i16s) is what the axis is then predicted from, so it is put back in `facing` here
    const levels = (1 << (facingBits - 1)) - 1, oct = new Uint16Array(n * 2), unit = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const x = pix[i * 8 + 3], y = pix[i * 8 + 4], z = pix[i * 8 + 5];
      if (!x && !y && !z) { oct[i * 2] = oct[i * 2 + 1] = 0xffff; facing[i * 3] = facing[i * 3 + 1] = facing[i * 3 + 2] = 0; continue; }
      const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
      let u = x / sum, v = y / sum;
      if (z < 0) { const ou = u; u = (1 - Math.abs(v)) * (ou >= 0 ? 1 : -1); v = (1 - Math.abs(ou)) * (v >= 0 ? 1 : -1); }
      const qu = Math.round(u * levels), qv = Math.round(v * levels);
      oct[i * 2] = zig(qu); oct[i * 2 + 1] = zig(qv);
      unfoldZ(qu / levels, qv / levels, unit);
      for (let k = 0; k < 3; k++) facing[i * 3 + k] = Math.round(unit[k] * UNIT);
    }
    const { back, fresh } = repeats(oct, 2, n);
    put('facing', back, planes(Uint16Array.from(fresh, i => oct[i * 2]), 2), planes(Uint16Array.from(fresh, i => oct[i * 2 + 1]), 2));
    header.facing = [fresh.length, 0, facingBits];
  } else {
    // which component is largest and its sign (0..5; 6: no facing), the other two, and the largest less what a unit vector makes it
    const { back, fresh } = repeats(facing, 3, n), m = fresh.length;
    const tag = new Uint8Array(m), a = new Uint16Array(m), b = new Uint16Array(m), fix = new Uint8Array(m), far = [];
    fresh.forEach((i, j) => {
      const x = facing[i * 3], y = facing[i * 3 + 1], z = facing[i * 3 + 2];
      if (!x && !y && !z) { tag[j] = 6; return; }
      const big = Math.abs(y) > Math.abs(x) ? (Math.abs(z) > Math.abs(y) ? 2 : 1) : (Math.abs(z) > Math.abs(x) ? 2 : 0);
      const p = facing[i * 3 + (big + 1) % 3], q = facing[i * 3 + (big + 2) % 3];
      tag[j] = big * 2 + (facing[i * 3 + big] < 0 ? 1 : 0);
      a[j] = p; b[j] = q;
      const r = zig(Math.abs(facing[i * 3 + big]) - Math.round(Math.sqrt(Math.max(0, UNIT * UNIT - p * p - q * q))));
      if (r < 255) fix[j] = r; else { fix[j] = 255; far.push(r); }
    });
    put('facing', back, tag, planes(a, 2), planes(b, 2), fix, planes(Uint32Array.from(far), 4));
    header.facing = [m, far.length];
  }

  // ---- the splat rows (`world.data`, sixteen floats)
  header.origin = [0, 1, 2].map(k => { let low = Infinity; for (let i = 0; i < n; i++) low = Math.min(low, data[i * STRIDE + k]); return Math.floor(low / STEP) * STEP; });
  header.position = [0, 1, 2].map(k => {
    const steps = new Uint32Array(n);
    for (let i = 0, last = 0; i < n; i++) {
      const value = data[i * STRIDE + k];
      if (!Number.isFinite(value)) throw new TypeError('Splat position must be finite');
      const q = Math.round((value - header.origin[k]) / STEP);
      steps[i] = zig(q - last); last = q;
    }
    const size = sizeOf(steps);
    put('xyz'[k], planes(steps, size));
    return size;
  });
  {
    const du = new Uint16Array(n), dv = new Uint16Array(n), across = new Uint16Array(n), along = new Uint16Array(n), exact = new Uint8Array(n), raw = [];
    const direction = [0, 0, 0], result = [0, 0, 0];
    for (let i = 0, last = 1023 | 1023 << 11; i < n; i++) {
      if (!axialWords(data, i * STRIDE, direction, result)) { exact[i] = 1; for (const f of COV) raw.push(data[i * STRIDE + f]); continue; }
      let guess = likelyAxis(form, facing, i);
      if (guess < 0) guess = last;
      du[i] = zig((result[0] & AXIS_LEVELS) - (guess & AXIS_LEVELS)); dv[i] = zig((result[0] >>> 11) - (guess >>> 11));
      across[i] = result[1]; along[i] = zig(result[2] - result[1]);
      last = result[0];
    }
    put('axis', planes(du, 2), planes(dv, 2));
    put('size', planes(across, 2), planes(along, 2), exact, Float32Array.from(raw));
    header.exact = raw.length / COV.length;
  }
  {
    const words = new Uint32Array(data.buffer, data.byteOffset, n * STRIDE);
    const colours = [...new Set(Array.from({ length: n }, (_, i) => words[i * STRIDE + 7]))];
    if (colours.length < 256) {
      const index = new Map(colours.map((word, k) => [word, k])), counts = new Map();
      for (let i = 0; i < n; i++) {
        const band = lightBand(ramp[i], lit[i], litScale), k = index.get(words[i * STRIDE + 7]);
        if (!counts.has(band)) counts.set(band, new Map());
        counts.get(band).set(k, (counts.get(band).get(k) ?? 0) + 1);
      }
      const table = [], rank = new Map();
      for (const [band, uses] of [...counts].sort((p, q) => p[0] - q[0])) {
        const order = [...uses].sort((p, q) => q[1] - p[1] || p[0] - q[0]).map(([k]) => k);
        table.push(band & 255, band >>> 8, order.length, ...order);
        rank.set(band, new Map(order.map((k, r) => [k, r])));
      }
      put('colour', Uint8Array.from(table), Uint8Array.from({ length: n }, (_, i) => rank.get(lightBand(ramp[i], lit[i], litScale)).get(index.get(words[i * STRIDE + 7]))));
      header.colours = [colours, table.length];
    } else put('colour', planes(Uint32Array.from({ length: n }, (_, i) => words[i * STRIDE + 7]), 4));
    // the rest of a row: each column a constant, an index into a few values, the rows where it is not 0, or all of it
    header.fields = [];
    const parts = [];
    for (const field of OTHER) {
      const column = Uint32Array.from({ length: n }, (_, i) => words[i * STRIDE + field]), distinct = [...new Set(column)];
      if (distinct.length === 1) header.fields.push([field, 'same', distinct[0]]);
      else if (distinct.length < 256) {
        const index = new Map(distinct.map((word, k) => [word, k]));
        header.fields.push([field, 'few', distinct]);
        parts.push(Uint8Array.from(column, word => index.get(word)));
      } else {
        const rows = []; for (let i = 0; i < n; i++) if (column[i]) rows.push(i);
        if (rows.length < n / 8) {
          const gaps = Uint32Array.from(rows, (row, k) => row - (k ? rows[k - 1] : 0)), size = sizeOf(gaps);
          header.fields.push([field, 'some', rows.length, size]);
          parts.push(planes(gaps, size), planes(Uint32Array.from(rows, row => column[row]), 4));
        } else { header.fields.push([field, 'all']); parts.push(planes(column, 4)); }
      }
    }
    put('fields', ...parts);
  }

  // ---- who each splat belongs to, which move, and what is solid
  put('parts', Uint16Array.from(world.parts.of)); // (as they are: they come in long runs, which gzip takes as well either way)
  const gaps = list => planes(Uint32Array.from(list, (v, k) => zig(v - (k ? list[k - 1] : 0))), 4);
  put('lists', gaps(world.moving), gaps(world.back));
  header.lists = [world.moving.length, world.back.length];
  {
    // a bit a cell (open or not); then the byte of each cell that is not open but has an open one (or the grid's
    // edge) above it: where solid.mjs keeps how high a surface reaches; then any partial cell that is not a top
    const solid = world.solid, total = solid.grids.reduce((sum, grid) => sum + grid.cells.length, 0);
    const bits = new Uint8Array(Math.ceil(total / 8)), tops = [], odd = [];
    let base = 0, last = 0;
    for (const { cells, nx, nz } of solid.grids) {
      const layer = nx * nz;
      for (let i = 0; i < cells.length; i++) {
        if (!cells[i]) continue;
        bits[(base + i) >> 3] |= 1 << ((base + i) & 7);
        if (i + layer >= cells.length || !cells[i + layer]) tops.push(cells[i]);
        else if (cells[i] !== 255) { odd.push(base + i - last, cells[i]); last = base + i; }
      }
      base += cells.length;
    }
    put('solid', bits, Uint8Array.from(tops), planes(Uint32Array.from(odd), 4));
    header.solid = { cell: solid.cell, grids: solid.grids.map(({ id, x0, y0, z0, nx, ny, nz }) => ({ id, x0, y0, z0, nx, ny, nz })), tops: tops.length, odd: odd.length / 2 };
  }

  header.meta = Object.fromEntries(META.map(key => [key, world[key]]));
  header.parts = world.parts.names;
  const zipped = sections.map(([name, bytes]) => [name, bytes.length, gzip(bytes)]);
  header.sections = zipped.map(([name, raw, bytes]) => [name, raw, bytes.length]);
  const head = new TextEncoder().encode(JSON.stringify(header));
  const file = new Uint8Array(4 + head.length + zipped.reduce((sum, [, , bytes]) => sum + bytes.length, 0));
  new DataView(file.buffer).setUint32(0, head.length, true);
  file.set(head, 4);
  let at = 4 + head.length;
  for (const [, , bytes] of zipped) { file.set(bytes, at); at += bytes.length; }
  return file;
}

// -> { world, parts: { names, of }, solid: { cell, grids } }: a world as the builder would
// have finished it, the rig part each of its splats belongs to, and the grids of what is solid in
// it. `gunzip` may be asynchronous.
export async function unpack(file, K, gunzip) {
  const length = new DataView(file.buffer, file.byteOffset).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + length)));
  if (header.version !== VERSION) throw new Error(`This is a version ${header.version} world; the page reads version ${VERSION}`);
  let at = 4 + length;
  const pending = header.sections.map(([name, raw, bytes]) => {
    const slice = file.subarray(at, at += bytes);
    return Promise.resolve(gunzip(slice)).then(out => {
      if (out.length !== raw) throw new RangeError(`The world's ${name} section is ${out.length} bytes, not ${raw}`);
      return [name, new Uint8Array(out.buffer, out.byteOffset, out.byteLength)]; // (a plain view: Node's Buffer slices without copying)
    });
  });
  const s = Object.fromEntries(await Promise.all(pending));
  const n = header.count, pix = new Float32Array(n * 8), data = new Float32Array(n * STRIDE), words = new Uint32Array(data.buffer);

  // Each splat in one pass: its form and facing, then what is predicted from them (its pattern
  // columns, its colour, its covariance). Its position follows in a second pass.
  const lit = unplane(s.lit, n, 2), form = new Int16Array(n * 2), facing = new Int16Array(n * 3), litScale = header.lit;
  const formBack = s.form, formFresh = new Int16Array(s.form.slice(n).buffer);
  const f = s.facing, [m, farCount, octBits] = header.facing, facingBack = f.subarray(0, n);
  // (exact facings: tag, the two smaller components in planes, the fix; octahedral ones: two planes of u, two of v)
  const tag = f.subarray(n, n + m), a0 = f.subarray(n + m, n + 2 * m), a1 = f.subarray(n + 2 * m, n + 3 * m), b0 = f.subarray(n + 3 * m, n + 4 * m), b1 = f.subarray(n + 4 * m, n + 5 * m);
  const fix = f.subarray(n + 5 * m, n + 6 * m), far = octBits ? null : unplane(f.subarray(n + 6 * m), farCount, 4);
  const octU = octBits ? unplane(f.subarray(n, n + 2 * m), m, 2) : null, octV = octBits ? unplane(f.subarray(n + 2 * m), m, 2) : null, levels = (1 << (octBits - 1)) - 1;
  const ramp = s.ramp, pat = s.pat, axis = s.axis, size = s.size, exact = size.subarray(4 * n, 5 * n), raw = new Float32Array(size.slice(5 * n).buffer);
  const unit = [0, 0, 0], direction = [0, 0, 0];
  // each light band's colours, most used first, end to end in `table`; where each band's begin in `first`
  const c = s.colour, [colours, tableBytes] = header.colours ?? [null, 0], first = new Int32Array(256 * 64), ranked = [];
  for (let p = 0; p < tableBytes; p += 3 + c[p + 2]) { first[c[p] | c[p + 1] << 8] = ranked.length; for (let k = 0; k < c[p + 2]; k++) ranked.push(colours[c[p + 3 + k]]); }
  const table = Uint32Array.from(ranked), rank = c.subarray(tableBytes), plainColours = colours ? null : unplane(c, n, 4);
  for (let i = 0, j = 0, jf = 0, k = 0, r = 0, last = 1023 | 1023 << 11; i < n; i++) {
    const o2 = i * 2, o3 = i * 3, o8 = i * 8, o16 = i * STRIDE;
    if (formBack[i]) { const from = o2 - formBack[i] * 2; form[o2] = form[from]; form[o2 + 1] = form[from + 1]; }
    else { form[o2] = formFresh[jf++]; form[o2 + 1] = formFresh[jf++]; }
    if (facingBack[i]) { const from = o3 - facingBack[i] * 3; facing[o3] = facing[from]; facing[o3 + 1] = facing[from + 1]; facing[o3 + 2] = facing[from + 2]; }
    else {
      if (octBits) {
        if (octU[j] !== 0xffff) { unfoldZ(unzig(octU[j]) / levels, unzig(octV[j]) / levels, unit); facing[o3] = Math.round(unit[0] * UNIT); facing[o3 + 1] = Math.round(unit[1] * UNIT); facing[o3 + 2] = Math.round(unit[2] * UNIT); }
      } else if (tag[j] !== 6) {
        const t = tag[j], p = (a0[j] | a1[j] << 8) << 16 >> 16, q = (b0[j] | b1[j] << 8) << 16 >> 16, z = fix[j] === 255 ? far[k++] : fix[j];
        const largest = Math.round(Math.sqrt(Math.max(0, UNIT * UNIT - p * p - q * q))) + ((z >>> 1) ^ -(z & 1)), value = t & 1 ? -largest : largest;
        if (t < 2) { facing[o3] = value; facing[o3 + 1] = p; facing[o3 + 2] = q; }
        else if (t < 4) { facing[o3 + 1] = value; facing[o3 + 2] = p; facing[o3] = q; }
        else { facing[o3 + 2] = value; facing[o3] = p; facing[o3 + 1] = q; }
      }
      j++;
    }
    const fa = form[o2], fb = form[o2 + 1];
    pix[o8] = ramp[i]; pix[o8 + 1] = lit[i] / litScale; pix[o8 + 2] = pat[i];
    pix[o8 + 3] = facing[o3] / UNIT; pix[o8 + 4] = facing[o3 + 1] / UNIT; pix[o8 + 5] = facing[o3 + 2] / UNIT;
    pix[o8 + 6] = fa === NONE ? 9 : fa / FORM; pix[o8 + 7] = fb === NONE ? 9 : fb / FORM;
    words[o16 + 7] = colours ? table[first[lightBand(ramp[i], lit[i], litScale)] + rank[i]] : plainColours[i];
    if (exact[i]) { for (const field of COV) data[o16 + field] = raw[r++]; continue; }
    let guess = likelyAxis(form, facing, i);
    if (guess < 0) guess = last;
    const u = (guess & AXIS_LEVELS) + unzig(axis[i] | axis[n + i] << 8), v = (guess >>> 11) + unzig(axis[2 * n + i] | axis[3 * n + i] << 8), lp = size[i] | size[n + i] << 8;
    last = u | v << 11;
    writeAxial(data, o16, last, lp, lp + unzig(size[2 * n + i] | size[3 * n + i] << 8), direction);
  }
  // where each splat is: three columns of steps in planes
  {
    const [sx, sy, sz] = header.position, [ox, oy, oz] = header.origin, X = s.x, Y = s.y, Z = s.z;
    const read = (bytes, size, i) => size === 2 ? bytes[i] | bytes[n + i] << 8 : size === 3 ? bytes[i] | bytes[n + i] << 8 | bytes[2 * n + i] << 16 : size === 1 ? bytes[i] : (bytes[i] | bytes[n + i] << 8 | bytes[2 * n + i] << 16 | bytes[3 * n + i] << 24) >>> 0;
    for (let i = 0, x = 0, y = 0, z = 0, o = 0; i < n; i++, o += STRIDE) {
      const dx = read(X, sx, i), dy = read(Y, sy, i), dz = read(Z, sz, i);
      x += (dx >>> 1) ^ -(dx & 1); y += (dy >>> 1) ^ -(dy & 1); z += (dz >>> 1) ^ -(dz & 1);
      data[o] = ox + x * STEP; data[o + 1] = oy + y * STEP; data[o + 2] = oz + z * STEP;
    }
  }
  // the rest of each row
  {
    const f = s.fields;
    let p = 0;
    // (the columns that are one value or a few go in one pass)
    const each = [];
    for (const [field, kind, value, size] of header.fields) {
      if (kind === 'same') each.push([field, Uint32Array.of(value), new Uint8Array(n)]);
      else if (kind === 'few') { each.push([field, Uint32Array.from(value), f.subarray(p, p + n)]); p += n; }
      else if (kind === 'some') {
        const gaps = unplane(f.subarray(p, p += value * size), value, size), values = unplane(f.subarray(p, p += value * 4), value, 4);
        for (let k = 0, row = 0; k < value; k++) { row += gaps[k]; words[row * STRIDE + field] = values[k]; }
      } else { const column = unplane(f.subarray(p, p += 4 * n), n, 4); for (let i = 0; i < n; i++) words[i * STRIDE + field] = column[i]; }
    }
    for (let i = 0, o = 0; i < n; i++, o += STRIDE) for (let e = 0; e < each.length; e++) { const [field, values, index] = each[e]; words[o + field] = values[index[i]]; }
  }

  // who each splat belongs to, which move, and what is solid
  const parts = new Uint16Array(s.parts.slice().buffer);
  const [movingCount, backCount] = header.lists, list = (bytes, count) => { const z = unplane(bytes, count, 4), out = new Int32Array(count); for (let i = 0, v = 0; i < count; i++) out[i] = v += unzig(z[i]); return out; };
  const moving = list(s.lists, movingCount), back = list(s.lists.subarray(4 * movingCount), backCount);
  const grids = header.solid.grids, total = grids.reduce((sum, grid) => sum + grid.nx * grid.ny * grid.nz, 0), setBytes = Math.ceil(total / 8);
  const room = new Uint8Array(Math.ceil(total / 32) * 32), cells = room.subarray(0, total), quads = new Uint32Array(room.buffer);
  {
    // The bits 32 at a time: most words are 0, and inside rock all 1. A cell is a top when the bit a layer
    // above it is 0 (or above is past its grid), so a word's tops are its bits less the 32 bits a layer up.
    const bits = new Uint32Array(s.solid.slice(0, Math.ceil(setBytes / 4) * 4).buffer), heights = s.solid.subarray(setBytes);
    const odd = unplane(s.solid.subarray(setBytes + header.solid.tops), header.solid.odd * 2, 4);
    const bitAt = c => (bits[c >>> 5] >>> (c & 31)) & 1;
    let g = 0, start = 0, end = grids[0] ? grids[0].nx * grids[0].ny * grids[0].nz : 0, layer = grids[0] ? grids[0].nx * grids[0].nz : 0, t = 0;
    for (let w = 0; w < bits.length; w++) {
      let set = bits[w];
      if (!set) continue;
      const base = w * 32;
      while (base >= end) { g++; start = end; layer = grids[g].nx * grids[g].nz; end += grids[g].nx * grids[g].ny * grids[g].nz; }
      const up = base + layer;
      if (base >= start && up + 32 <= end) {
        const r = up & 31, q = up >>> 5, above = r ? (bits[q] >>> r | bits[q + 1] << (32 - r)) : bits[q];
        let tops = set & ~above;
        if (set === -1 || set === 0xffffffff) for (let k = base >>> 2; k < (base >>> 2) + 8; k++) quads[k] = 0xffffffff;
        else while (set) { cells[base + 31 - Math.clz32(set & -set)] = 255; set &= set - 1; }
        while (tops) { cells[base + 31 - Math.clz32(tops & -tops)] = heights[t++]; tops &= tops - 1; }
        continue;
      }
      // (a word at the edge of a grid, or whose layer above runs past it: a bit at a time)
      while (set) {
        const c = base + 31 - Math.clz32(set & -set);
        set &= set - 1;
        while (c >= end) { g++; start = end; layer = grids[g].nx * grids[g].nz; end += grids[g].nx * grids[g].ny * grids[g].nz; }
        cells[c] = c + layer >= end || !bitAt(c + layer) ? heights[t++] : 255;
      }
    }
    for (let k = 0, at = 0; k < odd.length; k += 2) { at += odd[k]; cells[at] = odd[k + 1]; }
  }
  let taken = 0;
  const solid = grids.map(grid => ({ ...grid, cells: cells.subarray(taken, taken += grid.nx * grid.ny * grid.nz) }));
  return { world: { ...header.meta, count: n, data, pix, moving, back }, parts: { names: header.parts, of: parts }, solid: { cell: header.solid.cell, grids: solid } };
}

// gunzip for a browser: its own DecompressionStream (Safari 16.4+, Chrome 80+, Firefox 113+) where it
// has one; otherwise fflate's, in JavaScript (iOS 15 and 16.0-16.3 have none). The JavaScript one reads
// the lite world in about 45 ms on a laptop and a few hundred on a phone, far from the half minute of
// sculpting the world it saves. It is fetched only by a browser that needs it, and each section waits
// for a task of its own, so the page can still paint between them. It is held to what the browser's
// own would check: a damaged or cut-short section throws rather than reading back as garbage.
let CRC;
function crc32(bytes) {
  if (!CRC) {
    CRC = new Int32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; }
  }
  let c = -1;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
const LARGEST = 64 << 20; // no section of a world comes near this (the largest is under 4 MB)
const inflateScript = async bytes => {
  const { gunzipSync } = await import('fflate');
  await new Promise(resolve => setTimeout(resolve));
  const n = bytes.length, word = at => (bytes[at] | bytes[at + 1] << 8 | bytes[at + 2] << 16 | bytes[at + 3] << 24) >>> 0;
  if (n < 18 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new Error('not a gzip section');
  const size = word(n - 4);
  if (size > LARGEST) throw new Error('a section of the world is cut short');
  const out = gunzipSync(bytes, { out: new Uint8Array(size) });
  if (out.length !== size || crc32(out) !== word(n - 8)) throw new Error('a section of the world is damaged');
  return out;
};
const inflateNative = async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
// A browser whose DecompressionStream cannot do gzip at all uses the script; one that finds a section
// damaged has said so, and that stands.
const nativeGzip = (() => { try { return typeof DecompressionStream === 'function' && !!new DecompressionStream('gzip'); } catch { return false; } })();
export const inflate = nativeGzip ? inflateNative : inflateScript;
