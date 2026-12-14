import { randomInt } from 'node:crypto';
import {
  MAX_ROUNDS, MAX_LEVEL, MAX_ENERGY, DEBT_LIMIT, FESTIVAL_BONUS, LAP_BONUS,
  JOBS, DREAMS, TILES, scoreParts, dreamProgress, monthlyNet, repayAmount
} from './public/rules.mjs';

// Cards stay on the server. Only the current choices with concrete prices and
// deltas go to the client. All cards also have a cost-free way to end the turn.
const option = (label, effects) => ({label, ...effects});
const job = (label, base, cost, extra = {}) => option(label, {base, energy:-cost, ...extra});
const asset = (name, price, income, cost) => option(name, {price, income, energy:-cost});
const cards = {
  start: [
    ['守灯人的邀请', '旧灯罩刚擦亮，守灯人想请你一起办场灯光秀。',
      job('布置灯光', 1000, 2, {prep:true}), option('学修透镜', {skill:1, energy:1})],
    ['瓶中家书', '退潮留下几封漂流信，几户人家正在等消息。',
      option('逐家送信', {contacts:2, energy:-1}), job('开设邮亭', 1300, 2)]
  ],
  work: [
    ['潮汐快递', '赶在涨潮前送完这批包裹，就能拿到加急费。',
      job('接加急单', 1800, 3), option('接固定班', {salary:300, energy:-2})],
    ['老船的新色', '船主想把旧船重新上色，正缺一双巧手。',
      job('独立上漆', 1500, 2), option('跟师傅学', {skill:1, cash:500, energy:-1})],
    ['星空露营', '游客约好今晚看星星，还缺一个带队的人。',
      job('当向导', 1200, 2, {contacts:1}), option('出租帐篷', {cash:800})],
    ['临时摄影棚', '新到港的旅客想拍一组海岛明信片。',
      job('拍组照片', 1700, 2), option('签约驻场', {salary:200, contacts:1, energy:-2})],
    ['节庆花车', '街坊们把闲置小推车都送来了，等你装点。',
      job('扎花车', 1200, 2, {prep:true}), option('教大家做', {skill:1, salary:100, energy:-1})]
  ],
  invest: [
    ['海盐工坊', '手工盐意外走红，工坊想添几个晒盐池。',
      asset('入股盐场', 4600, 600, 2), asset('认领盐池', 2600, 300, 1)],
    ['开张第一天', '街角的小店把靠窗的几个摊位空了出来。',
      asset('租下整铺', 5400, 700, 3), asset('盘下摊位', 3000, 400, 1)],
    ['环岛单车', '骑行路线刚开放，渡口的单车常常供不应求。',
      asset('组建车队', 4800, 600, 2), asset('添置单车', 2000, 200, 0)],
    ['一片好屋顶', '合作社准备在朝南的屋顶铺太阳能板。',
      asset('共建电站', 6000, 800, 3), asset('认领电板', 2400, 300, 1)],
    ['海边早市', '码头的摊主们想合建一间小冷库。',
      asset('合建冷库', 4200, 500, 1), asset('认购冰柜', 2400, 300, 0)]
  ],
  social: [
    ['满月晚宴', '邻居端出各自的拿手菜，长桌一直排到海边。',
      option('请客添菜', {cash:-800, contacts:2, prep:true}), option('帮忙掌勺', {contacts:1, skill:1, energy:-2})],
    ['音乐之夜', '乐队带来了新歌，台下还缺几把椅子。',
      option('张罗场地', {contacts:2, energy:-2, prep:true}), option('帮忙售票', {cash:700, contacts:1})],
    ['二手小集', '闲置物件堆了一屋子，邻居提议办个交换会。',
      option('发起交换', {contacts:2, energy:-1}), option('包个小摊', {cash:1500, energy:-1, prep:true})],
    ['海风电台', '岛上的小电台正在征集关于故乡的声音。',
      option('采访街坊', {contacts:2, energy:-1, prep:true}), option('做常驻嘉宾', {salary:200, skill:1, energy:-2})]
  ],
  study: [
    ['手绘地图', '老画家把整座岛的街巷都画在一本小册子里。',
      option('拜师学画', {skill:2, cash:-800, energy:-1}), option('一起采风', {skill:1, contacts:1, energy:-2})],
    ['木工课堂', '海水带来的漂流木，打磨一下就能做成家具。',
      option('学做桌椅', {skill:2, energy:-2}), option('摆摊教课', {salary:200, skill:1, cash:-600})],
    ['航海笔记', '老水手翻出一本笔记，潮汐表旁画满了暗礁。',
      option('研究洋流', {skill:2, energy:-2}), option('整理成册', {cash:800, skill:1, energy:-1})],
    ['烘焙课', '新鲜椰子能做多少种甜点？面包师正等着揭晓。',
      option('报名进阶班', {skill:2, cash:-1000}), option('一起试做', {skill:1, prep:true, energy:-1})]
  ],
  life: [
    ['漏雨的屋顶', '雨刚停，屋檐还在滴水。修缮能省下日后的维护费。',
      option('翻修屋顶', {cash:-1200, expense:-300}), option('自己修补', {skill:1, energy:-2, expense:-100})],
    ['通勤新路线', '废弃的铁路改成步道，绕过最堵的那段路。',
      option('买辆旧车', {cash:-600, expense:-200}), option('组队步行', {contacts:1, energy:-1, expense:-100})],
    ['小院的空地', '房东同意把空地改成菜园，收成可以抵房租。',
      option('铺设水管', {cash:-1000, expense:-200, skill:1}), option('合种蔬菜', {energy:-2, contacts:1, expense:-200})],
    ['老冰箱罢工', '电费越来越高，维修师傅建议换掉耗电的零件。',
      option('更换零件', {cash:-800, expense:-200}), option('帮忙维修', {energy:-2, skill:1, expense:-100})]
  ],
  rest: [
    ['晚霞正好', '天空被落日染成橙色，有人在远处弹吉他。',
      option('听歌到日落', {energy:5}), option('认识乐手', {contacts:1, energy:3})],
    ['海边瑜伽', '浪声正好配上呼吸的节奏。',
      option('参加晨课', {energy:4, skill:1, cash:-400}), option('带队热身', {cash:700, energy:2})],
    ['夏日小憩', '午后的凉风捎来了刨冰车的铃声。',
      option('请大家吃冰', {cash:-500, contacts:1, energy:4}), option('借出遮阳棚', {cash:1000, energy:1})]
  ],
  luck: [
    ['贝壳来信', '一枚罕见的贝壳，吸引了博物馆和收藏家的目光。',
      option('卖给收藏家', {cash:2300}), option('捐给博物馆', {skill:1, contacts:1, prep:true})],
    ['旅客的委托', '来岛上度假的作家想把这里画进下一本书。',
      asset('参股画册', 2800, 400, 1), job('协助取景', 1300, 1, {contacts:1})],
    ['旧仓库拍卖', '尘封多年的仓库里还有几台能用的机器。',
      asset('购入织机', 3200, 500, 1), option('帮忙整理', {cash:800, skill:1})]
  ]
};
const rest = option('歇一歇', {energy:2});

