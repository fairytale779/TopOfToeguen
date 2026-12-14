/**
 * 임시 픽셀 스프라이트 생성기.
 * 아트 교체: public/sprites/<key>.png 를 BootScene 에서 같은 key 로 load 하면 아래 생성 텍스처 대신 사용된다.
 * (SPRITE_KEYS 의 key 이름만 맞추면 코드 수정 없이 교체 가능)
 */
import Phaser from 'phaser';

type PixelMap = string[];
type Palette = Record<string, string>;

const BASE: Palette = {
  H: '#2a1e18', // 머리
  S: '#f2c9a0', // 피부
  E: '#1b2238', // 눈
  M: '#c0504d', // 입
  K: '#3a2a22', // 어두운 선
  W: '#f4f6fb', // 셔츠
  N: '#2b3a67', // 정장 네이비
  T: '#d93a3a', // 넥타이
  B: '#111111', // 신발
  R: '#d93a3a',
  P: '#f08a7a', // 붉은 피부
  Y: '#ffd23f', // 각성 머리
  O: '#ff8a1f',
  L: '#d8d0c0', // 창백한 피부
  G: '#8a8f99',
};

const BODY: PixelMap = [
  '...NWTTWN...',
  '..NNWTTWNN..',
  '.SNNWTTWNNS.',
  '..NNNNNNNN..',
  '..NNN..NNN..',
  '..BBB..BBB..',
];

function face(hair: string, skin: string, brow: string, eyes: string, mouth: string): PixelMap {
  return [
    '....HHHH....',
    '...HHHHHH...',
    '..HHHHHHHH..',
    '..H' + skin.repeat(6) + 'H..',
    brow,
    eyes,
    '..' + skin.repeat(8) + '..',
    mouth,
    '...' + skin.repeat(6) + '...',
    ...BODY,
  ].map((r) => r.replace(/H/g, hair));
}

export const PLAYER_FACES: Record<string, PixelMap> = {
  calm: face('H', 'S', '..SSSSSSSS..', '..SESSSSES..', '..SSSMMSSS..'),
  annoyed: face('H', 'S', '..SKSSSSKS..', '..SESSSSES..', '..SSKKKKSS..'),
  angry: face('H', 'S', '..SSKSSKSS..', '..SESSSSES..', '..SSMMMMSS..'),
  critical: face('H', 'P', '..PKKPPKKP..', '..PRPPPPRP..', '..PMMMMMMP..'),
  awaken: face('Y', 'S', '..SSKSSKSS..', '..SWOSSOWS..', '..SSMMMMSS..'),
  exhaust: face('G', 'L', '..LLLLLLLL..', '..LKKLLKKL..', '..LLLKKLLL..'),
};

