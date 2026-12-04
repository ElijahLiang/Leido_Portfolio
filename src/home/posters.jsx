// The homepage's posters after the cover: one full-bleed sheet of cut paper per work, then about
// and contact. Each is memoised: it only re-renders when it comes near or its own data changes.
// `load` holds the pictures back until the poster is within two stops.
// Pieces marked `lift` stand up from their foot as the sheet is uncovered (see home.css).
import { memo } from 'react';
import { at } from '../base.js';
import portrait from '../assets/portrait.webp';
import { C } from '../game/Art';
import { LyreBench } from '../game/MiniGames';
import { stages } from '../game/stages';
import { cases, contact, images, posters } from '../works.js';
import { BLANK, Birds, Cloud, Column, CutImage, Flame, Island, Laurel, Moon, Robot, Rocket, Rosette, Star, Sun, Umbrella } from './paper';

const PHONE = '(max-width: 760px), (max-aspect-ratio: 3/4)';
const stopOf = id => posters.find(poster => poster.id === id).start;
// A thumbnail and its small sister: phones pick the 480px one when it is enough.
const small = url => url.replace(/-m\.webp$/, '-s.webp');
const thumbs = url => `${small(url)} 480w, ${url} 1280w`;
// The width a picture is drawn at. A frame taller than the picture crops it (object-fit: cover), so
// its picture is drawn wider than the frame: those pass max(frame width, frame height x 16/9).
const sizes = (phone, desk) => `(max-width: 760px) ${phone}, (max-aspect-ratio: 3/4) ${phone}, ${desk}`;

function Pitch({ className = '', work, children, style }) {
  return <div className={`pz-pitch ly ${className}`} style={style}>
    <p className="pz-kicker"><span>No.{work.number}</span>{work.kicker}</p>
    <p className="pz-line">{work.line}</p>
    <div className="pz-actions">{children}</div>
  </div>;
}

function WorkButtons({ project, onOpen, page = '作品页 ↗', open = '翻开看看' }) {
  const stage = stages[project.number];
  return <>
    <button type="button" className="ps-btn ps-btn-hi" onClick={() => onOpen(project)}>{open}</button>
    {stage?.minigame && <button type="button" className="ps-btn" onClick={() => onOpen(project, true)}>✦ 试玩 · {stage.play}</button>}
    <a className="ps-btn ps-btn-ghost" href={project.link}>{page}</a>
  </>;
}

// ---------- 01 · 音律精灵: the key art the cover's letters show, then a lyre to play ----------

const ELF_PHONE = at('/games/thumbs/music-elf-strum-m.webp');
// The lyre redraws only when it is switched on or off, not each time the poster does.
const PosterLyre = memo(LyreBench);

function ElfPoster({ poster, load, near, lyreActive, cleared, onOpen, go, onWin }) {
  const { project, work } = poster;
  return <div className="pz pz-elf">
    <span className="elf-rays" aria-hidden="true" />
    <div className="elf-a">
      {/* No parallax on the panel: at rest it lines up with the holes in the cover. */}
      <CutImage
        shape="cut"
        className="elf-panel ly"
        src={images.elfHero}
        sources={[{ media: PHONE, srcSet: ELF_PHONE }]}
        alt="音律精灵：神庙前，抱着里拉的精灵"
        mat={C.cream}
        position="50% 35%"
        load={load}
        priority
      />
      <span className="elf-tag ly" style={{ '--d': -.08 }}>游戏实机画面</span>
      <span className="pz-num elf-num ly" style={{ '--d': .45 }} aria-hidden="true">01</span>
      <Laurel className="elf-laurel ly lift" style={{ '--d': .12, '--li': 1 }} />
      <Rosette className="elf-rosette ly lift" label={cleared ? '弹对了' : '新作'} style={{ '--d': .18, '--li': 0 }} />
      <h2 className="pz-title elf-title ly" style={{ '--d': -.2, '--dx': 22 }}>音律精灵</h2>
      <Pitch className="elf-pitch" work={work} style={{ '--d': -.1 }}>
        <button type="button" className="ps-btn ps-btn-hi" onClick={() => onOpen(project)}>翻开看看</button>
        <a className="ps-btn ps-btn-ghost" href={project.link}>作品页 ↗</a>
        <button type="button" className="ps-btn" onClick={() => go(poster.start + 1)}>↓ 弹一下这把琴</button>
      </Pitch>
    </div>

    <div className="elf-b" data-stop={poster.start + 1} tabIndex={-1}>
      <div className="elf-b-head">
        <p className="pz-kicker"><span>No.01</span>音律精灵 · 弹一下</p>
        <h3>弹一下<br />这把琴。</h3>
        <p className="elf-b-say">游戏里学会的第一段旋律，是赫尔墨斯弹的。点「听一遍」，再照着弹回来。<span className="only-fine">键盘 1 到 7 也能弹。</span></p>
      </div>
      <PosterLyre variant="poster" active={lyreActive} onWin={onWin} />
      <ul className="elf-moves" aria-label="游戏里怎么玩，点开看完整的">{images.elfMoves.map((move, i) => <li key={move.name} style={{ '--i': i }}>
        <button type="button" onClick={() => onOpen(project)}>
          <CutImage shape="cut" src={move.src} srcSet={thumbs(move.src)} sizes="14vw" alt="" className="elf-move-img" load={load} low={!near} />
          <span className="elf-move-text"><b>{move.name}</b><span>{move.text}</span></span>
        </button>
      </li>)}</ul>
    </div>
    <span className="elf-meander" aria-hidden="true" />
  </div>;
}

