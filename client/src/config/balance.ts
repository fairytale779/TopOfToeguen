/**
 * 모든 밸런스 수치는 이 파일 한 곳에서 관리한다. (기획안 §0)
 * TEMP_ 접두사 = MVP 동작을 위해 임시로 넣은 값. 기획 확정 전까지 바꿔가며 테스트.
 */

export type StressStageId = 'calm' | 'annoyed' | 'angry' | 'critical';

export interface StressStage {
  id: StressStageId;
  label: string;
  min: number;
  max: number;
  /** 이동 속도 배율 */
  speedMul: number;
  /** 입력 지연(ms) — 점프 반응 둔화 */
  inputDelayMs: number;
  /** 입력 노이즈 세기(0~1) — 조작 불안정 */
  noise: number;
  /** 화면 흔들림 세기(0이면 없음) */
  shake: number;
  color: number;
}

export const BALANCE = {
  /** 내부 고정 해상도 (정수 배율로 확대) */
  VIEW: { W: 180, H: 320 },

  /** 점프 물리 — 조작감 최우선 튜닝 대상 */
  PHYSICS: {
    GRAVITY: 950,
    MOVE_SPEED: 92,
    ACCEL_GROUND: 1200,
    DECEL_GROUND: 1500,
    ACCEL_AIR: 800,
    /** 공중에서 입력이 없을 때 감속 — 낮을수록 점프 방향 관성이 유지됨 (260 → 60) */
    DECEL_AIR: 60,
    /** 떨어질 때 중력 배율 — 둥실거림 없이 '툭' 떨어지는 손맛 */
    FALL_GRAVITY_MULT: 1.6,
    /** 점프 꼭대기 근처(|속도| < 이 값)에서는 중력을 줄여 잠깐 머무름 */
    APEX_SPEED: 45,
    APEX_GRAVITY_MULT: 0.55,
    /** 풀 점프 초속 → 최고 높이 약 v²/2g ≈ 70px */
    JUMP_VELOCITY: 365,
    /** 짧은 점프(빠른 탭) 배율 */
    SHORT_JUMP_MULT: 0.8,
    /** 키보드: 상승 중 점프키를 떼면 속도에 곱함 (가변 점프) */
    JUMP_CUT_MULT: 0.45,
    MAX_FALL_SPEED: 430,
    /** 코요테 타임 */
    COYOTE_MS: 90,
    /** 점프 버퍼 */
    JUMP_BUFFER_MS: 130,
    /** 드래그 조작: 이 시간 안에 거의 움직이지 않고 떼면 짧은 점프 */
    SHORT_TAP_MS: 140,
  },

  INPUT: {
    /** 드래그 몇 px(내부 해상도 기준)에서 최고 속도 */
    DRAG_FULL_PX: 18,
    DRAG_DEADZONE_PX: 2,
    /** 기울기(자이로) 몇 도에서 최고 속도 */
    TILT_FULL_DEG: 20,
    /** HUD 상단 영역은 게임 조작에서 제외 */
    HUD_SAFE_TOP: 26,
  },

  WORLD: {
    /** 한 층의 높이(px) */
    FLOOR_H: 120,
    /** 층 안의 발판 줄 간격 */
    ROW_GAP: 40,
    ROWS_PER_FLOOR: 3,
    WALL: 6,
    PLATFORM_H: 6,
    /** 이 층마다 전체 폭 로비(체크포인트·휴게실 위치) */
    CHECKPOINT_EVERY: 5,
    // TBD: 기획 확정 필요 — 랜덤 스테이지형의 총 층수 (2026-12-15 30 → 50층, 구역 1~5 전부)
    TEMP_STAGE_FLOORS: 50,
    /** 랜덤 생성: 아랫줄 → 윗줄 발판 사이 허용 가로 간격 (도움닫기 점프로 약 48px 도달) */
    GEN_MAX_UP_GAP: 30,
    /** 랜덤 생성: 같은 줄 발판 사이 허용 가로 간격 (착지까지 약 54px) */
    GEN_MAX_SIDE_GAP: 40,
    /** 카메라: 플레이어를 화면 위에서 이 비율 지점에 둠 */
    CAMERA_LEAD: 0.58,
    /** 화면 아래로 이만큼 벗어나면 추락 */
    FALL_MARGIN: 20,
    /** 카메라 아래로 몇 층까지 유지할지 */
    KEEP_BELOW_FLOORS: 3,
    KEEP_ABOVE_FLOORS: 2,
  },

  STRESS: {
    MAX: 100,
    /** 상사의 잔소리 */
    NAG: 10,
    /** 업무 떠넘기기 */
    DUMP: 15,
    OBSTACLE_HIT: 5,
    MINIGAME_FAIL: 20,
    FALL: 10,
    // TBD: 기획 확정 필요 — 플레이 중 시간에 따라 조금씩 쌓이는 스트레스 (초당). 0.5 = 아이템 없이 약 3분 20초면 100
    TEMP_PASSIVE_PER_SEC: 0.5,
  },

  /**
   * 점수 — 클리어하지 못하고 중간에 떨어져도 매겨짐.
   * 점수 = 도달 층 × PER_FLOOR + 미니게임 성공 × PER_MINIGAME_WIN
   *       + (클리어 시) CLEAR_BONUS + 기준 시간보다 빨리 깬 초 × TIME_BONUS_PER_SEC
   */
  // TBD: 기획 확정 필요 — 점수 공식·배점
  TEMP_SCORE: {
    PER_FLOOR: 100,
    PER_MINIGAME_WIN: 50,
    CLEAR_BONUS: 2000,
    /** 이 시간(초)보다 빨리 클리어하면 남은 초만큼 보너스 */
    PAR_SEC: 600,
    TIME_BONUS_PER_SEC: 5,
  },

  STAGES: [
    { id: 'calm', label: '평온', min: 0, max: 29, speedMul: 1, inputDelayMs: 0, noise: 0, shake: 0, color: 0x4fc36b },
    { id: 'annoyed', label: '짜증', min: 30, max: 59, speedMul: 0.9, inputDelayMs: 0, noise: 0, shake: 0, color: 0xe8c547 },
    { id: 'angry', label: '분노', min: 60, max: 79, speedMul: 0.8, inputDelayMs: 90, noise: 0, shake: 0, color: 0xe8872e },
    { id: 'critical', label: '폭발 직전', min: 80, max: 99, speedMul: 0.78, inputDelayMs: 90, noise: 0.45, shake: 0.004, color: 0xd93a3a },
  ] as StressStage[],

  ITEM: {
    COFFEE: -15,
    SALARY: -20,
    LOUNGE: -30,
    // 사직서: 즉시 0 (코드에서 reset)
  },

  AWAKEN: {
    SPEED_MUL: 1.4,
    // TBD: 기획 확정 필요 — 각성 지속 시간
    TEMP_AWAKEN_SEC: 6,
    // TBD: 기획 확정 필요 — 탈진 지속 시간
    TEMP_EXHAUST_SEC: 4,
    EXHAUST_SPEED_MUL: 0.5,
    // TBD: 기획 확정 필요 — 각성 종료 후 스트레스 값
    TEMP_STRESS_AFTER_AWAKEN: 0,
  },

  HIT: {
    INVULN_MS: 900,
    KNOCKBACK_X: 110,
    KNOCKBACK_Y: -170,
    KNOCKBACK_MS: 220,
  },

  OBSTACLE: {
    CHAIR_SPEED: 34,
    PAPER_INTERVAL_MS: 1700,
    PAPER_FALL_SPEED: 95,
    /** 플레이어가 이 거리(세로) 안에 있을 때만 서류가 떨어짐 */
    PAPER_TRIGGER_RANGE: 170,
  },

  MINIGAME: {
    COUNTDOWN_MS: 1500,
    RESULT_SHOW_MS: 1300,
    /**
     * 단계는 상사별 (기획 결정 2026-12-14): 한 판에서 같은 상사를 만날 때마다 Lv.1 → 2 → 3.
     * 미니게임에 넘기는 difficulty = 단계 번호(1~MAX_LEVEL). 층수와는 무관.
     */
    MAX_LEVEL: 3,
    /** 연타: 목표 = BASE_TARGET + (Lv-1) × TARGET_PER_LEVEL → 25 / 32 / 39회 (10초) */
    TAP_SPAM: { TIME_MS: 10000, BASE_TARGET: 25, TARGET_PER_LEVEL: 7, MAX_TARGET: 45 },
    MATH: {
      TIME_MS: 15000,
      NEEDED: 5,
      WRONG_PENALTY_MS: 1500,
      /**
       * 단계별 문제 — Lv 가 maxLevel 이하인 첫 항목 사용.
       * max: 숫자 범위 (덧셈은 두 수 각각 max/2 이하) / mulMax: 곱셈 앞 수 최대 (2~mulMax 단)
       * sub: 뺄셈 방식 — tens: 빼는 수 끝자리 0 (27-10) / no-borrow: 받아내림 없음 (47-23) / any: 제한 없음
       */
      LEVELS: [
        { maxLevel: 1, ops: ['+', '-'], max: 30, mulMax: 0, sub: 'tens' },
        { maxLevel: 2, ops: ['+', '-'], max: 50, mulMax: 0, sub: 'no-borrow' },
        { maxLevel: 99, ops: ['+', '-', '×'], max: 60, mulMax: 5, sub: 'no-borrow' },
      ] as { maxLevel: number; ops: string[]; max: number; mulMax: number; sub: 'tens' | 'no-borrow' | 'any' }[],
    },
    /** 문서 분류(버튼 클릭): 문서 수 = DOCS + (Lv-1) × DOCS_PER_LEVEL → 14 / 17 / 20장 */
    DOC_SORT: { TIME_MS: 22000, DOCS: 14, DOCS_PER_LEVEL: 3, NEED_CORRECT_RATIO: 0.75, CARD_Y: 92, BUTTON_H: 40 },
    /** 트집쟁이 팀장: 견본 픽셀 그림 따라 그리기. 정확도 = 맞은 칸 / (견본·내 그림 중 칠해진 칸) */
    DRAW: {
      TIME_MS: 20000,
      /** 이 Lv 부터 5×5 (그 전엔 4×4) */
      GRID5_LEVEL: 3,
      /** 이 Lv 부터 3색 (그 전엔 2색) → Lv1 4×4 2색 / Lv2 4×4 3색 / Lv3 5×5 3색 */
      COLOR3_LEVEL: 2,
      /** 견본에서 칠해진 칸 비율 */
      FILL_RATIO: 0.4,
      /** 시간 종료 시 이 정확도 이상이면 성공 */
      PASS_ACCURACY: 0.8,
    },
    /** 말 바꾸는 과장: 지시 순서 기억해서 그대로 누르기 */
    MEMORY: {
      TIME_MS: 22000,
      /** 성공에 필요한 라운드 수 (라운드마다 길이 +1) */
      ROUNDS: 2,
      /** 첫 라운드 길이 = BASE_LEN + (Lv-1) × LEN_PER_LEVEL, 최대 MAX_LEN → 3 / 4 / 5개 */
      BASE_LEN: 3,
      LEN_PER_LEVEL: 1,
      MAX_LEN: 5,
      /** 순서 보여주기: 한 칸 켜지는 시간 / 간격 */
      SHOW_MS: 420,
      GAP_MS: 160,
    },
  },

  VILLAIN: {
    // TBD: 기획 확정 필요 — 랜덤 등장 전략의 층당 확률/최소 간격
    TEMP_RANDOM_CHANCE: 0.5,
    TEMP_RANDOM_MIN_GAP: 2,
    /** 이 층부터 등장 가능 */
    MIN_FLOOR: 2,
  },

  ACHIEVEMENT: {
    // TBD: 기획 확정 필요 — '승진 성공' 층수
    TEMP_PROMOTION_FLOOR: 10,
  },
};

export function stageFor(stress: number): StressStage {
  const s = BALANCE.STAGES.find((st) => stress >= st.min && stress <= st.max);
  return s ?? BALANCE.STAGES[BALANCE.STAGES.length - 1];
}
