// Each character is a single pixel. A period leaves the background visible.
const ink = {
  k: '#183556', w: '#ffffff', i: '#fff6d9', f: '#d4eaf1', F: '#91b5cb',
  y: '#ffc44d', v: '#ffe87a', o: '#f49735', O: '#c85e22',
  r: '#ff7755', R: '#d64142', p: '#ffb0a1', P: '#ef7081',
  b: '#449ae7', B: '#3766ad', c: '#75e6ff', u: '#b1faef',
  g: '#a8e670', G: '#529442', t: '#57d5aa', T: '#1a9c84',
  a: '#ffd594', A: '#cb864a', d: '#96512b', e: '#5f3943'
}

const tiles = {
  flag: [
    '..kkk...........',
    '.kvvyk..kkkkk...',
    '.kyyokkkrrrrrkk.',
    '..kkkrrprrrrrRk.',
    '..kakrprrrrrRk..',
    '..kakrrrrrrRk...',
    '..kakrrrrrrrRk..',
    '..kakrrRkkkkRRk.',
    '..kakRkk....kkk.',
    '..kakk..........',
    '..kak...........',
    '..kak...........',
    '..kAk...........',
    '..kAk...........',
    '..kkk...........',
    '................'
  ],
  door: [
    '....kkkkkkkkkkk.',
    '....kvvvvvaaaAk.',
    '....kakkkkkkkAk.',
    '...kkakffbbBkAk.',
    '..koyykfbbbBkAk.',
    '.koyvokbbbBBkAk.',
    '.kyvvokbbBBBkAk.',
    '.kyyyokbBBBBkAk.',
    '.kykyokBBBBBkAk.',
    '.kkvkOkBBBBBkAk.',
    '.kykyOkBBBBBkAk.',
    '.kyyyOkBBBBBkAk.',
    '.kyooOkaaaaaaAk.',
    '.kookkkkkkkkkkk.',
    '.kOk............',
    '.kk.............'
  ],
  bot: [
    '......kkkk......',
    '......kprk......',
    '......kkkk......',
    '.......kk.......',
    '...kkkkkkkkkk...',
    '..kwwwwwwwwffk..',
    '.kwwffffffffffk.',
    '.kwfkkkkkkkkfFk.',
    'kkwfkkckkckkfFkk',
    'kbwfkkckkckkfFbk',
    'kBwfkkkkkkkkfFBk',
    '.kwffkkkkkkffFk.',
    '.kffpffffffpfFk.',
    '..kffFkkkFFFFk..',
    '...kkkkkkkkkk...',
    '................'
  ],
  book: [
    '................',
    '..kkkk....kkkk..',
    '.kwwwwkkkkwwwwk.',
    'kkwiiiwkkwiiiwkk',
    'krwiiaikkiaiiwrk',
    'krwaaaikkiaaawrk',
    'krwiiiikkiiiiwrk',
    'krwaaaikkiaaawrk',
    'krwiiiikkiiiiwrk',
    'krwaaiikkiaaawrk',
    'kRkiiiikkiiiikRk',
    'kRrkkkaaaakkkRrk',
    'kkkkRRkkkkRRkkkk',
    '....kkRRRRkk....',
    '......kkkk......',
    '................'
  ],
  coin: [
    '.....kkkkkk.....',
    '...kkvvvvvykk...',
    '..kvwiiyyyyook..',
    '.kvwyoOOOoyyook.',
    '.kvyOyyyyyoyoOk.',
    'kvyOyyvyyvyoyoOk',
    'kvyOyyvwwyyoyoOk',
    'kvyOyyvwwyyoyoOk',
    'kvyOyyvwwyyoyoOk',
    'kvyOyyvwwyyoyoOk',
    'kyyooyyyyyooOoOk',
    '.kyyoovvvooOyOk.',
    '.koyyyyyyyoyOOk.',
    '..kOoyyyyooOOk..',
    '...kkOOOOOOkk...',
    '.....kkkkkk.....'
  ],
  energy: [
    '.......kkkkkk...',
    '......kvvvvvk...',
    '......kvwyyk....',
    '.....kvwyyk.....',
    '....kvwyyok.....',
    '....kvyyok......',
    '...kvyyykkkkkk..',
    '..kvyyyyvvvvok..',
    '..kvvvvvyyyok...',
    '..kkkkoyyyok....',
    '.....koyyok.....',
    '....koyyok......',
    '....koyok.......',
    '...koyok........',
    '...kyok.........',
    '...kkk..........'
  ],
  star: [
    '.......kk.......',
    '......kvvk......',
    '......kvyk......',
    '.....kvyyyk.....',
    '.....kvyyyk.....',
    '.kkkkvvyyyykkkk.',
    'kvvwwvyyyyyyvvvk',
    'kvvyyyyyyyyyyyok',
    '.koyyyyyyyyyyok.',
    '..koyyyyyyyyok..',
    '...kvyyyyyyok...',
    '...kvyyyyyyok...',
    '...kvyyoooyok...',
    '..kvyookkooyok..',
    '..kokkk..kkkok..',
    '..kk........kk..'
  ],
  dice: [
    '................',
    '...kkkkkkkkkk...',
    '..kwwwwwwwwwfk..',
    '.kwwfffffffffFk.',
    '.kwfRRffffRRfFk.',
    '.kwfRRffffRRfFk.',
    '.kwffffffffffFk.',
    '.kwffffRRffffFk.',
    '.kwffffRRffffFk.',
    '.kwffffffffffFk.',
    '.kwfRRffffRRfFk.',
    '.kwfRRffffRRfFk.',
    '.kfffffffffffFk.',
    '..kFFFFFFFFFFk..',
    '...kkkkkkkkkk...',
    '................'
  ],
  chest: [
    '................',
    '....kkkkkkkk....',
    '..kkvvvvvvvvkk..',
    '.kyyaaaaaaaayyk.',
    '.kvkAooooooAkvk.',
    'kvykAAAAAAAakyvk',
    'kvykAddddddAkyyk',
    'kkkkkkvvyykkkkkk',
    'kvvvyvkkyyyyyyyk',
    'kykAAykkyoAAOkyk',
    'kykdAoyyoAAAdkyk',
    'kykdddkkdddddkok',
    'kokddddddddddkok',
    '.kyyyyyyyyyyyok.',
    '..kkkkkkkkkkkk..',
    '................'
  ],
  ledger: [
    '....kkkkkkkkkk..',
    '...ktttttttttTk.',
    '..kkwwwwwwwwwTk.',
    '.kckwiikkkiiwTk.',
    '.kkkwiiiiiiiwTk.',
    '..kwwaaaaaiiwTk.',
    '.kckwiiiiiiiwTk.',
    '.kkkwaaiaaaiwTk.',
    '..kwwiiiiiiiwTk.',
    '.kckwaaiaaaiwTk.',
    '.kkkwiiiiiiiwTk.',
    '..kwaaaaaaaawTk.',
    '.kckwiiiiiiiwTk.',
    '.kkkfffffffffTk.',
    '..kTTTTTTTTTTTk.',
    '...kkkkkkkkkkk..'
  ],
  start: [
    '.......kkk......',
    '.......krrkk....',
    '......kkRkk.....',
    '.....kwkk.......',
    '.....kwkkk......',
    '....kwwkkik.....',
    '...kwwwkkiik....',
    '...kwwfkkiaak...',
    '..kwwffkkiaak...',
    '.kwffffkkiaaak..',
    '.kkkkkkkkkkkkk..',
    'kkvvvvvkkvvvvvkk',
    '.koAAAAAAAAAAok.',
    '..kddddddddddk..',
    '.cbkkkkkkkkkkbc.',
    '...cccbbbbccc...'
  ],
  work: [
    '................',
    '.....kkkkkk.....',
    '....kaaaaaak....',
    '....kAkkkkAk....',
    '.kkkkkkkkkkkkkk.',
    'kvaaaaaaaaaaaaAk',
    'kaAAAAAAAAAAAAAk',
    'kAAAAAkkkkAAAAAk',
    'kdAAAkyyyykAAAdk',
    'kkkkkkvyyokkkkkk',
    'kAAAAkyyyokAAAak',
    'kAAAAAkkkkAAAAak',
    'kdAAAAAAAAAAAAdk',
    'kddddddddddddddk',
    '.kkkkkkkkkkkkkk.',
    '................'
  ],
  invest: [
    '...kkkk..kkkk...',
    '..kvyoykkyyyok..',
    '...kyooyyyook...',
    '....kkkkkkkk....',
    '....krRRRRRk....',
    '...kkvvvvvvkk...',
    '..kviiyOyyyyok..',
    '..kviyOOOOyyok..',
    '.kviyOyyyyyyook.',
    '.kviyOOOOyyyook.',
    'kviyyyyyyOyyyoOk',
    'kvyyyOOOOyyyyoOk',
    'kyyyyyyOyyyyyoOk',
    '.kyyyyyyyyyyook.',
    '..kkooooooookk..',
    '....kkkkkkkk....'
  ],
  life: [
    '.......kk.......',
    '......krrk..kkk.',
    '.....krprrkkkAk.',
    '....krprrrrkkAk.',
    '...krprkkrrrkAk.',
    '..krprkiikrrrkk.',
    '.krprkiiiikrrrk.',
    'krprkiiiiiikrrRk',
    'kRRkiiiiiiiikRRk',
    '.kkiiiiiiiiiakk.',
    '..kiiiiikkkkak..',
    '..kikkkikcckak..',
    '..kikAkikbbkak..',
    '..kikAkikkkkak..',
    '..kikykiaaaaak..',
    '..kkkkkkkkkkkk..'
  ],
  social: [
    '................',
    '................',
    '..kkkk....kkkk..',
    '.krpprk..krprrk.',
    'krpwwrrkkrrrrrrk',
    'krwwrrrrrrrrrrRk',
    'krprrrrrrrrrrrRk',
    'krrrrrrrrrrrrRRk',
    '.krrrrrrrrrrRRk.',
    '..krrrrrrrrRRk..',
    '...krrrrrrRRk...',
    '....krrrrRRk....',
    '.....krrRRk.....',
    '......kRRk......',
    '.......kk.......',
    '................'
  ],
  rest: [
    '.....kk....kkk..',
    '....kggk..kgggk.',
    '..kkktGgkkgtGGk.',
    '.kggggTtttgkkkk.',
    'kgtTTttttggggggk',
    'kTkkktyyAtTTTttk',
    'kk.kgtAokktgkkTk',
    '..kgtkkak.kGgk.k',
    '..kTk.kaAk.kTk..',
    '..kk..kAAk..kk..',
    '.......kaAk.....',
    '.......kAok.....',
    '.....kkkAkkkk...',
    '...kkvvvkkkyykk.',
    '..kvvvyvvyyyyook',
    '..kkkkkkkkkkkkkk'
  ],
  study: [
    '................',
    '.......kk.......',
    '.....kkcckk.....',
    '...kkcbbbbckk...',
    '.kkcbbbbbbbbckk.',
    'kcbbbbbvybbbbbBk',
    'kkbbbyybbbBBBkkk',
    'kykkbybBBBBkk...',
    'ky.kkkBBkkkkk...',
    'ky.kbbkkkBBBk...',
    'kokkbbbbbbbbk...',
    'kykkcbbbbbbBk...',
    'kok.kkBBBBkk....',
    '.k....kkkk......',
    '................',
    '................'
  ],
  luck: [
    '....kk....kk....',
    '...kggk..kggk...',
    '.kkgugtkkgugtkk.',
    'kggugtTkkgugtttk',
    'kgugtgtkkgutttTk',
    '.kggttTkkgttTTk.',
    '..kttttkkttTTk..',
    '...kkkkvvkkkk...',
    '..kggggyyttttk..',
    '.kggugtkkggtttk.',
    'kguugttkkggtttTk',
    'kgggttTkktgttTTk',
    '.kkttTTkkkttTkk.',
    '...kTTk..kTkk...',
    '....kk....kTk...',
    '...........kk...'
  ]
}

