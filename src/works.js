import { at } from './base.js';
import { projects } from './projects';
import { contact, museumProject } from './game/world';
import { STOP_IDS } from './home/route.js';

export { numberOfGame } from './progress';
export { contact };

// Paper and ink for each poster: the paper (`bg`), the type (`fg`), the cut-out accent (`hi`) and the
// colour of its hard shadows (`shade`). `tone` names the type: light type on dark paper, or dark on
// light. The sheet's letter tiles alternate `tileA` and `tileB`. Small cream type has to read at 4.5:1 on
// its paper.
export const THEME = {
  cover: { bg: '#d9542f', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#5c1a0a', tone: 'light' },
  'music-elf': { bg: '#1c4a4f', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#081d20', tone: 'light', tileA: { bg: '#e8bb5e', fg: '#3d2f2b' }, tileB: { bg: '#fbf5e8', fg: '#1c4a4f' } },
  'sky-studio': { bg: '#ee93bb', fg: '#47224f', hi: '#fbf5e8', shade: '#47224f', tone: 'dark', tileA: { bg: '#47224f', fg: '#fbf5e8' }, tileB: { bg: '#fbf5e8', fg: '#47224f' } },
  rhythm: { bg: '#4b2e92', fg: '#fbf5e8', hi: '#f6c75a', shade: '#170c3d', tone: 'light', tileA: { bg: '#f6c75a', fg: '#170c3d' }, tileB: { bg: '#fbf5e8', fg: '#4b2e92' } },
  research: { bg: '#3d6a47', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#132a19', tone: 'light', tileA: { bg: '#e8bb5e', fg: '#132a19' }, tileB: { bg: '#fbf5e8', fg: '#3d6a47' } },
  museum: { bg: '#b4361e', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#420e04', tone: 'light', tileA: { bg: '#e8bb5e', fg: '#420e04' }, tileB: { bg: '#fbf5e8', fg: '#b4361e' } },
  about: { bg: '#f2e4c8', fg: '#3d2f2b', hi: '#d65a37', shade: '#3d2f2b', tone: 'dark' },
  contact: { bg: '#252e56', fg: '#fbf5e8', hi: '#e8bb5e', shade: '#0a0f27', tone: 'light' },
};

const byNumber = Object.fromEntries(projects.map(project => [project.number, project]));

// The five works, No.01 first. `short` is the name on tabs and strips; `kicker` and `line` are the
// poster's plain spoken pitch; `tiles` spell the title on the sheet, with an optional `sub` under them.
export const works = [
  { number: '01', id: 'music-elf', short: '音律精灵', kicker: '新作 · 动作战斗 × 音乐解谜 · Unity 6', line: '以古希腊里拉琴为线索的动作解谜游戏。先听辨环境中的旋律，再通过编曲台装配为技能，用于破盾、控场与解谜。', tiles: ['音', '律', '精', '灵'], project: byNumber['01'] },
  { number: '02', id: 'sky-studio', short: '天空岛', kicker: '音乐创作 × 叙事探索 · Unity 6', line: '在浮空岛间收集外婆遗落的乐句，用「织歌机」自由编曲。不同声部实时生成不同形态的风，托举你飞向高处。', tiles: ['天', '空', '岛'], project: byNumber['02'] },
  { number: '03', id: 'rhythm', short: '智械驯服专家', kicker: '音游 × 战斗 · Demo', line: '将音游判定与回合攻防结合的玩法原型。踩准节拍蓄力释放修复指令，同时格挡失控智械的反击。', tiles: ['智', '械', '驯', '服', '专', '家'], project: byNumber['03'] },
  { number: '04', id: 'research', short: 'AI 叙事研究', kicker: '玩法研究 · 4 个原型 · 2025', line: '2025 年持续推进的系列实验：从网页沙盒到 3D 场景，验证 LLM 驱动的对话能否撑起核心玩法。', tiles: ['AI', '叙', '事'], sub: '玩法研究', project: byNumber['04'] },
  { number: '05', id: 'museum', short: '虚拟讲解员', kicker: '具身虚拟人 · VLM × LLM', line: '为无锡鸿山博物馆虚拟展厅开发的 AI 讲解员，结合视觉感知与大语言模型，能识别展品、实时答疑并自主带路。', tiles: ['虚', '拟', '讲', '解', '员'], sub: '鸿山博物馆', project: museumProject },
];
const workById = Object.fromEntries(works.map(work => [work.id, work]));

// The homepage's posters, in order. Each is one screen tall except No.01, which keeps the screen
// for a second page (the lyre). `start` is the stop where the poster is fully in view.
export const posters = [
  { id: 'cover', label: '封面', short: '封面', len: 1, tone: 'light' },
  { id: 'music-elf', label: '音律精灵', short: '音律精灵', number: '01', len: 2, tone: 'light' },
  { id: 'sky-studio', label: '天空岛', short: '天空岛', number: '02', len: 1, tone: 'dark' },
  { id: 'rhythm', label: '智械驯服专家', short: '智械驯服专家', number: '03', len: 1, tone: 'light' },
  { id: 'research', label: 'AI 叙事玩法研究', short: 'AI 叙事研究', number: '04', len: 1, tone: 'light' },
  { id: 'museum', label: '鸿山博物馆 · 虚拟讲解员', short: '虚拟讲解员', number: '05', len: 1, tone: 'light' },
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

// A work's paper and ink, by its number ('01' … '05').
export function themeOf(number) {
  return THEME[works.find(work => work.number === number)?.id] ?? THEME['music-elf'];
}

const big = name => at(`/games/music-elf/${name}.webp`);
const thumb = (game, name, size = 'm') => at(`/games/thumbs/${game}-${name}-${size}.webp`);

export const images = {
  elfHero: big('strum'),
  elfMoves: [
    { name: '听音', text: '场景里的音石、风铃与敌人号角都藏着旋律，先听出音高与顺序。', src: thumb('music-elf', 'hermes-plays') },
    { name: '编曲', text: '在编曲台把音符排进技能槽，编对触发技能，错音会走调。', src: thumb('music-elf', 'compose') },
    { name: '战斗', text: '阿波罗的护盾需要听辨碎裂时的音色，重组三段旋律才能击破。', src: thumb('music-elf', 'apollo') },
  ],
  sky: thumb('sky-studio', 'ribbon-ride'),
  skyBack: thumb('sky-studio', 'to-pavilion', 's'),
  rhythm: at('/video-covers/rhythm-game-cover.svg'),
  museum: at('/video-covers/SgXNTRx8tP0.jpg'),
};

export const cases = [
  { roman: 'I', title: '东晋王朝', note: '验证 LLM 在策略沙盒中驱动长对话的可行性', src: thumb('research', 'eastern-jin', 's') },
  { roman: 'II', title: '战国外交', note: '剥离外围数值，测试纯对话谈判的策略深度', src: thumb('research', 'warring-states', 's') },
  { roman: 'III', title: 'Be Happy, Elijah', note: '探索多角色记忆系统与情感陪伴体验', src: thumb('research', 'be-happy-elijah', 's') },
  { roman: 'IV', title: 'Boundary', note: '开放剧场框架下的人与 AI 即兴互动沙盒', src: thumb('research', 'boundary', 's') },
];
