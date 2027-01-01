// 밸런스 측정: 실제 게임 루프를 가상 시계로 돌려 하루(75초) 매출을 잰다.
// 봇: 250ms마다 한 번 탭, 진상은 거절. 난수는 고정 시드. 실행: node tests/balance-sim.js
const { start } = require('./harness');
const TAP_MS = 250, DAYS = 3;
const STAGES = [
  ['새 가게',           { up:[0,0,0,0], store:1, staff:0 }],
  ['업그레이드 3',      { up:[1,1,0,1], store:1, staff:0 }],
  ['2호점 직전(6)',     { up:[2,2,1,1], store:1, staff:1 }],
  ['2호점 직후(6)',     { up:[2,2,1,1], store:2, staff:1 }],
  ['3호점 조건(14)',    { up:[4,4,3,3], store:2, staff:3 }],
  ['전부 최대',         { up:[5,5,5,5], store:2, staff:5 }]
];
(async () => {
  const env = await start(), rows = [];
  for (const [label, st] of STAGES){
    const page = await env.open({ clock:true, init:() => {
      let a = 12345; Math.random = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
    } });
    await page.clock.runFor(100);
    await page.evaluate(({ st, TAP_MS }) => {
      const t = __v5, [shelf, goods, counter, seat] = st.up;
      Object.assign(t.S, { up:{ shelf, goods, counter, seat }, store:st.store, staff:st.staff, medals:[] });
      setInterval(() => {
        const c = t.G.cust;
        if (!c || c.leaving || c.x - t.homeX() >= 12 || t.G.phase === 'closed') return;
        const id = c.type === 'rude' || c.type === 'grumpy' ? 'bNo' : c.scanned < c.items ? 'bScan' : 'bPay';
        document.getElementById(id).click();
      }, TAP_MS);
    }, { st, TAP_MS });
    let sales = 0, served = 0, staff = 0;
    for (let d = 0; d < DAYS; d++){
      await page.clock.runFor(85000);
      const r = await page.evaluate(() => {
        const t = __v5, r = { closed:t.G.phase === 'closed', sales:t.G.dayGold + t.G.dayBest * 5, served:t.G.dayCount, staff:t.G.staffGold };
        t.S.medals = []; t.nextDay(); return r;
      });
      if (!r.closed) throw new Error(label + ': 하루가 끝나지 않음');
      sales += r.sales; served += r.served; staff += r.staff;
    }
    rows.push({ 단계:label, '하루 매출':Math.round(sales / DAYS), 손님:Math.round(served / DAYS), '알바 매출':Math.round(staff / DAYS) });
    await page.context().close();
  }
  console.table(rows);
  await env.done();
})();
