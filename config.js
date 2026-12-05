/* ------------------------------------------------------------------
   제출 설정 — 여기 한 줄만 바꾸면 제출처가 바뀝니다.
   Apps Script 웹앱을 배포한 뒤 /exec 주소를 ENDPOINT 에 넣으세요.
   비워 두면 제출 버튼이 '파일로 내려받기'로 동작합니다.
------------------------------------------------------------------ */
export const CONFIG = {
  ENDPOINT: "https://script.google.com/macros/s/AKfycbwXnJH1voKB_7G8nPo70sOfXRWsrC4P1dx7qbwdIsxNC7Fqo7z9IzdcLkaTb2z7pdW3_A/exec",                       // 예: "https://script.google.com/macros/s/AKfy.../exec"
  SECRET:   "ax-ed4cf6ac853afdfc",         // Apps Script 쪽과 같은 값으로 맞출 것
  COURSE:   "AX 디지털시스템",
  TERM:     "2026-2",
  LMS_URL:  "",                            // 강의 슬라이드를 올린 LMS 주소 (비워 두면 링크 없이 안내만)
  FINAL_DEADLINE: "",                     // 최종 프로젝트 마감 (표시용). Apps Script 의 FINAL_DEADLINE 과 같게. 예: "2027-12-15T23:59:00+09:00"
};