// Heads are symmetric about the seam between the two centre pixels.
const heads = [
  [
    '...........',
    '.kkk.......',
    '.kyyk......',
    '.kvyok..kkk',
    '.kvrpkkkyyo',
    '.kyrppyooyo',
    '.kyrpyyyoyo',
    '.kyoyyyyyyy',
    '.kyyyyyyyyy',
    'kyyyyyyyyyy',
    'koyyykkkyyy',
    'kOOyykwkyyy',
    'koyyykkkyii',
    'kyyppykyiie',
    'koyppyieiie',
    'kkkiiiiieei',
    '.koiiiiiiii',
    'kkkoiiiiiii',
    '..kkofiiiii',
    '....kkfffff',
    '......kkkkk',
    '...........'
  ],
  [
    '....kkk....',
    '...kwwwk...',
    '..kwppwwk..',
    '..kwpPpik..',
    '..kwpPpik..',
    '..kwpPpik..',
    '..kwpPpikkk',
    '..kwpPpiwww',
    '..kwppwwwww',
    '..kwwwwwwww',
    '.kwwwwwwwww',
    '.kwiikkkiii',
    'kwiiikwkiii',
    'kwiiikkkiii',
    'kwippikiiip',
    'kfippiieiie',
    'kfiiiiiieei',
    '.kfiiiiiiii',
    '..kffiiiiii',
    '...kkffffff',
    '.....kkkkkk',
    '...........'
  ],
  [
    '...........',
    '...kkk.....',
    '..kaaak....',
    '.kadddAkkkk',
    '.kaddAAaaaa',
    '.kadAAAAAAA',
    '.kAAAAAAAAA',
    '..kAAAAAAAA',
    '.kaAAAAAAAA',
    '.kaAAAAAAAA',
    'kaAAAkkkAAA',
    'kaAAAkwkAaa',
    'kAAAAkkkaii',
    'kAAppAkaiik',
    'kdAppAaiiie',
    'kdAAAAaiiie',
    '.kdAAAAieei',
    '..kdAAAaiii',
    '...kdddAaaa',
    '....kkddddd',
    '......kkkkk',
    '...........'
  ],
  [
    '...........',
    '....kkkk...',
    '...kggggk..',
    '..kgwwwggk.',
    '.kgwwwwwggk',
    '.kgwwkkwwgg',
    '.kgwkwkkwgg',
    '.kgwkkkkwgg',
    '.kgwwkkwwgg',
    '.kggiiiiggg',
    '.kggggggggT',
    'kgggggggggg',
    'kggppgggggg',
    'kggppgkgggg',
    'kTgggggkkkk',
    'kTggiiiiiii',
    '.kgiiiiiiii',
    '..kiiiiiiii',
    '...kfffffff',
    '....kkkkkkk',
    '...........',
    '...........'
  ]
].map(face => face.map(row => row + [...row].reverse().join('')))

