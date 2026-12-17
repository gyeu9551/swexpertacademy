/*!
 * 2027 연봉 실수령액 계산기 — 계산 검증 스크립트
 *
 * 실행:  node test.js
 * 검증 범위
 *  1) 근로소득 간이세액표 데이터 무결성(7,106개 값 전수 체크섬 · 대표 행)
 *  2) 국세청 예시(월 3,500천원 · 가족 4명) 재현
 *  3) 4대보험 항목별 계산(2027년 요율 · 10원 미만 절사 · 상·하한)
 *  4) 대표 연봉(3,000 / 5,000 / 7,000 / 1억) 결과값
 *  5) 전 구간 불변식(2,000만~3억 × 가족 1~11명)
 *  6) 실수령액 역산 왕복 정확도
 *  7) 외부 공표치 대조(4,000만 293만 · 5,000만 356만 · 1억 651만)
 */
'use strict';

const S = require('./app.js');

let pass = 0;
const failures = [];

function ok(cond, label, detail) {
  if (cond) { pass++; return; }
  failures.push(label + (detail ? ' → ' + detail : ''));
}
function eq(actual, expected, label) {
  ok(actual === expected, label, '기대 ' + expected + ' / 실제 ' + actual);
}

/* ── 1. 간이세액표 데이터 ─────────────────────────────────── */
const table = S.taxTable();
eq(table.length, 11, '표 열 수(공제대상가족 1~11명)');
for (let c = 0; c < 11; c++) { eq(table[c].length, 646, '표 행 수(열 ' + (c + 1) + ')'); }

let sum = 0;
for (let c = 0; c < 11; c++) { for (let i = 0; i < 646; i++) { sum += table[c][i]; } }
eq(sum, 1828132660, '표 전체 값 합계(체크섬, PDF 원본과 전수 일치)');

// 국세청이 공개한 예시 행: 월 3,500천원, 가족 1~6명
const row3500 = S.rowIndex(3500000);
eq(row3500, 321, '월 3,500천원 행 번호');
eq(table[0][row3500], 127220, '3,500천원 · 가족 1명');
eq(table[1][row3500], 102220, '3,500천원 · 가족 2명');
eq(table[2][row3500], 62460, '3,500천원 · 가족 3명');
eq(table[3][row3500], 49340, '3,500천원 · 가족 4명');
eq(table[4][row3500], 37630, '3,500천원 · 가족 5명');
eq(table[5][row3500], 32380, '3,500천원 · 가족 6명');

// 구간 경계
eq(S.rowIndex(770000), 0, '표 시작(770천원)');
eq(S.rowIndex(1494999), 144, '1,500천원 직전 행');
eq(S.rowIndex(1495000), 145, '1,495천원 행');
eq(S.rowIndex(1500000), 146, '1,500천원 행');
eq(S.rowIndex(2999999), 295, '3,000천원 직전 행');
eq(S.rowIndex(3000000), 296, '3,000천원 행');
eq(S.rowIndex(9999999), 645, '1,000만원 직전 행');
eq(S.rowIndex(10000000), -1, '1,000만원 이상은 산식 사용');

/* ── 2. 국세청 예시 재현 ──────────────────────────────────── */
eq(S.incomeTaxOf(3500000, 4, 0), 49340, '국세청 예시: 3,500천원 · 가족 4명');
eq(S.incomeTaxOf(3500000, 4, 2), 3510, '국세청 예시: 3,500천원 · 가족 4명 · 자녀 2명');
eq(S.childDeduction(1), 20830, '자녀 1명 공제액');
eq(S.childDeduction(2), 45830, '자녀 2명 공제액');
eq(S.childDeduction(3), 79160, '자녀 3명 공제액');
eq(S.incomeTaxOf(3500000, 5, 4), 0, '자녀 공제로 소득세가 0원이 되어도 음수가 되지 않음');
eq(S.incomeTaxOf(10000000, 1, 0), 1507400, '1,000만원 행은 표 값 그대로');

/* ── 3. 4대보험 항목별 계산 ───────────────────────────────── */
// 연봉 3,000만 / 식대 20만 → 과세 월급 2,300,000원
const r30 = S.calc({ annual: 30000000, family: 1, children: 0, meal: true });
eq(r30.monthlyGross, 2500000, '연봉 3,000만 월 세전급여');
eq(r30.monthlyTaxable, 2300000, '연봉 3,000만 과세 월급(식대 20만 제외)');
eq(r30.pensionBase, 2300000, '국민연금 기준소득월액');
eq(r30.pension, 115000, '국민연금 5.0%');
eq(r30.health, 82680, '건강보험 3.595% (82,685 → 10원 절사)');
eq(r30.ltc, 11490, '장기요양 13.90% (11,492.5 → 10원 절사)');
eq(r30.employment, 20700, '고용보험 0.9%');
eq(r30.incomeTax, 29160, '소득세(간이세액표 2,300천원 · 1명)');
eq(r30.localTax, 2910, '지방소득세 10%');
eq(r30.deduction, 261940, '월 공제 합계');
eq(r30.netMonthly, 2238060, '월 실수령액');
eq(r30.netAnnual, 26856720, '연 실수령액');

// 상·하한: 국민연금 659만원 상한, 건강보험 4,591,740원 상한
const rHi = S.calc({ annual: 1800000000, family: 1, children: 0, meal: false });
eq(rHi.pensionBase, 6590000, '국민연금 기준소득월액 상한');
eq(rHi.pension, 329500, '국민연금 상한 금액(659만 × 5%)');
eq(rHi.health, 4591740, '건강보험료 상한(본인 몫)');