// ---------- 02 · 天空岛 ----------

function SkyPoster({ poster, load, near, onOpen }) {
  const { project, work } = poster;
  return <div className="pz pz-sky">
    <span className="sky-sun" aria-hidden="true" />
    <Island className="sky-isle sky-isle-1 ly" rock="#c4a6e0" style={{ '--d': .7 }} />
    <Cloud className="sky-cloud sky-cloud-1 ly" style={{ '--d': .6 }} />
    <h2 className="pz-title sky-title ly" style={{ '--d': .15, '--dx': -18 }}>天空岛</h2>
    <span className="pz-num sky-num ly" style={{ '--d': .4 }} aria-hidden="true">02</span>
    <Island className="sky-isle sky-isle-2 ly lift" rock="#9b7fc0" lantern style={{ '--d': .35, '--li': 1 }} />
    <CutImage shape="cloud" src={images.sky} srcSet={thumbs(images.sky)} sizes={sizes('max(71vw, 54vh)', 'max(56vw, 98vh)')} alt="天空岛：撑着外婆的伞，乘旋律丝带飞行" className="sky-img ly" style={{ '--d': -.1 }} mat={C.cream} position="50% 45%" load={load} low={!near} />
    <Umbrella className="sky-umbrella ly lift" style={{ '--d': -.7, '--li': 0 }} />
    <Cloud className="sky-cloud sky-cloud-2 ly" style={{ '--d': -.5 }} />
    <Island className="sky-isle sky-isle-3 ly lift" rock="#7c5c86" style={{ '--d': -.9, '--li': 2 }} />
    <Pitch className="sky-pitch" work={work} style={{ '--d': -.2 }}>
      <WorkButtons project={project} onOpen={onOpen} />
    </Pitch>
  </div>;
}

// ---------- 03 · 丢失的光明 ----------

const FLAMES = [0, 1, 2, 3, 4, 5, 6];
const EMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

function LightPoster({ poster, load, near, onOpen }) {
  const { project, work } = poster;
  return <div className="pz pz-light">
    <span className="light-glow" aria-hidden="true" />
    <span className="pz-num light-num ly" style={{ '--d': .5 }} aria-hidden="true">03</span>
    <CutImage shape="arch" src={images.light} srcSet={thumbs(images.light)} sizes={sizes('max(52vw, 89vh)', 'max(33vw, 178vh)')} alt="丢失的光明：持秤的神祇在烛光里显形" className="light-arch ly" style={{ '--d': .2 }} mat="#f2772c" position="50% 50%" load={load} low={!near} />
    <h2 className="pz-title light-title ly" style={{ '--d': -.25 }}>丢失的光明</h2>
    <div className="light-fire" aria-hidden="true">
      {FLAMES.map(i => <Flame
        key={i}
        className={`light-flame lf-${i} ly${i % 2 ? ' lift' : ''}`}
        style={{ '--d': i % 2 ? -.8 : -.45, '--i': i, '--li': (i - 1) / 2 }}
        outer={i % 3 === 1 ? '#c43d1c' : '#e8621f'}
      />)}
    </div>
    {EMBERS.map(i => <span key={i} className="light-ember" style={{ '--i': i }} aria-hidden="true" />)}
    <Pitch className="light-pitch" work={work} style={{ '--d': -.15 }}>
      <WorkButtons project={project} onOpen={onOpen} />
    </Pitch>
  </div>;
}

// ---------- 04 · 上岸 ----------