function requireThat(ok, message) {
  if (!ok) throw new Error(message);
}

function log(g, text) {
  g.log.push(text);
  if (g.log.length > 180) g.log.shift();
}

function updateScore(p) {
  p.score = scoreParts(p).reduce((n,item) => n + item.points, 0);
}

export function createGame(seats) {
  requireThat(Array.isArray(seats) && seats.length >= 2 && seats.length <= 4, '需要 2 至 4 人才能开局');
  const ids = new Set();
  const players = seats.map(seat => {
    const {id,name,avatar,job,dream,bot} = seat ?? {};
    requireThat(typeof id === 'string' && id && !ids.has(id), '玩家编号无效或重复');
    requireThat(typeof name === 'string' && name.trim(), '请输入昵称');
    requireThat([avatar,job,dream].every(x => Number.isInteger(x) && x >= 0 && x < 4), '请重新选择角色和梦想');
    ids.add(id);
    const {cash,salary,expense,energy,skill,contacts} = JOBS[job];
    const p = {
      id,name,avatar,job,dream,bot:!!bot, pos:0, cash,salary,expense,energy,skill,contacts,
      passive:0, debt:0, score:0, dreamDone:false, assets:[]
    };
    updateScore(p);
    return p;
  });
  return {
    players, turn:0, round:1, phase:'roll', dice:0, event:null,
    festival:0, festivalTarget:players.length, seen:{},
    log:['新年启航！' + players[0].name + ' 先从灯塔出发。'], winners:[]
  };
}

const signed = n => n > 0 ? '+' + n : String(n);

