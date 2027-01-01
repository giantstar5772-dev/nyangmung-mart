// 밸런스 불변식 · 3호점 뼈대 · 저장 이관(3호점 필드)
const { section, check } = require('./harness');
const KEY = 'nyangmeong_c_mvp';
module.exports = async function skeleton({ open }){
  section('밸런스 불변식');
  const p = await open();
  const d = await p.evaluate(() => {
    const t = __v5, price = (shelf, goods, store) => { Object.assign(t.S, { up:{ shelf, goods, counter:0, seat:0 }, store }); return t.itemPrice(); };
    const table = [];
    for (let s = 0; s <= 5; s++) for (let g = 0; g <= 5; g++) table.push([s, g, price(s, g, 1), price(s, g, 2)]);
    return { up:t.UPGRADES.map(u => u.cost), staff:t.STAFF_COST, day:t.DAY_SEC, max:t.MAX_LV, s2:t.STORE2, s3:t.STORE3, table };
  });
  const rising = a => a.every((v, i) => !i || v > a[i - 1]);
  check('업그레이드: 5단계 · 비용 계속 증가', d.up.every(c => c.length === d.max && rising(c)), d.up);
  check('알바냥 비용 계속 증가', rising(d.staff), d.staff);
  const out = await p.evaluate(() => [1, 2, 3, 4, 5].map(l => __v5.staffRun(__v5.DAY_SEC * 8, l, 100, 1).net / 8));   // 하루 알바 순이익(평균)
  check('알바냥: 단계마다 하루 매출 증가', rising(out), out);
  const payback = d.staff.map((c, i) => c / (out[i] - (i ? out[i - 1] : 0)));
  check('알바냥: 늘어나는 매출 대비 비용이 역전되지 않음', rising(payback), payback.map(Math.round));
  const at = (s, g) => d.table.find(r => r[0] === s && r[1] === g);
  check('상품값: 진열대·상품이 오르면 증가, 2호점은 항상 더 비쌈', d.table.every(([s, g, a, b]) => b > a && (s === 0 || a > at(s - 1, g)[2]) && (g === 0 || a > at(s, g - 1)[2])));
  const lvMax = d.max * d.up.length;
  check('해금 간격: 3호점 조건이 2호점보다 높고 달성 가능', d.s3.cost > d.s2.cost && d.s3.total > d.s2.total && d.s3.lv > d.s2.lv && d.s3.lv <= lvMax && d.s3.staff <= d.staff.length, { s2:d.s2, s3:d.s3 });

  section('3호점 뼈대');
  const full = { v:5, gold:200000, total:500000, day:30, served:900, up:{ shelf:5, counter:5, goods:5, seat:5 }, store:2, staff:5, golden:1, medals:['store2'], regulars:{ r_cat:2 }, petName:'콩이', tut:3 };
  const seed = o => open({ storage:{ [KEY]:JSON.stringify({ ...o, lastSeenAt:Date.now() }) } });
  const q = await seed(full);
  check('플래그 기본 꺼짐', await q.evaluate(() => __v5.STORE3.enabled === false));
  await q.click('#bShop');
  check('진입 자리: 2호점 가게 화면에 준비 중 카드 · 버튼 비활성', await q.evaluate(() => /준비 중/.test(document.getElementById('store3').textContent) && document.getElementById('bStore3').disabled));
  const off = await q.evaluate(() => { const g = __v5.S.gold; __v5.openStore3(); return __v5.S.store3 === false && __v5.S.gold === g; });
  check('꺼진 동안 조건을 다 채워도 열리지 않음', off);
  const on = await q.evaluate(() => { const t = __v5, s = t.S, price = t.itemPrice(), g = s.gold; t.STORE3.enabled = true; t.openStore3(); t.openStore3();
    return { open:s.store3, paid:g - s.gold, store:s.store, same:t.itemPrice() === price, saved:JSON.parse(localStorage.getItem('nyangmeong_c_mvp')).store3 }; });
  check('플래그를 켜면: 한 번만 차감 · 저장 · store는 2 유지', on.open && on.paid === 50000 && on.store === 2 && on.same && on.saved === true, on);
  check('저장 코드 왕복에 store3 유지', await q.evaluate(() => { const c = __v5.exportCode(); __v5.S.store3 = false; __v5.importCode(c); return __v5.S.store3 === true; }));
  await q.context().close();
  for (const [label, patch] of [['골드 부족', { gold:49999 }], ['누적 부족', { total:99999 }], ['업그레이드 부족', { up:{ shelf:3, counter:3, goods:3, seat:3 } }], ['알바냥 부족', { staff:2 }], ['2호점 없음', { store:1 }]]){
    const x = await seed({ ...full, ...patch });
    check('해금 조건: ' + label + ' → 안 열림', await x.evaluate(() => { __v5.STORE3.enabled = true; __v5.openStore3(); return __v5.S.store3 === false; }));
    await x.context().close();
  }
  const one = await seed({ ...full, store:1 }); await one.click('#bShop');
  check('1호점에서는 3호점 카드 없음', await one.evaluate(() => !document.getElementById('store3') && !!document.getElementById('store2')));
  await one.context().close();

  section('기존 저장 → 3호점 스키마 이관');
  for (const [label, old] of [['1호점', { ...full, store:1 }], ['2호점', full]]){
    const x = await seed(old);
    const s = await x.evaluate(() => JSON.parse(localStorage.getItem('nyangmeong_c_mvp')));
    check(label + ' 저장: store3=false 추가, 나머지 값 유지', s.store3 === false && s.v === 5 && ['gold', 'total', 'day', 'served', 'store', 'staff', 'golden', 'petName'].every(k => s[k] === old[k]) && s.up.goods === 5 && s.regulars.r_cat === 2, s);
    await x.context().close();
  }
  for (const [label, patch] of [['1호점인데 store3=true', { store:1, store3:true }], ['store3="true" 문자열', { store3:'true' }]]){
    const x = await seed({ ...full, ...patch });
    check(label + ' → false', await x.evaluate(() => __v5.S.store3 === false));
    await x.context().close();
  }
  await p.context().close();
};