function TidePoster({ poster, load, near, onOpen }) {
  const { project, work } = poster;
  return <div className="pz pz-tide">
    <Sun className="tide-sun ly lift" style={{ '--d': .7, '--li': 0 }} />
    <Birds className="tide-birds ly" style={{ '--d': .5 }} />
    <h2 className="pz-title tide-title ly" style={{ '--d': .25 }}>上岸</h2>
    <div className="tide-stamp ly lift" style={{ '--d': .05, '--li': 1 }}>
      <span className="tide-stamp-shade" aria-hidden="true" />
      <div className="tide-stamp-paper">
        <img src={load ? images.tide : BLANK} srcSet={load ? thumbs(images.tide) : undefined} sizes={sizes('56vw', 'min(38vw, 550px)')} alt="上岸：从空中看桂山岛" draggable="false" decoding="async" fetchPriority={near ? undefined : 'low'} />
      </div>
      <span className="tide-postmark" aria-hidden="true"><b>桂山岛</b><small>第 7 天</small></span>
    </div>
    <span className="tide-line ly" style={{ '--d': -.2 }} aria-hidden="true"><i /></span>
    <div className="tide-wave tide-wave-1 ly" style={{ '--d': -.1, '--dx': -12 }} aria-hidden="true" />
    <span className="pz-num tide-num ly" style={{ '--d': -.2 }} aria-hidden="true">04</span>
    <div className="tide-wave tide-wave-2 ly" style={{ '--d': -.3, '--dx': 16 }} aria-hidden="true" />
    <div className="tide-wave tide-wave-3 ly" style={{ '--d': -.55, '--dx': -20 }} aria-hidden="true" />
    <Pitch className="tide-pitch" work={work} style={{ '--d': -.55 }}>
      <WorkButtons project={project} onOpen={onOpen} />
    </Pitch>
  </div>;
}

// ---------- 05 · 智械驯服专家 ----------

const BARS = Array.from({ length: 28 }, (_, i) => i);

function RhythmPoster({ poster, load, near, onOpen }) {
  const { project, work } = poster;
  return <div className="pz pz-rhythm">
    <span className="rhythm-rings" aria-hidden="true" />
    <h2 className="pz-title rhythm-title ly" style={{ '--d': .2, '--dx': 26 }}>智械驯服专家</h2>
    <span className="pz-num rhythm-num ly" style={{ '--d': .45 }} aria-hidden="true">05</span>
    <CutImage shape="tv" src={images.rhythm} alt="智械驯服专家：游戏封面" className="rhythm-tv ly" style={{ '--d': .05 }} mat={C.cream} load={load} low={!near} />
    <Robot className="rhythm-robot ly lift" style={{ '--d': -.45, '--li': 0 }} />
    <div className="rhythm-eq ly" style={{ '--d': -.3 }} aria-hidden="true">{BARS.map(i => <i key={i} style={{ '--i': i }} />)}</div>
    <Pitch className="rhythm-pitch" work={work} style={{ '--d': -.15 }}>
      <WorkButtons project={project} onOpen={onOpen} />
    </Pitch>
  </div>;
}

// ---------- 06 · AI 叙事玩法研究 ----------

function ResearchPoster({ poster, load, near, onOpen }) {
  const { project, work } = poster;
  return <div className="pz pz-research">
    <span className="pz-num research-num ly" style={{ '--d': .45 }} aria-hidden="true">06</span>
    <h2 className="pz-title research-title ly" style={{ '--d': .15, '--dx': -14 }}><span>AI 叙事</span><span>玩法研究</span></h2>
    <div className="research-page ly" style={{ '--d': -.05 }}>
      <span className="research-page-head">研究笔记 · 2025.08 – 2025.12</span>
      {cases.map((entry, i) => <figure key={entry.roman} className={`research-card rc-${i} ly lift`} style={{ '--d': -.2 - i * .18, '--li': i }}>
        <img src={load ? entry.src : BLANK} alt="" draggable="false" decoding="async" fetchPriority={near ? undefined : 'low'} />
        <figcaption><b>{entry.roman} · {entry.title}</b><span>{entry.note}</span></figcaption>
      </figure>)}
    </div>
    <Pitch className="research-pitch" work={work} style={{ '--d': -.1 }}>
      <WorkButtons project={project} onOpen={onOpen} open="翻开笔记" page="读研究笔记 ↗" />
    </Pitch>
  </div>;
}

// ---------- 07 · 鸿山博物馆 · 虚拟讲解员 ----------

