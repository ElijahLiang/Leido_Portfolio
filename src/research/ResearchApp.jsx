import { useEffect, useRef, useState } from 'react';
import { Header, Menu } from '../components/SiteNavigation';
import { researchCases, caseUrl } from './data';
import documents from './content.json';
import { CaseFan, ReadingTicks, ResearchDeck, SectionDock } from './Interactions';
import QuestionField from './QuestionField';
import './research.css';
import { at, BASE } from '../base.js';

function ResearchOverview() {
  const [open, setOpen] = useState(0);
  return <>
    <main className="research-page" id="main-content">
      <section className="research-frontier"><div className="frontier-copy"><p className="eyebrow">Research log · AI narrative &amp; gameplay</p><h1>AI 叙事<br />玩法研究</h1><p>2025 年下半年围绕「LLM 如何参与核心游戏机制」持续推进的 4 个原型，从网页文字沙盒一路做到 3D 交互场景。<br />这里记录了每一轮的实验假设、实现过程、试玩问题与转向复盘。</p><span className="research-parent-tag">系列研究 · 4 个递进原型 · 2025.08 – 2025.12</span></div><QuestionField /><a className="frontier-scroll" href="#directions">↓　查看四阶段演进</a></section>
      <section id="directions" className="research-section"><div className="research-section-line"><span>i. evolution</span><p>技术验证 → 机制聚焦 → 情感交互 → 开放剧场</p></div><h2 className="research-section-title">研究路径 <small>four stages</small></h2><div className="research-directions">{researchCases.map((item,index) => <article className={`direction ${open===index?'open':''}`} key={item.id}><h3><button aria-expanded={open===index} aria-controls={`direction-${item.id}`} onClick={() => setOpen(open===index?null:index)}><span>0{index+1}</span><strong>{item.title}</strong><em>{item.english}</em><small>{item.stage}</small><b>{open===index?'−':'+'}</b></button></h3><div className="direction-reveal" id={`direction-${item.id}`} inert={open!==index || undefined}><div className="direction-content"><div><p className="direction-question">{item.question}</p><p>{item.summary}</p><a className="text-link" href={caseUrl(item.id)}>查看完整过程与复盘 <span>↗</span></a></div><div><span className="eyebrow">阶段结论</span><p className="direction-finding">{item.finding}</p><div className="research-tags">{item.tags.map(tag=><span key={tag}>{tag}</span>)}</div><span className="direction-date">{item.date} / {item.status}</span></div></div></div></article>)}</div></section>
      <section id="experiments" className="research-section experiments-section"><div className="research-section-line"><span>ii. four prototypes</span><p>四个原型按时间顺序推进，各自验证一个核心问题。</p></div><div className="experiment-intro"><h2 className="research-section-title">原型档案 <span>✿</span><small>four cases, one thread</small></h2><p>点击卡牌可展开并翻面查看：<br />每一轮要验证什么假设、<br />做了哪些调整、又暴露了什么问题。</p></div><ResearchDeck /></section>
      <section id="protocol" className="research-section protocol-section"><div className="research-section-line"><span>iii. methodology</span><p>每一轮原型的复盘，直接决定下一个原型的设计方向。</p></div><h2 className="research-section-title">迭代方式 <small>from question to prototype</small></h2><ol className="research-protocol">{[['Q','明确问题','针对上一轮暴露的体验瓶颈，收敛出单一待验证问题。'],['P','快速原型','把 LLM、玩法机制与角色设定装进可运行的最小原型。'],['O','实测复盘','通过试玩观察、对话日志与用户访谈定位问题边界。'],['N','转向迭代','保留有效机制，砍掉冗余部分，进入下一轮原型。']].map(([letter,title,text],index)=><li key={letter}><span>{letter} <small>0{index+1}</small></span><h3>{title}</h3><p>{text}</p></li>)}</ol><p className="research-note">四个原型的技术栈与测试方式随阶段变化，完整截图、日志与复盘保留在各自案例页中。</p></section>
    </main><SectionDock />
  </>;
}

