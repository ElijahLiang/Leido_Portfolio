import { caseUrl, researchCases } from '../../research/data';
import { at } from '../../base.js'

// What the props on each island hold, keyed by project number: the design write-up (hook, info, moves)
// and the demo reel (media). Copy is taken from the project pages; `thumb` feeds the reel strip.
const shot = (game, name, caption) => ({ type: 'image', thumb: `/games/thumbs/${game}-${name}-s.webp`, src: `/games/thumbs/${game}-${name}-m.webp`, caption });

export const stages = {
  '01': {
    english: 'ECHOES OF MEMORY',
    color: '#d6a2c4',
    hook: '外婆常唱的摇篮曲散在了风里，她只还哼得出一句。你是一束小小的光：在漂浮的天空岛之间跳跃、撑伞滑翔，收集乐句，在「织歌机」上编一首自己的歌。没有音乐就没有风——歌越完整，风越高，直到把你送回她的门廊。',
    info: [['类型', '音乐创作 × 叙事探索'], ['引擎', 'Unity 6 · URP'], ['进度', '两章可玩 · 毕业设计原型'], ['主张', '以创作为回忆，没有唯一正确的编法']],
    moves: [
      ['没有音乐就没有风', '敲击的音每响一下吹一阵风，越响越高；持续的音吹出一根稳定的气柱。'],
      ['织歌机', '四个声部各放一段 loop，改动落在下一小节；声部越多，中心岛的「呼吸」越高。'],
      ['写一段旋律', '第二章在钢琴卷帘上写自己的旋律，风琴丝带沿着音高铺成飞行路线。'],
    ],
    media: [
      shot('sky-studio', 'ribbon-ride', '撑着外婆的伞，乘旋律丝带飞行'),
      shot('sky-studio', 'arrival', '第一章 Lullaby Isles：外婆的摇篮曲散在了风里'),
      shot('sky-studio', 'song-and-breath', '歌越完整，中心岛的「呼吸」越高'),
      shot('sky-studio', 'song-loom', '织歌机：四个声部，每个声部一段 loop'),
      shot('sky-studio', 'dialogue', '门廊上的外婆，只还哼得出一句'),
      shot('sky-studio', 'performance', '为外婆演奏你编的歌'),
      shot('sky-studio', 'lantern-gate', '灯笼门，通往她的另一段记忆'),
      shot('sky-studio', 'lantern-festival', '第二章 Lantern Weave：六十年前的灯会'),
      shot('sky-studio', 'grandfather', '年轻的外公在舞池边等她'),
      shot('sky-studio', 'piano-roll', '在钢琴卷帘上写一段自己的旋律'),
      shot('sky-studio', 'to-pavilion', '乘着自己写的旋律飞向月亭'),
      shot('sky-studio', 'dance', '两个人在月亭里跳起华尔兹'),
    ],
    links: [{ label: '在 itch.io 下载 · Windows', href: 'https://leido.itch.io/echoes-of-memory' }],
  },
  '02': {
    english: 'LOST LIGHT',
    color: '#e08a4c',
    hook: '这是一章以西亚文化为背景的故事：用 AI 对话作为玩法，解开整个谜题，拿到线索。黄昏，村里的火坛灭了，圣火昨夜被人拿走。',
    info: [['类型', '第一人称互动叙事'], ['引擎', 'Unity 6 · URP'], ['平台', 'Windows'], ['亮点', '自由输入的 NPC 对话 · 五种结局']],
    moves: [
      ['思 · 言 · 行', '不打善恶分，分别记录你怎么想、怎么说、怎么做，再看三者是否一致。'],
      ['火坛拼印', '在铁匠铺、井台与破庙各取一枚印，按那个人走过的顺序压上坛心。'],
      ['荒地辨火', '真火有稳定的「短、短、长」节奏，假火的节奏紊乱。'],
    ],
    media: [
      { type: 'video', src: at('/games/lost-light/trailer.mp4'), poster: at('/games/thumbs/lost-light-poster-m.webp'), thumb: at('/games/thumbs/lost-light-poster-s.webp'), caption: '宣传短片 · 1 分 32 秒 · 游戏内实机渲染' },
      shot('lost-light', 'village-dusk', '黄昏中的阶地村落全景'),
      shot('lost-light', 'ui-altar', '火坛拼印：足印、余烬、手印按顺序压上坛心'),
      shot('lost-light', 'ui-dialogue', '与铁匠对话，玩家可以自由输入回应'),
      shot('lost-light', 'wilderness', '夜晚荒地，提灯只照亮脚下几步'),
      shot('lost-light', 'shrine-night', '夜晚的圣火亭'),
      shot('lost-light', 'divine', '荒地营火旁的神祇与兄妹'),
      shot('lost-light', 'ui-god', '终局：持秤的神祇拉什努显形'),
      shot('lost-light', 'terraces', '后山三层阶地与朝圣客舍'),
      shot('lost-light', 'smithy', '铁匠铺前的石板广场'),
    ],
  },
  '03': {
    english: 'TIDE ECHO',
    color: '#7db3bd',
    hook: '我想去吹个海风，做个义工。到桂山岛住七天，第七天，决定去留。',
    info: [['类型', '第一人称海岛生活'], ['引擎', 'Unity 6 · FFT 实时海面'], ['日常', '海钓 · 潜水 · 义工 · 骑行'], ['结局', '漂泊 · 留下 · 回去']],
    moves: [
      ['海钓', '按住收线，让张力留在绿区里：太紧会断线，太松会脱钩。'],
      ['潜水', '从海面一路下潜，经过浅滩、礁盘，直到 −12 m 的海底。'],
      ['骑行', '沿着环岛公路骑行 3.7 km，看海湾、村落与山腰住区。'],
    ],
    media: [
      shot('tide-echo', 'cover', '上岸 Tide Echo'),
      shot('tide-echo', 'title-beach', '沙滩上的高脚木屋、倒扣的小船和栈桥'),
      shot('tide-echo', 'aerial-island', '俯瞰海岛、沙滩海湾与青绿色浅海'),
      shot('tide-echo', 'bay-pier', '海湾全景：栈桥、渔船与沙滩村落'),
      shot('tide-echo', 'hillside', '山腰上层层排开的住区'),
      shot('tide-echo', 'coast-road', '沿海岸山壁的环岛公路'),
      shot('tide-echo', 'road-level', '第一人称视角的环岛公路'),
      shot('tide-echo', 'sea-sunpath', '开阔海面上的太阳光路'),
      shot('tide-echo', 'shallows', '浅滩沙底的焦散光纹与浪花'),
      shot('tide-echo', 'surface-from-below', '从水下仰望起伏的海面'),
      shot('tide-echo', 'underwater-reef', '光柱、鱼群与珊瑚礁'),
      shot('tide-echo', 'reef-close', '海底的珊瑚、鱼与海龟'),
    ],
  },
  '04': {
    english: 'RHYTHM × COMBAT',
    color: '#a68bc8',
    hook: '如果让 AI 作为敌人，会如何？如果把音游与战斗结合，又会怎样？在节拍中蓄力，在副歌中爆发。',
    info: [['类型', '音乐节奏 × 战斗输出'], ['形态', 'Game Demo'], ['题材', '科幻 · 叙事 × 音乐'], ['设定', '20XX 年，凯斯公司的智械开始“失律”']],
    moves: [
      ['节拍蓄力', '跟随节奏点按、长按，累积“调律能量”。'],
      ['释放修复', '能量充满后，对失律智械释放修复指令。'],
      ['格挡干扰', '同时格挡智械的反击与干扰。'],
    ],
    media: [
      { type: 'image', thumb: at('/video-covers/rhythm-game-cover.svg'), src: at('/video-covers/rhythm-game-cover.svg'), caption: '智械驯服专家 · 音游 Demo' },
      { type: 'embed', thumb: at('/video-covers/rhythm-game-cover.svg'), src: 'https://player.bilibili.com/player.html?isOutside=true&aid=116757796756807&bvid=BV1p6jg6CEAp&cid=39153698760&p=1&autoplay=0', caption: '游戏 Demo 演示 · 视频托管于 Bilibili' },
    ],
    links: [{ label: 'B 站观看演示', href: 'https://www.bilibili.com/video/BV1p6jg6CEAp/' }],
  },
  '05': {
    english: 'AI NARRATIVE RESEARCH',
    color: '#86ad7a',
    hook: '你发现了一本研究笔记。2025 年，我一直在研究 AI 如何参与游戏机制的设计——从网页原型到 3D 实现，四个子案例记录了这条路径。',
    info: [['案例', '4 个子案例'], ['周期', '2025.08 – 2025.12'], ['模型', 'GLM-4 · DeepSeek · Ollama'], ['方向', '对话、关系与开放叙事']],
    cases: researchCases.map((item, index) => ({ ...item, link: caseUrl(item.id), thumb: `/games/thumbs/research-${item.id}-s.webp`, index })),
    media: [
      shot('research', 'eastern-jin', 'I · 东晋王朝 · 技术可行性'),
      shot('research', 'warring-states', 'II · 战国外交 · 机制精炼'),
      shot('research', 'be-happy-elijah', 'III · Be Happy, Elijah · 情感探索'),
      shot('research', 'boundary', 'IV · Boundary · 边界发现'),
      shot('research', 'boundary-2', 'IV · Boundary · 游戏画面'),
      shot('research', 'boundary-3', 'IV · Boundary · 游戏画面'),
    ],
  },
  '06': {
    english: 'VIRTUAL HUMAN',
    color: '#c9604c',
    hook: '让角色看见展品，理解问题，回应空间。',
    info: [['场景', '无锡鸿山博物馆虚拟展厅'], ['感知', 'VLM 场景感知'], ['对话', 'LLM 推理与自然讲解'], ['行动', '自主导航 · 情感交互']],
    moves: [
      ['看见', 'AI 可以“看见”并理解展品。'],
      ['讲解', '根据游客的位置和问题实时生成讲解。'],
      ['引路', '引导游客穿行于展厅，回应场景变化。'],
    ],
    media: [{ type: 'image', thumb: at('/video-covers/SgXNTRx8tP0.jpg'), src: at('/video-covers/SgXNTRx8tP0.jpg'), caption: '鸿山博物馆虚拟展厅中的虚拟讲解员' }],
    links: [{ label: '观看演示视频', href: 'https://youtu.be/SgXNTRx8tP0' }, { label: '技术博客', href: 'https://elijahliang.github.io/Leiodo-Journey-Development/' }],
  },
};