// Quote an option once for display and again when it is executed. Insufficient
// energy, cash and credit limits are checked before any player data changes.
function quote(p, o) {
  const price = o.price ? o.price - 200 * p.contacts : 0;
  const borrow = Math.max(0, price - p.cash);
  const cash = o.base ? o.base + 300 * p.skill : (o.cash ?? 0);
  const changes = {
    cash:cash - price + borrow,
    salary:o.salary ?? 0,
    expense:Math.max(500 - p.expense, o.expense ?? 0),
    skill:Math.min(MAX_LEVEL - p.skill, o.skill ?? 0),
    contacts:Math.min(MAX_LEVEL - p.contacts, o.contacts ?? 0),
    energy:Math.min(MAX_ENERGY - p.energy, o.energy ?? 0),
    debt:borrow,
    passive:o.income ?? 0
  };
  const details = [];
  if (price) details.push('投入 ' + price, '每月 +' + o.income);
  if (borrow) details.push('借款 ' + borrow);
  if (cash) details.push('现金 ' + signed(cash));
  const names = {salary:'工资',expense:'支出',skill:'技能',contacts:'人脉',energy:'精力'};
  for (const [key,name] of Object.entries(names)) {
    if (changes[key]) details.push(name + ' ' + signed(changes[key]));
  }
  if (o.prep) details.push('筹备 +1');
  let disabled = '';
  if (p.energy + changes.energy < 0) disabled = '精力不足';
  else if (p.debt + borrow > DEBT_LIMIT) disabled = '超过借款上限';
  else if (p.cash + changes.cash < 0) disabled = '现金不足';
  else if (o !== rest && !o.prep && cash <= 0 && !o.income && !changes.skill &&
    !changes.contacts && !changes.salary && !changes.expense && changes.energy <= 0) disabled = '已达上限';
  const detail = details.join(' · ') || (o === rest ? '直接结算本月' : '已达上限');
  return {changes, display:{label:o.label, detail, disabled}};
}

function optionsFor(kind, card) {
  return [...cards[kind][card].slice(2),rest];
}

function draw(g, p) {
  const {kind} = TILES[p.pos];
  const seen = g.seen[kind] ??= [];
  // Exclude the last card of the previous deck only on the first new draw.
  // It must still be available for the remainder of this deck.
  const deck = cards[kind];
  let skip;
  if (seen.length === deck.length) {
    if (deck.length > 1) skip = seen.at(-1);
    seen.length = 0;
  }
  const available = deck.map((_,i) => i).filter(i => i !== skip && !seen.includes(i));
  const card = available[randomInt(available.length)];
  seen.push(card);
  const [title,text] = cards[kind][card];
  const choices = optionsFor(kind,card).map(o => quote(p,o).display);
  return {kind,card,title,text,choices};
}

function move(g,p,extra) {
  requireThat(typeof extra === 'boolean', '请选择前进的步数');
  requireThat(!extra || p.energy >= 1, '精力不足，不能多走一步');
  const steps = g.dice + Number(extra);
  p.energy -= Number(extra);
  p.pos += steps;
  const crossed = p.pos >= TILES.length;
  if (crossed) {
    p.pos -= TILES.length;
    p.cash += LAP_BONUS;
    updateScore(p);
  }
  g.phase = 'event';
  g.event = draw(g,p);
  log(g, p.name + ' 前进 ' + steps + ' 格，抵达' + TILES[p.pos].name + (crossed ? '，领到灯塔补给 +' + LAP_BONUS : ''));
}

function settle(p,changes,o) {
  for (const [key,delta] of Object.entries(changes)) p[key] += delta;
  if (o.income) p.assets.push({name:o.label, income:o.income});
  const net = monthlyNet(p);
  p.cash += net;
  p.energy = Math.min(p.energy + 1, MAX_ENERGY);
  if (!p.dreamDone && dreamProgress(p).every(({value,target}) => value >= target)) p.dreamDone = true;
  updateScore(p);
  return net;
}

function festivalReady(g,o) {
  return o.prep && g.festival + 1 >= g.festivalTarget;
}