// Encode all connected, same-colour runs as compact SVG paths.
function paint(rows) {
  const paths = new Map()
  rows.forEach((line, y) => {
    for (const run of line.matchAll(/([a-zA-Z])\1*/g)) {
      const colour = ink[run[1]]
      const width = run[0].length
      const d = `M${run.index} ${y}h${width}v1h-${width}z`
      paths.set(colour, (paths.get(colour) || '') + d)
    }
  })
  return [...paths].map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')
}

const icons = new Map(Object.entries(tiles).map(([name, rows]) => [name, paint(rows)]))
const faces = heads.map(paint)
// Island otters share a cream muzzle and wear different island plants.
for(const flower of [false,true]){
  const half=['...........','...........','...........','.......kkkk','.....kkdddd',
    '..kkkdddddd','.kdddkddddd','.kdppdddddd','.kdppdddddd','..kdddddddd',
    '.kddddkkddd','.kdddwkkddd','.kdddkkkiik','.kddddkiikk','.kdpppiiiik',
    '.kdddpiiiii','..kddiiiiip','...kddiiiii','....kkdiiii','......kkkkk','...........','...........']
  const rows=half.map(line=>{
    const r=line.replaceAll('d',flower?'a':'d')
    return r+[...r].reverse().join('')
  })
  const plant=flower?['..PP...','.PppP..','PPppPPP','PppyypP','.PpyypP','.PPppP.','..PPP..']:['GGG...TTT','GggG.TttT','.GggGttT.','..GGGTT..','....G....']
  const x=flower?14:6
  plant.forEach((line,j)=>{
    const y=j+(flower?2:0),row=[...rows[y]]
    ;[...line].forEach((color,i)=>{if(color!=='.')row[x+i]=color})
    rows[y]=row.join('')
  })
  faces.push(paint(rows))
}
for(const half of [
  ['..kk....kkk','..kak..keee','..kpakkeeea','..kpaakeeaa','..kaaaaeaai','...kaaaaaii','..kaaaaaaii','..kaaakkaai','.kaaaakwkai','.kaaaakkkai','.kaaaakkiii','.kaappkiiii','..kaaiipppp','..kaipppppp','...kippeppp','...kipppppp','....kippppi','.....kiiiii','......kkkkk','...........','...........','...........']
]){
  const rows=half.map(r=>r.replace(' ',''))
  faces.push(paint(rows.map(row=>row+[...row].reverse().join(''))))
}

function svg(cls, side, size, paths) {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" width="${size}" height="${size}" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges" aria-hidden="true">${paths}</svg>`
}

export function sprite(name, size = 24) {
  return svg('sprite', 16, Number(size) || 24, icons.get(name) ?? icons.get('star'))
}

export function avatar(index, size = 44) {
  return svg('avatar', 22, Number(size) || 44, faces[Number(index)] ?? faces[0])
}