const SPRITES: Record<string, { map: PixelMap; pal?: Palette }> = {
  villain_kkondae: {
    // 대머리 꼰대 상사
    map: [
      '............',
      '....SSSS....',
      '...SSSSSS...',
      '..GSSSSSSG..',
      '..SKKSSKKS..',
      '..SESSSSES..',
      '..SSSSSSSS..',
      '..SKKKKKKS..',
      '...SSSSSS...',
      '...GWTTWG...',
      '..GGWTTWGG..',
      '.SGGWTTWGGS.',
      '..GGGGGGGG..',
      '..GGG..GGG..',
      '..GGG..GGG..',
      '..BBB..BBB..',
    ],
  },
  villain_bujang: {
    // 안경 쓴 숫자 집착 부장
    map: [
      '....HHHH....',
      '...HHHHHH...',
      '..HHHHHHHH..',
      '..HSSSSSSH..',
      '..SSSSSSSS..',
      '..KEEKKEEK..',
      '..SSSSSSSS..',
      '..SSSKKSSS..',
      '...SSSSSS...',
      '...KWRRWK...',
      '..KKWRRWKK..',
      '.SKKWRRWKKS.',
      '..KKKKKKKK..',
      '..KKK..KKK..',
      '..KKK..KKK..',
      '..BBB..BBB..',
    ],
  },
  villain_daeri: {
    // 머리에 힘준 떠넘기기 대리
    map: [
      '..HHHHHHH...',
      '.HHHHHHHHH..',
      '..HHHHHHHH..',
      '..HSSSSSSH..',
      '..SSSSSSSS..',
      '..SESSSSES..',
      '..SSSSSSSS..',
      '..SSMMMMSS..',
      '...SSSSSS...',
      '...OWWWWO...',
      '..OOWWWWOO..',
      '.SOOWWWWOOS.',
      '..NNNNNNNN..',
      '..NNN..NNN..',
      '..NNN..NNN..',
      '..BBB..BBB..',
    ],
  },
  villain_gwajang: {
    // 콧수염 + 손가락 든 말 바꾸는 과장 (갈색 정장)
    map: [
      '....HHHH....',
      '...HHHHHH...',
      '..HHHHHHHH..',
      '..HSSSSSSH..',
      '..SKKSSSSS..',
      '..SESSSSES..',
      '..SSSSSSSS..',
      '..SKKKKKKS..',
      '...SSMMSS...',
      '...CWTTWC.S.',
      '..CCWTTWCCS.',
      '.SCCWTTWCC..',
      '..CCCCCCCC..',
      '..CCC..CCC..',
      '..CCC..CCC..',
      '..BBB..BBB..',
    ],
    pal: { C: '#7a5a3a' },
  },
  villain_timjang: {
    // 돋보기 든 트집쟁이 팀장 (보라 정장)
    map: [
      '...HHHHHH...',
      '..HHHHHHHH..',
      '..HHHHHHHH..',
      '..HSSSSSSH..',
      '..SKKSSKKS..',
      '..SESSSSES..',
      '..SSSSSSSS..',
      '..SSKKKKSS..',
      '...SSSSSS...',
      '...VWTTWV...',
      '..VVWTTWVVKK',
      '.SVVWTTWVSKA',
      '..VVVVVVVVKK',
      '..VVV..VVV..',
      '..VVV..VVV..',
      '..BBB..BBB..',
    ],
    pal: { V: '#6a3d8f', H: '#5a3a2a', A: '#bfe3ff' },
  },
  item_coffee: {
    map: ['.W.W....', '..W.W...', 'WWWWWW..', 'WCCCCWWW', 'WCCCCW.W', 'WCCCCWWW', 'WCCCCW..', '.WWWW...'],
    pal: { W: '#f4f6fb', C: '#6b4226' },
  },
  item_salary: {
    map: ['YYYYYYYYYY', 'YKYYYYYYKY', 'YYKYYYYKYY', 'YYYKGGKYYY', 'YYYYGGYYYY', 'YYYYYYYYYY', 'YYYYKKYYYY', 'YYYYYYYYYY'],
    pal: { Y: '#e8d9a8', K: '#8a6a3a', G: '#4fc36b' },
  },
  item_resignation: {
    map: ['WWWWWWWW', 'WKKKKKKW', 'WWWWWWWW', 'WKKKKKWW', 'WWWWWWWW', 'WKKKKWWW', 'WWWWWWWW', 'WKKKWWRW', 'WWWWWRRR', 'WWWWWWRW'],
    pal: { W: '#f4f6fb', K: '#8a8f99', R: '#d93a3a' },
  },
  item_lounge: {
    // 휴게실 소파
    map: [
      '..GGGGGGGGGGGGGGGGGGGG..',
      '.GGGGGGGGGGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGGGGGGGGGG.',
      'AAGGGGGGGGGGGGGGGGGGGGAA',
      'AAAAAAAAAAAAAAAAAAAAAAAA',
      'AAAAAAAAAAAAAAAAAAAAAAAA',
      'AAAAAAAAAAAAAAAAAAAAAAAA',
      'AAAAAAAAAAAAAAAAAAAAAAAA',
      '.K....................K.',
      '.K....................K.',
    ],
    pal: { G: '#4fa37c', A: '#3b7d5e', K: '#3a2a22' },
  },
  obs_paper: {
    map: ['WWWWWWWWW.', 'WKKKKKKW..', '.WWWWWWWWW', '.WKKKKKW..', 'WWWWWWWWW.', 'WKKKKKKKW.'],
    pal: { W: '#f4f6fb', K: '#9aa0aa' },
  },
  obs_chair: {
    map: [
      '..NNNNNN....',
      '..NNNNNN....',
      '..NNNNNN....',
      '..NNNNNN....',
      '..NNNNNNNN..',
      '...NNNNNNNN.',
      '......KK....',
      '......KK....',
      '...KKKKKKK..',
      '..K..K...K..',
      '..B..B...B..',
    ],
    pal: { N: '#2b3a67', K: '#555555', B: '#111111' },
  },
  obs_box: {
    map: [
      'CCCCCCCCCCCC',
      'CYYYYCCYYYYC',
      'CYYYYCCYYYYC',
      'CCCCCCCCCCCC',
      'CYYYYYYYYYYC',
      'CYYKKKYYYYYC',
      'CYYYYYYYYYYC',
      'CYYYYYYYYYYC',
      'CYYYYYYYYYYC',
      'CCCCCCCCCCCC',
    ],
    pal: { C: '#8a5a2e', Y: '#c9935a', K: '#3a2a22' },
  },
  goal_door: {
    map: [
      'GGGGGGGGGGGGGGGG',
      'GRRRRRRRRRRRRRRG',
      'GRAAAAAAAAAAAARG',
      'GRAKKKKKKKKKKARG',
      'GRAAAAAAAAAAAARG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRGGRG',
      'GRRRRRRRRRRRGGRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GRRRRRRRRRRRRRRG',
      'GGGGGGGGGGGGGGGG',
    ],
    pal: { G: '#e0b84a', R: '#7a2a22', A: '#f4f6fb', K: '#1b2238' },
  },
  fx_pixel: { map: ['WW', 'WW'], pal: { W: '#ffffff' } },
  tut_hand: {
    // 튜토리얼용 손가락
    map: [
      '...KK.......',
      '..KWWK......',
      '..KWWK......',
      '..KWWKKKK...',
      '..KWWKWWKKK.',
      'KKKWWWWWKWWK',
      'KWWKWWWWWWWK',
      'KWWWWWWWWWWK',
      '.KWWWWWWWWK.',
      '..KWWWWWWWK.',
      '..KWWWWWWK..',
      '...KKKKKK...',
    ],
    pal: { W: '#f4f6fb', K: '#1b2238' },
  },
  tut_phone: {
    map: ['KKKKKKK', 'KBBBBBK', 'KBBBBBK', 'KBBBBBK', 'KBBBBBK', 'KBBBBBK', 'KBBBBBK', 'KKKWKKK', 'KKKKKKK'],
    pal: { K: '#1b2238', B: '#2f6fd6', W: '#f4f6fb' },
  },
  bubble_alert: {
    map: ['.WWWWW.', 'WWWRWWW', 'WWWRWWW', 'WWWRWWW', 'WWWWWWW', 'WWWRWWW', '.WWWWW.', '..WW...', '.W.....'],
    pal: { W: '#f4f6fb', R: '#d93a3a' },
  },
};

