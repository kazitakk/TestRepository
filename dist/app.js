"use strict";
const el = id => document.getElementById(id);
const tableRow = (values, marks = []) => {
  const row = document.createElement("tr");
  values.forEach((value, i) => {
    const cell = document.createElement(i ? "td" : "th");
    if (!i) cell.scope = "row";
    cell.textContent = value;
    if (marks[i]) cell.className = "substitute";
    row.append(cell);
  });
  return row;
};
const roster = SwitchLab.roster;
let active = "allocation", lastExperiment = "", latest;
function render() {
  const plan = Number(el("plan").value), early = el("timing").value==="early";
  const missing = el("missing").value, shift = Number(el("shift").value);
  const {state,log,batters,reserves} = SwitchLab.trace(plan,early,missing);
  el("shiftValue").value = 16+shift+"%";
  el("lf").textContent = state.pa[0]+state.pa[9];
  el("catcher").textContent = state.pa[8]+state.pa[10]+state.pa[11];
  el("used").textContent = reserves.size;
  const count = i => roster[i].name+" "+state.pa[i]+"打席";
  const fixedOPS = SwitchLab.lineupOps(SwitchLab.trace(0,false).state.pa,shift);
  const switchOPS = SwitchLab.lineupOps(state.pa,shift);
  el("explain").textContent = [0,9,8,10,...(plan>=2?[11]:[])].map(count).join(" ／ ")+
    (missing && plan ? "。必要な控えが欠場のため、先発を維持します。" : "。")+
    " 仮定した能力とこの配分から計算したチームOPSは、先発固定 "+fixedOPS.toFixed(3)+" ／ 選択中 "+switchOPS.toFixed(3)+"。";
  const parts = [];
  for (let slot=0;slot<9;slot++) {
    const ids=[0,1,2,3].map(n=>batters[n*9+slot]);
    parts.push(tableRow([slot+1+"番",...ids.map(i=>roster[i].name)],[false,...ids.map(i=>i>=9)]));
  }
  el("lineups").replaceChildren(...parts);
  el("events").replaceChildren(...log.map(([turn,stage,name])=>{
    const li=document.createElement("li"); li.textContent="通算"+turn+"打席目　"+stage+" ／ "+name; return li;
  }));
  if(active==="simulation") {
    const key=[plan,missing,shift].join("/");
    if(key!==lastExperiment) {
      latest=SwitchLab.compare(plan,missing,shift); lastExperiment=key;
    }
    const s=latest, signed=v=>(v>=0?"+":"")+v.toFixed(3);
    el("baseline").textContent=s.base.toFixed(2); el("strategy").textContent=s.alt.toFixed(2);
    el("change").textContent=signed(s.delta);
    el("uncertainty").textContent="1試合当たりの得点差の推定は "+signed(s.delta)+" 点。乱数による推定誤差の目安（約95%）は "+signed(s.delta-1.96*s.se)+" 〜 "+signed(s.delta+1.96*s.se)+" 点です。実戦の不確実性は含みません。";
    el("meanPA").textContent="左翼の選手 "+s.lf.toFixed(2)+" 打席 ／ 捕手の選手 "+s.c.toFixed(2)+" 打席。";
  }
}
const labels = {attack:"攻撃型左翼",core:"中軸・打撃型",power:"長打型",glove:"守備型"};
el("profiles").replaceChildren(...Object.entries(SwitchLab.profiles).map(([k,v])=>tableRow([labels[k],...v])));
const hist=baseballData.players.map(p=>Baseball.probabilities(p.counts,baseballData.teamCounts,50));
const reference=Baseball.expectedRuns(hist);
[hist[1],hist[3]]=[hist[3],hist[1]];
el("historic").textContent="2026年10月3日の千葉ロッテ先発を通算成績で振り返ると、9回の期待得点は "+reference.toFixed(3)+" 点。2番山口・4番佐藤を入れ替えると "+Baseball.expectedRuns(hist).toFixed(3)+" 点でした。チーム平均50打席分で補正した、打順だけの検算例です。シーズン終了時の成績を使っています。";
document.querySelectorAll("[data-tab]").forEach(button=>button.addEventListener("click",()=>{
  active=button.dataset.tab;
  for(const tab of document.querySelectorAll("[data-tab]")) {
    const selected=tab===button; tab.setAttribute("aria-pressed",String(selected)); el(tab.dataset.tab).hidden=!selected;
  }
  render();
}));
for(const id of ["plan","timing","missing","shift"]) el(id).addEventListener("input",render);
el("reset").addEventListener("click",()=>{
  el("plan").value="1";el("timing").value="after";el("missing").value="";el("shift").value="0";render();
});
render();