function MuseumPoster({ poster, load, near, onOpen }) {
  const { project, work } = poster;
  return <div className="pz pz-museum">
    <span className="pz-num museum-num ly" style={{ '--d': .5 }} aria-hidden="true">07</span>
    <Column className="museum-column ly lift" style={{ '--d': .3, '--li': 1 }} />
    <div className="museum-frame ly" style={{ '--d': .05 }}>
      <span className="museum-wire" aria-hidden="true" />
      <div className="museum-gilt"><img src={load ? images.museum : BLANK} alt="鸿山博物馆虚拟展厅里的虚拟讲解员" draggable="false" decoding="async" fetchPriority={near ? undefined : 'low'} /></div>
      <span className="museum-plaque">鸿山博物馆 · 虚拟展厅</span>
    </div>
    <span className="museum-seal ly lift" style={{ '--d': -.6, '--li': 0 }} aria-hidden="true">虚拟<br />讲解</span>
    <h2 className="pz-title museum-title ly" style={{ '--d': -.2, '--dx': -16 }}><small>鸿山博物馆</small>虚拟讲解员</h2>
    <Pitch className="museum-pitch" work={work} style={{ '--d': -.1 }}>
      <WorkButtons project={project} onOpen={onOpen} page="项目页 ↗" />
    </Pitch>
  </div>;
}

// ---------- 关于我 ----------

function AboutPoster({ load, go }) {
  return <div className="pz pz-about">
    <span className="about-sun" aria-hidden="true" />
    <CutImage shape="arch" src={portrait} alt="Leido 画的自己：伸手去碰星星的宇航员" className="about-portrait ly" style={{ '--d': .25 }} mat={C.clay} position="50% 20%" load={load} />
    <Star className="about-star about-star-1 lift" style={{ '--li': 0 }} />
    <Star className="about-star about-star-2 lift" fill={C.clay} style={{ '--li': 1 }} />
    <div className="about-col">
      <p className="pz-kicker about-kicker ly" style={{ '--d': .2 }}><span>关于我</span>about</p>
      <h2 className="pz-title about-title ly" style={{ '--d': .1, '--dx': -10 }}>你好，<br />我是 <em>Leido</em>。</h2>
      <p className="about-line ly" style={{ '--d': -.1 }}>我做游戏，也写代码。习惯先把想法做成能玩的原型，再一点点改到好玩。最近在琢磨音乐玩法，还有怎么让 AI 角色好好接玩家的话。</p>
      <dl className="about-facts ly" style={{ '--d': -.25 }}>
        <div><dt>职业</dt><dd>game designer &amp; creative developer</dd></div>
        <div><dt>专长</dt><dd>游戏机制 · 交互叙事 · AI 角色</dd></div>
        <div><dt>行囊</dt><dd>Unity 6 · LLM · VLM</dd></div>
      </dl>
      <div className="pz-actions about-actions ly" style={{ '--d': -.35 }}>
        <button type="button" className="ps-btn ps-btn-hi" onClick={() => go(stopOf('contact'))}>写信给我 ↓</button>
      </div>
    </div>
  </div>;
}

// ---------- 联系我 ----------

const SKY_STARS = [0, 1, 2, 3, 4, 5];

function ContactPoster({ onCopy, onLaunch }) {
  return <div className="pz pz-contact">
    <Moon className="contact-moon ly lift" style={{ '--d': .6, '--li': 1 }} />
    {SKY_STARS.map(i => <Star key={i} className={`contact-star cs-${i}`} fill={i % 2 ? C.cream : C.honey} />)}
    <div className="contact-col">
      <p className="pz-kicker contact-kicker ly" style={{ '--d': .25 }}><span>联系我</span>say hi</p>
      <h2 className="pz-title contact-title ly" style={{ '--d': .15 }}>写信<br />给我。</h2>
      <p className="contact-line ly" style={{ '--d': .05 }}>想一起做游戏、聊聊哪个作品，或者只是打个招呼，都可以。</p>
      <a className="contact-mail ly" href={`mailto:${contact.email}`} style={{ '--d': -.1 }}>{contact.email}</a>
      <div className="pz-actions contact-actions ly" style={{ '--d': -.25 }}>
        <button type="button" className="ps-btn ps-btn-hi" onClick={() => onCopy(contact.email, '邮箱')}>复制邮箱</button>
        <button type="button" className="ps-btn" onClick={() => onCopy(contact.wechat, '微信号')}>微信 · {contact.wechat}</button>
        <a className="ps-btn ps-btn-ghost" href={contact.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </div>
    <div className="contact-rocket ly" style={{ '--d': -.5 }}>
      <Rocket className="lift" style={{ '--li': 0 }} />
      <button type="button" className="ps-btn ps-btn-ink" onClick={onLaunch}>坐火箭回封面 ↑</button>
    </div>
    <p className="contact-foot">© 2026 Leido · <a href={at('/games')}>作品列表 ↗</a></p>
  </div>;
}

export const POSTERS = {
  'music-elf': memo(ElfPoster),
  'sky-studio': memo(SkyPoster),
  'lost-light': memo(LightPoster),
  'tide-echo': memo(TidePoster),
  rhythm: memo(RhythmPoster),
  research: memo(ResearchPoster),
  museum: memo(MuseumPoster),
  about: memo(AboutPoster),
  contact: memo(ContactPoster),
};