// 하한: 월 보수가 28만원 미만이면 건강보험료 하한 10,080원
const rLo = S.calc({ annual: 3000000, family: 1, children: 0, meal: false });
eq(rLo.health, 10080, '건강보험료 하한(본인 몫)');
eq(rLo.pensionBase, 410000, '국민연금 기준소득월액 하한');

/* ── 4. 대표 연봉 결과 ────────────────────────────────────── */
const cases = [
  { annual: 30000000, family: 1, children: 0, net: 2238060, deduction: 261940 },
  { annual: 50000000, family: 1, children: 0, net: 3560567, deduction: 606100 },
  { annual: 70000000, family: 1, children: 0, net: 4805683, deduction: 1027650 },
  { annual: 100000000, family: 1, children: 0, net: 6512223, deduction: 1821110 }
];
cases.forEach(function (c) {
  const r = S.calc({ annual: c.annual, family: c.family, children: c.children, meal: true });
  eq(r.netMonthly, c.net, (c.annual / 10000) + '만원 월 실수령액');
  eq(r.deduction, c.deduction, (c.annual / 10000) + '만원 월 공제 합계');
});

/* ── 5. 전 구간 불변식 ────────────────────────────────────── */
let prevNet = -1;
let prevTaxable = 0;
let monotonic = true;
let invariantError = null;
for (let annual = 20000000; annual <= 300000000; annual += 500000) {
  for (let family = 1; family <= 11; family++) {
    const children = Math.min(family - 1, 2);
    const r = S.calc({ annual, family, children, meal: family % 2 === 0 });

    if (r.netMonthly !== r.monthlyGross - r.deduction) {
      invariantError = 'net ≠ gross − deduction @' + annual;
    }
    if (r.deduction !== r.pension + r.health + r.ltc + r.employment + r.incomeTax + r.localTax) {
      invariantError = 'deduction 합계 불일치 @' + annual;
    }
    if (r.localTax !== Math.floor(r.incomeTax * 0.1 / 10) * 10) {
      invariantError = '지방소득세 계산 불일치 @' + annual;
    }
    [r.pension, r.health, r.ltc, r.employment, r.localTax, r.localTax].forEach(function (v) {
      if (v % 10 !== 0) { invariantError = '10원 단위 아님 @' + annual; }
    });
    if (r.incomeTax < 0) { invariantError = '소득세 음수 @' + annual; }
    if (r.pension > 329500) { invariantError = '국민연금 상한 초과 @' + annual; }
    if (r.health > 4591740) { invariantError = '건강보험 상한 초과 @' + annual; }
    if (r.deductionRate >= 0.5) { invariantError = '공제율 50% 이상 @' + annual; }

    if (family === 1) {
      // 별표2 산식은 월 과세급여 1,000만원 경계에서 25,000원이 더해져 소득세가 한 번 뜁니다.
      // 원본 표의 특성이라 그 지점만 예외로 둡니다.
      if (prevNet >= 0 && r.netMonthly < prevNet && prevTaxable !== 10000000) { monotonic = false; }
      prevNet = r.netMonthly;
      prevTaxable = r.monthlyTaxable;
    }
  }
}
ok(invariantError === null, '전 구간 불변식(합계·절사·상한)', invariantError);
ok(monotonic, '연봉이 늘면 실수령액도 줄지 않음(단조성)');

/* ── 6. 역산 왕복 ─────────────────────────────────────────── */
[[2500000, 1, 0], [3000000, 1, 0], [3500000, 4, 2], [5000000, 2, 1]].forEach(function (t) {
  const opts = { family: t[1], children: t[2], meal: true };
  const gross = S.grossFromNet(t[0], opts);
  const back = S.calc({ annual: gross, family: t[1], children: t[2], meal: true }).netMonthly;
  ok(Math.abs(back - t[0]) <= 10000, '실수령 ' + t[0] + '원 역산 왕복(±1만원)', '복원 ' + back + '원');
});

/* ── 7. 2026년 대비 ───────────────────────────────────────── */
const y26 = S.calc({ annual: 50000000, family: 1, children: 0, meal: true, year: 2026 });
const y27 = S.calc({ annual: 50000000, family: 1, children: 0, meal: true, year: 2027 });
ok(y27.netMonthly < y26.netMonthly, '2027년 실수령액이 2026년보다 적음(요율 인상)',
  '2026 ' + y26.netMonthly + ' / 2027 ' + y27.netMonthly);
ok(Math.abs((y27.pension - y26.pension) - y26.pensionBase * 0.0025) <= 10,
  '국민연금 인상분(0.25%p)', '차액 ' + (y27.pension - y26.pension) + '원');

/* ── 8. 외부 공표치 대조(2027 연봉 실수령액표) ─────────────── */
[[40000000, 293], [50000000, 356], [100000000, 651]].forEach(function (p) {
  const r = S.calc({ annual: p[0], family: 1, children: 0, meal: true });
  eq(Math.round(r.netMonthly / 10000), p[1], (p[0] / 10000) + '만원 공표치 대조(만원 단위)');
});

/* ── 결과 ─────────────────────────────────────────────────── */
if (failures.length === 0) {
  console.log('✅ 통과 ' + pass + '건 · 실패 0건');
  process.exit(0);
} else {
  console.error('❌ 실패 ' + failures.length + '건 (통과 ' + pass + '건)');
  failures.forEach(function (f) { console.error('  - ' + f); });
  process.exit(1);
}
