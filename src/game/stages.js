import { caseUrl, researchCases } from '../research/data';
import { at } from '../base.js';

// Briefing data for each work, keyed by project number. Copy is taken from
// the project pages; `thumb` is the small picture, `src` the briefing viewer.
const shot = (game, name, caption) => ({ type: 'image', thumb: at(`/games/thumbs/${game}-${name}-s.webp`), src: at(`/games/thumbs/${game}-${name}-m.webp`), caption });
// A demo film on Bilibili. The viewer shows its player, ready to play (StageCard's MediaItem);
// `poster` holds its place while the sheet is still sliding up, and the strip shows `thumb`.
// PLAYER's poster=1 has the player show the film's Bilibili cover until play, not its first frame.
const PLAYER = 'https://player.bilibili.com/player.html?isOutside=true&p=1&autoplay=0&danmaku=0&high_quality=1&poster=1';
const film = (bvid, game, name, caption) => ({ type: 'embed', thumb: at(`/games/thumbs/${game}-${name}-s.webp`), poster: at(`/games/thumbs/${game}-${name}-m.webp`), src: `${PLAYER}&bvid=${bvid}`, caption });

export const stages = {
  '01': {
    english: 'MUSIC ELF',
    color: '#e8bb5e',
    hook: '围绕「传递」主题制作的动作解谜游戏。主角在梦中捡到一把无声的古希腊里拉琴，沿着赫尔墨斯、阿波罗到塔米里斯的传承脉络探索六幕关卡，通过听辨、编曲与实战，逐一找回失落的旋律。',
    info: [['类型', '动作战斗 × 音乐解谜'], ['引擎', 'Unity 6'], ['完成度', '第一章完整可玩（6 幕）'], ['设计重点', '动作手感调优 · 轻量化 HUD']],
    moves: [
      ['听音辨识', '音石、风铃与敌人的号角都会奏出特定乐句，需要听清音高和先后顺序。'],
      ['编曲装配', '在编曲台将听到的音符排入技能槽。排对解锁对应技能，错音会走调，错得太多则变成噪音。'],
      ['旋律实战', '四个槽位对应普攻、安眠曲、战技与大招。面对不同敌人需要切换应对，Boss 战中还需根据护盾碎裂的音色重组三段旋律破防。'],
    ],
    media: [
      film('BV1YCCjzFEB6', 'music-elf', 'title', '第一章实机演示 · 21 分钟'),
      shot('music-elf', 'strum', '阿波罗神庙前的主角实机画面'),
      shot('music-elf', 'prologue', '序幕：入梦与睡神登场'),
      shot('music-elf', 'touch-warp', '梦境河岸拾得无声里拉'),
      shot('music-elf', 'mute-strum', '哑弦状态：拨动琴弦无声'),
      shot('music-elf', 'hermes-plays', '神龟池：赫尔墨斯奏出起始乐句'),
      shot('music-elf', 'compose', '编曲台：将听辨的音符装入技能槽'),
      shot('music-elf', 'islands-bridge', '浮岛解谜：按音序连续演奏搭出光桥'),
      shot('music-elf', 'ranch', '神牛牧场：用安眠曲催眠看守潜行'),
      shot('music-elf', 'satyrs', '半坡突围：躲避并弹反号角音波'),
      shot('music-elf', 'apollo', '阿波罗神庙 Boss 战：音色破盾机制'),
      shot('music-elf', 'apollo-plays', '终幕：阿波罗奏响终章'),
      shot('music-elf', 'chapter-end', '第一章 · 梦中的里拉'),
    ],
    links: [{ label: 'B 站观看演示', href: 'https://www.bilibili.com/video/BV1YCCjzFEB6/' }],
    minigame: 'lyre',
    play: '试弹里拉琴',
  },
  '02': {
    english: 'ECHOES OF MEMORY',
    color: '#d6a2c4',
    hook: '毕业设计原型。外婆常唱的摇篮曲已经残缺，玩家化作一束光，在浮空岛间跳跃滑翔、收集乐句，并在「织歌机」中编排属于自己的版本。游戏里的风力完全由编出的音乐实时驱动，声部越丰满，风场越高，最终送你回到她的门廊。',
    info: [['类型', '音乐创作 × 叙事探索'], ['引擎', 'Unity 6 · URP'], ['完成度', '两章完整可玩 · 毕设原型'], ['核心机制', '音符力度与时长实时驱动风场物理']],
    moves: [
      ['以乐起风', '敲击类音符每响一次产生一阵上升气流，力度越强抛得越高；持续类长音则生成稳定的上升气柱。'],
      ['织歌机编曲', '四个声部各可装入一段 Loop，切换自动对齐下一小节；叠加的声部越多，中心岛的上升气流越高。'],
      ['旋律绘路', '第二章加入钢琴卷帘创作，写出的音高曲线会直接生成空中的风琴丝带飞行路径。'],
    ],
    media: [
      film('BV1bUCjzdEDa', 'sky-studio', 'ribbon-ride', '实机演示 · 3 分钟'),
      shot('sky-studio', 'arrival', '第一章 Lullaby Isles：浮空岛起点'),
      shot('sky-studio', 'song-and-breath', '声部越完整，中心岛的上升气流越高'),
      shot('sky-studio', 'song-loom', '织歌机：四个声部，每个声部一段 Loop'),
      shot('sky-studio', 'dialogue', '门廊上的外婆，只还哼得出一句'),
      shot('sky-studio', 'performance', '为外婆演奏自己编排的版本'),
      shot('sky-studio', 'lantern-gate', '灯笼门，通往下一段记忆'),
      shot('sky-studio', 'lantern-festival', '第二章 Lantern Weave：六十年前的灯会'),
      shot('sky-studio', 'grandfather', '年轻的外公在舞池边等待'),
      shot('sky-studio', 'piano-roll', '在钢琴卷帘上编写旋律'),
      shot('sky-studio', 'to-pavilion', '乘着自己写的旋律丝带飞向月亭'),
      shot('sky-studio', 'dance', '月亭中的华尔兹'),
    ],
    links: [{ label: 'B 站观看演示', href: 'https://www.bilibili.com/video/BV1bUCjzdEDa/' }],
    minigame: 'wind',
    play: '试玩乘风机制',
  },
  '03': {
    english: 'RHYTHM × COMBAT',
    color: '#a68bc8',
    hook: '将音游判定与回合攻防结合的玩法 Demo。设定中智械因情感模块过载而出现“失律”，玩家需要跟着曲目节拍攒满调律能量，释放修复指令，同时及时格挡智械的反击与干扰。',
    info: [['类型', '音乐节奏 × 战斗'], ['形态', '可玩 Demo'], ['题材', '科幻 · 节奏叙事'], ['背景设定', '修复情感模块过载的“失律”智械']],
    moves: [
      ['节拍蓄力', '跟随曲目节奏点按或长按音符，积攒调律能量。'],
      ['释放修复', '能量槽蓄满后触发修复指令，纠正失律智械的状态。'],
      ['格挡干扰', '在节奏间隙识别并格挡智械的反击与干扰。'],
    ],
    media: [
      { type: 'embed', thumb: at('/video-covers/rhythm-game-cover.svg'), poster: at('/video-covers/rhythm-game-cover.svg'), src: `${PLAYER}&bvid=BV1p6jg6CEAp`, caption: '游戏 Demo 演示' },
      { type: 'image', thumb: at('/video-covers/rhythm-game-cover.svg'), src: at('/video-covers/rhythm-game-cover.svg'), caption: '智械驯服专家 · 音游 Demo' },
    ],
    links: [{ label: 'B 站观看演示', href: 'https://www.bilibili.com/video/BV1p6jg6CEAp/' }],
    minigame: 'tune',
    play: '试玩调律节奏',
  },
  '04': {
    english: 'AI NARRATIVE RESEARCH',
    color: '#86ad7a',
    hook: '2025 年下半年围绕「AI 如何参与核心玩法」做的系列原型实验。从历史策略沙盒到情感对话，再到 3D 即兴剧场，一共 4 个递进案例，记录了每个阶段的假设、实现与复盘。',
    info: [['包含案例', '4 个递进原型'], ['周期', '2025.08 – 2025.12'], ['技术栈', 'GLM-4 · DeepSeek · Ollama · Unity'], ['研究方向', 'AI 角色对话、记忆系统与开放叙事']],
    cases: researchCases.map((item, index) => ({ ...item, link: caseUrl(item.id), thumb: at(`/games/thumbs/research-${item.id}-s.webp`), index })),
    media: [
      shot('research', 'eastern-jin', 'I · 东晋王朝 · 技术可行性'),
      shot('research', 'warring-states', 'II · 战国外交 · 机制聚焦'),
      shot('research', 'be-happy-elijah', 'III · Be Happy, Elijah · 情感交互'),
      shot('research', 'boundary', 'IV · Boundary · 开放剧场'),
      shot('research', 'boundary-2', 'IV · Boundary · 游戏画面'),
      shot('research', 'boundary-3', 'IV · Boundary · 游戏画面'),
    ],
  },
  '05': {
    english: 'VIRTUAL HUMAN',
    color: '#c9604c',
    hook: '面向无锡鸿山博物馆虚拟展厅开发的 AI 讲解员。结合视觉语言模型（VLM）与大语言模型（LLM），摆脱了固定脚本的限制，能够识别当前展品、实时回答游客提问，并在展厅内自主带路。',
    info: [['应用场景', '无锡鸿山博物馆虚拟展厅'], ['视觉感知', 'VLM 展品与场景识别'], ['对话推理', 'LLM 实时讲解与问答'], ['空间交互', '展厅自主导航与引导']],
    moves: [
      ['场景感知', '通过 VLM 实时识别画面中的展品与展厅环境。'],
      ['动态讲解', '结合游客所处位置与提问内容，即时生成对应讲解。'],
      ['自主引路', '根据对话意图规划展厅路线，引导游客前往目标展区。'],
    ],
    media: [{ type: 'image', thumb: at('/video-covers/SgXNTRx8tP0.jpg'), src: at('/video-covers/SgXNTRx8tP0.jpg'), caption: '鸿山博物馆虚拟展厅中的虚拟讲解员' }],
    links: [{ label: '观看演示视频', href: 'https://youtu.be/SgXNTRx8tP0' }, { label: '技术博客', href: 'https://elijahliang.github.io/Leiodo-Journey-Development/' }],
  },
};