function choose(g,p,index) {
  requireThat(Number.isInteger(index) && index >= 0 && index < g.event.choices.length, '请选择有效方案');
  const o = optionsFor(g.event.kind,g.event.card)[index];
  const {changes,display} = quote(p,o);
  requireThat(!display.disabled, display.disabled);
  const hadDream = p.dreamDone;
  if (festivalReady(g,o)) {
    g.festival = 0;
    for (const player of g.players) {
      player.cash += FESTIVAL_BONUS;
      updateScore(player);
    }
    log(g, '海风节开幕！全员现金 +' + FESTIVAL_BONUS);
  } else if (o.prep) {
    g.festival++;
  }
  const net = settle(p,changes,o);
  log(g, g.round + ' 月 · ' + p.name + ' 选择「' + o.label + '」，' + display.detail + '，月结 ' + signed(net));
  if (!hadDream && p.dreamDone) log(g, p.name + ' 点亮「' + DREAMS[p.dream].name + '」梦想，+15 分！');
  g.event = null;
  g.dice = 0;
  if (g.turn === g.players.length - 1 && g.round === MAX_ROUNDS) {
    g.phase = 'end';
    const best = Math.max(...g.players.map(player => player.score));
    const winners = g.players.filter(player => player.score === best);
    g.winners = winners.map(player => player.id);
    log(g, winners.map(player => player.name).join('、') + ' 以 ' + best + ' 分获胜！');
    return;
  }
  g.turn = (g.turn + 1) % g.players.length;
  if (g.turn === 0) g.round++;
  g.phase = 'roll';
}

export function act(g,action) {
  requireThat(g.phase !== 'end', '本局已结束');
  const p = g.players[g.turn];
  if (g.phase === 'roll' && action?.type === 'repay') {
    const amount = repayAmount(p);
    requireThat(amount > 0, p.debt ? '暂无现金可还款' : '暂无欠款');
    p.cash -= amount;
    p.debt -= amount;
    updateScore(p);
    log(g, p.name + ' 偿还 ' + amount + '，剩余欠款 ' + p.debt);
  } else if (g.phase === 'roll' && action?.type === 'roll') {
    g.dice = randomInt(1,7);
    g.phase = 'move';
  } else if (g.phase === 'move' && action?.type === 'move') {
    move(g,p,action.extra);
  } else if (g.phase === 'event' && action?.type === 'choose') {
    choose(g,p,action.index);
  } else {
    throw new Error('当前阶段不能这样操作');
  }
}

// The computer only sees tile types until the player has moved. A small
// random preference varies routes between games with the same starting jobs.
function routeValue(g,p,extra) {
  const kind = TILES[(p.pos + g.dice + Number(extra)) % TILES.length].kind;
  const months = MAX_ROUNDS - g.round;
  const energy = p.energy - Number(extra);
  const needs = p.dreamDone ? {} : DREAMS[p.dream].needs;
  const weight = {
    start:4,
    invest:energy < 1 ? 0 : 4 + months * 0.25 + (p.passive < p.expense ? 2 : 0),
    social:p.contacts >= MAX_LEVEL ? 1 : (p.contacts < needs.contacts ? 8 : 4),
    study:p.skill >= MAX_LEVEL ? 1 : (p.skill < needs.skill ? 8 : 4),
    rest:energy < 3 ? 9 : 1,
    life:p.passive < p.expense && p.passive >= p.expense - 300 ? 8 : 2,
    work:p.cash < needs.cash || p.debt > 0 ? 6 : 3,
    luck:5
  };
  return weight[kind] + randomInt(10) - Number(extra);
}

function optionValue(g,p,o) {
  const {changes,display} = quote(p,o);
  if (display.disabled) return -Infinity;
  const after = {...p, assets:[...p.assets]};
  if (festivalReady(g,o)) after.cash += FESTIVAL_BONUS;
  settle(after,changes,o);
  const remaining = MAX_ROUNDS - g.round;
  // Score the visible outcome plus projected earnings and progress on the dream.
  const progress = after.dreamDone ? 0 : dreamProgress(after).reduce(
    (sum,{value,target}) => sum + 4 * Math.min(value / target,1), 0);
  const reserve = remaining ? Math.min(4,after.energy) * 0.65 : 0;
  return after.score + remaining * monthlyNet(after) / 1000 + progress + reserve + randomInt(65) / 10;
}

export function botAction(g) {
  const p = g.players[g.turn];
  if (g.phase === 'roll') return {type:repayAmount(p) > 0 ? 'repay' : 'roll'};
  if (g.phase === 'move') {
    return {type:'move', extra:p.energy > 0 && routeValue(g,p,true) > routeValue(g,p,false)};
  }
  if (g.phase === 'event') {
    const values = optionsFor(g.event.kind,g.event.card).map(o => optionValue(g,p,o));
    return {type:'choose', index:values.indexOf(Math.max(...values))};
  }
  throw new Error('本局已结束');
}
