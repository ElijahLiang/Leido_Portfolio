import { useEffect, useRef, useState } from 'react';
import SoundButton from '../components/SoundButton';
import MiniGame from './MiniGames';
import { stages } from './stages';
import { play } from './sfx';
import useModal from './useModal';
import { themeOf, works } from '../works.js';
import './ink.css';
import './sheet.css';

// A work, opened: one more full-bleed poster slid up over the page, in the colours of the work's
// own poster. The title runs across the top in the poster's thick-cut letters; under it the
// pictures (or the mini-game) sit in a framed viewer with "how it plays" below, and the story, the
// buttons and the facts fill the right. A work with a demo film opens on it, its player in the
// viewer. The homepage and /games both open works with it.

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOP_BAR = 72; // below the sticky top bar, a focused control counts as on screen

function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const change = () => setMatches(media.matches);
    change();
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, [query]);
  return matches;
}

// Where `el` sits inside the sheet's own scrolling box, whatever the sheet's slide is doing.
function placeIn(sheet, el) {
  const box = sheet.getBoundingClientRect(), rect = el.getBoundingClientRect();
  return { top: rect.top - box.top, bottom: rect.bottom - box.top, height: rect.height };
}

// Only the sheet scrolls: the page behind it stays exactly where the visitor left it.
function centreInSheet(sheet, el) {
  const { top, height } = placeIn(sheet, el);
  sheet.scrollTo({ top: Math.max(0, sheet.scrollTop + top + height / 2 - sheet.clientHeight / 2), behavior: 'instant' });
}

// A control that took focus without scrolling, but ended up under the top bar or past the bottom
// edge, is brought to the middle of the screen.
function keepInView(sheet, el) {
  if (!sheet || !el) return;
  const { top, bottom } = placeIn(sheet, el);
  if (bottom > sheet.clientHeight - 16 || top < TOP_BAR) centreInSheet(sheet, el);
}

