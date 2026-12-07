import { useEffect, useRef, useState } from 'react';
import { at } from '../base.js';
import { Header, Menu } from '../components/SiteNavigation';
import SoundButton, { flipSound } from '../components/SoundButton';
import { ArtDefs } from '../game/Art';
import StageCard from '../game/StageCard';
import { stages } from '../game/stages';
import { play, setMuted, unlockAudio, wakeOnPress } from '../game/sfx';
import { markCleared, numberOfGame, readProgress } from '../progress.js';
import { THEME, contact, works } from '../works.js';
import '../game/ink.css';
import './gallery.css';

// /games: all five works on one page, for people who would rather not turn the pad's pages.
// No.01 leads as a full-width band; 02 to 05 follow as cards in their own poster paper.

const PAPER = '#f2e4c8';

// A theme's colours as custom properties for the element that wears them.
const paint = theme => ({ '--bg': theme.bg, '--fg': theme.fg, '--hi': theme.hi, '--shade': theme.shade });

// Thumbs come in two widths, -s (480px) and -m (1280px); let the browser pick.
const srcSetOf = src => (src.endsWith('-m.webp') ? `${src.replace(/-m\.webp$/, '-s.webp')} 480w, ${src} 1280w` : undefined);

const pageLabel = number => (number === '04' ? '阅读研究记录 ↗' : number === '05' ? '项目详情 ↗' : '完整介绍 ↗');

// "鸿山博物馆 · 虚拟讲解员": the place is set small before the name, as on the 05 poster, so the
// title keeps to one line like the others.
const titleParts = title => {
  const parts = title.split(' · ');
  if (parts.length < 2) return title;
  const name = parts.pop();
  return <><small className="gl-title-pre">{parts.join(' · ')} ·</small> <span className="gl-title-name">{name}</span></>;
};

