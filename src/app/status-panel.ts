import { t, type TextKey } from './i18n.ts';
import type { ScanStatus } from './scanner.ts';

export type PanelStatus = ScanStatus | 'loading';

const phone = '<rect x="22" y="17" width="20" height="30" rx="3.5"/><path d="M30 42h4"/>';
/** Fixed drawings, 64 × 64. Moving parts are animated in style.css. */
const icons: Record<PanelStatus, string> = {
  loading: '<circle class="faint" cx="32" cy="32" r="28"/><circle class="spin" cx="32" cy="32" r="28" pathLength="100"/>',
  searching: '<path class="corners" d="M6 18V9a3 3 0 0 1 3-3h9M46 6h9a3 3 0 0 1 3 3v9M58 46v9a3 3 0 0 1-3 3h-9M18 58H9a3 3 0 0 1-3-3v-9"/>'
    + '<g class="look"><circle cx="30" cy="30" r="9"/><path d="M37 37l8 8"/></g>',
  tooSmall: `<path class="faint" d="M10 8h44M10 56h44"/><g class="closer">${phone}</g>`,
  holdStill: `<circle class="faint" cx="32" cy="32" r="28"/><circle class="ring" cx="32" cy="32" r="28" pathLength="100"/>${phone}`,
  locating: '<rect class="faint" x="12" y="6" width="40" height="52" rx="4"/><g class="look"><circle cx="30" cy="30" r="9"/><path d="M37 37l8 8"/></g>',
  reading: '<rect class="faint" x="12" y="6" width="40" height="52" rx="4"/>'
    + '<g class="lines"><path d="M20 19h24" pathLength="100"/><path d="M20 29h24" pathLength="100"/><path d="M20 39h24" pathLength="100"/><path d="M20 49h14" pathLength="100"/></g>',
};

/**
 * Shows what the scanner is doing: picture, short title, one hint. A new
 * message rises in while the old one leaves. Screen readers get plain text.
 */
export class StatusPanel {
  private status: PanelStatus | null = null;
  private card: HTMLElement | null = null;
  private detail: (() => string) | undefined;
  private readonly spoken: HTMLElement;
  private readonly stage: HTMLElement;

  constructor(root: HTMLElement) {
    this.spoken = root.querySelector('[role=status]')!;
    this.stage = root.querySelector('.status-stage')!;
  }

  /**
   * `progress` from 0 to 1 fills the picture. `detail` replaces the hint on
   * screen; it may change quickly, so it is not read aloud.
   */
  set(status: PanelStatus, progress = 0, detail?: () => string): void {
    this.detail = detail;
    if (status !== this.status) {
      const old = this.card;
      this.status = status;
      this.card = this.createCard(status);
      for (const stale of this.stage.querySelectorAll('.leaving')) stale.remove();
      this.stage.append(this.card);
      if (old) {
        old.classList.add('leaving');
        // Without motion there is no animation to wait for.
        void Promise.allSettled(old.getAnimations().map((a) => a.finished)).then(() => old.remove());
      }
      this.translate();
    }
    if (detail) this.card!.querySelector('.status-hint')!.textContent = detail();
    this.card!.style.setProperty('--progress', String(progress));
  }

  /** Forgets the last message, so that the next one appears at once. */
  clear(): void {
    this.status = null;
    this.card = null;
    this.stage.replaceChildren();
    this.spoken.textContent = '';
  }

  translate(): void {
    if (!this.status || !this.card) return;
    const title = t(this.status);
    const hint = t(`${this.status}Hint` satisfies TextKey);
    this.card.querySelector('.status-title')!.textContent = title;
    this.card.querySelector('.status-hint')!.textContent = this.detail?.() ?? hint;
    this.spoken.textContent = `${title}. ${hint}`;
  }

  private createCard(status: PanelStatus): HTMLElement {
    const card = document.createElement('div');
    card.className = 'status-card';
    card.dataset.status = status;
    card.innerHTML = `<svg viewBox="0 0 64 64">${icons[status]}</svg><p class="status-title"></p><p class="status-hint"></p>`;
    return card;
  }
}
