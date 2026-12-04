// The table of contents: every poster as a strip of its own paper, cut to a different length.
// Choosing a strip closes the list and jumps there; a click on the dark board around the strips
// closes it.
import { at } from '../base.js';
import useModal from '../game/useModal';
import { posters, stops, THEME } from '../works.js';

const STRIPS = [58, 92, 66, 78, 54, 84, 74, 96, 50, 46];
const MARKS = { cover: '00', about: 'Hi', contact: '@' };

export default function Contents({ current, onClose, onGo }) {
  const ref = useModal(onClose);
  const here = stops[current].poster.id;
  const board = event => { if (event.target === event.currentTarget || event.target.matches('.ps-contents, .ps-contents ol, .ps-contents li')) onClose(); };
  return <div className="ps-contents-backdrop" onClick={board}>
    <nav className="ps-contents" ref={ref} role="dialog" aria-modal="true" aria-label="目录" data-arrows="">
      <header>
        <span>目录</span>
        <button type="button" className="ps-pill" onClick={onClose} aria-label="关闭目录">✕ <small className="only-fine">Esc</small></button>
      </header>
      <ol>{posters.map((poster, i) => <li key={poster.id} style={{ '--bg': THEME[poster.id].bg, '--fg': THEME[poster.id].fg, '--w': `${STRIPS[i]}%`, '--i': i }}>
        <button type="button" onClick={() => onGo(poster.start)} data-autofocus={poster.id === here ? '' : undefined} aria-current={poster.id === here || undefined}>
          <span className="n">{poster.number ?? MARKS[poster.id]}</span>
          <b>{poster.label}</b>
          {poster.number === '01' && <i>新作</i>}
          {poster.id === here && <em>你在这</em>}
        </button>
      </li>)}</ol>
      <a className="ps-contents-out" href={at('/games')}>不想翻页？看作品列表 ↗</a>
    </nav>
  </div>;
}
