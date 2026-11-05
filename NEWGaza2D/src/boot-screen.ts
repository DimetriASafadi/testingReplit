import { t } from './i18n';
/**
 * Opening-screen lifecycle only. Artwork is optional decoration: neither image
 * decoding nor an animation can hold up Phaser or become a readiness condition.
 */
export class BootScreen {
  private root: HTMLElement | null;
  private cleanup: Array<() => void> = [];
  private stopped = false;
  private failed = false;
  private percent = -1;

  constructor(private readonly doc: Document) {
    this.root = doc.getElementById('boot');
    if (!this.root) return;
    const root = this.root;
    const visibility = () => root.classList.toggle('boot-paused', doc.hidden);
    doc.addEventListener('visibilitychange', visibility);
    visibility();
    this.cleanup.push(() => doc.removeEventListener('visibilitychange', visibility));

    // No polling, rAF loop, or artificial loading delay. Missing artwork settles
    // too; only real game assets are allowed to report a blocking loading error.
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('.boot-art img'));
    let remaining = images.length;
    const ready = () => {
      if (!this.stopped && remaining === 0) root.classList.add('boot-art-ready');
    };
    for (const image of images) {
      if (image.complete) { remaining--; continue; }
      let settled = false;
      const settle = () => {
        if (settled || this.stopped) return;
        settled = true;
        image.removeEventListener('load', settle);
        image.removeEventListener('error', settle);
        remaining--;
        ready();
      };
      image.addEventListener('load', settle);
      image.addEventListener('error', settle);
      this.cleanup.push(() => {
        image.removeEventListener('load', settle);
        image.removeEventListener('error', settle);
      });
    }
    ready();
    const dustEnd = (event: AnimationEvent) => {
      const target = event.target;
      if (target instanceof Element && target.classList.contains('boot-dust')) target.remove();
    };
    root.addEventListener('animationend', dustEnd);
    this.cleanup.push(() => root.removeEventListener('animationend', dustEnd));
  }

  progress(fraction: number, message = 'تحميل رسوم المدينة…') {
    if (this.stopped || this.failed || !this.root || !Number.isFinite(fraction)) return;
    const percent = Math.max(this.percent, Math.round(Math.max(0, Math.min(1, fraction)) * 100));
    if (percent !== this.percent) {
      this.percent = percent;
      const bar = this.doc.getElementById('boot-bar');
      if (bar) bar.style.transform = `scaleX(${percent / 100})`;
      const track = this.root.querySelector<HTMLElement>('.boot-track');
      track?.setAttribute('aria-valuenow', String(percent));
      const number = this.doc.getElementById('boot-percent');
      if (number) number.textContent = t(`${percent}٪`);
    }
    this.message(message);
  }

  message(text: string) {
    if (this.stopped || this.failed) return;
    const message = this.doc.getElementById('boot-msg');
    if (message && message.textContent !== t(text)) message.textContent = t(text);
  }

  error(text: string) {
    if (this.stopped || !this.root) return;
    this.message('لم يكتمل بدء اللعبة');
    this.failed = true;
    this.root.classList.add('boot-error');
    const error = this.doc.getElementById('boot-err');
    if (!error) return;
    error.hidden = false;
    const retry = this.doc.createElement('button');
    retry.textContent = t('إعادة المحاولة');
    retry.className = 'btn boot-retry';
    retry.onclick = () => this.doc.defaultView?.location.reload();
    error.replaceChildren(this.doc.createTextNode(text), this.doc.createElement('br'), retry);
  }

  finish() {
    if (this.stopped) return;
    this.root?.classList.add('done', 'boot-paused');
    // Remove immediately, even if the title has not landed yet. No lingering
    // image references, particles, transition timers, or animation listeners.
    this.root?.remove();
    this.dispose();
  }

  dispose() {
    if (this.stopped) return;
    this.stopped = true;
    this.root?.classList.add('boot-paused');
    for (const remove of this.cleanup.splice(0)) remove();
    this.root = null;
  }
}

let opening: BootScreen | undefined;
export function startBootScreen(doc: Document = document) {
  opening?.dispose();
  opening = new BootScreen(doc);
  return opening;
}
export function bootProgress(fraction: number, message?: string) { opening?.progress(fraction, message); }
export function bootMessage(text: string) { opening?.message(text); }
export function bootError(text: string) { opening?.error(text); }
export function finishBootScreen() { opening?.finish(); opening = undefined; }