export default function StageCard({ project, cleared = false, onClose, onWin, startPlaying = false, theme = themeOf(project.number) }) {
  const stage = stages[project.number];
  const work = works.find(entry => entry.number === project.number);
  const tiles = work?.tiles ?? [...project.title].filter(ch => ch.trim());
  const [mode, setMode] = useState(startPlaying && stage.minigame ? 'play' : 'media');
  const [index, setIndex] = useState(0);
  const [justCleared, setJustCleared] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const fine = useMedia('(pointer: fine)');
  const sheet = useRef(null);
  const viewer = useRef(null);
  const strip = useRef(null);
  const playButton = useRef(null);
  const closing = useRef(null);

  // Closing slides the sheet back down first; the caller hears about it once it is off the screen.
  // Its sound goes with the slide, not after it.
  const close = () => {
    if (closing.current) return;
    play('close');
    if (reducedMotion()) { closing.current = true; onClose(); return; }
    setLeaving(true);
    closing.current = setTimeout(onClose, 380);
  };
  useEffect(() => () => clearTimeout(closing.current), []);
  // The title tiles knock as they land; the opener has already played 'open'.
  useEffect(() => { play('tiles', tiles.length); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const leavePlay = () => { play('fold'); setMode('media'); };
  const ref = useModal(mode === 'play' ? leavePlay : close);

  // useModal has just put focus on the first action, without scrolling. On a phone or beside a long
  // story it can land off screen; bring it into view.
  useEffect(() => {
    const focused = document.activeElement;
    if (focused && focused !== ref.current && ref.current?.contains(focused)) keepInView(sheet.current, focused);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Into a mini-game: show the whole viewer. Back out: focus returns to the button that started it.
  const previousMode = useRef(mode);
  useEffect(() => {
    const from = previousMode.current;
    previousMode.current = mode;
    if (from === 'play' && mode === 'media' && playButton.current) {
      playButton.current.focus({ preventScroll: true });
      keepInView(sheet.current, playButton.current);
    }
    if (from === 'media' && mode === 'play' && viewer.current) {
      const box = sheet.current, { top, bottom } = placeIn(box, viewer.current);
      const below = bottom + 48 - box.clientHeight, above = top - 24 - 96;
      const by = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
      if (by) box.scrollTo({ top: box.scrollTop + by, behavior: reducedMotion() ? 'instant' : 'smooth' });
    }
  }, [mode]);

  const media = stage.media;
  const item = media[index];
  const step = direction => {
    if (media.length < 2) return;
    play('flip', direction);
    setIndex((index + direction + media.length) % media.length);
  };
  useEffect(() => {
    if (mode !== 'media') return;
    const keydown = event => {
      if (event.target.closest?.('video, iframe') || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });
  // Keep the picture being shown in the middle of the strip of small pictures (also when the strip
  // comes back after a mini-game).
  useEffect(() => {
    const row = strip.current, on = row?.querySelector('.on');
    if (!on) return;
    row.scrollTo({ left: Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2), behavior: reducedMotion() ? 'instant' : 'smooth' });
  }, [index, mode]);

  // Once the sheet covers the screen, everything around it takes its paper colour: the browser's
  // own bars on a phone, and the strip a page keeps free for a scrollbar it is not showing (on
  // Windows that strip would otherwise show the page's colour beside the sheet). Put back as soon
  // as the sheet starts to leave.
  const [risen, setRisen] = useState(reducedMotion);
  useEffect(() => {
    if (risen) return;
    const timer = setTimeout(() => setRisen(true), 540);
    return () => clearTimeout(timer);
  }, [risen]);
  const covering = risen && !leaving;
  useEffect(() => {
    if (!covering) return;
    const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
    const before = { paper: root.style.backgroundColor, bar: meta?.getAttribute('content') };
    root.style.backgroundColor = theme.bg;
    meta?.setAttribute('content', theme.bg);
    const paper = root.style.backgroundColor;
    return () => {
      if (root.style.backgroundColor === paper) root.style.backgroundColor = before.paper;
      if (meta?.getAttribute('content') !== theme.bg) return;
      if (before.bar == null) meta.removeAttribute('content');
      else meta.setAttribute('content', before.bar);
    };
  }, [covering, theme.bg]);

  const toggle = () => { play(mode === 'play' ? 'fold' : 'windup'); setMode(mode === 'play' ? 'media' : 'play'); };
  const win = () => { setJustCleared(true); onWin?.(stage.minigame); };
  const isResearch = Boolean(stage.cases);
  const pageLabel = isResearch ? '阅读研究记录 ↗' : project.number === '05' ? '项目详情 ↗' : '完整项目页 ↗';
  const sub = work?.sub;

  return <div className={`sheet sheet-${work?.id ?? project.number}${leaving ? ' leaving' : ''}`} ref={sheet} data-tone={theme.tone} data-mode={mode} style={{
    '--sheet-bg': theme.bg,
    '--sheet-fg': theme.fg,
    '--sheet-hi': theme.hi,
    '--sheet-shade': theme.shade,
    '--stage': stage.color,
  }}>
    <div className="sheet-paper" ref={ref} role="dialog" aria-modal="true" aria-label={`No.${project.number} ${project.title}`}>
      <span className="sheet-number" aria-hidden="true">{project.number}</span>
      <header className="sheet-top">
        <span className="sheet-no">No.<b>{project.number}</b></span>
        <span className="sheet-kind">{project.category}{project.caseCount ? ` · ${project.caseCount} 个原型` : ''}</span>
        {(cleared || justCleared) && <span className="sheet-clear">✿ 已通关</span>}
        <SoundButton className="sheet-sound" />
        <button type="button" className="sheet-close" onClick={close} aria-label="关闭详情"><i aria-hidden="true">✕</i>{fine && <small aria-hidden="true">Esc</small>}</button>
      </header>

      <div className="sheet-grid">
        <div className="sheet-head">
          <h2 className="sheet-title" aria-label={project.title} style={{ '--n': tiles.length }}>
            {sub && <small aria-hidden="true">{sub}</small>}
            <b aria-hidden="true">{tiles.map((ch, i) => <span key={i} style={{ '--i': i }} data-latin={/^[A-Za-z]+$/.test(ch) || undefined}>{ch}</span>)}</b>
          </h2>
          <p className="sheet-en" lang="en">{stage.english}</p>
        </div>

        <section className="sheet-media" aria-label={mode === 'play' ? '试玩' : '画面'}>
          <div className="sheet-view">
            <div className={`sheet-viewer${mode === 'play' ? ' playing' : item.type === 'embed' ? ' film' : ''}`} ref={viewer}>
              {mode === 'play'
                ? <MiniGame kind={stage.minigame} onWin={win} />
                : <MediaItem item={item} key={item.src} title={project.title} ready={risen} />}
            </div>
            {mode === 'media' ? <>
              <div className="sheet-bar">
                <button type="button" onClick={() => step(-1)} aria-label="上一张" disabled={media.length < 2}>◀</button>
                <p>{item.caption}</p>
                <span>{index + 1} / {media.length}</span>
                <button type="button" onClick={() => step(1)} aria-label="下一张" disabled={media.length < 2}>▶</button>
              </div>
              {media.length > 1 && <div className="sheet-strip" ref={strip}>{media.map((entry, i) => <button type="button" key={entry.src} className={i === index ? 'on' : undefined} onClick={() => { if (i !== index) { play('flip', i > index ? 1 : -1); setIndex(i); } }} aria-label={entry.caption} aria-current={i === index || undefined}>
                <img src={entry.thumb} alt="" loading="lazy" decoding="async" />{entry.type !== 'image' && <i aria-hidden="true">▶</i>}
              </button>)}</div>}
            </> : <div className="sheet-bar sheet-note"><p>{fine ? '按 Esc 返回画面。这里仅截取核心机制片段，完整内容请看项目页。' : '这里仅截取核心机制片段，完整内容请看项目页。'}</p></div>}
          </div>

          {isResearch
            ? <div className="sheet-how"><h3>四个实验原型</h3><ol className="sheet-cases">{stage.cases.map(entry => <li key={entry.id}><a href={entry.link}>
              <img src={entry.thumb} alt="" loading="lazy" decoding="async" />
              <span><small>{entry.roman} · {entry.stage} · {entry.date}</small><b>{entry.title}</b><em>{entry.question}</em></span>
            </a></li>)}</ol></div>
            : stage.moves && <div className="sheet-how"><h3>核心玩法</h3><ol className="sheet-moves">{stage.moves.map(([name, text]) => <li key={name}><b>{name}</b><span>{text}</span></li>)}</ol></div>}
        </section>

        <section className="sheet-info">
          <p className="sheet-hook">{stage.hook}</p>
          <div className="sheet-actions">
            {stage.minigame && <button type="button" className="sheet-btn sheet-btn-play" ref={playButton} data-autofocus="" onClick={toggle} aria-pressed={mode === 'play'}>
              {mode === 'play' ? '返回画面' : `✦ 试玩 · ${stage.play}`}
            </button>}
            <a className="sheet-btn" href={project.link} data-autofocus={stage.minigame ? undefined : ''}>{pageLabel}</a>
            {stage.links?.map(link => <a key={link.href} className="sheet-btn sheet-btn-ghost" href={link.href} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>)}
          </div>
          {/* A " · " list may wrap after a dot, never before one. */}
          <dl className="sheet-stats">{stage.info.map(([label, value]) => <div key={label}><dt>{label}</dt>{value.includes(' · ')
            ? <dd className="sheet-list">{value.replaceAll(' ·', '\u00a0·')}</dd>
            : <dd>{value}</dd>}</div>)}</dl>
        </section>
      </div>
    </div>
  </div>;
}

// One picture, film or embedded player in the viewer. A picture shows its small copy at once and
// fades the full one in over it when it arrives. A player from another site (Bilibili) is shown as
// it is, ready to play. It is a heavy page of its own, so it goes in only once the sheet has
// finished sliding up (`ready`) and the slide stays smooth on a phone; the film's picture holds its
// place until then, and under the player until the player has drawn itself.
const showLoaded = event => event.currentTarget.classList.add('loaded');

function MediaItem({ item, title, ready }) {
  if (item.type === 'video') return <video src={item.src} poster={item.poster} controls preload="none" playsInline aria-label={item.caption} />;
  if (item.type === 'embed') return <>
    <div className="sheet-image" style={{ backgroundImage: `url("${item.thumb}")` }}>{item.poster && <img src={item.poster} alt="" decoding="async" onLoad={showLoaded} />}</div>
    {ready && <iframe src={item.src} title={`${title} · ${item.caption}`} allow="fullscreen; picture-in-picture" allowFullScreen referrerPolicy="no-referrer" />}
  </>;
  return <div className="sheet-image" style={{ backgroundImage: `url("${item.thumb}")` }}><img src={item.src} alt={item.caption} decoding="async" onLoad={showLoaded} /></div>;
}
