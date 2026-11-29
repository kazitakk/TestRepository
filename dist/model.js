/* Counts are ordered OUT, BB/HBP, 1B, 2B, 3B, HR. */
const Baseball = (() => {
  "use strict";
  const countBases = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
  function probabilities(counts, team, prior = 50) {
    const sum = a => a.reduce((n, x) => n + x, 0);
    if (![counts, team].every(a => Array.isArray(a) && a.length === 6 && a.every(x => Number.isInteger(x) && x >= 0)) ||
        !Number.isFinite(prior) || prior < 0 || !sum(team) || !(sum(counts) + prior)) throw Error("Invalid counts");
    return counts.map((n, i) => (n + prior * team[i] / sum(team)) / (sum(counts) + prior));
  }
  function development(rates, points, outcome) {
    const delta = points / 100;
    if (![1, 2].includes(outcome) || !Number.isFinite(delta) || delta < 0 || delta > rates[0]) throw Error("Invalid scenario");
    const adjusted = rates.slice();
    adjusted[0] -= delta;
    adjusted[outcome] += delta;
    return adjusted;
  }
  function expectedRuns(lineup, fromSecond = 0.6, fromFirst = 0.4) {
    if (lineup.length !== 9 || !lineup.every(r => r.length === 6 && r.every(x => Number.isFinite(x) && x >= 0) &&
        Math.abs(r.reduce((a,b) => a+b,0) - 1) < 1e-10) || ![fromSecond, fromFirst].every(p => p >= 0 && p <= 1)) throw Error("Invalid model inputs");
    // After each plate appearance deposit probability into the next outs/base state.
    // The batter index follows the total plate appearances across innings.
    let states = new Float64Array(27 * 8);
    states[0] = 1;
    let score = 0;
    for (let turn = 0; turn < 500; turn++) {
      const next = new Float64Array(states.length), rate = lineup[turn % 9];
      for (let i = 0; i < states.length; i++) {
        const mass = states[i];
        if (!mass) continue;
        const outs = i >> 3, bases = i & 7, start = outs * 8;
        if (outs < 26) next[(outs+1)*8 + ((outs+1)%3 ? bases : 0)] += mass * rate[0];
        const walked = !(bases & 1) ? bases | 1 : !(bases & 2) ? bases | 3 : 7;
        next[start + walked] += mass * rate[1];
        if (bases === 7) score += mass * rate[1];
        for (let hit = 1; hit <= 3; hit++) {
          const weight = mass * rate[hit+1];
          const moved = ((bases << hit) | (1 << (hit-1))) & 7;
          const extra = hit === 1 && (bases & 2) ? fromSecond : hit === 2 && (bases & 1) ? fromFirst : 0;
          next[start + moved] += weight * (1-extra);
          next[start + (moved & 3)] += weight * extra;
          score += weight * (countBases(bases >> (3-hit)) + extra);
        }
        next[start] += mass * rate[5];
        score += mass * rate[5] * (1 + countBases(bases));
      }
      if (next.reduce((s, n) => s+n, 0) < 1e-12) return score;
      states = next;
    }
    throw Error("Calculation did not converge; check the out probabilities.");
  }
  return { probabilities, development, expectedRuns };
})();
if (typeof module !== "undefined") module.exports = Baseball;
