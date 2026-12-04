import { at } from '../base.js';

// The paper planet (the full stop of "Leido." on the cover, then the page dial) is drawn at a fixed
// radius in its own viewBox; CSS scales it.
export const R = 1000;

// The planet's four grass bands, from `from` to `to` degrees clockwise from the top. `world` picks
// each band's turf colour and pattern (src/home/paper.jsx, ArtDefs in src/game/Art.jsx).
export const zones = [
  { id: 'home', world: 'meadow', from: -45, to: 45 },
  { id: 'works', world: 'fair', from: 45, to: 157 },
  { id: 'virtual-human', world: 'museum', from: 157, to: 225 },
  { id: 'contact', world: 'night', from: 225, to: 315 },
];

export const museumProject = { number: '07', title: '鸿山博物馆 · 虚拟讲解员', subtitle: '给鸿山博物馆做的虚拟讲解员。她看得见展品，听得懂问题，还会带你在展厅里走。', category: '虚拟人', tags: 'VLM × LLM / INTERACTIVE SPACE', image: at('/video-covers/SgXNTRx8tP0.jpg'), link: at('/embodied-intelligence.html') };

export const contact = { email: 'erioleiono@gmail.com', wechat: 'Leidododo', github: 'https://github.com/ElijahLiang' };
