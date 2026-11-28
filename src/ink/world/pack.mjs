// Saves a baked world as one compact file, and brings it back.
//
// Baking the islands in the browser takes seconds on a laptop and far longer on a phone. The work
// is the same every time, so it is done once when the site is built (scripts/bake-world.mjs) and
// the page downloads the result instead: about 2 MB in place of ten seconds of waiting.
//
// A file is a little-endian u32 header length, a JSON header, then the sections it lists, each
// gzipped. The splat rows go through Ink Studio's own codec; what else each splat carries for the
// per-pixel patterns (`world.pix`, eight floats) is stored a column at a time in the smallest
// integer that holds it. What is solid in the world (`world.solid`, see solid.mjs) goes along too: its
// grids of cells, end to end. Runs in Node and in the browser: the caller supplies gzip and gunzip.
const VERSION = 2;
// what a world is besides its per-splat arrays: plain data, kept as it is
const META = ['ramps', 'rampOff', 'pats', 'bg', 'seed', 'pal', 'palName', 'dither', 'fog', 'outline', 'radius', 'cam', 'detail', 'look'];
const LIT = 40000; // how lit a splat is, 0..1.6, as a u16
const UNIT = 32767; // a component of a unit vector, as an i16
const FORM = 32000; // the two form numbers are -1..1, or 9 for "none"
const NONE = 32767;
const TYPES = { u8: Uint8Array, u16: Uint16Array, i16: Int16Array, i32: Int32Array };
const bytesOf = array => new Uint8Array(array.buffer, array.byteOffset, array.byteLength);

export function pack(world, K, gzip) {
  const n = world.count, pix = world.pix;
  const ramp = new Uint8Array(n), lit = new Uint16Array(n), pat = new Uint8Array(n), facing = new Int16Array(n * 3), form = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    if (pix[o] > 255 || pix[o + 2] > 255 || pix[o + 1] < 0 || pix[o + 1] * LIT > 65535) throw new RangeError('A splat does not fit the packed pattern columns');
    ramp[i] = pix[o];
    lit[i] = Math.round(pix[o + 1] * LIT);
    pat[i] = pix[o + 2];
    for (let k = 0; k < 3; k++) facing[i * 3 + k] = Math.round(pix[o + 3 + k] * UNIT);
    for (let k = 0; k < 2; k++) form[i * 2 + k] = pix[o + 6 + k] === 9 ? NONE : Math.round(pix[o + 6 + k] * FORM);
  }
  const solid = world.solid, cells = new Uint8Array(solid.bytes);
  let filled = 0;
  for (const grid of solid.grids) { cells.set(grid.cells, filled); filled += grid.cells.length; }
  const sections = [
    ['rows', 'u8', K.procedural.splatCodec.encode(world.data, n)],
    ['ramp', 'u8', ramp], ['lit', 'u16', lit], ['pat', 'u8', pat], ['facing', 'i16', facing], ['form', 'i16', form],
    ['parts', 'u16', world.parts.of], ['moving', 'i32', world.moving], ['back', 'i32', world.back], ['solid', 'u8', cells]
  ].map(([name, type, array]) => [name, type, gzip(bytesOf(array))]);
  const header = new TextEncoder().encode(JSON.stringify({
    version: VERSION, count: n, meta: Object.fromEntries(META.map(key => [key, world[key]])), parts: world.parts.names,
    solid: { cell: solid.cell, grids: solid.grids.map(({ id, x0, y0, z0, nx, ny, nz }) => ({ id, x0, y0, z0, nx, ny, nz })) },
    sections: sections.map(([name, type, bytes]) => [name, type, bytes.length])
  }));
  const file = new Uint8Array(4 + header.length + sections.reduce((sum, [, , bytes]) => sum + bytes.length, 0));
  new DataView(file.buffer).setUint32(0, header.length, true);
  file.set(header, 4);
  let at = 4 + header.length;
  for (const [, , bytes] of sections) { file.set(bytes, at); at += bytes.length; }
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
  const pending = header.sections.map(([name, type, bytes]) => {
    const slice = file.subarray(at, at += bytes);
    return Promise.resolve(gunzip(slice)).then(raw => [name, new TYPES[type](raw.buffer, raw.byteOffset, raw.byteLength / TYPES[type].BYTES_PER_ELEMENT)]);
  });
  const part = Object.fromEntries(await Promise.all(pending));
  const n = header.count, pix = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    pix[o] = part.ramp[i];
    pix[o + 1] = part.lit[i] / LIT;
    pix[o + 2] = part.pat[i];
    for (let k = 0; k < 3; k++) pix[o + 3 + k] = part.facing[i * 3 + k] / UNIT;
    for (let k = 0; k < 2; k++) pix[o + 6 + k] = part.form[i * 2 + k] === NONE ? 9 : part.form[i * 2 + k] / FORM;
  }
  const rows = K.procedural.splatCodec.decode(part.rows, { expectedCount: n });
  let taken = 0;
  const grids = header.solid.grids.map(grid => ({ ...grid, cells: part.solid.subarray(taken, taken += grid.nx * grid.ny * grid.nz) }));
  return { world: { ...header.meta, ...rows, pix, moving: part.moving, back: part.back }, parts: { names: header.parts, of: part.parts }, solid: { ...header.solid, grids } };
}

// gunzip for a browser
export const inflate = async bytes => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
