/** 닉네임 규칙 (서버 server/src/index.ts 에도 같은 규칙) */
export const NICK_MIN = 2;
export const NICK_MAX = 10;

// 최소 금칙어 목록 — 필요 시 확장
const BANNED = ['씨발', '시발', 'ㅅㅂ', '병신', 'ㅂㅅ', '개새', '좆', '존나', '애미', '느금', 'fuck', 'shit', 'admin', '운영자', '관리자'];

export function validateNickname(raw: string): { ok: true; value: string } | { ok: false; reason: string } {
  const value = raw.trim().replace(/\s+/g, ' ');
  const len = [...value].length;
  if (len < NICK_MIN || len > NICK_MAX) return { ok: false, reason: `닉네임은 ${NICK_MIN}~${NICK_MAX}자로 입력해 주세요` };
  if (/[<>"'`\\]/.test(value)) return { ok: false, reason: '사용할 수 없는 문자가 있어요' };
  const lower = value.toLowerCase().replace(/\s/g, '');
  if (BANNED.some((b) => lower.includes(b))) return { ok: false, reason: '사용할 수 없는 단어가 포함돼 있어요' };
  return { ok: true, value };
}
