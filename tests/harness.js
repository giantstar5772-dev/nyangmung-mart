// v5 검증 공용 도구: 로컬 서버(외부 연결 없음) + Playwright
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const FILE = process.env.V5_FILE || path.join(__dirname, '..', 'v5', 'index.html');
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0, group = '';
const groups = {};
function section(name){ group = name; groups[name] = [0, 0]; console.log('\n[' + name + ']'); }
function check(name, ok, extra){
  ok ? pass++ : fail++; groups[group][ok ? 0 : 1]++;
  console.log((ok ? '  ok   ' : '  FAIL ') + name + (!ok && extra !== undefined ? ' → ' + JSON.stringify(extra) : ''));
}
async function start(){
  const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(HTML); });
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  const requests = [], errors = [];
  // storage: { 키: 원문 } 을 첫 로드 전에 한 번만 심는다. init: 추가 초기화 스크립트(함수)
  async function open({ storage, init, clock } = {}){
    const ctx = await browser.newContext({ viewport:{ width:390, height:780 } });
    const page = await ctx.newPage();
    page.on('request', r => requests.push(r.url()));
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Loading the image 'data:,'/.test(m.text())) errors.push(m.text()); });
    if (storage) await page.addInitScript(s => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      for (const k in s) localStorage.setItem(k, s[k]);
    }, storage);
    if (init) await page.addInitScript(init);
    if (clock) await page.clock.install({ time:new Date('2030-01-01T00:00:00Z') });
    await page.goto(origin + '/?test=1');
    if (!clock) await page.waitForFunction(() => window.__v5);
    return page;
  }
  async function done(){
    await browser.close(); server.close();
    console.log('\n' + Object.entries(groups).map(([k, [p, f]]) => k + ' ' + p + '/' + (p + f)).join('\n'));
    console.log('TOTAL ' + pass + '/' + (pass + fail));
    process.exitCode = fail ? 1 : 0;
  }
  return { open, done, origin, requests, errors };
}
module.exports = { start, section, check, HTML };
