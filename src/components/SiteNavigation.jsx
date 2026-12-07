import { useEffect, useRef, useState } from 'react';
import { at } from '../base.js';
import { contact } from '../works.js';
import './site-nav.css';

// The header's links. An arrow marks the pages that sit outside the pad and the list.
const links = [
  { label: '首页', href: at('/') },
  { label: '作品列表', href: at('/games') },
  { label: 'AI 叙事研究', arrow: true, href: at('/ai-agent-game.html') },
  { label: '联系我', arrow: true, href: at('/#contact') },
];

// The Menu's four places, numbered like chapters.
const places = [
  { mark: 'I', label: '首页', href: at('/') },
  { mark: 'II', label: '作品列表', href: at('/games') },
  { mark: 'III', label: '关于我', href: at('/#about') },
  { mark: 'IV', label: '联系我', href: at('/#contact') },
];

const trim = path => path.replace(/\/$/, '');

export function Menu({ close, navigate }) {
  const dialogRef = useRef(null);
  const onClose = useRef(close);
  onClose.current = close;
  // Focus goes back to whoever opened the Menu. Read it while rendering: once the page behind
  // turns inert, the browser has already taken focus off that button.
  const [previous] = useState(() => document.activeElement);
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current.querySelector('button').focus();
    const keydown = event => {
      if (event.key === 'Escape') { event.preventDefault(); onClose.current(); }
      if (event.key === 'Tab') {
        const items = [...dialogRef.current.querySelectorAll('a, button')];
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, [previous]);
  return <div className="sn-menu" id="site-menu" role="dialog" aria-modal="true" aria-label="网站导航" ref={dialogRef}>
    <div className="sn-menu-top">
      <a className="sn-mark" href={at('/')} aria-label="Leido 首页">Leido<em>.</em></a>
      <button className="sn-toggle" onClick={close}>关闭 ×</button>
    </div>
    <nav className="sn-menu-nav">{places.map((place, i) => <a key={place.mark} href={place.href} style={{ '--order': i }} onClick={() => navigate?.()}>
      <small>{place.mark}.</small><span>{place.label}</span><b aria-hidden="true">↗</b>
    </a>)}</nav>
    <p className="sn-menu-more">
      <a href={at('/ai-agent-game.html')}>AI 叙事玩法研究（4 个实验原型）↗</a>
      <a href={`mailto:${contact.email}`}>{contact.email} ↗</a>
    </p>
  </div>;
}

export function Header({ onMenu, tools }) {
  const here = trim(window.location.pathname);
  return <header className="sn-header">
    <a className="sn-mark" href={at('/')} aria-label="Leido 首页">Leido<em>.</em></a>
    <nav className="sn-nav" aria-label="主导航">{links.map(link => <a key={link.href} href={link.href} aria-current={trim(link.href) === here ? 'page' : undefined}>
      {link.label}{link.arrow && <span aria-hidden="true"> ↗</span>}
    </a>)}</nav>
    {tools}
    <button className="sn-toggle" onClick={onMenu} aria-haspopup="dialog" aria-controls="site-menu">目录 +</button>
  </header>;
}
