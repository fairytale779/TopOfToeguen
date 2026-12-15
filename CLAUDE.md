# 죽기 아니면 퇴근하기
> 오늘도 무사히 살아서 퇴근할 수 있을까?

Claude Code 개발용 기획안 v0.1 (2026-12-14)
원본: 게임 기획서 《퇴근은 정상에서》 → 제목 변경 + 웹앱 배포 + 무료 서버 기록 저장 반영

---

## 0. Claude Code 작업 원칙 (먼저 읽을 것)

* 목표는 **실제로 플레이 가능한 MVP**.
* **미결 사항(§11)은 절대 임의 확정하지 않는다.**
  * 코드에는 `config` 값 + 전략(Strategy) 인터페이스로만 둔다.
  * MVP 동작을 위해 필요한 값은 `TEMP_` 접두사 + `// TBD: 기획 확정 필요` 주석으로 표시한다.
* 빌런·미니게임·장애물·아이템·층 배경은 **데이터(JSON/TS 레지스트리) 추가만으로 확장** 가능해야 한다.
* 조작감·점프 물리를 최우선으로 다듬는다.
* 수치(스트레스 증감 등)는 전부 `src/config/balance.ts` 한 곳에서 관리한다.
* 작업 단위마다 `npm run dev`로 확인 가능한 상태를 유지한다.

---

## 1. 게임 개요

* 게임명: 죽기 아니면 퇴근하기
* 부제: 오늘도 무사히 살아서 퇴근할 수 있을까?
* 장르: 2D 수직 상승 플랫폼 점프 액션
* 플랫폼: **웹앱(PWA)** — 모바일 브라우저 우선, 세로 화면
* 그래픽: 귀엽고 단순한 16비트 픽셀 아트
* 배경: 높은 오피스 빌딩
* 목표: 장애물과 직장인 빌런을 넘어 최상층 대표실 도달
* 콘셉트: 직장인 스트레스·퇴사 욕구를 풍자한 오피스 블랙코미디

---

## 2. 기술 스택 (권장)

| 구분 | 선택 | 이유 |
|---|---|---|
| 게임 엔진 | Phaser 3 (Arcade Physics) | 플랫폼 점프 물리·씬 관리 기본 제공 |
| 언어/빌드 | TypeScript + Vite | 모듈 구조·빠른 개발 서버 |
| 웹앱 | PWA (manifest + service worker) | 홈 화면 추가, 세로 고정, 오프라인 플레이 |
| 프론트 호스팅 | Cloudflare Pages (무료) | 정적 파일 무료 |
| API 서버 | Cloudflare Workers (무료) | 하루 10만 요청까지 무료 |
| DB | Cloudflare D1 (무료, SQLite) | DB당 500MB, 비활성 일시정지 없음 |

* 대안: Supabase 무료
  * 7일간 DB 활동이 없으면 프로젝트가 일시정지됨 → 개인 프로젝트엔 리스크.
* 픽셀 렌더링 설정
  * `pixelArt: true`, `roundPixels: true`
  * 내부 해상도 고정(예: 180×320) 후 정수 배율 확대.

---

## 3. 화면 구성 (Scene)

* `BootScene`: 에셋 로드, 로컬 데이터 불러오기.
* `TitleScene`: 타이틀·부제, 시작 버튼, 기록 보기.
* `NicknameScene`: 최초 1회 닉네임 입력.
* `GameScene`: 플랫폼 상승 메인 플레이.
* `HUD`(GameScene 위 오버레이): 층수, 스트레스 게이지, 시간, 일시정지.
* `VillainEncounterScene`: 빌런 등장 연출 → 미니게임 호출.
* `MinigameScene`(호스트): 미니게임 모듈을 꽂아 실행.
* `ResultScene`: 결과·기록 갱신·공유 카드.
* `RecordsScene`: 내 기록, 업적·칭호.

---

## 4. 조작 방식 (한 손 세로 플레이)

* 원칙
  * 한 손 엄지로 이동 + 점프 모두 가능.
  * 좌우 버튼 + 점프 버튼을 따로 누르는 두 손 방식 지양.
* MVP 구현: **드래그 이동 + 손 떼면 점프** 방식을 기본 탑재
  * 화면 아무 곳 터치 후 좌우 드래그 → 좌우 이동.
  * 손을 떼면 점프.
