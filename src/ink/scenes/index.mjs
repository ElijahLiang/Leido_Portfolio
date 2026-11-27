// Every scene the site owns. Each entry is a factory that takes the Ink Studio toolkit
// and returns { id, name, seed, build(seed) }.
import hello from './hello.mjs';
import islands from './islands.mjs';

export const sceneFactories = [islands, hello];

export const createScenes = kit => sceneFactories.map(factory => factory(kit));