function drawMap(scene: Phaser.Scene, key: string, map: PixelMap, pal: Palette): void {
  if (scene.textures.exists(key)) return; // 실제 아트가 로드돼 있으면 그대로 사용
  const h = map.length;
  const w = Math.max(...map.map((r) => r.length));
  const canvas = scene.textures.createCanvas(key, w, h);
  if (!canvas) return;
  const ctx = canvas.getContext();
  map.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const c = pal[ch];
      if (!c || ch === '.') return;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    });
  });
  canvas.refresh();
}

/** 로직이 참조하는 논리 키 → 텍스처 키 */
export const SPRITE_KEYS = {
  player: (face: string) => `player_${face}`,
  platform: (zoneId: string) => `platform_${zoneId}`,
};

export function generateSprites(scene: Phaser.Scene): void {
  for (const [faceId, map] of Object.entries(PLAYER_FACES)) drawMap(scene, SPRITE_KEYS.player(faceId), map, BASE);
  for (const [key, def] of Object.entries(SPRITES)) drawMap(scene, key, def.map, { ...BASE, ...(def.pal ?? {}) });
}

/** 구역 팔레트로 발판 타일(8×6) 생성 */
export function ensurePlatformTexture(scene: Phaser.Scene, zoneId: string, top: string, body: string): string {
  const key = SPRITE_KEYS.platform(zoneId);
  if (scene.textures.exists(key)) return key;
  const map = ['TTTTTTTT', 'BBBBBBBB', 'BBBBBBBK', 'BBBBBBBB', 'BBBBBBBB', 'KKKKKKKK'];
  drawMap(scene, key, map, { T: top, B: body, K: '#111522' });
  return key;
}