* 조작 방식은 `InputScheme` 인터페이스로 분리
  * 후보 A: 드래그 이동 + 릴리즈 점프 (기본)
  * 후보 B: 탭한 위치 방향으로 점프 (좌/우 절반 영역)
  * 후보 C: 기울기(자이로) 이동 + 탭 점프
  * 설정 화면에서 교체 가능하게 → 플레이 테스트로 최종 결정.
* PC 디버그용: 방향키 + 스페이스.
* 점프 손맛 필수 요소
  * 코요테 타임(발판에서 떨어진 직후 잠깐 점프 허용)
  * 점프 버퍼(착지 직전 입력 기억)
  * 가변 점프(짧게/길게)

---

## 5. 스트레스 시스템

* 0~100 수치, 높을수록 조작 불이익.
* 단계별 효과는 `StressSystem`이 `PlayerController`에 수정치(modifier)로 전달.

| 스트레스 | 상태 | 효과 |
|---|---|---|
| 0~29 | 평온 | 정상 |
| 30~59 | 짜증 | 이동 속도 소폭 감소 |
| 60~79 | 분노 | 이동 속도 감소, 점프 반응 둔화(입력 지연) |
| 80~99 | 폭발 직전 | 화면 흔들림, 조작 불안정(입력 노이즈) |
| 100 | 퇴사 선언 | 각성 모드 발동 |

* 증가 요인 (초기 기획값, `balance.ts`)
  * 상사의 잔소리 +10
  * 업무 떠넘기기 +15
  * 장애물 충돌 +5
  * 미니게임 실패 +20
  * 추락 +10
* 감소 아이템
  * 커피 -15
  * 월급 봉투 -20
  * 휴게실 -30
  * 사직서: 즉시 0으로 초기화
* 퇴사 선언(각성)
  * 외형·표정 변경
  * 일정 시간 무적 또는 장애물 파괴 (둘 중 무엇인지 미결 → 옵션으로 둘 다 구현)
  * 이동 속도 증가
  * 종료 후 탈진: 이동 속도 크게 감소
  * 각성·탈진 지속 시간: **미결** → `TEMP_AWAKEN_SEC`, `TEMP_EXHAUST_SEC`
* 설계 의도: 스트레스는 페널티가 아닌 **전략 자원**.
  * 일부러 100을 채워 각성으로 구간을 돌파하는 플레이가 가능해야 함.
* 시간에 따라 조금씩 쌓임 (2026-12-15 결정). 속도는 미결 → `STRESS.TEMP_PASSIVE_PER_SEC` (현재 초당 0.5).

---

## 6. 빌런 & 미니게임

### 6-1. 미니게임 모듈 규격

* 모든 미니게임은 아래 인터페이스를 구현한다.

```ts
interface MinigameModule {
  id: string;                 // 'tap-spam'
  title: string;              // '연타로 잔소리 끊기'
  difficulty: number;         // 층/구역에 따라 주입
  start(ctx: MinigameContext): void;
  onComplete: (r: MinigameResult) => void;
}
interface MinigameResult {
  success: boolean;
  score: number;              // 0~100
  timeMs: number;
}
```

* `MinigameRegistry`에 등록만 하면 빌런 데이터에서 id로 호출.
* 미니게임은 10~20초 내외, 세로 화면 한 손 조작.
* 난이도 단계는 **상사별** (2026-12-14 결정): 한 판에서 같은 상사를 만날 때마다 Lv.1 → 2 → 3. 층수와 무관. 단계별 수치는 `balance.ts` MINIGAME.
* 빌런은 골고루 등장(덜 나온 상사 우선, 연속 등장 없음). 말 바꾸는 과장은 한 판 1번(`maxPerRun`).

### 6-2. 빌런 데이터

