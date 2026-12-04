import { at } from '../base.js';
import { projects } from '../projects';

// The planet is authored at a fixed radius; the camera scales it to the viewport.
export const R = 1000;
export const rad = degrees => degrees * Math.PI / 180;
// Shortest signed angle from a to b, in radians.
export const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// Each stretch of the planet is one chapter of the picture book, from `from` to `to` degrees.
// The fair runs a little past a quarter, so all six stalls fit inside it; the first one is the headliner.
export const zones = [
  { id: 'home', world: 'meadow', label: '关于我', name: 'The Meadow', chapter: 'I', angle: 0, from: -45, to: 45 },
  { id: 'works', world: 'fair', label: '游戏作品', name: 'Story Fair', chapter: 'II', angle: 90, from: 45, to: 157 },
  { id: 'virtual-human', world: 'museum', label: '虚拟人', name: 'The Museum', chapter: 'III', angle: 180, from: 157, to: 225 },
  { id: 'contact', world: 'night', label: '联系我', name: 'Night Post', chapter: 'IV', angle: 270, from: 225, to: 315 },
];
export const zoneAt = theta => {
  const degrees = ((theta * 180 / Math.PI) % 360 + 405) % 360 - 45; // -45 … 315
  return zones.findIndex(zone => degrees >= zone.from && degrees < zone.to);
};

export const museumProject = { number: '07', title: '鸿山博物馆 · 虚拟讲解员', subtitle: '看见展品、理解问题、自主导航。让虚拟角色真正回应它所在的空间。', category: '虚拟人', tags: 'VLM × LLM / INTERACTIVE SPACE', image: at('/video-covers/SgXNTRx8tP0.jpg'), link: at('/embodied-intelligence.html') };

export const contact = { email: 'erioleiono@gmail.com', wechat: 'Leidododo', github: 'https://github.com/ElijahLiang' };

// Things the player can walk up to. `angle` is degrees clockwise from the spawn point.
export const spots = [
  { id: 'sign', angle: -20, kind: 'sign', label: '公告牌', verb: '阅读' },
  { id: 'pod', angle: 12, kind: 'pod', label: '着陆舱', verb: '查看' },
  { id: 'scope', angle: 30, kind: 'scope', label: '望远镜', verb: '观察' },
  // Stalls sit closer where the prop beside them is narrow, so all six fit inside the fair. The first
  // stall is the newest work: drawn a size larger, right inside the gate.
  ...projects.map((project, index) => ({ id: `cabinet-${project.number}`, angle: [62, 80.5, 95.5, 110.5, 128.5, 145.5][index], kind: 'cabinet', label: project.title, verb: '翻开', project, prop: ['lyre', 'umbrella', 'brazier', 'palm', 'gramophone', 'bubbles'][index], feature: index === 0 })),
  // `stand` keeps the astronaut beside tall things instead of in front of them.
  { id: 'npc', angle: 180, kind: 'npc', label: '虚拟讲解员', verb: '对话', stand: 5.5 },
  { id: 'frame', angle: 198, kind: 'frame', label: '鸿山博物馆项目展板', verb: '查看', project: museumProject },
  { id: 'mail', angle: 258, kind: 'mailbox', label: '邮筒', verb: '写信' },
  { id: 'rocket', angle: 284, kind: 'rocket', label: '火箭', verb: '发射', stand: 5.5 },
];
export const cabinetIds = spots.filter(spot => spot.kind === 'cabinet').map(spot => spot.id);
export const demoIds = ['lyre', 'wind', 'fire', 'reel', 'tune'];

// Scenery that stands on the crust. Plants are drawn first so landmarks overlap them; the sunrise
// behind the headliner stall comes first of all, so everything else stands in front of its rays.
export const decor = [
  { angle: 62, kind: 'sunrise' },
  { angle: -52, kind: 'tree' }, { angle: -44, kind: 'flowers' }, { angle: -38, kind: 'rock' }, { angle: -30, kind: 'fern' },
  { angle: -8, kind: 'bush' }, { angle: 2, kind: 'flowers' }, { angle: 21, kind: 'fern' }, { angle: 39, kind: 'mushroom' },
  { angle: 45, kind: 'gate', zone: 1 }, { angle: 50, kind: 'scoreboard' },
  { angle: 157, kind: 'gate', zone: 2 }, { angle: 160, kind: 'tree' }, { angle: 163, kind: 'bush' },
  { angle: 166, kind: 'column' }, { angle: 170.5, kind: 'pedestal' }, { angle: 175, kind: 'fern' }, { angle: 190, kind: 'flowers' }, { angle: 214, kind: 'column' },
  { angle: 225, kind: 'gate', zone: 3 }, { angle: 232, kind: 'bush' }, { angle: 242, kind: 'billboard' }, { angle: 250, kind: 'mushroom' },
  { angle: 266, kind: 'flowers' }, { angle: 296, kind: 'tree' }, { angle: 302, kind: 'lamp' }, { angle: 309, kind: 'fern' },
  { angle: 315, kind: 'gate', zone: 0 }, { angle: 322, kind: 'flowers' }, { angle: 330, kind: 'rock' }, { angle: 340, kind: 'tree' },
];

