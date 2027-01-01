// 실행: node tests/v5.test.js   (Playwright + Chromium 필요, 네트워크 불필요)
const { start, HTML } = require('./harness');
(async () => {
  const env = await start();
  await require('./copy')(env);
  await require('./skeleton')(env);
  await require('./base')(env);          // 외부 요청·오류 집계는 앞의 모든 실행을 포함
  await env.done();
})();