| 빌런 | 미니게임 | 내용 | MVP |
|---|---|---|---|
| 꼰대 상사 | 화면 연타 | 제한 시간 내 목표 횟수 연타 | ✅ |
| 숫자 집착 부장 | 사칙연산 | 제한 시간 내 정답 선택 | ✅ |
| 업무 떠넘기기 대리 | 문서 분류 | 문서를 좌/우로 스와이프해 분류 | ✅ |
| 트집쟁이 팀장 | 그림 따라 그리기 | 픽셀 그림 재현, 위치·색 정확도 판정 | ✅ (2026-12-14 앞당김) |
| 말 바꾸는 과장 (임시 이름) | 지시 순서 기억 | 보여준 지시 순서대로 누르기 (추가 후보 '기억력') | ✅ (2026-12-14, 이름·대사 TBD) |

* 추가 후보(2차 이후): 기억력, 반응속도, 지시사항 판별, 회의 탈출.
* 보상 종류: 경험치, 스트레스 감소/충전, 아이템, 업적·칭호, 다음 구역 진입.
  * 보상 테이블은 데이터로 분리.
* **실패 페널티: 미결** → `FailPenaltyStrategy` 인터페이스만 두고 MVP는 "스트레스 +20 후 통과"를 `TEMP_` 로 표시.

---

## 7. 맵 · 장애물 · 아이템

### 7-1. 구역

1. 신입사원 구역
2. 일반 사무실 구역
3. 팀장실 · 회의실 구역
4. 임원실 구역
5. 대표실 · 최종 보스 구역

* 구역 = 배경 팔레트 + 장애물 풀 + 빌런 풀 + 난이도 계수 (데이터).
* MVP: 1~5구역(50층) 전부 플레이 가능 (2026-12-14 20층 → 30층, 2026-12-15 → 50층). 구역당 10층.

### 7-2. 층 생성

* `FloorProvider` 인터페이스로 분리 (스테이지형/무한형 **미결**).
  * `FixedStageProvider`: 정해진 층수, 수제 레이아웃(JSON)
  * `InfiniteProvider`: 규칙 기반 절차 생성
  * MVP는 하나를 `TEMP_` 로 연결하고 교체 가능하게.

### 7-3. 장애물 (Obstacle 레지스트리)

* 떨어지는 서류 더미
* 고장 난 복사기 (종이 발사)
* 굴러다니는 사무용 의자
* 쌓여 있는 택배 상자
* 갑자기 열리는 회의실 문
* 업무를 던지는 NPC
* MVP: 서류 더미, 사무용 의자, 택배 상자 3종.

### 7-4. 아이템 (Item 레지스트리)

* 커피: 스트레스 -15
* 월급 봉투: 스트레스 -20
* 휴게실(구역 오브젝트): 스트레스 -30
* 사직서: 스트레스 초기화
* 사원증: 특수 구역 진입 (2차)
* 연차 신청서: 일시 무적 또는 휴식 (2차)

---

## 8. 기록 저장 & 서버 (로그인 없음)

### 8-1. 플레이어 식별

* 로그인 없음.
* 최초 실행 시
  * 닉네임 입력
  * 기기에서 `playerId`(UUID) 생성 → localStorage 저장
  * 서버에 `playerId + 닉네임` 등록
* 이후 모든 기록은 `playerId`로 저장.
* 주의: 브라우저 데이터 삭제·기기 변경 시 연결 끊김
  * 대안 후보: "이어하기 코드" (짧은 복구 코드 발급) → **미결**, 2차 검토.

### 8-2. 저장 전략

* 로컬 우선(오프라인에서도 플레이·저장).
* 결과 화면에서 서버 전송, 실패 시 큐에 쌓았다가 재전송.

### 8-3. 저장 항목

* 최고 도달 층수
* 최단 클리어 시간
* 미니게임 성공 횟수
* 업적 · 칭호
* 플레이 횟수, 최근 플레이 일시

### 8-4. D1 테이블 (초안)

```sql
CREATE TABLE players (
  id TEXT PRIMARY KEY,          -- UUID
  nickname TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL REFERENCES players(id),
  max_floor INTEGER NOT NULL,
  clear_time_ms INTEGER,        -- 미클리어 시 NULL
  minigame_wins INTEGER NOT NULL,
  falls INTEGER NOT NULL,
  played_at INTEGER NOT NULL
);
CREATE TABLE achievements (
  player_id TEXT NOT NULL REFERENCES players(id),
  achievement_id TEXT NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, achievement_id)
);
```

### 8-5. API (Workers)

