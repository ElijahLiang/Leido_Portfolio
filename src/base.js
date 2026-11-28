// Where the site is served from: '/' on Cloudflare, '/Leido_Portfolio/' on GitHub Pages
// (the Pages workflow builds with BASE_PATH). Every root path the code builds goes through `at`.
export const BASE = import.meta.env.BASE_URL
export const at = path => BASE + path.replace(/^\//, '')
