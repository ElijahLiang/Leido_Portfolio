// Points the `ink-studio` CLI at this site's own scenes (src/ink/scenes) instead of the
// package demos, so `npx ink-studio render hello` draws the same world the browser does.
// Renders and baselines land in studio/ (gitignored).
module.exports = {
  load() {
    const kit = require('@shapeshift-labs/ink-studio').load();
    const { createScenes } = require('./src/ink/scenes/index.mjs');
    return { ...kit, SCENES: createScenes(kit) };
  },
  out: 'studio/out',
  snaps: 'studio/snaps'
};