* `POST /api/players` — 닉네임 등록
* `PATCH /api/players/:id` — 닉네임 변경
* `POST /api/runs` — 한 판 결과 저장
* `GET /api/players/:id/summary` — 내 최고 기록·업적
* `POST /api/achievements` — 업적 해금 동기화
* `GET /api/leaderboard?playerId=` — 상위 50명 + 내 순위
  * **공개로 결정 (2026-12-15)**: 플레이어별 가장 좋은 판 기준 — **최고 도달 층 높은 순 → 같은 층이면 시간 짧은 순** (시간 = 클리어 시간, 미클리어면 그 판 플레이 시간). 타이틀의 '랭킹' 화면(`LeaderboardScene`). `FEATURE_LEADERBOARD=true` (클라 features.ts + 서버 wrangler.toml).
  * 점수는 랭킹에 쓰지 않지만 서버가 판마다 다시 계산해 `runs.score`에 저장 (클라 값 무시). 서버 공식은 `TEMP_SCORE`와 맞춰 둘 것.

### 8-6. 최소 보안·악용 방지

* 닉네임 길이 제한(2~10자), 금칙어 필터.
* IP·playerId 기준 요청 빈도 제한.
* 서버에서 값 범위 검증 (예: 비정상적으로 짧은 클리어 시간 거부).
* 무료 한도 초과 시 API 오류 → 클라이언트는 로컬 저장으로 자연스럽게 대체.

---

## 9. 업적 · 칭호

| 칭호 | 조건 |
|---|---|
| 커피 수혈 | 커피 10회 획득 |
| 인내심의 한계 | 스트레스 100 도달 |
| 승진 성공 | 특정 층 도달 (층수 TBD) |
| 칼퇴 성공 | 추락 없이 클리어 |
| 퇴사 전문가 | 빌런 20회 격파 |
| 최종 승리 | 대표실 도달 |

* 업적은 이벤트 기반(`EventBus`) 조건 체크로 구현 → 추가 시 데이터만 추가.

---

## 10. 결과 & 공유 카드

* 결과 화면: 점수, 도달 층, 시간, 미니게임 성공 수, 최대 스트레스, 획득 칭호.
* 점수: 클리어 못 하고 중간에 쓰러져도 매겨짐 (2026-12-15). 최고 점수는 기록 화면·공유 카드에도 표시. 공식·배점은 미결 → `TEMP_SCORE` (`systems/Score.ts`).
* 공유 카드
  * 캔버스로 픽셀 스타일 이미지 생성.
  * 문구 예: "OO님은 오늘 23층에서 쓰러졌습니다… 내일 또 출근"
  * Web Share API 지원 시 공유, 아니면 이미지 저장.

---

## 11. 미결 사항 (임의 확정 금지)

| 항목 | 코드 처리 방식 |
|---|---|
| 추락 시 처음부터 vs 체크포인트 | `RespawnStrategy` 인터페이스 |
| 스테이지형 vs 무한 상승형 | `FloorProvider` 인터페이스. **맵은 판마다 랜덤 생성으로 결정(2026-12-14)** → `random-stage`(현재 50층, `TEMP_STAGE_FLOORS`) / `infinite` 중 택일은 미결 |
| ~~빌런 등장 층 고정 vs 랜덤~~ | **랜덤으로 결정(2026-12-14)** — 직전과 같은 빌런 연속 등장 없음. 확률·간격은 `VILLAIN.TEMP_*` |
| 미니게임 실패 페널티 | `FailPenaltyStrategy` 인터페이스 |
| 빌런 대화 강제 여부 (그 층에 오면 무조건 vs 닿을 때만·회피 가능) | `villainEncounter` 전략 (`floor-enter` / `contact`) |
| 한 판 적정 플레이 시간 | 측정 로그만 수집(평균 플레이 시간) |
| 각성·탈진 지속 시간 | `TEMP_AWAKEN_SEC`, `TEMP_EXHAUST_SEC` |
| 최종 보스·엔딩 구성 | `BossScene` 빈 슬롯 + 엔딩 데이터 자리 |
| ~~글로벌 랭킹 공개 여부~~ | **공개로 결정(2026-12-15)**, 최고 층 → 같은 층이면 빠른 시간 순. `FEATURE_LEADERBOARD` 플래그로 끌 수 있음 |
| 점수 공식·배점 | `TEMP_SCORE` (층×100 + 미니게임 성공×50 + 클리어 2000 + 빠른 클리어 보너스) |
| 스트레스 자연 증가 속도 | `STRESS.TEMP_PASSIVE_PER_SEC` |
| 기기 변경 시 기록 이어하기 | 2차 검토 |

