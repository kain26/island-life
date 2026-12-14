// Hand-drawn block-letter wordmark. Paths sit on a 20 by 20 pixel grid.
const glyphs = [
  'M8 1h4v16h-1v2H5v-3h3z M3 6h3v5H5v3H4v2H0v-3h1v-2h1V8h1z M14 6h3v2h1v3h1v2h1v3h-4v-2h-1v-3h-1z',
  'M7 0h4v2h6v6h-5V6h2V4H5v5h14v10h-5v-2h2v-6H2V2h4V1h1z M7 5h3v1h1v2H8V7H7z M6 12h3v4h2v-3h3v5H1v-5h3v3h2z',
  'M8 1h4v6h1v3h1v2h2v2h2v1h2v4h-3v-1h-2v-1h-2v-2h-2v-2H9v2H7v2H5v1H3v1H0v-4h2v-1h2v-2h2v-2h1V7h1z',
  'M9 0h4v4h6v3h-6v3h5v3h-5v3h7v3H0v-3h9v-3H3v-3h6V7H6v1H5v1H1V6h1V5h1V2h4v2h2z'
]
const outline = '#15365a'
const full = glyphs.map((d,i)=>`<path d="${d}" transform="translate(${[4,27,50,73][i]},${[4,2,2,4][i]})"/>`).join('')
export const logo = `<svg role="img" aria-label="小岛人生" class="wordmark" viewBox="0 0 97 28" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="sun" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fffbd2"/><stop offset=".5" stop-color="#fffbd2"/><stop offset=".51" stop-color="#ffe998"/><stop offset="1" stop-color="#ffd463"/></linearGradient>
<g id="type">${full}</g></defs>
<g stroke-linejoin="round"><use href="#type" y="3.2" stroke="#123763" stroke-width="3.5" opacity=".26"/><use href="#type" y="2.1" stroke="${outline}" stroke-width="3.45" fill="${outline}"/>
<use href="#type" stroke="${outline}" stroke-width="3.45" fill="${outline}"/><use href="#type" y="1.8" fill="#a74a24" stroke="#a74a24" stroke-width=".85"/>
<use href="#type" y="1" stroke="#ff973b" stroke-width=".9" fill="#ff973b"/>
<use href="#type" stroke="#fff" stroke-width=".75" fill="#fff"/><use href="#type" y=".33" fill="url(#sun)"/></g>
</svg>`
const paths = {
  sound:'M2 9h4l5-5v16l-5-5H2z M15 8q4 4 0 8 M18 4q8 8 0 16',
  mute:'M2 9h4l5-5v16l-5-5H2z M16 9l6 6m0-6-6 6',
  help:'M9 9a3.2 3.2 0 1 1 5 2.5q-2 1-2 3M12 18h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  close:'M6 6l12 12M18 6 6 18', back:'M11 5l-7 7 7 7M4 12h16',
  add:'M4 12h16M12 4v16', copy:'M8 8h12v13H8zM15 5V3H3v13h2',
  edit:'M4 16l12-12 4 4-12 12H4zM13 7l4 4', right:'M9 6l6 6-6 6',
  leave:'M12 4H4v16h8M10 12h12m-5-5 5 5-5 5', check:'M4 12l6 6L20 6',
  link:'M10 6l2-2a5.7 5.7 0 1 1 8 8l-2 2M6 10l-2 2a5.7 5.7 0 0 0 8 8l2-2M8 16l8-8',
  log:'M4 5h16M4 12h16M4 19h11', retry:'M5 5v6h6M5 11a8 8 0 1 1 1 6',
  users:'M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20a8 7 0 0 1 16 0M18 4a4 4 0 0 1 0 7m1 3q3 1 3 6'
}
export function icon(name,size=20) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
const gull = '<svg aria-hidden="true" viewBox="0 0 29 10"><path fill="#fffeea" d="M0 0h5v1h3v1h3v1h2v2h2V4h2V3h3V2h6V1h3v2h-6v1h-3v1h-2v2h-2v2h-3V7h-2V5H9V4H7V3H4V2H0z"/></svg>'
export const decoration = `<div class="birds">${gull.repeat(3)}</div><i class="flash f1"></i><i class="flash f2"></i><i class="flash f3"></i>`
export const banner = `<div class="ribbon">
<svg aria-hidden="true" viewBox="0 0 312 48"><g stroke="#19364e" stroke-width="3" stroke-linejoin="round">
<path d="M3 12h306l-12 16 12 17H3l12-17z" fill="#d84638"/>
<path d="M30 33l25 12V33m227 0-25 12V33" fill="#782d39"/>
<rect x="30" y="3" width="252" height="34" rx="4" fill="#fb6444"/>
</g><path stroke="#ff9e64" stroke-width="3" d="M34 7h244"/><path stroke="#d94136" stroke-width="3" d="M34 33h244"/><path fill="#ffe793" d="M47 16h7v7h-7zm211 0h7v7h-7z"/></svg>
<b>多人财富桌游</b></div>`
export function die(value) {
  const ds = [[4],[2,6],[2,4,6],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][value-1] || []
  return `<div class="die" aria-label="骰子 ${value} 点">${Array.from({length:9},(_,i)=>`<span class="${ds.includes(i)?'pip':''}"></span>`).join('')}</div>`
}
