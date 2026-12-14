# 죽기 아니면 퇴근하기 — MVP

기획안: [CLAUDE.md](CLAUDE.md)

## 실행

```powershell
cd client
npm install
npm run dev
```

* 브라우저에서 `http://localhost:5173` (모바일은 같은 Wi-Fi에서 PC IP:5173)
* 디버그 패널: `?debug=1` (전략 실시간 전환, 스트레스 조작, 층 워프, 미니게임 단독 실행)
* 히트박스 표시: `?debug=1&hitbox`
* PC 조작: ←/→ (또는 A/D) + 스페이스(↑). 스페이스를 짧게 떼면 낮은 점프.

## 서버 (Cloudflare Workers + D1)

Node 18 이상 필요 (wrangler).

```powershell
cd server
npm install
npx wrangler d1 create toegeun        # 출력된 database_id 를 wrangler.toml 에 기입
npm run db:migrate:local
npm run dev                           # http://127.0.0.1:8787 — client dev 서버가 /api 를 프록시
```

배포: `npm run db:migrate:remote` → `npm run deploy`, 클라이언트는 `VITE_API_BASE=https://<worker>/api npm run build` 후 `client/dist` 를 Cloudflare Pages 에 업로드.
서버가 없거나 실패해도 게임은 로컬 저장으로 동작하고, 전송은 큐에 쌓였다가 재전송된다.

## 구조 요약

| 위치 | 내용 |
|---|---|
| `client/src/config/balance.ts` | 모든 수치 (TEMP_ 값 포함) |
| `client/src/config/strategies.ts` | 미결 사항 전략 선택 (한 줄 교체) |
| `client/src/config/features.ts` | `FEATURE_LEADERBOARD` 등 플래그 |
| `client/src/data/*.json` | 구역·빌런·아이템·장애물·업적·보상·고정 스테이지(20층)·엔딩 |
| `client/src/strategies/` | Respawn / FloorProvider / VillainSpawn / FailPenalty |
| `client/src/minigames/` | 미니게임 모듈 + `MinigameRegistry` |
| `client/src/ui/sprites.ts` | 임시 픽셀 스프라이트 (같은 key 로 PNG 로드 시 교체) |

## 임시값 (TEMP_, 기획 확정 필요)

* 추락: `restart`(게임오버) / 층 생성: `fixed`(20층 = 1~2구역) / 빌런 등장: `fixed`(3·6·9·12·15·18층)
* 실패 페널티: 스트레스 +20 후 통과 / 각성 효과: 무적+파괴 둘 다
* `TEMP_AWAKEN_SEC=6`, `TEMP_EXHAUST_SEC=4`, `TEMP_STRESS_AFTER_AWAKEN=0`, `TEMP_PROMOTION_FLOOR=10`
* 서버 `TEMP_MIN_MS_PER_FLOOR=800` (비정상 클리어 시간 거부 기준)
* 최종 보스: `BossScene` 빈 슬롯 + `data/endings.json` 임시 엔딩
