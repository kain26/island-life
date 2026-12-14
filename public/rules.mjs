// Shared by the authoritative game engine and the browser. All money is fictional.
export const MAX_ROUNDS = 12;
export const MAX_ENERGY = 10;
export const MAX_LEVEL = 6;
export const DEBT_LIMIT = 6000;
export const DEBT_FEE = 100;
export const FESTIVAL_BONUS = 800;
export const LAP_BONUS = 600;

export const JOBS = [
  {name:'船长',  desc:'工资高，船舶维护费也高', cash:3200, salary:3100, expense:1900, energy:7, skill:1, contacts:1},
  {name:'插画师',desc:'擅长接单，起始技能 2',   cash:4700, salary:2500, expense:1400, energy:8, skill:2, contacts:0},
  {name:'店长',  desc:'熟客多，投资有折扣',   cash:4400, salary:2600, expense:1600, energy:8, skill:0, contacts:2},
  {name:'园丁',  desc:'精力满格，生活开销低', cash:4000, salary:2100, expense:1100, energy:10, skill:1, contacts:1}
];

export const DREAMS = [
  {name:'环球航行', desc:'现金 15,000，精力 5', needs:{cash:15000, energy:5}},
  {name:'海边民宿', desc:'月被动收入 1,200，现金 3,500', needs:{passive:1200, cash:3500}},
  {name:'个人画展', desc:'技能 5，现金 6,000', needs:{skill:5, cash:6000}},
  {name:'海岛市集', desc:'人脉 5，月被动收入 700', needs:{contacts:5, passive:700}}
];

const locations = {
  start:'经过或停靠领 600，停靠还有灯塔委托',
  work:'靠技能接单赚钱，或争取加薪',
  invest:'买入项目，每月收取被动收入',
  social:'结交岛民，增加人脉或筹备海风节',
  rest:'恢复精力，顺手做点小生意',
  study:'学习手艺，提升技能或工资',
  life:'应对日常开销，寻找节流的办法',
  luck:'遇见意想不到的机会'
};
export const TILES = [
  ['灯塔','start'], ['渔场','invest'], ['船坞','work'], ['茶馆','social'], ['沙滩','rest'],
  ['工坊','study'], ['商街','invest'], ['小巷','life'], ['礁石','luck'], ['码头','work'],
  ['果园','invest'], ['广场','social'], ['学堂','study'], ['老街','life'], ['温泉','rest'],
  ['海湾','invest'], ['邮局','work'], ['瀑布','luck'], ['书屋','study'], ['夜市','social']
].map(([name,kind]) => ({name,kind,desc:locations[kind]}));

const labels = {cash:'现金',energy:'精力',passive:'月被动收入',skill:'技能',contacts:'人脉'};
export function dreamProgress(p) {
  return Object.entries(DREAMS[p.dream].needs).map(([key,target]) => ({name:labels[key],value:p[key],target}));
}

export function isFree(p) {
  return p.debt === 0 && p.passive >= p.expense;
}

export function monthlyNet(p) {
  return p.salary + p.passive - p.expense - (p.debt > 0 ? DEBT_FEE : 0);
}

export function repayAmount(p) {
  return Math.min(p.cash,p.debt,2000);
}

export function scoreParts(p) {
  return [
    {name:'净现金',points:Math.floor((p.cash - p.debt) / 1000)},
    {name:'被动收入',points:Math.floor(p.passive / 100)},
    {name:'技能',points:p.skill * 2},
    {name:'人脉',points:p.contacts * 2},
    {name:'梦想',points:p.dreamDone ? 15 : 0},
    {name:'财务自由',points:isFree(p) ? 12 : 0}
  ];
}

export const RULES = [
  {name:'在岛上过一年',desc:'每人每月行动一次。掷骰后按点数前进，或花 1 精力多走 1 格。每经过灯塔领 600，停在灯塔也算。'},
  {name:'把握机会',desc:'落地后选一个方案。每点技能让接单多赚 300，每点人脉让投资少花 200。技能、人脉上限各 6，精力上限 10。'},
  {name:'一起办海风节',desc:'带有「筹备」的选择会推动全岛进度。每筹满与总人数相同的点数，全员各得 800，重新开始筹备。'},
  {name:'每月结算',desc:'行动后领取工资和被动收入，扣除支出及债务费，再恢复 1 精力。买下项目的当月起就有收益。'},
  {name:'借款与还款',desc:'仅投资可以自动借足差额，借款上限 6,000。有债每月扣 100，掷骰前可多次还款，每次最多 2,000。'},
  {name:'点亮梦想',desc:'自己每月结算后同时满足梦想条件，就能永久获得 15 分。终局无债且月被动收入达到月支出，另得 12 分。'},
  {name:'谁会获胜',desc:'现金减债务，每 1,000 得 1 分，向下取整。月被动收入每 100 得 1 分，技能、人脉每点各得 2 分。加上两项奖励，12 月末总分最高者获胜，同分并列。'}
];