function QuoteEvidence({ quotes }) {
  const [index,setIndex]=useState(0);
  if (!quotes?.length) return null;
  const shift=step=>setIndex(current=>(current+step+quotes.length)%quotes.length);
  return <section className="quote-evidence" id="dialogue-evidence" aria-label="对话证据"><div><h2>对话记录</h2><span aria-live="polite">{index+1} / {quotes.length}</span><button onClick={()=>shift(-1)} aria-label="上一段对话">←</button><button onClick={()=>shift(1)} aria-label="下一段对话">→</button></div><div className="quote-content" dangerouslySetInnerHTML={{__html:quotes[index].replace(/ aria-hidden="[^"]*"/g,'').replace(/ style="[^"]*"/g,'')}} /></section>;
}

function CaseDocument({ item }) {
  const content=documents[item.id];
  return <main className="research-case-page" id="main-content">
    <nav className="research-breadcrumb" aria-label="返回"><a href={at('/ai-agent-game.html#experiments')}>← AI 叙事玩法研究</a><a href={at('/')}>完整作品集</a></nav>
    <header className="research-case-header"><p className="eyebrow">AI narrative research · case {item.roman}</p><h1>{item.title}</h1><p>{item.question}</p><div className="research-tags"><span>子案例 {item.roman} / IV</span><span>{item.date}</span>{item.duration&&<span>{item.duration}</span>}<span>{item.stage}</span><span>{item.status}</span></div></header>
    <img className="research-case-cover" src={item.image} alt={`${item.title}项目封面`} fetchPriority="high" />
    <div className="research-case-layout"><article className="case-document" dangerouslySetInnerHTML={{__html:content.html.replace(/\p{Extended_Pictographic}\uFE0F?\s?/gu,'').replace(/(src|href|poster)="\/(?!\/)/g,`$1="${BASE}`)}} /><aside className="research-case-aside"><p className="eyebrow">所属研究项目</p><a href={at('/ai-agent-game.html')}>AI 叙事玩法研究 ↗</a><p className="eyebrow">阶段发现</p><p>{item.finding}</p><p className="eyebrow">技术与方法</p><div className="research-tags">{item.tags.map(tag=><span key={tag}>{tag}</span>)}</div>{item.video&&<a className="text-link" href={item.video} target="_blank" rel="noopener noreferrer">观看演示 <span>↗</span></a>}{item.document&&<a className="text-link" href={item.document} target="_blank" rel="noopener noreferrer">设计文档 <span>↗</span></a>}</aside></div>
    <QuoteEvidence quotes={content.quotes}/>
    <section className="more-cases"><div><span className="eyebrow">more cases · 同一研究项目</span><h2>继续看其他子案例</h2><p>拖动、点击侧边卡片或用方向键切换</p></div><CaseFan cases={researchCases.filter(other=>other.id!==item.id)} /></section>
    <nav className="research-end-links" aria-label="继续探索"><a href={at('/ai-agent-game.html#experiments')}>返回完整研究集合 ↗</a><a href={at('/')}>查看其他作品 ↗</a></nav>
    <ReadingTicks />
  </main>;
}

export default function ResearchApp() {
  const slug=new URLSearchParams(window.location.search).get('case')||window.location.hash.slice(1);
  const item=researchCases.find(researchCase=>researchCase.id===slug);
  const [menuOpen,setMenuOpen]=useState(false);
  const close=useRef(()=>setMenuOpen(false)).current;
  useEffect(()=>{document.documentElement.dataset.world='museum';},[]);
  useEffect(()=>{document.title=item?`${item.title} — AI 叙事研究子案例 · Leido`:'AI 叙事玩法研究 — Leido';},[item]);
  useEffect(()=>{
    if (!item && window.location.hash) {
      const id=window.location.hash.slice(1);
      requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView());
    }
  },[item]);
  return <><div className="research-shell" inert={menuOpen||undefined}><a className="skip-link" href="#main-content">跳到主要内容</a><Header onMenu={()=>setMenuOpen(true)}/>{item?<CaseDocument item={item}/>:<ResearchOverview/>}<footer className="site-footer research-footer"><a href={at('/')}>Leido.</a><span>Game Design &amp; Interactive Prototypes</span><a href={at('/#contact')}>联系我 ↗</a></footer></div>{menuOpen&&<Menu close={close} navigate={()=>setMenuOpen(false)}/>}</>;
}
