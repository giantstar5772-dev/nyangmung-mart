// 알바냥 루프 · 러시아워 · 자리 비움 수령 · 저장 이관(브라우저 안에서)
const { section, check } = require('./harness');
const KEY = 'nyangmeong_c_mvp';
const base = extra => ({ v:5, gold:1000, total:6000, day:5, served:100, up:{ shelf:2, counter:1, goods:1, seat:0 }, store:1, staff:2, tut:3, lastSeenAt:Date.now(), ...extra });
module.exports = async function loop({ open }){
  const seed = async o => open({ storage:{ [KEY]:JSON.stringify(o) } });
  const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const close = p => p.context().close();

  section('알바냥 루프');
  let p = await seed(base());
  const run = await p.evaluate(() => {
    const t = __v5, g0 = t.S.gold;
    t.G.phase = 'open'; t.G.left = 29;                                  // 러시아워 밖
    const log = [];
    for (let i = 0; i < 5; i++){ const before = t.S.gold; for (let k = 0; k < 141; k++){ t.G.cust = null; t.G.wait = 9; t.G.left = 29; t.update(.05); } log.push([t.G.staffDid, t.S.gold - before, t.G.stock]); }
    return { log, gain:t.S.gold - g0, gross:t.G.staffGross, wage:t.G.staffWage, net:t.G.staffGold };
  });
  check('판매 4번 뒤 보충 1번', run.log.map(l => l[0]).join() === 'sale,sale,sale,sale,restock' && run.log[4][1] === 0, run.log);
  check('지갑에는 순이익만: 매출 − 급여', run.gain === run.net && run.gross - run.wage === run.net && run.wage > 0, run);
  await p.evaluate(() => { __v5.closeDay(); });
  const txt = await p.textContent('#dyn');
  check('정산에 알바냥 매출·급여·순이익 표시', ['알바냥 매출', '알바냥 급여', '알바냥 순이익'].every(s => txt.includes(s)), txt);
  await close(p);
  p = await seed(base({ staff:0, total:100, served:10 }));
  check('누적 500 전에는 고용 불가', await p.evaluate(() => { __v5.hire(); return __v5.S.staff === 0 && __v5.S.gold === 1000; }));
  check('해금 후 고용 · 진열 재고 채워짐', await p.evaluate(() => { __v5.S.total = 500; __v5.hire(); return __v5.S.staff === 1 && __v5.G.stock === 8; }));
  await close(p);
  p = await seed(base({ total:0 }));
  check('이미 고용한 저장은 해금 조건과 무관하게 승급', await p.evaluate(() => { __v5.S.gold = 9999; __v5.hire(); return __v5.S.staff === 3; }));
  await close(p);

  section('러시아워');
  p = await seed(base({ staff:0 }));
  const r = await p.evaluate(() => {
    const t = __v5; t.G.phase = 'open'; t.G.left = 40; t.setRush(true);
    const items = [], max = [];
    for (let i = 0; i < 40; i++){ t.spawn(); items.push(t.G.cust.items); max.push(t.G.cust.max); }
    const g0 = t.S.gold; t.spawn(); t.G.cust.type = 'plain'; t.G.cust.x = t.homeX(); t.G.cust.patience = .01; t.update(.05);
    const lost = g0 - t.S.gold, price = t.itemPrice();
    t.spawn(); t.G.shield = 1; t.G.cust.type = 'plain'; t.G.cust.x = t.homeX(); t.G.cust.patience = .01; const g1 = t.S.gold; t.update(.05);
    return { min:Math.min(...items), max:[...new Set(max)], lost, price, shielded:g1 - t.S.gold, miss:t.G.rushMiss };
  });
  check('손님마다 바코드 3개 이상 · 인내심 12→8초', r.min === 3 && r.max.join() === '8', r);
  check('놓치면 상품 2개 값 차감', r.lost === 2 * r.price && r.miss, r);
  check('콤보 방패는 차감도 막음', r.shielded === 0, r);
  const b = await p.evaluate(() => { const t = __v5; t.setRush(false); t.G.cust = null; t.setRush(true); t.G.rushServed = 5; const g = t.S.gold; t.setRush(false); return { got:t.S.gold - g, shown:t.G.rushBonus, price:t.itemPrice(), mult:t.mult() }; });
  check('무실수 5명 → 보너스 지급', b.got >= Math.round(10 * b.price) && b.got === b.shown, b);
  check('러시아워 밖에서 놓치면 차감 없음', await p.evaluate(() => { const t = __v5; t.spawn(); t.G.cust.type = 'plain'; t.G.cust.x = t.homeX(); t.G.cust.patience = .01; t.G.left = 20; const g = t.S.gold; t.update(.05); return t.S.gold === g && t.G.cust.leaving === 1; }));
  await close(p);

  section('자리 비움 수령');
  p = await seed(base({ lastSeenAt:Date.now() - 3600e3 }));
  let s = await saved(p);
  check('1시간 비워도 6분치만 · 받기 전에는 지갑 불변', s.away && s.away.min === 6 && s.gold === 1000 && s.away.net > 0, s.away);
  const panel = await p.textContent('#dyn');
  check('화면: 시간 상한·알바 매출·급여·순이익 표시', ['최대 6분', '알바냥 매출', '알바냥 급여', '알바냥 순이익', '받을 골드'].every(x => panel.includes(x)), panel);
  await p.reload(); await p.waitForFunction(() => window.__v5);
  check('새로고침해도 받을 돈 유지 · 두 배 안 됨', JSON.stringify((await saved(p)).away) === JSON.stringify(s.away));
  await p.evaluate(() => { __v5.S.lastSeenAt -= 3600e3; __v5.S.clockHigh -= 3600e3; __v5.settleAway(); });
  check('안 받고 또 비워도 합계 6분', await p.evaluate(() => __v5.S.away.min === 6));
  await p.click('#bClaim'); await p.evaluate(() => __v5.claimAway());
  s = await saved(p);
  const want = await panelGold(panel);
  check('받기: 한 번만 지급', s.away === null && s.gold === 1000 + want && s.total === 6000 + want, { s, want });
  await close(p);
  p = await seed(base({ lastSeenAt:Date.now() - 3600e3, clockHigh:Date.now() + 3600e3 }));
  check('시계를 되돌린 상태(clockHigh 가 미래) → 지급 없음 · 기준 유지', await p.evaluate(() => __v5.S.away === null && __v5.S.clockHigh > Date.now() + 3000e3));
  check('저장 코드 복원이 시계 기준을 낮추지 못함', await p.evaluate(() => { const t = __v5, high = t.S.clockHigh; t.S.clockHigh = 0; const code = t.exportCode(); t.S.clockHigh = high; t.importCode(code); return t.S.clockHigh === high; }));
  await close(p);
  p = await seed(base({ lastSeenAt:Date.now() + 3600e3 }));
  check('lastSeenAt 이 미래 → 지급 없음', await p.evaluate(() => __v5.S.away === null && __v5.S.gold === 1000));
  await close(p);

  section('v5 새 필드 이관 · 검증');
  for (const store of [1, 2]){
    const old = base({ store });                                        // clockHigh·away 없는 옛 저장
    p = await seed(old); s = await saved(p);
    check(store + '호점 옛 저장: 값 유지, away=null, clockHigh 설정', ['gold', 'total', 'day', 'served', 'store', 'staff'].every(k => s[k] === old[k]) && s.away === null && s.clockHigh > 0, s);
    await close(p);
  }
  p = await seed(base({ away:{ min:999, passive:-5, gross:100, wage:500, net:1e12 } }));
  s = await saved(p);
  check('조작된 away: 분 6 상한 · 음수 0 · 급여 ≤ 매출 · 순이익 재계산', JSON.stringify(s.away) === JSON.stringify({ min:6, passive:0, gross:100, wage:100, net:0 }), s.away);
  await close(p);
};
async function panelGold(text){ return Number(/받을 골드([\d,]+)/.exec(text)[1].replace(/,/g, '')); }
