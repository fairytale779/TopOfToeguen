/** 기능 플래그 */

/** 글로벌 랭킹 공개 (2026-12-15 결정, 최고 점수 기준). 서버 wrangler.toml 의 FEATURE_LEADERBOARD 와 같이 켜고 끈다 */
export const FEATURE_LEADERBOARD = true;

/** 서버 기록 동기화 사용 여부 (API 실패 시에도 로컬 저장으로 자연스럽게 대체됨) */
export const FEATURE_SERVER_SYNC = true;

/** API 주소. 배포 시 VITE_API_BASE 로 Workers 주소 지정 (예: https://toegeun-api.xxx.workers.dev/api) */
export const API_BASE: string = (import.meta.env.VITE_API_BASE as string | undefined) ?? '/api';

export const IS_DEBUG = new URLSearchParams(location.search).get('debug') === '1';
