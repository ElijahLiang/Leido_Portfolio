// What each island's props hold, in the words and pictures the rest of the site already uses.
// Every project is two things: a design write-up (the book on the lectern) and a demo (the cabinet).
import { contact, museumProject, projects } from '../../projects'
import { stages } from './stages'
import { at } from '../../base.js'

const linkOf = {
  'sky-studio': at('/sky-studio.html'),
  'lost-light': at('/lost-light.html'),
  'tide-echo': at('/tide-echo.html'),
  rhythm: at('/rhythm-game-demo.html'),
  research: at('/ai-agent-game.html'),
  museum: museumProject.link,
}

export { contact }

// island id -> { number, title, subtitle, category, tags, image, link, english, hook, info, moves, cases, media, links }
export const projectOf = Object.fromEntries(Object.entries(linkOf).map(([id, link]) => {
  const project = [...projects, museumProject].find(candidate => candidate.link === link)
  return [id, { ...project, ...stages[project.number] }]
}))

export const about = {
  rows: [['名字', 'Leido'], ['职业', 'game designer & creative developer'], ['专长', '游戏机制 · 交互叙事 · AI 角色'], ['行囊', 'Unity 6 · LLM · VLM'], ['状态', '保持好奇，继续创造']],
  lines: ['这片岛群是我的作品集。', '每座岛是一个项目，岛上有两样东西：一本设计案，和一台能看 demo 的机器。飞过去，找到它们。'],
}

// what a prop is called, and what the key press does to it
export const propNames = {
  doc: { label: '设计案', verb: '翻开', icon: '✎' },
  demo: { label: 'demo', verb: '启动', icon: '▶' },
  about: { label: '公告牌', verb: '阅读', icon: '✦' },
}
