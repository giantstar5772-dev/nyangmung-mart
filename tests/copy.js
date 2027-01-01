// 복사 3단 폴백
const { section, check } = require('./harness');
const STUB = `
  window.__log = [];
  const mode = window.__mode;
  const write = t => { __log.push('clip'); window.__clip = t;
    return mode.clip === 'ok' ? Promise.resolve() : mode.clip === 'hang' ? new Promise(() => {}) : Promise.reject(new DOMException('denied', 'NotAllowedError')); };
  Object.defineProperty(Navigator.prototype, 'clipboard', { configurable:true, get:() => mode.clip === 'none' ? undefined
    : mode.clip === 'throw' ? { writeText(){ __log.push('clip'); throw new Error('x'); } } : { writeText:write } });
  document.execCommand = cmd => { __log.push('exec'); const a = document.activeElement;
    window.__exec = a && a.value !== undefined ? a.value.slice(a.selectionStart, a.selectionEnd) : null;
    if (mode.exec === 'throw') throw new Error('blocked'); return mode.exec === 'ok'; };
`;
module.exports = async function copy({ open }){
  section('복사 3단 폴백');
  const run = async (clip, exec) => {
    const p = await open({ init:'window.__mode=' + JSON.stringify({ clip, exec }) + ';' + STUB });
    await p.click('#bSet'); await p.click('#bExport');
    await p.waitForFunction(() => document.getElementById('setMsg').textContent !== '복사하는 중…');
    const r = await p.evaluate(() => {
      const $ = id => document.getElementById(id), t = $('copyText');
      return { log:__log.join(), msg:$('setMsg').textContent, box:!$('copyBox').hidden, code:$('code').value, clip:window.__clip, exec:window.__exec,
        text:t.value, sel:t.value.slice(t.selectionStart, t.selectionEnd), left:document.querySelectorAll('body > textarea').length };
    });
    return { p, r };
  };
  let { p, r } = await run('ok', 'ok');
  check('① 성공: Clipboard API만 사용, 상자 없음', r.log === 'clip' && !r.box && /복사했어요/.test(r.msg) && r.clip === r.code && r.code.startsWith('NM5.'), r);
  await p.context().close();
  for (const [label, clip] of [['거부', 'reject'], ['API 없음', 'none'], ['동기 예외', 'throw'], ['응답 없음', 'hang']]){
    ({ p, r } = await run(clip, 'ok'));
    check('② ' + label + ' → execCommand 성공', r.log.endsWith('exec') && r.exec === r.code && !r.box && /복사했어요/.test(r.msg) && r.left === 0, r);
    await p.context().close();
  }
  for (const [label, clip, exec] of [['execCommand false', 'reject', 'false'], ['execCommand 예외', 'none', 'throw']]){
    ({ p, r } = await run(clip, exec));
    check('③ ' + label + ' → 직접 복사 상자 + 안내', r.box && r.text === r.code && r.sel === r.code && /직접 복사/.test(r.msg) && r.left === 0, r);
    await p.context().close();
  }
  ({ p, r } = await run('reject', 'false'));
  const ui = await p.evaluate(() => { const t = document.getElementById('copyText'), s = getComputedStyle(t); t.setSelectionRange(0, 0); t.blur(); return { ro:t.readOnly, us:s.userSelect }; });
  await p.click('#bSelAll');
  const all = await p.evaluate(() => { const t = document.getElementById('copyText'); return document.activeElement === t && t.selectionStart === 0 && t.selectionEnd === t.value.length && t.value.length > 0; });
  check('③ 상자는 읽기 전용 · 텍스트 선택 가능', ui.ro && ui.us === 'text', ui);
  check('③ 전체 선택 버튼', all);
  await p.click('#bSetClose'); await p.click('#bSet');
  check('설정을 다시 열면 상자 닫힘·비움', await p.evaluate(() => document.getElementById('copyBox').hidden && !document.getElementById('copyText').value));
  await p.context().close();
  const late = await open({ init:'window.__mode={clip:"hang",exec:"false"};' + STUB });
  await late.click('#bSet'); await late.click('#bExport'); await late.click('#bSetClose'); await late.click('#bSet');
  await late.waitForTimeout(1900);
  check('닫은 뒤 늦게 끝난 복사는 화면을 바꾸지 않음', await late.evaluate(() => document.getElementById('copyBox').hidden && document.getElementById('setMsg').textContent === ''));
  await late.context().close();
  const real = await open();
  await real.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await real.click('#bSet'); await real.click('#bExport');
  await real.waitForFunction(() => /복사했어요/.test(document.getElementById('setMsg').textContent));
  check('실제 Chromium 클립보드에 코드가 들어감', await real.evaluate(async () => (await navigator.clipboard.readText()) === document.getElementById('code').value));
  await real.context().close();
};
