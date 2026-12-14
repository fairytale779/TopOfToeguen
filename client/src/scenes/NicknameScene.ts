import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import { NICK_MAX, validateNickname } from '../config/nickname';
import { ApiClient } from '../systems/ApiClient';
import { SaveSystem } from '../systems/SaveSystem';
import { fadeTo, INK, officeBackdrop, title, txt } from '../ui/ui';

const W = BALANCE.VIEW.W;
const H = BALANCE.VIEW.H;

/**
 * 최초 1회 닉네임 입력 (또는 기록 화면에서 변경).
 * 모바일 키보드 호환을 위해 HTML input 오버레이를 사용한다.
 */
export class NicknameScene extends Phaser.Scene {
  private form?: HTMLFormElement;

  constructor() {
    super('Nickname');
  }

  create(data: { next?: string; edit?: boolean }): void {
    officeBackdrop(this, W, H, { seed: 11 });
    this.add.rectangle(W / 2, H / 2, W, H, 0x05070d, 0.45);
    const edit = !!data.edit;
    title(this, W / 2, 56, edit ? '닉네임 변경' : '입사 서류 작성', 14, '#ffffff').setShadow(0, 2, '#b8322c', 0, false, true);
    txt(this, W / 2, 80, edit ? '새 이름을 알려주세요' : '오늘부터 이 회사에 다니게 될\n당신의 이름은?', 7, INK.muted, { lineSpacing: 2 });
    this.add.ellipse(W / 2, 150, 22, 4, 0x000000, 0.35);
    this.add.image(W / 2, 130, 'player_calm').setScale(3);

    const form = document.createElement('form');
    form.style.cssText =
      'position:fixed;left:50%;top:68%;transform:translate(-50%,-50%);display:flex;flex-direction:column;gap:10px;width:min(280px,82vw);z-index:5;font-family:Galmuri11,sans-serif;padding:16px;background:#1f2743;border:2px solid #3a4670;border-radius:6px;box-shadow:0 4px 0 rgba(0,0,0,.35)';
    const input = document.createElement('input');
    input.maxLength = NICK_MAX * 2;
    input.placeholder = `닉네임 (2~${NICK_MAX}자)`;
    input.value = edit ? (SaveSystem.profile?.nickname ?? '') : '';
    input.autocomplete = 'off';
    input.style.cssText =
      'font-family:inherit;font-size:18px;padding:12px;border:2px solid #3f7fe0;background:#f4f6fb;color:#151b2e;border-radius:4px;text-align:center;outline:none';
    const err = document.createElement('div');
    err.style.cssText = 'color:#ff7a70;font-size:13px;min-height:16px;text-align:center';
    const ok = document.createElement('button');
    ok.type = 'submit';
    ok.textContent = edit ? '변경하기' : '입사하기';
    ok.style.cssText = 'font-family:"Galmuri11 Bold",Galmuri11,sans-serif;font-size:17px;padding:12px;background:#e5534b;color:#fff;border:0;border-radius:4px;box-shadow:0 3px 0 #7e2e29';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = '취소';
    cancel.style.cssText = 'font-family:inherit;font-size:14px;padding:9px;background:#2a3456;color:#c9cfdf;border:0;border-radius:4px;box-shadow:0 3px 0 #171d30';
    form.append(input, err, ok, cancel);
    document.body.appendChild(form);
    this.form = form;
    setTimeout(() => input.focus(), 50);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = validateNickname(input.value);
      if (!v.ok) {
        err.textContent = v.reason;
        return;
      }
      if (edit) {
        SaveSystem.setNickname(v.value);
        const p = SaveSystem.profile;
        if (p) ApiClient.renamePlayer(p.playerId, v.value);
      } else {
        const p = SaveSystem.createProfile(v.value);
        ApiClient.registerPlayer(p.playerId, p.nickname);
      }
      this.close(data.next ?? (edit ? 'Records' : 'Title'));
    });
    cancel.addEventListener('click', () => this.close(edit ? 'Records' : 'Title'));
    // 게임 키 캡처(스페이스/방향키)가 입력창 타이핑을 막지 않도록
    this.input.keyboard?.disableGlobalCapture();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.form?.remove();
      this.input.keyboard?.enableGlobalCapture();
    });
  }

  private close(next: string): void {
    this.form?.remove();
    this.form = undefined;
    fadeTo(this, next);
  }
}
