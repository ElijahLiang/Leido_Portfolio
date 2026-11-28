import { useEffect, useRef } from 'react';
import { contact, museumProject, projects } from '../projects';
import { at } from '../base.js';

// every page the world leads to, in island order
const pages = [...projects, museumProject];

export function Menu({ close, navigate }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current.querySelector('button').focus();
    const keydown = event => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
      if (event.key === 'Tab') {
        const items = [...dialogRef.current.querySelectorAll('a, button')];
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, [close]);
  return <div className="menu-overlay" id="site-menu" role="dialog" aria-modal="true" aria-label="网站导航" ref={dialogRef}>
    <div className="menu-header"><a className="wordmark" href={at('/')}>Leido.</a><button onClick={close} className="menu-toggle">合上 ×</button></div>
    <nav><a href={at('/')} style={{ '--order': 0 }} onClick={() => navigate()}><small>⌂</small><span>回到岛群</span><b>↗</b></a>{pages.map((page, i) => <a key={page.link} href={page.link} style={{ '--order': i + 1 }}><small>{page.number}.</small><span>{page.title}</span><b>↗</b></a>)}</nav>
    <a className="menu-email" href={`mailto:${contact.email}`}>{contact.email} ↗</a>
  </div>;
}


export function Header({ onMenu }) {
  return <header className="site-header"><a className="wordmark" href={at('/')} aria-label="Leido 首页">Leido.</a><nav className="desktop-nav" aria-label="主导航"><a href={at('/')}>回到岛群 <span>↗</span></a>{pages.filter(page => page.link !== at("/ai-agent-game.html")).slice(0, 4).map(page => <a key={page.link} href={page.link}>{page.title} <span>↗</span></a>)}</nav><button className="menu-toggle" onClick={onMenu} aria-haspopup="dialog" aria-controls="site-menu">目录 +</button></header>;
}