// Distant scenery on a slower ring, for parallax.
export const farScenery = [
  { angle: -30, r: 1360, kind: 'cloud' }, { angle: 18, r: 1400, kind: 'sun' }, { angle: 44, r: 1300, kind: 'birds' }, { angle: 60, r: 1330, kind: 'balloon' },
  { angle: 96, r: 1300, kind: 'cloud' }, { angle: 128, r: 1360, kind: 'kite' }, { angle: 168, r: 1380, kind: 'cloud' },
  { angle: 206, r: 1330, kind: 'ringed' }, { angle: 238, r: 1400, kind: 'comet' }, { angle: 276, r: 1350, kind: 'moon' },
  { angle: 318, r: 1400, kind: 'birds' },
];

export const stars = [
  [-32, 55], [4, 200], [22, 130], [52, 210], [92, 60], [132, 170],
  [145, 60], [189, 220], [222, 120], [236, 60], [271, 200], [312, 140],
].map(([angle, h], index) => ({ id: `s${index + 1}`, angle, h }));

export const achievements = [
  { id: 'start', title: '翻开第一页', text: '翻开这本书，降落在小星球上' },
  { id: 'star', title: '第一颗星', text: '收集到第一颗星星' },
  { id: 'stars', title: '摘星者', text: `收集全部 ${stars.length} 颗星星` },
  { id: 'arcade', title: '集市常客', text: `翻开全部 ${projects.length} 个故事摊里的作品` },
  { id: 'npc', title: '被看见了', text: '和虚拟讲解员聊一聊' },
  { id: 'lap', title: '环球旅行', text: '绕着星球走完整整一圈' },
  { id: 'mail', title: '保持联络', text: '打开邮筒' },
  { id: 'rocket', title: '发射！', text: '坐一次火箭' },
  { id: 'wind', title: '乘风', text: '在《天空岛》故事摊里乘着三阵风到达高处' },
  { id: 'fire', title: '守火人', text: '在《丢失的光明》故事摊里辨认出三簇真火' },
  { id: 'reel', title: '钓上来了', text: '在《上岸》故事摊里收起一条鱼' },
  { id: 'tune', title: '调律完成', text: '在《智械驯服专家》故事摊里修好一台失律智械' },
  { id: 'lyre', title: '它还记得', text: '在《音律精灵》故事摊里，把赫尔墨斯弹过的那四个音弹了回去', secret: true },
  { id: 'konami', title: '老玩家', text: '↑↑↓↓←→←→BA', secret: true },
];

export const xpOf = progress => progress.seen.length * 10 + progress.stars.length * 5 + progress.achievements.length * 15;
export const XP_PER_LEVEL = 40;

export const scripts = {
  sign: { speaker: '公告牌', lines: ['你好，我是 Leido。', 'game designer & creative developer —— 探索玩法、叙事与 AI。', '这颗小星球是一本可以走进去的绘本，也是我的作品集。', '往右走是故事集市，进门第一个摊位是新作《音律精灵》。往左走能找到我。星星可以收集，跳起来够一够。'] },
  pod: {
    speaker: '飞船日志',
    lines: ['操作说明：← → 或 A D 移动，空格 跳跃，E 互动，Esc 暂停，M 静音。', '也可以直接点击星球上的东西，宇航员会自己走过去。'],
    touchLines: ['操作说明：左下角 ◀ ▶ 移动，右下角 A 跳跃、B 互动。', '也可以直接点星球上的东西，宇航员会自己走过去。'],
  },
  npc: {
    speaker: '虚拟讲解员',
    lines: ['欢迎来到鸿山博物馆，我是这里的虚拟讲解员。', '我能看见展品、理解你的问题，还能自己在展厅里导航。', '……顺便一提，我看到了一位围着红围巾的小宇航员。置信度 0.98。'],
    choices: [
      { label: '查看项目', href: museumProject.link },
      { label: '你是怎么“看见”我的？', next: 'npcVision' },
      { label: '再见', close: true },
    ],
  },
  npcVision: {
    speaker: '虚拟讲解员',
    lines: ['视觉语言模型（VLM）帮我读懂画面，大语言模型（LLM）帮我组织回答。', '让虚拟角色真正回应它所在的空间——这就是这个项目想做的事。'],
    choices: [{ label: '查看项目', href: museumProject.link }, { label: '再见', close: true }],
  },
  rocket: {
    speaker: '火箭',
    lines: ['燃料充足。这艘火箭能把你送回起点。'],
    choices: [{ label: '3、2、1，发射！', action: 'launch' }, { label: '下次吧', close: true }],
  },
  allStars: { speaker: '???', lines: [`你收集齐了全部 ${stars.length} 颗星星。`, '伸手去够，就能碰到。'] },
};
