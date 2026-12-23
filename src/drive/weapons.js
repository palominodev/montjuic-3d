// Magazine rules: size, seconds between shots, seconds to reload.
export const GUN = { size: 30, interval: 0.09, reload: 2 };
export const MISSILE = { size: 6, interval: 0.35, reload: 6 };

export class Magazine {
  constructor({ size, interval, reload }) {
    Object.assign(this, { size, interval, reloadTime: reload, left: size, wait: 0, timer: 0 });
  }

  get reloading() { return this.timer > 0; }
  get progress() { return this.reloading ? 1 - this.timer / this.reloadTime : 1; }

  reload() { if (!this.reloading && this.left < this.size) this.timer = this.reloadTime; }

  fire() {
    if (this.reloading || this.wait > 1e-9 || !this.left) return false;
    this.wait = this.interval;
    if (--this.left === 0) this.reload();
    return true;
  }

  update(dt) {
    this.wait = Math.max(0, this.wait - dt);
    if (!this.reloading) return;
    this.timer = Math.max(0, this.timer - dt);
    if (!this.reloading) this.left = this.size;
  }
}
