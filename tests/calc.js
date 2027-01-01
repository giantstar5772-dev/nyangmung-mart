// 순수 계산 함수 단위 테스트: v5/index.html 의 calc:start ~ calc:end 구간만 떼어 실행(브라우저 불필요)
const vm = require('vm');
const { section, check, HTML } = require('./harness');
const src = HTML.split('/* calc:start */')[1].split('/* calc:end */')[0];
const NAMES = 'STAFF_WAGE_RATE,staffSpec,staffStep,staffRun,rushActive,rushItems,rushPenalty,rushClearBonus,OFFLINE_CAP_MIN,OFFLINE_STAFF_RATE,awayMinutes,offlineEarnings';
const C = vm.runInNewContext(src + ';({' + NAMES + '})');
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
module.exports = async function calc(){
  section('단위: 알바냥');
  check('주기 8→4초 · 처리량 2→6개 · 진열분은 판매 4번 치', eq([1, 2, 3, 4, 5].map(l => Object.values(C.staffSpec(l))), [[8, 2, 8], [7, 3, 12], [6, 4, 16], [5, 5, 20], [4, 6, 24]]));
  check('판매: 매출 − 급여 30% = 순이익, 재고 감소', eq(C.staffStep(8, 1, 10, 1), { kind:'sale', stock:6, gross:20, wage:6, net:14 }));
  check('재고 부족: 보충만 하고 수익 없음', eq(C.staffStep(1, 1, 10, 1), { kind:'restock', stock:8, gross:0, wage:0, net:0 }));
  check('40초(Lv.1): 판매 4 · 보충 1', eq(C.staffRun(40, 1, 10, 1), { sales:4, restocks:1, gross:80, wage:24, net:56 }));
  check('미고용은 0', C.staffRun(600, 0, 10, 1).net === 0);
  // 직접 판매 가정: 손님 1명 3초, 상품 2개, 콤보 10(×1.5), 카운터·단골 배수 없음. 콤보가 없으면 Lv.5(8.4)가 직접(6.7)보다 빠르다.
  const manual = 2 * 10 * 1.5 / 3, rates = [1, 2, 3, 4, 5].map(l => C.staffRun(3600, l, 10, 1).net / 3600);
  check('모든 단계에서 알바 초당 순이익 < 직접 판매(3초/명, 콤보 10)', rates.every(r => r < manual), rates);
  check('상품 1개당: 알바 순이익 70% < 직접 판매 100%', C.staffStep(24, 5, 10, 1).net === 6 * 10 * .7);

  section('단위: 러시아워');
  check('남은 45초에 시작, 30초에 종료', eq([45.1, 45, 30.1, 30].map(C.rushActive), [false, true, true, false]));
  check('바코드 최소 3개', eq([1, 3, 5].map(C.rushItems), [3, 3, 5]));
  check('놓침 차감: 상품 2개 값, 지갑 아래로 안 감', eq([C.rushPenalty(10, 100), C.rushPenalty(10, 7), C.rushPenalty(10, 0)], [20, 7, 0]));
  check('무실수 보너스: 5명 이상 · 실수 0', eq([C.rushClearBonus(5, false, 10, 1), C.rushClearBonus(4, false, 10, 1), C.rushClearBonus(9, true, 10, 1)], [100, 0, 0]));

  section('단위: 자리 비움 · 시계 방어');
  const T = 1e12, M = 60000;
  check('1분 미만 0 · 내림', C.awayMinutes(T + 59999, T, 0) === 0 && C.awayMinutes(T + 3 * M + 5, T, 0) === 3);
  check('상한 6분(하루를 비워도)', C.awayMinutes(T + 1440 * M, T, T) === 6 && C.OFFLINE_CAP_MIN === 6);
  check('시계 되돌림 → 0', C.awayMinutes(T - 100 * M, T, T) === 0);
  check('lastSeenAt 만 과거로 바뀌어도 clockHigh 이전은 안 셈', C.awayMinutes(T + 2 * M, T - 1000 * M, T) === 2);
  check('clockHigh 가 미래면 0', C.awayMinutes(T, T - 10 * M, T + M) === 0);
  const e = C.offlineEarnings(6, 4, 1, 10, 1);
  check('6분: 가게 수익 36 + 알바 순이익(50% 효율)', eq(e, { min:6, passive:36, gross:360, wage:108, net:252 }), e);
  check('분 입력 방어: 999→6, 음수·NaN→0', C.offlineEarnings(999, 0, 0, 10, 1).min === 6 && C.offlineEarnings(-3, 0, 5, 10, 1).net === 0 && C.offlineEarnings(NaN, 0, 5, 10, 1).passive === 0);
};
