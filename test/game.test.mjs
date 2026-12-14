import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,act,botAction} from '../game.mjs';
import {
  JOBS,TILES,DEBT_LIMIT,DEBT_FEE,FESTIVAL_BONUS,LAP_BONUS,MAX_ENERGY,MAX_LEVEL,MAX_ROUNDS,
  monthlyNet,repayAmount,scoreParts,isFree,dreamProgress
} from '../public/rules.mjs';

const seats = n => Array.from({length:n},(_,i) => ({
  id:'seat-'+i, name:'小岛'+i, avatar:i, job:i, dream:i, bot:i > 0
}));
const start = (n=2) => createGame(seats(n));
const snapshot = obj => JSON.parse(JSON.stringify(obj));
const score = p => scoreParts(p).reduce((sum,{points})=> sum+points,0);
const choose = (g,index) => act(g,{type:'choose',index});
const deckSizes = {start:2, work:5, invest:5, social:4, study:4, life:4, rest:3, luck:3};

function land(g, tile, card = 0) {
  // Force a known roll and leave exactly one undrawn card in this category.
  act(g,{type:'roll'});
  g.players[g.turn].pos = (tile + TILES.length - 1) % TILES.length;
  g.dice = 1;
  const kind = TILES[tile].kind;
  g.seen[kind] = Array.from({length:deckSizes[kind]},(_,i)=>i).filter(i=>i !== card);
  act(g,{type:'move',extra:false});
  assert.equal(g.event.kind,kind);
  assert.equal(g.event.card,card);
}

function reject(g,action,error) {
  const copy = structuredClone(g);
  assert.throws(()=>act(g,action),error);
  assert.deepEqual(g,copy);
}

function check(g) {
  assert.ok(g.turn >= 0 && g.turn < g.players.length);
  assert.ok(g.round >= 1 && g.round <= MAX_ROUNDS);
  assert.equal(!!g.event,g.phase === 'event');
  assert.ok(g.festival >= 0 && g.festival < g.festivalTarget);
  for (const p of g.players) {
    assert.ok(p.pos >= 0 && p.pos < TILES.length);
    assert.ok(p.cash >= 0 && p.debt >= 0 && p.debt <= DEBT_LIMIT);
    assert.ok(p.energy >= 0 && p.energy <= MAX_ENERGY);
    assert.ok(p.skill >= 0 && p.skill <= MAX_LEVEL);
    assert.ok(p.contacts >= 0 && p.contacts <= MAX_LEVEL);
    assert.ok(p.expense >= 500);
    assert.equal(p.passive,p.assets.reduce((sum,a)=>sum+a.income,0));
    assert.equal(p.score,score(p));
  }
}

test('seats are validated and private room fields stay outside the public game',()=>{
  assert.throws(()=>createGame(seats(1)),/2 至 4/);
  assert.throws(()=>createGame(seats(5)),/2 至 4/);
  const s = seats(2);
  assert.throws(()=>createGame([s[0],s[0]]),/重复/);
  for (const patch of [{avatar:4},{job:'0'},{dream:-1},{name:' '}]) {
    assert.throws(()=>createGame([{...s[0],...patch},s[1]]));
  }
  s[0].secret = 'private';
  const g = createGame(s);
  assert.equal(g.players[0].secret,undefined);
  assert.equal(g.players[0].salary,JOBS[0].salary);
  check(g);
});

test('illegal or duplicate actions are rejected without side effects',()=>{
  const g = start();
  reject(g, null,/当前阶段/);
  reject(g, {type:'choose',index:0},/当前阶段/);
  reject(g, {type:'repay'},/暂无欠款/);
  act(g,{type:'roll',dice:99});
  assert.ok(Number.isInteger(g.dice) && g.dice >= 1 && g.dice <= 6);
  reject(g, {type:'roll'},/当前阶段/);
  reject(g, {type:'move',extra:1},/步数/);
  g.players[0].energy = 0;
  reject(g, {type:'move',extra:true},/精力/);
  act(g,{type:'move',extra:false});
  for (const index of [NaN,1.5,3,-1,'0',null]) reject(g,{type:'choose',index},/有效方案/);
  choose(g,2);
  reject(g, {type:'choose',index:2},/当前阶段/);
  check(g);
});

test('extra step spends energy and passing or landing on the lighthouse pays exactly once',()=>{
  for (const from of [18,19]) {
    const g = start();
    const p = g.players[0];
    const {cash,energy} = p;
    p.pos = from;
    act(g,{type:'roll'});
    g.dice = 1;
    act(g,{type:'move',extra:true});
    assert.equal(p.pos,from+2-TILES.length);
    assert.equal(p.energy,energy-1);
    assert.equal(p.cash,cash+LAP_BONUS);
    choose(g,2);
    assert.equal(p.cash,cash+LAP_BONUS+monthlyNet(p));
    assert.equal(p.energy,Math.min(energy+2,MAX_ENERGY));
    check(g);
  }
});

test('asset price uses contacts; the loan and first dividend settle right away',()=>{
  const g = start();
  const p = g.players[0];
  p.cash = 1000;
  land(g,1);
  assert.match(g.event.choices[0].detail,/投入 4400.*借款 3400/);
  choose(g,0);
  assert.deepEqual(p.assets,[{name:'入股盐场',income:600}]);
  assert.equal(p.debt,3400);
  assert.equal(p.cash,p.salary+600-p.expense-DEBT_FEE);
  reject(g,{type:'repay'},/暂无欠款/);
  land(g,2);
  choose(g,2);
  p.cash = 4100;
  assert.equal(repayAmount(p),2000);
  act(g,{type:'repay'});
  assert.equal(p.cash,2100);
  assert.equal(repayAmount(p),1400);
  act(g,{type:'repay'});
  assert.equal(p.cash,700);
  assert.equal(p.debt,0);
  assert.equal(monthlyNet(p),p.salary+600-p.expense);
  assert.equal(g.phase,'roll');
  check(g);
});