const rad = degrees => degrees * Math.PI / 180;
const STAR = `M${Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 7.6 : 17, a = rad(i * 36);
  return `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
}).join(' L')}Z`;

function Star({ className, fill }) {
  return <svg className={`art ${className}`} width="40" height="40" viewBox="-20 -20 40 40" aria-hidden="true"><path className="thin" d={STAR} fill={fill} /></svg>;
}

// Five slips fanned out like a hand of cards: the pad, laid open. Decoration only.
function Fan() {
  return <div className="gl-fan" aria-hidden="true">
    {works.map((work, i) => <span key={work.id} className="gl-slip" style={{ ...paint(THEME[work.id]), '--i': i }}><b>{work.number}</b></span>)}
  </div>;
}

function Headliner({ work, cleared, onOpen }) {
  const art = at('/games/music-elf/strum.webp');
  return <section className="gl-head" style={paint(THEME[work.id])} aria-labelledby="gl-title-01">
    <div className="gl-art" onClick={() => onOpen(work)}>
      <img src={art} srcSet={`${at('/games/thumbs/music-elf-strum-s.webp')} 480w, ${at('/games/thumbs/music-elf-strum-m.webp')} 1280w, ${art} 1600w`} sizes="(max-width: 760px) calc(100vw - 56px), (max-aspect-ratio: 3/4) calc(100vw - 56px), 52vw" alt="音律精灵：神庙前，抱着里拉的精灵" width="1600" height="900" decoding="async" fetchPriority="high" />
      <span className="gl-sticker">{cleared ? '已解锁' : '新作'}</span>
    </div>
    <div className="gl-head-copy">
      <p className="gl-pill">No.{work.number}</p>
      <h2 className="gl-head-title" id="gl-title-01">{work.project.title}</h2>
      <p className="gl-kicker">{work.kicker}</p>
      <p className="gl-line">{work.line}</p>
      <div className="gl-actions">
        <button className="gl-btn gl-btn-gold" onClick={() => onOpen(work)}>查看详情</button>
        <button className="gl-btn" onClick={() => onOpen(work, true)}>✦ 试玩 · {stages[work.number].play}</button>
        <a className="gl-btn gl-btn-ghost" href={work.project.link}>完整介绍 ↗</a>
      </div>
    </div>
  </section>;
}

function Card({ work, onOpen }) {
  const theme = THEME[work.id];
  const { project } = work;
  return <article className="gl-card" data-tone={theme.tone} data-work={work.id} style={paint(theme)} aria-labelledby={`gl-title-${work.number}`}>
    <p className="gl-no"><small>No.</small>{work.number}</p>
    <h2 className="gl-title" id={`gl-title-${work.number}`}>{titleParts(project.title)}</h2>
    <p className="gl-kicker">{work.kicker}</p>
    <div className="gl-thumb" onClick={() => onOpen(work)}>
      <img src={project.image} srcSet={srcSetOf(project.image)} sizes="(max-width: 760px) calc(100vw - 90px), (max-aspect-ratio: 3/4) calc(100vw - 90px), (max-width: 1099px) 44vw, 29vw" alt="" width="1280" height="800" loading="lazy" decoding="async" />
    </div>
    <p className="gl-line">{work.line}</p>
    <div className="gl-actions">
      <button className="gl-btn gl-btn-hi" onClick={() => onOpen(work)}>查看详情</button>
      <a className="gl-btn gl-btn-ghost" href={project.link}>{pageLabel(work.number)}</a>
    </div>
  </article>;
}

function Footer({ onCopy }) {
  return <footer className="gl-foot" style={paint(THEME.contact)}>
    <Star className="gl-star gl-star-1" fill="#e8bb5e" />
    <Star className="gl-star gl-star-2" fill="#fbf5e8" />
    <Star className="gl-star gl-star-3" fill="#e8bb5e" />
    <div className="gl-foot-say">
      <h2 className="gl-foot-title">联系我</h2>
      <p className="gl-foot-line">欢迎交流游戏设计、AI 交互原型，或探讨合作与工作机会。</p>
    </div>
    <div className="gl-foot-reach">
      <a className="gl-mail" href={`mailto:${contact.email}`}>{contact.email}</a>
      <div className="gl-actions">
        <button className="gl-btn gl-btn-gold" onClick={onCopy}>复制微信号</button>
        <a className="gl-btn gl-btn-ghost" href={contact.github} target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </div>
    </div>
    <p className="gl-copy">© 2026 Leido</p>
  </footer>;
}

export default function GalleryPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheet, setSheet] = useState(null); // { work, playing }
  // The stored mute reaches sfx.js before the first render, so the sound button never shows the wrong state.
  const [cleared, setCleared] = useState(() => {
    const saved = readProgress();
    setMuted(saved.muted);
    return saved.cleared;
  });
  const [toast, setToast] = useState(null); // { text, id }
  const closeMenu = useRef(() => setMenuOpen(false)).current;

  useEffect(() => {
    document.title = '作品列表 — Leido';
    const root = document.documentElement;
    root.classList.add('gl-doc');
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.append(meta);
    }
    meta.content = PAPER;
    // Sound wakes on the visitor's first real press (a click, a tap that did not scroll, a key).
    const stopWaking = wakeOnPress();
    return () => { root.classList.remove('gl-doc'); stopWaking(); };
  }, []);

  // The page behind an open sheet stays put.
  useEffect(() => {
    if (!sheet) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, [sheet]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const open = (work, playing = false) => { unlockAudio(); play('open'); setSheet({ work, playing }); };
  const close = () => setSheet(null); // the sheet plays its own close
  const win = kind => { if (numberOfGame[kind]) setCleared(markCleared(numberOfGame[kind]).cleared); };
  const say = text => setToast({ text, id: Date.now() });
  // M switches the sound on and off, here as on the homepage; the toast says which.
  useEffect(() => {
    const keydown = event => {
      if ((event.key !== 'm' && event.key !== 'M') || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"], video, iframe')) return;
      const muted = flipSound();
      if (muted !== null) say(muted ? '已静音' : '音效已开启');
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const copyWechat = async () => {
    unlockAudio();
    try {
      await navigator.clipboard.writeText(contact.wechat);
      play('copy');
      say('已复制微信号');
    } catch {
      say(`微信号：${contact.wechat}`);
    }
  };

  const [headliner, ...rest] = works;
  return <>
    <ArtDefs />
    <div className="gl" inert={menuOpen || sheet !== null}>
      <Header onMenu={() => setMenuOpen(true)} tools={<SoundButton className="sn-sound" />} />
      <main className="gl-main" id="main-content">
        <header className="gl-intro">
          <div className="gl-intro-copy">
            <p className="gl-eyebrow">Leido · 作品列表</p>
            <h1 className="gl-h1"><span>全部作品</span><span>一览</span></h1>
            <p className="gl-intro-line">共收录 5 个项目。点击「查看详情」可预览截图或试玩核心机制，点击「完整介绍」进入独立项目页。</p>
            <a className="gl-back" href={at('/#works')}>← 返回海报视图</a>
          </div>
          <Fan />
        </header>
        <Headliner work={headliner} cleared={cleared.includes(headliner.number)} onOpen={open} />
        <div className="gl-grid">{rest.map(work => <Card key={work.id} work={work} onOpen={open} />)}</div>
      </main>
      <Footer onCopy={copyWechat} />
    </div>
    {menuOpen && <Menu close={closeMenu} navigate={closeMenu} />}
    {sheet && <StageCard key={sheet.work.number} project={sheet.work.project} cleared={cleared.includes(sheet.work.number)} startPlaying={sheet.playing} onClose={close} onWin={win} />}
    <p className="gl-toast" role="status">{toast && <span key={toast.id}>{toast.text}</span>}</p>
  </>;
}
