import Phaser from 'phaser';
import { ApiClient } from '../systems/ApiClient';
import { SaveSystem } from '../systems/SaveSystem';
import { generateSprites } from '../ui/sprites';

/** 에셋 로드 + 로컬 데이터 불러오기 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // 실제 아트 교체 시: this.load.image('player_calm', 'sprites/player_calm.png') 처럼
    // SPRITE_KEYS 와 같은 key 로 로드하면 임시 스프라이트 대신 사용됨.
  }

  create(): void {
    SaveSystem.load();
    generateSprites(this);
    const prof = SaveSystem.profile;
    if (prof) ApiClient.ensureRegistered(prof.playerId, prof.nickname);
    else void ApiClient.flush();
    // 픽셀 폰트가 준비된 뒤 텍스트를 그려야 글꼴이 섞이지 않음 (최대 2.5초 대기)
    const fonts = document.fonts
      ? Promise.all([document.fonts.load('12px "Galmuri11"', '가A1'), document.fonts.load('12px "Galmuri11 Bold"', '가A1')])
      : Promise.resolve();
    const timeout = new Promise((r) => setTimeout(r, 2500));
    void Promise.race([fonts, timeout])
      .catch(() => undefined)
      .then(() => this.scene.start('Title'));
  }
}