* 각 전략은 `src/config/strategies.ts`에서 한 줄로 교체.
* 개발 중 테스트를 위해 디버그 패널(`?debug=1`)에서 전략 실시간 전환 가능하게.

---

## 12. 폴더 구조 (권장)

```
/
├─ client/
│  ├─ src/
│  │  ├─ main.ts
│  │  ├─ config/        balance.ts, strategies.ts, features.ts
│  │  ├─ scenes/        Boot, Title, Nickname, Game, Minigame, Result, Records
│  │  ├─ systems/       StressSystem, InputScheme, EventBus, SaveSystem, ApiClient
│  │  ├─ entities/      Player, Obstacle, Item, Villain
│  │  ├─ minigames/     tap-spam/, math/, doc-sort/, (draw/)
│  │  ├─ strategies/    respawn/, floor/, villain-spawn/, fail-penalty/
│  │  └─ data/          zones.json, villains.json, items.json, achievements.json
│  ├─ public/           manifest.webmanifest, icons/, sprites/
│  └─ vite.config.ts
└─ server/
   ├─ src/index.ts      Workers API
   ├─ migrations/       0001_init.sql
   └─ wrangler.toml
```

---

## 13. 개발 단계 (마일스톤)

* **M1. 뼈대**
  * Vite + Phaser + TS 세팅, 세로 고정, 픽셀 스케일링.
  * 플레이어 이동·점프, 발판, 카메라 상승.
  * 드래그 조작 + PC 키보드.
* **M2. 스트레스**
  * HUD 게이지, 단계별 이동/점프 수정치, 화면 흔들림.
  * 장애물 3종, 아이템(커피·월급 봉투·사직서).
  * 각성 → 탈진 흐름.
* **M3. 빌런 & 미니게임**
  * 미니게임 호스트 + 레지스트리.
  * 연타 / 사칙연산 / 문서 분류 3종.
  * 빌런 등장 연출, 보상·실패 처리(전략 패턴).
* **M4. 기록**
  * 닉네임, 로컬 저장, 결과 화면, 업적.
  * Workers + D1 API, 전송 큐.
* **M5. 웹앱 배포**
  * PWA(manifest·아이콘·오프라인 캐시).
  * Cloudflare Pages + Workers 배포.
  * 공유 카드.

---

### 배포 현황 (2026-12-15)

* 게임: https://toegeun-game-c0r.pages.dev (Cloudflare Pages 프로젝트 `toegeun-game`)
* API: https://toegeun-api.toegeun-game.workers.dev (Workers `toegeun-api` + D1 `toegeun`)
* 다시 배포
  * 서버: `cd server; npx wrangler deploy` (DB 바뀌면 먼저 `npm run db:migrate:remote`)
  * 게임: `cd client; $env:VITE_API_BASE='https://toegeun-api.toegeun-game.workers.dev/api'; npx vite build --outDir dist-pages` → `cd ../server; npx wrangler pages deploy ../client/dist-pages --project-name toegeun-game --branch main`

## 14. 아트 가이드 (픽셀)

* 캐릭터 16×16 또는 16×24 스프라이트, 4방향 불필요(좌우 반전).
* 팔레트: 사무실 회색·네이비 + 모니터 블루 + 경고 레드 + 커피 브라운.
* 구역별 배경색으로 진행감 표현 (신입=밝은 회색 → 대표실=금색/짙은 적갈).
* 스트레스 단계별 캐릭터 표정 4종 + 각성 1종 + 탈진 1종.
* MVP는 단색 도형/임시 스프라이트로 시작 → 아트 교체 쉬운 구조(스프라이트 키 매핑).
* 글꼴: 갈무리11 픽셀 폰트(OFL, `public/fonts`). UI 색·버튼·패널은 `src/ui/ui.ts`의 디자인 토큰(`COLORS`, `INK`, `button`, `panel`)으로 통일 (2026-12-14).
