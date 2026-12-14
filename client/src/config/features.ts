/** 기능 플래그 */

// TBD: 기획 확정 필요 — 글로벌 랭킹 공개 여부 (2차, 기본 OFF)
export const FEATURE_LEADERBOARD = false;

/** 서버 기록 동기화 사용 여부 (API 실패 시에도 로컬 저장으로 자연스럽게 대체됨) */
export const FEATURE_SERVER_SYNC = true;

/** API 주소. 배포 시 VITE_API_BASE 로 Workers 주소 지정 (예: https://toegeun-api.xxx.workers.dev/api) */
export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api';

export const IS_DEBUG = new URLSearchParams(location.search).get('debug') === '1';