test('credit limits and funds are enforced even if the client submits a disabled choice',()=>{
  for (const [tile,error] of [[1,/借款上限/],[7,/现金不足/]]) {
    const g = start();
    const p = g.players[0];
    p.cash = 0;
    p.debt = DEBT_LIMIT;
    land(g,tile);
    assert.match(g.event.choices[0].disabled,error);
    reject(g,{type:'choose',index:0},error);
    choose(g,2);
    check(g);
  }
});

test('two participants can finish the festival, all receive the same reward once',()=>{
  const g = start();
  const [a,b] = g.players;
  land(g,3,1);
  choose(g,0);
  assert.equal(g.festival,1);
  const [previousA,previousB] = [a.cash,b.cash];
  land(g,3,1);
  choose(g,0);
  assert.equal(g.festival,0);
  assert.equal(a.cash,previousA+FESTIVAL_BONUS);
  assert.equal(b.cash,previousB+monthlyNet(b)+FESTIVAL_BONUS);
  check(g);
});

test('dream is permanent after settlement, freedom depends on current income and debt',()=>{
  const g = start();
  const p = g.players[0];
  p.cash = 15000 - monthlyNet(p);
  assert.ok(dreamProgress(p).some(item=>item.value < item.target));
  land(g,4);
  choose(g,2);
  assert.equal(p.cash,15000);
  assert.ok(p.dreamDone);
  land(g,1);
  choose(g,2);
  land(g,1);
  choose(g,0);
  assert.ok(p.cash < 15000);
  assert.ok(p.dreamDone);
  const free = {...p,passive:p.expense,debt:0};
  assert.ok(isFree(free));
  assert.ok(!isFree({...free,debt:1}));
  assert.ok(!isFree({...free,passive:p.expense-1}));
  assert.equal(score(free)-score({...free,dreamDone:false}),15);
  assert.equal(score(free)-score({...free,debt:1,cash:free.cash+1}),12);
  check(g);
});

test('each shared deck deals full rounds without duplicates, including across reshuffles',()=>{
  for (const [kind,size] of Object.entries(deckSizes)) {
    const tiles = TILES.flatMap((tile,i) => tile.kind === kind ? [i] : []);
    let g = start();
    let previous;
    for (let cycle=0;cycle<4;cycle++) {
      const dealt = [];
      for (let i=0;i<size;i++) {
        // Alternate seats and matching locations, resuming from a save each turn.
        g = snapshot(g);
        act(g,{type:'roll'});
        const tile = tiles[(cycle*size+i) % tiles.length];
        g.players[g.turn].pos = (tile + TILES.length - 1) % TILES.length;
        g.dice = 1;
        act(g,{type:'move',extra:false});
        assert.equal(g.event.kind,kind);
        const {card} = g.event;
        assert.notEqual(card,previous,kind);
        assert.ok(!dealt.includes(card),kind);
        dealt.push(card);
        assert.deepEqual(g.seen[kind],dealt,kind);
        previous = card;
        choose(g,2);
      }
      assert.deepEqual([...dealt].sort((a,b)=>a-b),Array.from({length:size},(_,i)=>i));
    }
  }
});

test('all 30 situations round-trip as JSON and every legal option settles a month',()=>{
  let total = 0;
  for (const [kind,size] of Object.entries(deckSizes)) {
    const tile = TILES.findIndex(t=>t.kind===kind);
    for (let card=0;card<size;card++) {
      const g = start();
      land(g,tile,card);
      total++;
      assert.equal(g.event.choices.length,3);
      for (const [index,option] of g.event.choices.entries()) {
        const copy = snapshot(g);
        assert.equal(option.disabled,'');
        choose(copy,index);
        assert.equal(copy.phase,'roll');
        assert.equal(copy.turn,1);
        check(copy);
      }
    }
  }
  assert.equal(total,30);
});

test('12 months with identical moves produce joint winners and an immutable end state',()=>{
  const s = seats(2);
  Object.assign(s[1],{job:0,dream:0});
  const g = createGame(s);
  for(let month=1;month<=MAX_ROUNDS;month++) {
    for(let i=0;i<2;i++) {
      assert.equal(g.turn,i);
      assert.equal(g.round,month);
      land(g,4);
      choose(g,2);
    }
  }
  assert.equal(g.phase,'end');
  assert.deepEqual(g.winners,s.map(p=>p.id));
  assert.throws(()=>botAction(g),/已结束/);
  reject(g,{type:'roll'},/已结束/);
  check(g);
});

test('2, 3 and 4 participants finish even across reconnects and temporary autopilot',()=>{
  for (const n of [2,3,4]) {
    for (let attempt=0;attempt<3;attempt++) {
      let g = start(n), steps = 0, settled = 0;
      while (g.phase !== 'end') {
        const before = JSON.stringify(g);
        const action = botAction(g);
        assert.equal(JSON.stringify(g),before);
        g = JSON.parse(before);
        act(g,action);
        if (action.type === 'choose') settled++;
        assert.ok(++steps <= n*MAX_ROUNDS*6);
        check(g);
      }
      assert.equal(settled,n*MAX_ROUNDS);
      const high = Math.max(...g.players.map(p=>p.score));
      assert.deepEqual(g.winners,g.players.filter(p=>p.score===high).map(p=>p.id));
    }
  }
});
