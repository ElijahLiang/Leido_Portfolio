import { at } from './base.js';
import { projects } from './projects';
import { contact, museumProject } from './game/world';
import { STOP_IDS } from './home/route.js';

export { numberOfGame } from './progress';
export { contact };

// Paper and ink for each poster: the paper (`bg`), the type (`fg`), the cut-out accent (`hi`) and the
// colour of its hard shadows (`shade`). `tone` names the type: light type on dark paper, or dark on
// light. The sheet's letter tiles alternate `tileA` and `tileB`. Small cream type has to read at 4.5:1 on
// its paper, which is why 04's sea is #19718f and not the lighter #1c80a3 of the first sketches.
export const THEME = {
  cover: { bg: '#d9542f', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#5c1a0a', tone: 'light' },
  'music-elf': { bg: '#1c4a4f', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#081d20', tone: 'light', tileA: { bg: '#e8bb5e', fg: '#3d2f2b' }, tileB: { bg: '#fbf5e8', fg: '#1c4a4f' } },
  'sky-studio': { bg: '#ee93bb', fg: '#47224f', hi: '#fbf5e8', shade: '#47224f', tone: 'dark', tileA: { bg: '#47224f', fg: '#fbf5e8' }, tileB: { bg: '#fbf5e8', fg: '#47224f' } },
  'lost-light': { bg: '#24150f', fg: '#fbf5e8', hi: '#f2772c', shade: '#000000', tone: 'light', tileA: { bg: '#f2772c', fg: '#24150f' }, tileB: { bg: '#fbf5e8', fg: '#24150f' } },
  'tide-echo': { bg: '#19718f', fg: '#fbf5e8', hi: '#f4d48f', shade: '#06344a', tone: 'light', tileA: { bg: '#f4d48f', fg: '#06344a' }, tileB: { bg: '#fbf5e8', fg: '#19718f' } },
  rhythm: { bg: '#4b2e92', fg: '#fbf5e8', hi: '#f6c75a', shade: '#170c3d', tone: 'light', tileA: { bg: '#f6c75a', fg: '#170c3d' }, tileB: { bg: '#fbf5e8', fg: '#4b2e92' } },
  research: { bg: '#3d6a47', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#132a19', tone: 'light', tileA: { bg: '#e8bb5e', fg: '#132a19' }, tileB: { bg: '#fbf5e8', fg: '#3d6a47' } },
  museum: { bg: '#b4361e', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#420e04', tone: 'light', tileA: { bg: '#e8bb5e', fg: '#420e04' }, tileB: { bg: '#fbf5e8', fg: '#b4361e' } },
  about: { bg: '#f2e4c8', fg: '#3d2f2b', hi: '#d65a37', shade: '#3d2f2b', tone: 'dark' },
  contact: { bg: '#252e56', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#0a0f27', tone: 'light' },
};

const byNumber = Object.fromEntries(projects.map(project => [project.number, project]));

// The seven works, No.01 first. `short` is the name on tabs and strips; `kicker` and `line` are the
// poster's plain spoken pitch; `tiles` spell the title on the sheet, with an optional `sub` under them.
export const works = [
  { number: '01', id: 'music-elf', short: '音律精灵', kicker: '新作 · 战斗 × 解谜 · Unity 6', line: '梦里捡到一把弹不响的里拉。跟着它在希腊神话里走一遍，把丢掉的旋律找回来，再拿旋律去打架。', tiles: ['音', '律', '精', '灵'], project: byNumber['01'] },
  { number: '02', id: 'sky-studio', short: '天空岛', kicker: '音乐 × 叙事 · Unity 6', line: '外婆的摇篮曲散在了风里。在天空岛之间跳、撑伞滑翔，把乐句捡回来，编成一首自己的歌。歌越完整，风越高。', tiles: ['天', '空', '岛'], project: byNumber['02'] },
  { number: '03', id: 'lost-light', short: '丢失的光明', kicker: '第一人称叙事 · Unity 6', line: '黄昏，村里的圣火被人拿走了。你直接打字跟村民聊，问出线索，把火找回来。', tiles: ['丢', '失', '的', '光', '明'], project: byNumber['03'] },
  { number: '04', id: 'tide-echo', short: '上岸', kicker: '海岛生活 · Unity 6', line: '去桂山岛住七天。钓鱼、潜水、做义工、环岛骑车，第七天决定走还是留。', tiles: ['上', '岸'], project: byNumber['04'] },
  { number: '05', id: 'rhythm', short: '智械驯服专家', kicker: '音游 × 战斗 · Demo', line: '音游加战斗。跟着节拍蓄力，把失控的智械一台一台调回来。', tiles: ['智', '械', '驯', '服', '专', '家'], project: byNumber['05'] },
  { number: '06', id: 'research', short: 'AI 叙事研究', kicker: '研究笔记 · 4 个小实验 · 2025', line: '2025 年做的四个小实验：让 AI 来演角色，看对话能不能变成玩法。', tiles: ['AI', '叙', '事'], sub: '玩法研究', project: byNumber['06'] },
  { number: '07', id: 'museum', short: '虚拟讲解员', kicker: '虚拟人 · VLM × LLM', line: '给鸿山博物馆做的虚拟讲解员。她看得见展品，听得懂你的问题，还会带你在展厅里走。', tiles: ['虚', '拟', '讲', '解', '员'], sub: '鸿山博物馆', project: museumProject },
];
const workById = Object.fromEntries(works.map(work => [work.id, work]));

// The homepage's posters, in order. Each is one screen tall except No.01, which keeps the screen
// for a second page (the lyre). `start` is the stop where the poster is fully in view.
export const posters = [
  { id: 'cover', label: '封面', short: '封面', len: 1, tone: 'light' },
  { id: 'music-elf', label: '音律精灵', short: '音律精灵', number: '01', len: 2, tone: 'light' },
  { id: 'sky-studio', label: '天空岛', short: '天空岛', number: '02', len: 1, tone: 'dark' },
  { id: 'lost-light', label: '丢失的光明', short: '丢失的光明', number: '03', len: 1, tone: 'light' },
  { id: 'tide-echo', label: '上岸', short: '上岸', number: '04', len: 1, tone: 'light' },
  { id: 'rhythm', label: '智械驯服专家', short: '智械驯服专家', number: '05', len: 1, tone: 'light' },
  { id: 'research', label: 'AI 叙事玩法研究', short: 'AI 叙事研究', number: '06', len: 1, tone: 'light' },
  { id: 'museum', label: '鸿山博物馆 · 虚拟讲解员', short: '虚拟讲解员', number: '07', len: 1, tone: 'light' },
  { id: 'about', label: '关于我', short: '关于我', len: 1, tone: 'dark' },
  { id: 'contact', label: '联系我', short: '联系我', len: 1, tone: 'light' },
];
let stop = 0;
for (const poster of posters) {
  poster.start = stop;
  stop += poster.len;
  if (poster.number) Object.assign(poster, { project: workById[poster.id].project, work: workById[poster.id] });
}
export const STOP_COUNT = stop;

// Snap stops, in order. `label` is what the live region and the dial say: 现在是：{label}.
export const stops = posters.flatMap(poster => Array.from({ length: poster.len }, (_, i) => ({
  poster,
  index: poster.start + i,
  id: i ? `${poster.id}-lyre` : poster.id,
  label: i ? '弹琴' : poster.number ? `No.${poster.number} ${poster.label}` : poster.label,
})));

if (import.meta.env.DEV && stops.map(entry => entry.id).join() !== STOP_IDS.join()) {
  throw new Error('works.js stops and route.js STOP_IDS have drifted apart');
}

// A work's paper and ink, by its number ('01' … '07').
export function themeOf(number) {
  return THEME[works.find(work => work.number === number)?.id] ?? THEME['music-elf'];
}

const big = name => at(`/games/music-elf/${name}.webp`);
const thumb = (game, name, size = 'm') => at(`/games/thumbs/${game}-${name}-${size}.webp`);

export const images = {
  elfHero: big('strum'),
  elfMoves: [
    { name: '先听', text: '音石、风铃、敌人的号角都会放一段旋律。先听清是哪几个音。', src: thumb('music-elf', 'hermes-plays') },
    { name: '再编', text: '在编曲台上把音排进技能槽，排对了就是一个技能。', src: thumb('music-elf', 'compose') },
    { name: '拿来打', text: '阿波罗的护盾，要照它碎掉时的声音重排三段旋律才打得破。', src: thumb('music-elf', 'apollo') },
  ],
  sky: thumb('sky-studio', 'ribbon-ride'),
  skyBack: thumb('sky-studio', 'to-pavilion', 's'),
  light: thumb('lost-light', 'ui-god'),
  tide: thumb('tide-echo', 'cover'),
  tideBelow: thumb('tide-echo', 'underwater-reef', 's'),
  rhythm: at('/video-covers/rhythm-game-cover.svg'),
  museum: at('/video-covers/SgXNTRx8tP0.jpg'),
};

export const cases = [
  { roman: 'I', title: '东晋王朝', note: 'AI 能不能撑起一整局对话', src: thumb('research', 'eastern-jin', 's') },
  { roman: 'II', title: '战国外交', note: '只剩对话，还能不能玩', src: thumb('research', 'warring-states', 's') },
  { roman: 'III', title: 'Be Happy, Elijah', note: '跟 AI 角色能不能聊出感情', src: thumb('research', 'be-happy-elijah', 's') },
  { roman: 'IV', title: 'Boundary', note: '和 AI 一起即兴演一场', src: thumb('research', 'boundary', 's') },
];
