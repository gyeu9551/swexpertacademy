/*!
 * 2027 연봉 실수령액 계산기
 * 100% 정적 앱: 외부 서버·API·폰트 요청 없음. 모든 계산은 브라우저에서 끝납니다.
 *
 * 기준일 2026-12-17 / 2027-01-01 시행 요율
 *  - 국민연금 10.0% (근로자 5.0%)
 *  - 건강보험 7.19% (근로자 3.595%)
 *  - 장기요양 건강보험료의 13.90%
 *  - 고용보험 1.8% (근로자 0.9%)
 *  - 소득세: 근로소득 간이세액표(소득세법 시행령 별표2, 2026.2.27. 개정)
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  root.Salary2027 = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', api.boot);
    } else {
      api.boot();
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ════════════════════════════════════════════════════════════
     1. 요율 상수
     ════════════════════════════════════════════════════════════ */
  var RATES = {
    2027: {
      year: 2027,
      pensionEmployee: 0.05,        // 국민연금 근로자 5.0% (전체 10.0%)
      pensionMin: 410000,           // 기준소득월액 하한 (2026.7.1~2027.6.30)
      pensionMax: 6590000,          // 기준소득월액 상한
      healthEmployee: 0.03595,      // 건강보험 근로자 3.595% (7.19%의 절반)
      healthMin: 10080,             // 보수월액보험료 하한 20,160원의 절반
      healthMax: 4591740,           // 보수월액보험료 상한 9,183,480원의 절반
      ltcRatio: 0.139,              // 장기요양 = 건강보험료(본인 몫) × 13.90%
      employmentEmployee: 0.009     // 고용보험(실업급여) 근로자 0.9%
    },
    2026: {
      year: 2026,
      pensionEmployee: 0.0475,
      pensionMin: 410000,
      pensionMax: 6590000,
      healthEmployee: 0.03595,
      healthMin: 10080,
      healthMax: 4591740,
      ltcRatio: 0.1314,
      employmentEmployee: 0.009
    }
  };

  var MEAL_EXEMPT = 200000;      // 비과세 식대 월 20만원
  var CHILD_DEDUCT = {           // 8~20세 자녀 1명당 간이세액표 차감액
    one: 20830,
    two: 45830,
    extra: 33330,
    extraBase: 45830
  };

  /* 간이세액표의 "10,000천원" 행 (월급여 1,000만원, 가족 1~11명) */
  var TABLE_10000 = [
    1507400, 1431570, 1200840, 1170840, 1140840, 1110840,
    1080840, 1050840, 1020840, 990840, 960840
  ];

  /* ════════════════════════════════════════════════════════════
     2. 근로소득 간이세액표 데이터
     소득세법 시행령 [별표2] <개정 2026.2.27.> 근로소득 간이세액표
     월급여액 770천원~10,000천원, 공제대상가족 1~11명 (646행 × 11열)

     원본 표를 그대로 담되 용량을 줄이려고 열마다 '이전 행 대비 증분'을
     연속 구간(RLE)으로 묶어 36진수로 적었습니다. 값은 표와 1원도 다르지
     않게 복원됩니다(test.js에서 전수 검증).
       "|" 열 구분 · "." 첫 값 · "," 구간 구분 · ":" 증분:개수
     ════════════════════════════════════════════════════════════ */
  var TAX_TABLE_ENC = "0.0:1l,sw:1,1y:k,1o:1,1y:g,28:1,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:3,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,4g:1,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:1,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,6y:1,8w:2,96:1,8w:7,96:1,8w:7,96:1,8w:6,96:1,8w:7,96:1,8w:7,96:1,8w:6,96:1,8w:2,96:1,9g:2,9q:1,9g:3,9q:1,9g:1,dm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,zu:1,1bi:5,1bs:1,1bi:5,1qs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,5og:1,226:10,25s:1,262:1,25s:1,262:1,438:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,262:1,25s:1,fd2:1,44c:1,2ai:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:2,3hu:1,3i4:1,3hu:1,3i4:1,3lg:1,3m0:17,550:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1,59q:1,59g:1|0.0:35,tg:1,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:3,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,32:1,2s:2,4g:1,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:1,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:1,5k:1,5u:2,5k:1,5u:2,5k:1,5u:2,5k:1,5u:1,7s:1,8w:3,96:1,8w:7,96:1,8w:7,96:1,8w:6,96:1,8w:2,96:1,9g:2,9q:1,9g:3,9q:1,9g:4,9q:1,9g:3,9q:1,9g:3,9q:1,9g:4,9q:1,9g:3,9q:1,le:1,nw:2,nm:1,nw:1,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,nw:1,nm:1,nw:2,nm:1,nw:1,nm:1,zu:1,1bi:5,1bs:1,1bi:6,1bs:1,1bi:5,1bs:1,1bi:2,1m2:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,3hu:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,21m:1,21w:1,25i:4,42y:1,25i:1q,fcs:1,43s:1,26c:b,30m:1,3ha:1,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3hk:1,3ha:4,3kw:1,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:2,3l6:1,3lg:1,3l6:1,3lg:1,564:1,58m:r|0.0:4n,sw:1,5k:3,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:5,5a:1,5k:6,5a:1,5k:2,5u:5,64:1,5u:4,64:1,7i:1,96:g,8w:1,96:l,dm:1,ic:a,17w:1,19u:5,17m:2,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:2,17m:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:2,2c6:1,1bi:4,1bs:1,1mc:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1zo:4,3x4:1,1zo:1q,lyu:1,3ys:1,21c:12,2wg:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:54,sw:1,5k:2,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:6,5u:1,64:1,5u:5,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:3,82:1,8w:1,96:l,dm:1,ic:d,i2:1,ic:2,hi:2,14a:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:2,17m:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:1,2bw:1,1bs:1,1bi:6,1bs:1,1bi:5,1ta:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1zo:4,3x4:1,1zo:1q,lyu:1,3ys:1,21c:19,2rq:1,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:5l,sw:1,5k:1,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:5,5a:1,5k:5,5a:1,5k:6,5a:1,5k:2,5u:5,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:5,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:1,82:1,96:6,dm:1,ic:d,i2:1,ic:2,hi:3,h8:1,hi:1,h8:1,hi:2,h8:1,hi:1,u0:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:1,17m:1,17c:2,2c6:1,1bi:4,1bs:1,1bi:5,1bs:1,1bi:6,1bs:1,1bi:2,1fo:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1zo:4,3x4:1,1zo:1q,lyu:1,3ys:1,21c:1g,2na:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:62,sw:1,5a:1,5k:6,5a:1,5k:5,5a:1,5k:6,5a:1,5k:6,5u:1,64:1,5u:5,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:5,64:1,5u:4,64:1,8m:1,by:1,bo:1,by:1,ci:1,ic:9,i2:1,ic:2,hi:3,h8:1,hi:1,h8:1,hi:2,h8:1,hi:1,h8:1,hi:1,h8:1,hi:2,h8:1,hi:1,h8:1,k0:1,17m:1,17c:1,2bw:1,1bs:1,1bi:6,1bs:1,1bi:6,1bs:1,1bi:5,1bs:1,1bi:6,1bs:1,1mc:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1w2:1,1vs:1,1zo:4,3x4:1,1zo:1q,lyu:1,3ys:1,21c:1n,2iu:1,398:1,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:6j,sm:1,5k:6,5a:1,5k:2,5u:5,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:5,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:3,8w:1,bo:1,by:1,bo:1,by:1,bo:2,by:1,bo:2,by:1,bo:1,d2:1,ic:1,i2:1,ic:2,hi:3,h8:1,hi:1,h8:1,hi:2,h8:1,hi:1,h8:1,hi:1,h8:1,hi:2,h8:1,hi:1,h8:1,hi:2,h8:1,xm:1,j6:1,iw:2,jg:1,1bs:1,1bi:5,1bs:1,1bi:6,1bs:1,1bi:6,1bs:1,1bi:5,1bs:1,1bi:5,1ww:1,1zo:3,3x4:1,1zo:1q,lyu:1,3ys:1,21c:1u,2ee:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:70,ve:1,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:5,64:1,5u:4,64:1,8m:1,by:1,bo:1,by:1,bo:2,by:1,bo:1,by:1,bo:2,by:1,bo:1,by:1,bo:2,by:1,b4:1,be:1,b4:2,hi:1,h8:1,hi:2,h8:1,hi:1,h8:1,hi:1,h8:1,hi:2,h8:1,hi:1,h8:1,hi:2,h8:1,xm:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,sw:1,1bi:2,1bs:1,1bi:5,1bs:1,1bi:6,1bs:1,1bi:6,1bs:1,1bi:1,1e0:1,1ea:2,1e0:1,1w2:1,1zo:1q,lyu:1,3ys:1,21c:21,29y:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:7g,vy:1,5u:2,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:4,64:1,5u:3,8w:1,bo:1,by:1,bo:1,by:1,bo:2,by:1,bo:2,by:1,bo:1,by:1,bo:2,by:1,bo:1,be:1,b4:3,be:1,b4:3,be:1,b4:3,f0:1,hi:2,h8:1,hi:1,h8:1,hi:2,h8:1,xm:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,12c:1,1bi:4,1bs:1,1bi:5,1bs:1,1bi:5,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1q8:1,1zo:1j,lyu:1,3ys:1,21c:28,258:1,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:7w,wi:1,5u:4,64:1,5u:4,64:1,8m:1,by:1,bo:1,by:1,bo:2,by:1,bo:1,by:1,bo:2,by:1,bo:1,by:1,bo:2,by:1,b4:1,be:1,b4:4,be:1,b4:3,be:1,b4:4,be:1,b4:3,be:1,ci:1,xm:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,1bs:1,1bi:6,1bs:1,1bi:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1ke:1,1zo:1c,lyu:1,3ys:1,21c:2g,38y:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1|0.0:89,u0:1,bo:1,by:1,bo:2,by:1,bo:2,by:1,bo:1,by:1,bo:2,by:1,bo:1,be:1,b4:3,be:1,b4:3,be:1,b4:3,be:1,b4:4,be:1,b4:3,lo:1,c8:5,eg:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,iw:2,j6:1,iw:1,j6:1,iw:1,j6:1,iw:1,j6:1,sm:1,1bi:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1ea:1,1e0:1,1ea:2,1e0:1,1eu:1,1zo:15,lyu:1,3ys:1,21c:2n,348:1,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,39i:1,398:2,39i:1,398:1,3cu:1,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:4,3d4:1,3de:1";

  var _table = null;
  function taxTable() {
    if (_table) { return _table; }
    var cols = TAX_TABLE_ENC.split('|').map(function (part) {
      var seg = part.split('.');
      var vals = [parseInt(seg[0], 36)];
      if (seg[1]) {
        var runs = seg[1].split(',');
        for (var i = 0; i < runs.length; i++) {
          var rc = runs[i].split(':');
          var d = parseInt(rc[0], 36);
          var n = parseInt(rc[1], 36);
          for (var k = 0; k < n; k++) { vals.push(vals[vals.length - 1] + d); }
        }
      }
      return vals;
    });
    _table = cols;
    return _table;
  }

  /* 월급여액(원) → 표의 행 번호.
     770천원~1,500천원: 5,000원 간격 / 1,500~3,000천원: 10,000원 / 3,000~10,000천원: 20,000원 */
  function rowIndex(wage) {
    if (wage < 1500000) { return Math.floor((wage - 770000) / 5000); }
    if (wage < 3000000) { return 146 + Math.floor((wage - 1500000) / 10000); }
    if (wage < 10000000) { return 296 + Math.floor((wage - 3000000) / 20000); }
    return -1;
  }

  function floor10(n) { return Math.floor(n / 10) * 10; }

  /* 1,000만원 초과 구간은 표 대신 별표2가 정한 산식으로 계산합니다.
     산식의 "초과하는 금액"은 각 구간의 하한을 기준으로 합니다(구간 경계에서 값이 이어짐). */
  function highWageTax(wage, family) {
    var base = TABLE_10000[family - 1];
    var v;
    if (wage <= 14000000) {
      v = base + (wage - 10000000) * 0.98 * 0.35 + 25000;
    } else if (wage <= 28000000) {
      v = base + 1397000 + (wage - 14000000) * 0.98 * 0.38;
    } else if (wage <= 30000000) {
      v = base + 6610600 + (wage - 28000000) * 0.98 * 0.40;
    } else if (wage <= 45000000) {
      v = base + 7394600 + (wage - 30000000) * 0.40;
    } else if (wage <= 87000000) {
      v = base + 13394600 + (wage - 45000000) * 0.42;
    } else {
      v = base + 31034600 + (wage - 87000000) * 0.45;
    }
    return floor10(v);
  }

  function childDeduction(children) {
    if (children <= 0) { return 0; }
    if (children === 1) { return CHILD_DEDUCT.one; }
    if (children === 2) { return CHILD_DEDUCT.two; }
    return CHILD_DEDUCT.extraBase + (children - 2) * CHILD_DEDUCT.extra;
  }

  /* 월 과세급여(원)와 공제대상가족 수 → 월 소득세(원) */
  function incomeTaxOf(taxableMonthly, family, children) {
    family = Math.min(11, Math.max(1, family | 0));
    var tax;
    if (taxableMonthly > 10000000) {
      tax = highWageTax(taxableMonthly, family);
    } else if (taxableMonthly === 10000000) {
      tax = TABLE_10000[family - 1];
    } else {
      tax = taxTable()[family - 1][Math.min(Math.max(rowIndex(taxableMonthly), 0), 645)];
    }
    tax -= childDeduction(children | 0);
    return Math.max(0, tax);
  }

  /* ════════════════════════════════════════════════════════════
     3. 계산 엔진
     ════════════════════════════════════════════════════════════ */
  function calc(opts) {
    var year = opts.year === 2026 ? 2026 : 2027;
    var r = RATES[year];
    var annual = Math.max(0, Math.round(opts.annual || 0));
    var family = Math.min(11, Math.max(1, opts.family | 0 || 1));
    var children = Math.min(family - 1, Math.max(0, opts.children | 0 || 0));
    var mealExempt = opts.meal ? MEAL_EXEMPT : 0;

    var monthlyGross = Math.round(annual / 12);                 // 세전 월급(비과세 포함)
    var monthlyTaxable = Math.max(0, monthlyGross - mealExempt); // 과세·보수 기준 월급

    // 국민연금: 기준소득월액(1,000원 미만 버림, 상·하한 적용) × 근로자 5.0%
    var pensionBase = Math.floor(monthlyTaxable / 1000) * 1000;
    if (pensionBase < r.pensionMin) { pensionBase = r.pensionMin; }
    if (pensionBase > r.pensionMax) { pensionBase = r.pensionMax; }
    var pension = floor10(pensionBase * r.pensionEmployee);

    // 건강보험: 보수월액 × 3.595% (10원 미만 절사, 상·하한)
    var health = floor10(monthlyTaxable * r.healthEmployee);
    if (health < r.healthMin) { health = r.healthMin; }
    if (health > r.healthMax) { health = r.healthMax; }

    // 장기요양: 건강보험료(본인 몫) × 13.90%
    var ltc = floor10(health * r.ltcRatio);

    // 고용보험: 보수월액 × 0.9%
    var employment = floor10(monthlyTaxable * r.employmentEmployee);

    var incomeTax = incomeTaxOf(monthlyTaxable, family, children);
    var localTax = floor10(incomeTax * 0.1);

    var deduction = pension + health + ltc + employment + incomeTax + localTax;
    var netMonthly = monthlyGross - deduction;

    return {
      year: year,
      annual: annual,
      family: family,
      children: children,
      mealExempt: mealExempt,
      monthlyGross: monthlyGross,
      monthlyTaxable: monthlyTaxable,
      pensionBase: pensionBase,
      pension: pension,
      health: health,
      ltc: ltc,
      healthTotal: health + ltc,
      employment: employment,
      incomeTax: incomeTax,
      localTax: localTax,
      taxTotal: incomeTax + localTax,
      socialTotal: pension + health + ltc + employment,
      deduction: deduction,
      netMonthly: netMonthly,
      netAnnual: netMonthly * 12,
      deductionRate: monthlyGross ? deduction / monthlyGross : 0,
      netRate: monthlyGross ? netMonthly / monthlyGross : 0
    };
  }

  /* 월 실수령액 → 필요한 세전 연봉 (이분 탐색) */
  function grossFromNet(targetNetMonthly, opts) {
    var lo = 2000000, hi = 400000000;
    var base = {
      family: opts.family, children: opts.children,
      meal: opts.meal, year: opts.year
    };
    for (var i = 0; i < 90; i++) {
      var mid = (lo + hi) / 2;
      base.annual = mid;
      if (calc(base).netMonthly < targetNetMonthly) { lo = mid; } else { hi = mid; }
    }
    return Math.round((lo + hi) / 2 / 10000) * 10000; // 만원 단위 반올림
  }

  /* ════════════════════════════════════════════════════════════
     4. UI
     ════════════════════════════════════════════════════════════ */
  var state = {
    mode: 'gross',   // 'gross' | 'net'
    annual: 50000000, // 원
    netTarget: 3000000, // 원 (역산 모드)
    family: 1,
    children: 0,
    meal: true
  };

  var STORAGE_KEY = 'salary2027.settings.v1';
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
  var fmtMan = function (n) { return Math.round(n / 10000).toLocaleString('ko-KR'); };
  /* 연봉을 '5,000만' / '1억' / '1억 2,000만' 처럼 읽기 쉽게 */
  var salaryLabel = function (annual) {
    var man = Math.round(annual / 10000);
    if (man >= 10000) {
      var eok = Math.floor(man / 10000);
      var rest = man % 10000;
      return eok + '억' + (rest ? ' ' + rest.toLocaleString('ko-KR') + '만' : '');
    }
    return man.toLocaleString('ko-KR') + '만';
  };

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        family: state.family, children: state.children, meal: state.meal
      }));
    } catch (e) { /* 저장이 막힌 환경(사생활 보호 모드 등)은 무시 */ }
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) { return; }
      var s = JSON.parse(raw);
      if (s.family >= 1 && s.family <= 11) { state.family = s.family; }
      if (s.children >= 0) { state.children = Math.min(state.family - 1, s.children); }
      if (typeof s.meal === 'boolean') { state.meal = s.meal; }
    } catch (e) { /* 무시 */ }
  }

  function currentResult() {
    if (state.mode === 'net') {
      var annual = grossFromNet(state.netTarget, state);
      var r = calc({
        annual: annual, family: state.family, children: state.children, meal: state.meal
      });
      return r;
    }
    return calc({
      annual: state.annual, family: state.family, children: state.children, meal: state.meal
    });
  }

  function render() {
    var r = currentResult();
    var prev = calc({
      annual: r.annual, family: state.family, children: state.children,
      meal: state.meal, year: 2026
    });

    // ── 결과 카드 ──────────────────────────────────────────
    if (state.mode === 'gross') {
      $('result-label').textContent = '월 실수령액';
      $('result-main').textContent = fmt(r.netMonthly);
      $('result-unit').textContent = '원';
      $('result-sub').innerHTML = '연 실수령액 <strong>' + fmt(r.netAnnual) + '</strong>원';
    } else {
      $('result-label').textContent = '이 실수령액이 되려면 (세전 연봉)';
      $('result-main').textContent = salaryLabel(r.annual);
      $('result-unit').textContent = '원';
      $('result-sub').innerHTML = '월 실수령 <strong>' + fmt(r.netMonthly) + '원</strong>' +
        ' · 세전 월급 ' + fmt(r.monthlyGross) + '원';
    }

    $('meta-gross').textContent = fmt(r.annual) + '원';
    $('meta-deduction').textContent = fmt(r.deduction) + '원';
    $('meta-rate').textContent = (r.deductionRate * 100).toFixed(1) + '%';

    var deltaEl = $('delta-2026');
    var diff = r.netMonthly - prev.netMonthly;
    if (Math.abs(diff) >= 10) {
      deltaEl.hidden = false;
      deltaEl.innerHTML = '2026년 요율이었다면 월 <b>' + fmt(prev.netMonthly) + '원</b> · ' +
        '2027년에는 <b class="' + (diff < 0 ? 'down' : 'up') + '">' + fmt(Math.abs(diff)) + '원</b> ' +
        (diff < 0 ? '줄어듭니다' : '늘어납니다');
    } else {
      deltaEl.hidden = true;
    }

    // ── 공제 내역 ──────────────────────────────────────────
    var rows = [];
    rows.push({
      k: '세전 월급',
      d: r.mealExempt
        ? '연봉 ÷ 12 · 과세 기준 ' + fmt(r.monthlyTaxable) + '원 (비과세 식대 20만원 제외)'
        : '연봉 ÷ 12',
      v: fmt(r.monthlyGross) + '원',
      cls: ''
    });
    rows.push({
      k: '국민연금', d: '기준소득월액 ' + fmt(r.pensionBase) + '원 × 5.0%',
      v: '−' + fmt(r.pension) + '원', cls: 'minus'
    });
    rows.push({
      k: '건강보험', d: '보수월액 × 3.595%',
      v: '−' + fmt(r.health) + '원', cls: 'minus'
    });
    rows.push({
      k: '장기요양보험', d: '건강보험료의 13.90%',
      v: '−' + fmt(r.ltc) + '원', cls: 'minus'
    });
    rows.push({
      k: '고용보험', d: '보수월액 × 0.9%',
      v: '−' + fmt(r.employment) + '원', cls: 'minus'
    });
    rows.push({
      k: '소득세', d: '근로소득 간이세액표' + (r.children ? ' · 자녀 ' + r.children + '명 공제' : ''),
      v: '−' + fmt(r.incomeTax) + '원', cls: 'minus'
    });
    rows.push({
      k: '지방소득세', d: '소득세의 10%',
      v: '−' + fmt(r.localTax) + '원', cls: 'minus'
    });
    rows.push({ k: '공제 합계', d: '4대보험 ' + fmt(r.socialTotal) + '원 + 세금 ' + fmt(r.taxTotal) + '원', v: '−' + fmt(r.deduction) + '원', cls: 'sum' });
    rows.push({ k: '월 실수령액', d: '세전 월급 − 공제 합계', v: fmt(r.netMonthly) + '원', cls: 'total' });

    $('breakdown').innerHTML = rows.map(function (row) {
      return '<li class="' + row.cls + '"><span class="k">' + row.k +
        (row.d ? '<small>' + row.d + '</small>' : '') + '</span>' +
        '<span class="v">' + row.v + '</span></li>';
    }).join('');

    renderCompare(r);
    lastResult = r;
  }

  var COMPARE_SALARIES = [
    30000000, 35000000, 40000000, 45000000, 50000000,
    60000000, 70000000, 80000000, 90000000, 100000000
  ];

  function renderCompare(current) {
    var html = COMPARE_SALARIES.map(function (annual) {
      var r = calc({
        annual: annual, family: state.family, children: state.children, meal: state.meal
      });
      var now = (current.annual >= annual - 2500000 && current.annual < annual + 2500000);
      return '<tr' + (now ? ' class="is-now"' : '') + '>' +
        '<td>' + salaryLabel(annual) + '원</td>' +
        '<td>' + fmt(r.netMonthly) + '원</td>' +
        '<td>' + fmt(r.deduction) + '원</td>' +
        '<td>' + (r.netRate * 100).toFixed(1) + '%</td>' +
        '</tr>';
    }).join('');
    $('compare-body').innerHTML = html;
  }

  var lastResult = null;

  function setMode(mode) {
    state.mode = mode;
    var isGross = mode === 'gross';
    $('mode-gross').classList.toggle('is-on', isGross);
    $('mode-net').classList.toggle('is-on', !isGross);
    $('mode-gross').setAttribute('aria-selected', isGross ? 'true' : 'false');
    $('mode-net').setAttribute('aria-selected', isGross ? 'false' : 'true');
    $('panel-gross').hidden = !isGross;
    $('panel-net').hidden = isGross;
    render();
  }

  function setFamily(v) {
    state.family = Math.min(11, Math.max(1, v));
    if (state.children > state.family - 1) { state.children = state.family - 1; }
    syncInputs();
    saveSettings();
    render();
  }

  function setChildren(v) {
    state.children = Math.min(state.family - 1, Math.max(0, v));
    syncInputs();
    saveSettings();
    render();
  }

  function paintSlider(el) {
    if (!el) { return; }
    var min = parseFloat(el.min), max = parseFloat(el.max), v = parseFloat(el.value);
    var p = max > min ? ((v - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--fill', Math.max(0, Math.min(100, p)) + '%');
  }

  function syncInputs() {
    $('family-value').textContent = state.family;
    $('child-value').textContent = state.children;
    $('family-minus').disabled = state.family <= 1;
    $('family-plus').disabled = state.family >= 11;
    $('child-minus').disabled = state.children <= 0;
    $('child-plus').disabled = state.children >= state.family - 1;
    $('meal-toggle').checked = state.meal;
    $('annual-input').value = Math.round(state.annual / 10000);
    $('annual-slider').value = Math.min(20000, Math.max(1000, Math.round(state.annual / 10000)));
    $('net-input').value = Math.round(state.netTarget / 10000);
    $('net-slider').value = Math.min(1200, Math.max(150, Math.round(state.netTarget / 10000)));
    paintSlider($('annual-slider'));
    paintSlider($('net-slider'));
  }

  function onAnnualInput(valueMan) {
    if (!isFinite(valueMan) || valueMan < 1000) { return; }  // 입력 중에는 기다립니다
    var v = Math.min(30000, Math.round(valueMan));
    state.annual = v * 10000;
    $('annual-slider').value = Math.min(20000, v);
    render();
  }

  function onNetInput(valueMan) {
    if (!isFinite(valueMan) || valueMan < 100) { return; }
    var v = Math.min(2000, Math.round(valueMan));
    state.netTarget = v * 10000;
    $('net-slider').value = Math.min(1200, Math.max(150, v));
    render();
  }

  /* 결과 한 줄 복사 */
  function copySummary() {
    var r = lastResult;
    if (!r) { return; }
    var text = '2027년 연봉 ' + salaryLabel(r.annual) + '원 → 월 실수령 ' + fmt(r.netMonthly) + '원' +
      ' (4대보험 ' + fmt(r.socialTotal) + '원 · 세금 ' + fmt(r.taxTotal) + '원, 가족 ' + r.family + '명' +
      (r.children ? '·자녀 ' + r.children + '명' : '') + ')';

    var btn = $('copy-btn');
    var done = function () {
      btn.classList.add('is-done');
      btn.innerHTML = '<span class="copy-ico" aria-hidden="true">✓</span> 복사했어요';
      setTimeout(function () {
        btn.classList.remove('is-done');
        btn.innerHTML = '<span class="copy-ico" aria-hidden="true">⧉</span> 결과 한 줄 복사';
      }, 1600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* 복사 실패는 조용히 무시 */ }
    document.body.removeChild(ta);
  }

  /* ════════════════════════════════════════════════════════════
     5. 앱인토스 인앱광고(배너) — 선택 사항
     ────────────────────────────────────────────────────────────
     WebView 미니앱으로 올릴 때만 사용합니다. 그냥 웹으로 배포하면
     아래 함수는 아무 일도 하지 않습니다(에러 없음).

     1) 패키지: @apps-in-toss/web-framework 의 Ads 사용
          import { Ads } from "@apps-in-toss/web-framework";
     2) 초기화: Ads.initializeBanner({ callbacks: { onInitialized, onInitializationFailed } })
     3) 부착  : Ads.attachBanner(adGroupId, target, { theme:'auto', tone:'blackAndWhite',
                                                 variant:'expanded', callbacks:{ onNoFill, ... } })
        · adGroupId는 앱인토스 콘솔 > 인앱 광고 > 광고 그룹에서 발급
        · 개발 중에는 테스트 ID  "ait-ad-test-banner-id"
        · 토스 앱 5.241.0 이상에서만 동작 (Ads.attachBanner.isSupported()로 확인)
        · 컨테이너 width 100%, 콘텐츠 폭 240px 미만이면 노출되지 않음
     4) 광고가 없으면(onNoFill/onAdFailedToRender) 슬롯을 hidden 처리해
        빈 공간을 남기지 않습니다.

     아래는 SDK가 전역으로 주입된 경우에만 동작하도록 감싼 예시입니다.
     ════════════════════════════════════════════════════════════ */
  var AD_GROUP_ID = ''; // 콘솔에서 발급받은 광고 그룹 ID (예: 'ait-ad-test-banner-id')

  function initTossAds() {
    var ads = (typeof window !== 'undefined') && window.Ads;
    if (!AD_GROUP_ID || !ads || !ads.initializeBanner) { return; }
    if (ads.initializeBanner.isSupported && !ads.initializeBanner.isSupported()) { return; }

    var slots = ['ad-slot-top', 'ad-slot-mid'];
    ads.initializeBanner({
      callbacks: {
        onInitialized: function () {
          slots.forEach(function (id) {
            var el = $(id);
            if (!el || !ads.attachBanner) { return; }
            el.hidden = false;
            ads.attachBanner(AD_GROUP_ID, el, {
              theme: 'auto',
              tone: 'blackAndWhite',
              variant: 'expanded',
              callbacks: {
                onNoFill: function () { el.hidden = true; },
                onAdFailedToRender: function () { el.hidden = true; }
              }
            });
          });
        },
        onInitializationFailed: function () { /* 광고 없이 정상 동작 */ }
      }
    });
  }

  /* ════════════════════════════════════════════════════════════
     6. 부트스트랩
     ════════════════════════════════════════════════════════════ */
  function boot() {
    loadSettings();
    syncInputs();

    $('mode-gross').addEventListener('click', function () { setMode('gross'); });
    $('mode-net').addEventListener('click', function () { setMode('net'); });

    $('annual-input').addEventListener('input', function (e) { onAnnualInput(parseFloat(e.target.value)); });
    $('annual-input').addEventListener('change', function () { syncInputs(); });
    $('annual-slider').addEventListener('input', function (e) {
      state.annual = parseFloat(e.target.value) * 10000;
      $('annual-input').value = e.target.value;
      paintSlider(e.target);
      render();
    });
    $('net-input').addEventListener('input', function (e) { onNetInput(parseFloat(e.target.value)); });
    $('net-input').addEventListener('change', function () { syncInputs(); });
    $('net-slider').addEventListener('input', function (e) {
      state.netTarget = parseFloat(e.target.value) * 10000;
      $('net-input').value = e.target.value;
      paintSlider(e.target);
      render();
    });

    $('annual-chips').addEventListener('click', function (e) {
      var btn = e.target.closest('.chip');
      if (!btn) { return; }
      state.annual = parseInt(btn.getAttribute('data-annual'), 10) * 10000;
      syncInputs();
      render();
    });

    $('family-minus').addEventListener('click', function () { setFamily(state.family - 1); });
    $('family-plus').addEventListener('click', function () { setFamily(state.family + 1); });
    $('child-minus').addEventListener('click', function () { setChildren(state.children - 1); });
    $('child-plus').addEventListener('click', function () { setChildren(state.children + 1); });
    $('meal-toggle').addEventListener('change', function (e) {
      state.meal = e.target.checked;
      saveSettings();
      render();
    });

    $('copy-btn').addEventListener('click', copySummary);

    render();
    initTossAds();
  }

  return {
    RATES: RATES,
    MEAL_EXEMPT: MEAL_EXEMPT,
    TABLE_10000: TABLE_10000,
    calc: calc,
    grossFromNet: grossFromNet,
    incomeTaxOf: incomeTaxOf,
    rowIndex: rowIndex,
    taxTable: taxTable,
    childDeduction: childDeduction,
    boot: boot
  };
});
