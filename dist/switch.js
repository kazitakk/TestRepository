const SwitchLab = (() => {
  "use strict";
  // Positions follow the usual Japanese scorecard notation; DH is a fixed lineup slot.
  const roster = [
    ["lfA","左翼A","左","attack"],["core2","中軸2","二","core"],["core3","中軸3","一","core"],
    ["core4","中軸4","指","power"],["core5","中軸5","三","power"],["core6","中軸6","右","core"],
    ["cfA","中堅A","中","glove"],["ssA","遊撃A","遊","glove"],["cA","捕手A","捕","glove"],
    ["lfB","左翼B","左","attack"],["cB","捕手B","捕","glove"],
    ["cC","捕手C","捕","core"],["ssB","遊撃B","遊","glove"],
    ["ssC","遊撃C","遊","core"],["cfB","中堅B","中","glove"]
  ].map(([id,name,pos,profile], index) => ({id,name,pos,profile,index}));
  const steps = [
    { slot:8, visit:2, pinch:9, cover:10 },
    { slot:7, visit:3, pinch:11, cover:12 },
    { slot:6, visit:4, pinch:13, cover:14 }
  ];
  // Per 100 PA: out, BB/HBP, single, double, triple, home run. All players are fictional.
  const profiles = {attack:[64,10,16,6,1,3],core:[66,9,17,5,1,2],power:[67,10,12,6,0,5],glove:[75,6,15,3,1,0]};
  function initial() {
    return {order:[0,1,2,3,4,5,6,7,8],pa:Array(roster.length).fill(0),step:0,pending:null};
  }
  function hitter(state, turn, plan, missing) {
    const slot = turn % 9, visit = Math.floor(turn / 9) + 1;
    const s = steps[state.step];
    if (s && state.step < plan && !state.pending && s.slot === slot && s.visit === visit &&
        roster[s.pinch].id !== missing && roster[s.cover].id !== missing) {
      state.order[slot] = s.pinch;
      state.pending = s;
    }
    const id = state.order[slot];
    state.pa[id]++;
    return id;
  }
  function field(state) {
    if (!state.pending) return;
    state.order[0] = state.pending.cover;
    state.pending = null;
    state.step++;
  }
  function trace(plan, endsAt18, missing = "") {
    const state = initial(), log = [], batters = [], reserves = new Set();
    // A controlled 36-PA example. Inning breaks bracket the intended paired appearances.
    const ends = new Set([4,8,12,15,endsAt18 ? 18 : 19,23,28,32,36]);
    for (let turn=0; turn<36; turn++) {
      const before = state.pending, id = hitter(state,turn,plan,missing);
      batters.push(id);
      if (id >= 9) reserves.add(id);
      if (!before && state.pending) log.push([turn+1, (turn%9+1)+"番に代打",roster[id].name+"が打席へ"]);
      if (turn%9===0) log.push([turn+1,"1番の第"+(Math.floor(turn/9)+1)+"打席",roster[id].name]);
      if (ends.has(turn+1) && state.pending) {
        const s = state.pending;
        reserves.add(s.cover);
        log.push([turn+1,"攻撃終了後の守備",roster[s.pinch].name+"が"+roster[s.pinch].pos+"、1番に"+roster[s.cover].name]);
        field(state);
      }
    }
    return {state,log,batters,reserves};
  }
  function play(bases,event,extra) {
    if (!event) return [bases,0];
    if (event === 1) return [!(bases & 1) ? bases | 1 : !(bases & 2) ? bases | 3 : 7, bases === 7 ? 1 : 0];
    const length = event-1;
    let next = length === 4 ? 0 : 1 << (length-1), runs = length === 4 ? 1 : 0;
    for (let from=0; from<3; from++) {
      if (!(bases & (1 << from))) continue;
      let target = from + length;
      if ((length===1 && from===1 && extra<0.6) || (length===2 && from===0 && extra<0.4)) target++;
      if (target >= 3) runs++; else next |= 1 << target;
    }
    return [next,runs];
  }
  function thresholds(attackShift) {
    return roster.map(p => {
      const a = profiles[p.profile].slice();
      if (p.profile==="attack") { a[0]-=attackShift; a[2]+=attackShift; }
      let sum=0; return a.map(x=>(sum+=x)/100);
    });
  }
  function lineupOps(pa, shift) {
    const rates = thresholds(shift);
    let atBats=0, onBase=0, bases=0, appearances=0;
    for (let i=0;i<pa.length;i++) {
      const r = rates[i], walks = r[1]-r[0];
      appearances += pa[i];
      atBats += pa[i]*(1-walks);
      onBase += pa[i]*(1-r[0]);
      bases += pa[i]*((r[2]-r[1])+2*(r[3]-r[2])+3*(r[4]-r[3])+4*(1-r[4]));
    }
    return onBase/appearances+bases/atBats;
  }
  function random(seed) {
    return () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };
  }
  function game(seed, plan, missing, limits) {
    const draw=random(seed), state=initial();
    let bases=0,outs=0,runs=0,turn=0;
    while (outs<27) {
      const id=hitter(state,turn++,plan,missing), result=draw(), extra=draw();
      const event=limits[id].findIndex(bound=>result<bound);
      if (event===0) {
        if (++outs%3===0) { bases=0; if (outs<27) field(state); }
      } else {
        const advanced=play(bases,event,extra); bases=advanced[0]; runs+=advanced[1];
      }
    }
    return {runs,pa:state.pa,completed:state.step};
  }
  function compare(plan,missing,shift,n=4000) {
    if (![0,1,2,3].includes(plan) || !Number.isInteger(shift) || Math.abs(shift)>5 || !Number.isInteger(n) || n<2) throw Error("Invalid experiment");
    const seedDraw=random(20261003), limits=thresholds(shift);
    let base=0, alt=0, squared=0, lf=0, c=0, switched=0;
    for(let i=0;i<n;i++) {
      const seed=Math.floor(seedDraw()*4294967296);
      const a=game(seed,0,missing,limits), b=game(seed,plan,missing,limits);
      base+=a.runs; alt+=b.runs; squared+=(b.runs-a.runs)**2;
      lf+=b.pa[0]+b.pa[9]; c+=b.pa[8]+b.pa[10]+b.pa[11];
      if(b.completed===plan && plan) switched++;
    }
    const delta=(alt-base)/n, se=Math.sqrt(Math.max(0,(squared-n*delta*delta)/(n-1))/n);
    return {base:base/n,alt:alt/n,delta,se,lf:lf/n,c:c/n,switched:switched/n,n};
  }
  return {roster,steps,profiles,trace,thresholds,game,play,compare,lineupOps};
})();
if (typeof module!=="undefined") module.exports=SwitchLab;
