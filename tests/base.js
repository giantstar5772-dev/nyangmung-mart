// 기존 동작(1·2호점, 저장 이관, 보안)과 외부 요청 0건. v5를 고치기 전 원본에서도 통과해야 하는 항목.
const { section, check, HTML } = require('./harness');

const KEY = 'nyangmeong_c_mvp';
const checksum = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
const wrap = buf => { const b = Buffer.from(buf).toString('base64'); return 'NM5.' + b + '.' + checksum(b); };
const good = (extra = {}) => ({ v:5, gold:10, total:20, day:2, served:3, up:{ shelf:1, counter:0, goods:0, seat:0 }, ...extra });
const code = o => wrap(JSON.stringify(o));

module.exports = async function base({ open, requests, errors, origin }){
  section('보안: 저장 코드');
  const p = await open();
  const imp = c => p.evaluate(c => ({ msg:__v5.importCode(c), S:JSON.parse(JSON.stringify(__v5.S)) }), c);
  const before = await p.evaluate(() => JSON.stringify(__v5.S));
  const rejects = {
    '빈 문자열':'', '임의 텍스트':'hello', '접두사 다름':code(good()).replace('NM5', 'NM4'),
    '체크섬 불일치':code(good()).slice(0, -1) + (code(good()).endsWith('0') ? '1' : '0'),
    '길이 초과':'NM5.' + 'A'.repeat(21000) + '.00000000', 'JSON 아님':wrap('{oops'), '배열':wrap('[1]'), 'null':wrap('null'),
    '깨진 UTF-8':wrap([0xff, 0xfe, 0x7b]), '버전 6':code(good({ v:6 })), 'up 없음':code(good({ up:undefined })),
    '음수 골드':code(good({ gold:-5 })), '문자열 골드':code(good({ gold:'999' }))
  };
  for (const [n, c] of Object.entries(rejects)){
    await imp(c);
    check(n + ' 거부 · 저장 불변', await p.evaluate(b => { const a = JSON.parse(b), s = __v5.S; return s.gold === a.gold && s.total === a.total && s.day === a.day; }, before));
  }
  let r = await imp(code(good({ petName:'<img src=x onerror=alert(1)>', from:'<b>' })));
  check('petName의 HTML 특수문자 제거·12자 제한', !/[<>&"'`\\]/.test(r.S.petName) && r.S.petName.length <= 12, r.S.petName);
  check('from 화이트리스트', r.S.from === 'new', r.S.from);
  r = await imp(wrap('{"v":5,"gold":1,"total":1,"day":1,"served":0,"up":{"shelf":99,"__proto__":{"x":1}},"regulars":{"evil":3,"r_cat":2},"medals":["nope","rush","rush"],"__proto__":{"polluted":1},"isAdmin":true}'));
  check('업그레이드 상한 5', r.S.up.shelf === 5 && Object.keys(r.S.up).length === 4, r.S.up);
  check('도감 화이트리스트', Object.keys(r.S.regulars).join() === 'r_cat', r.S.regulars);
  check('훈장 화이트리스트·중복 제거', r.S.medals.filter(m => m === 'rush').length === 1 && !r.S.medals.includes('nope'), r.S.medals);
  check('모르는 필드 제거 · 프로토타입 오염 없음', !('isAdmin' in r.S) && await p.evaluate(() => ({}).polluted === undefined && ({}).x === undefined));
  r = await imp(code(good({ gold:1e300, day:1e12, staff:50, store:7 })));
  check('큰 값 상한 · 알 수 없는 호점은 1', r.S.gold <= 1e15 && r.S.day <= 1e6 && r.S.staff <= 5 && r.S.store === 1, r.S);
  check('CSP: default-src none · 외부 허용 출처 없음', /default-src 'none'/.test(HTML) && !/Content-Security-Policy[^>]*https?:/.test(HTML));
  check('저장 값을 innerHTML/eval로 출력하지 않음', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/.test(HTML));
  check('테스트 훅은 ?test=1 에서만', await (async () => { await p.goto(origin + '/'); return p.evaluate(() => window.__v5 === undefined); })());

  section('저장 이관');
  const load = async storage => { const q = await open({ storage }); const out = await q.evaluate(() => ({ S:JSON.parse(JSON.stringify(__v5.S)), ls:{ ...localStorage } })); await q.context().close(); return out; };
  const mvp = JSON.stringify({ coins:321, totalEver:900 });
  let o = await load({ [KEY]:mvp });
  check('MVP: 골드·누적 이관 + 원문 백업', o.S.gold === 321 && o.S.total === 900 && o.ls[KEY + '.pre_v5'] === mvp && o.S.from === 'mvp', o.S);
  const v41 = JSON.stringify({ coins:555, totalEver:700, petName:'콩이' });
  o = await load({ 'nyangmung.save.v4':v41 });
  check('v4.1: 이관 · 원본 키 불변', o.S.gold === 555 && o.S.from === 'v41' && o.ls['nyangmung.save.v4'] === v41, o.S);
  const v3 = JSON.stringify({ coins:44 });
  o = await load({ 'nyangmung.save.v1':v3 });
  check('v3: 이관 · 원본 키 불변', o.S.gold === 44 && o.S.from === 'v3' && o.ls['nyangmung.save.v1'] === v3, o.S);
  const s1 = JSON.stringify(good({ gold:700, total:800, lastSeenAt:Date.now() }));
  o = await load({ [KEY]:s1 });
  check('v5 1단계: 값 유지 + pre_stage2 백업', o.S.gold === 700 && o.S.up.shelf === 1 && o.S.store === 1 && o.ls[KEY + '.pre_stage2'] === s1, o.S);
  const s2 = good({ gold:1234, total:9000, day:9, served:200, store:2, staff:3, golden:2, medals:['store2'], regulars:{ r_fox:4 }, petName:'콩이', lastSeenAt:Date.now() });
  o = await load({ [KEY]:JSON.stringify(s2) });
  check('v5 2호점 저장: 모든 진행 값 유지', ['gold', 'total', 'day', 'served', 'store', 'staff', 'golden', 'petName'].every(k => o.S[k] === s2[k]) && o.S.regulars.r_fox === 4 && o.S.medals.includes('store2'), o.S);
  const v9 = JSON.stringify({ v:9, gold:1 });
  o = await load({ [KEY]:v9 });
  check('더 새 버전 저장은 덮어쓰지 않음', o.ls[KEY] === v9);
  o = await load({ [KEY]:'{broken' });
  check('깨진 값: 원문 백업', o.ls[KEY + '.pre_v5'] === '{broken');

  section('1·2호점 회귀');
  const g = await open();
  const play = await g.evaluate(() => {
    const t = __v5, out = {};
    t.spawn(); t.G.cust.type = 'plain'; t.G.cust.x = t.homeX();
    const n = t.G.cust.items; for (let i = 0; i < n; i++) t.scan(); t.pay();
    out.sale = t.S.gold; out.expect = n * 5;
    t.closeDay(); t.S.gold = 1000; t.buy('goods'); t.buy('shelf'); out.onePerDay = t.S.up.goods === 1 && t.S.up.shelf === 0 && t.S.gold === 880;
    t.nextDay(); out.day = t.S.day;
    Object.assign(t.S, { gold:3000, total:5000, up:{ shelf:2, counter:2, goods:2, seat:0 } });
    const p1 = t.itemPrice(); t.openStore(); out.store = t.S.store; out.left = t.S.gold; out.price = [p1, t.itemPrice()];
    t.S.gold = 800; t.hire(); out.staff = t.S.staff;
    return out;
  });
  check('첫 판매 = 개수 × 5골드', play.sale === play.expect, play);
  check('업그레이드는 하루 1개', play.onePerDay && play.day === 2, play);
  check('2호점 열기: 3000 차감 · 상품값 ×1.3', play.store === 2 && play.left === 0 && play.price[1] === Math.round(play.price[0] * 1.3), play);
  check('알바냥 고용 800', play.staff === 1, play);
  const roundtrip = await g.evaluate(() => { const c = __v5.exportCode(), a = __v5.S.gold; __v5.S.gold = 0; __v5.importCode(c); return __v5.S.gold === a && __v5.S.store === 2; });
  check('저장 코드 내보내기 → 복원 왕복', roundtrip);

  section('외부 요청 0건');
  check('소스: fetch/XHR/WebSocket/beacon/import 없음', !/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\s*\(|importScripts|serviceWorker/.test(HTML));
  check('소스: 외부 URL·CDN 링크 없음', !/https?:\/\/|(?:src|href)\s*=\s*["']\/\/|@import|url\(/.test(HTML));
  const outside = requests.filter(u => !u.startsWith(origin) && !u.startsWith('data:'));
  check('실행 중 외부 요청 0건', outside.length === 0, outside);
  check('페이지 오류 0건', errors.length === 0, errors);
};
