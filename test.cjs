const assert = require('node:assert/strict');
const { expectedRuns, probabilities, development } = require('./dist/model.js');
const { players, teamCounts } = require('./dist/data.js');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' differs from ' + b);
close(expectedRuns(Array(9).fill([1,0,0,0,0,0])), 0);
close(expectedRuns(Array(9).fill([.9,0,0,0,0,.1])), 3);
for (const p of players) assert.equal(p.counts.reduce((a,b)=>a+b,0), p.pa);
const historical = [[0,0,0,2.675450747044693,2.692266022563481,0.01681527551878803],[0,0.6,0.4,3.1191379990514463,3.1368756151909096,0.01773761613946334],[0,1,1,3.5068462021340205,3.5256162711734866,0.018770069039466097],[50,0,0,3.04638472630244,3.0493756262353355,0.0029908999328953634],[50,0.6,0.4,3.564351785229991,3.568823615887844,0.004471830657852838],[50,1,1,4.012935927987612,4.018898428176523,0.00596250018891098],[100,0,0,3.041716971988525,3.043608046404948,0.0018910744164233328],[100,0.6,0.4,3.5725384005247465,3.5756255068665803,0.003087106341833845],[100,1,1,4.031084056591133,4.035401854395394,0.004317797804261225]];
for (const [prior, a, b, baseline, alternative] of historical) {
  const order = players.map(p => probabilities(p.counts, teamCounts, prior));
  close(expectedRuns(order, a, b), baseline);
  [order[1], order[3]] = [order[3], order[1]];
  close(expectedRuns(order, a, b), alternative);
}
const raw = [0.7,0.1,0.2,0,0,0];
const adjusted = development(raw, 2, 1);
close(adjusted[0], 0.68); close(adjusted[1], .12); close(raw[0], .7);
assert.throws(() => development(raw, 80, 1)); assert.throws(() => probabilities([1],teamCounts));
assert.equal(players[7].farmPA,415);
console.log('Passed reference cases, nine historical comparisons, count validation and development scenario.');
const lab=require('./dist/switch.js');
for(const plan of [0,1,2,3]) for(const early of [false,true]) {
  const r=lab.trace(plan,early);
  assert.equal(r.batters.length,36); assert.equal(r.state.pa.reduce((a,b)=>a+b),36);
  assert.equal(new Set(r.state.order).size,9);
  assert.equal(new Set(r.state.order.map(i=>lab.roster[i].pos)).size,9);
  for(let i=1;i<=5;i++) assert.equal(r.state.pa[i],4);
  assert.equal(r.reserves.size,2*plan);
  if(plan>=1) assert.equal(r.state.pa[8],1);
  if(plan>=2) assert.equal(r.state.pa[7],2);
  if(plan>=3) assert.equal(r.state.pa[6],3);
}
const pa=(plan,early=false,absent='') => {const p=lab.trace(plan,early,absent).state.pa;return [p[0],p[9],p[8],p[10]];};
assert.deepEqual(pa(0),[4,0,4,0]);
assert.deepEqual(pa(1),[3,3,1,1]);
assert.deepEqual(pa(1,true),[2,3,1,2]);
for (const absent of ['cB','lfB']) assert.deepEqual(pa(3,false,absent),[4,0,4,0]);
assert.equal(lab.compare(0,'',0,60).delta,0);
assert.equal(lab.compare(3,'cB',0,60).delta,0);
assert.deepEqual(lab.compare(1,'',0,60),lab.compare(1,'',0,60));
assert.deepEqual(lab.play(7,1,0),[7,1]);
assert.deepEqual(lab.play(7,5,.9),[0,4]);
assert.deepEqual(lab.play(3,2,.1),[3,1]);
assert.deepEqual(lab.play(3,2,.9),[7,0]);
const onlyLeft = Array(lab.roster.length).fill(0); onlyLeft[0]=100;
close(lab.lineupOps(onlyLeft,0), .36+(.16+.12+.03+.12)/.90);
assert.ok(lab.lineupOps(onlyLeft,1)>lab.lineupOps(onlyLeft,0));
console.log('Passed double-switch batting order, inning boundary, eligibility, availability and paired-game tests.');
