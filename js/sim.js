import { STATIONS, TRAIN_LEN } from './data.js';

export const P_ACC = [0, .35, .6, .85, 1.05];
export const B_ACC = [0, .2, .35, .5, .65, .8, .95, 1.1];
const BRK = .75;

// 單一列車：物理、車門、停站流程。u 為沿行進方向增加的車頭位置。
export class TrainSim {
  constructor(line, dir, target, emit = () => {}) {
    Object.assign(this, { line, dir, target, emit, u: 0, v: 0, a: 0, door: 0, doorCmd: 0, auto: true, notch: 0, eb: false, rev: false, atp: false,
      state: 'run', timer: 0, dwell: 24, hold: false, lead: 330, announced: false, nextSaid: true, done: false, closing: 0 });
  }
  get stopU() { return this.line.stopU(this.target, this.dir); }
  get dist() { return this.stopU - this.u; }
  get last() { return this.dir > 0 ? this.target === STATIONS.length - 1 : this.target === 0; }
  limitHere() { return this.line.limit(this.dir * (this.u - TRAIN_LEN / 2)); }
  limitAt(u) { return Math.min(this.line.limit(this.dir * u), this.line.limit(this.dir * (u - TRAIN_LEN / 2)), this.line.limit(this.dir * (u - TRAIN_LEN))) / 3.6; } // 全列車都離開慢行區才可加速
  placeAtStation() { this.u = this.stopU; this.v = 0; this.state = 'dwell'; this.timer = 0; this.door = this.doorCmd = 1; this.announced = true; }
  // 考慮前方速限與停車點後的允許速度
  curve(stop = true, b = BRK) {
    let vt = this.limitAt(this.u), bind = false;
    for (let d = 20; d <= 340; d += 20) {
      const l = this.limitAt(this.u + d), x = Math.sqrt(l * l + 2 * b * Math.max(0, d - 12));
      if (x < vt) { vt = x; bind = true; }
    }
    if (stop) { const x = Math.sqrt(2 * b * Math.max(0, this.dist)); if (x < vt) { vt = x; bind = true; } }
    return [vt, bind];
  }
  openDoors() { if (this.v === 0 && !this.closing) { this.doorCmd = 1; this.emit('open', this); } }
  closeDoors() { if (this.doorCmd && !this.closing) { this.closing = 4; this.emit('closing', this); } }
  advance() { // 出發，目標改為下一站
    this.state = 'run'; this.timer = 0; this.announced = false; this.nextSaid = false; this.from = this.target;
    if (this.last) { this.done = true; return; }
    this.target += this.dir;
  }
  step(dt) {
    this.timer += dt;
    if (this.closing > 0) { this.closing -= dt; if (this.closing <= 0) { this.closing = 0; this.doorCmd = 0; } }
    const d0 = this.door;
    this.door += Math.sign(this.doorCmd - this.door) * Math.min(Math.abs(this.doorCmd - this.door), dt / 1.7);
    if (d0 > 0 && this.door === 0) this.emit('closed', this);

    let want;
    if (this.auto) {
      if (this.state === 'dwell') {
        want = 0; this.v = 0;
        if (this.timer > 1 && this.timer - dt <= 1 && !this.doorCmd) this.openDoors();
        if (this.timer > this.dwell && this.doorCmd && !this.closing && !this.hold) this.closeDoors();
        if (this.timer > this.dwell + 1 && !this.doorCmd && this.door === 0) { this.emit('depart', this); this.advance(); }
      } else {
        const [vt, bind] = this.curve(!this.done);
        want = Math.max(-1.1, Math.min(1, (vt - this.v) * 1.6 - (bind && this.v > vt - .4 ? BRK : 0)));
      }
    } else {
      if (this.eb || this.atp) want = -1.5;
      else if (this.notch > 0) want = this.door > 0 || this.doorCmd ? 0 : P_ACC[this.notch] * Math.min(1, 10 / Math.max(this.v, .1));
      else want = -B_ACC[-this.notch];
      if (this.rev) { if (this.notch > 0) want = this.v > 1.4 ? 0 : .3; }
      want -= this.v > 0 ? .012 + .00004 * this.v * this.v : 0;
    }
    const jerk = (this.auto ? 4 : this.eb || this.atp ? 4 : 1.4) * dt;
    this.a += Math.max(-jerk, Math.min(jerk, want - this.a));
    this.v += this.a * dt;
    if (this.v <= 0) { this.v = 0; if (this.a < 0) this.a = 0; }
    let du = this.v * dt;
    if (this.auto && this.state === 'run' && !this.done) {
      const d = this.dist;
      if (d < 1.5) { this.v = Math.max(.1, Math.min(Math.max(this.v, Math.sqrt(1.1 * d) * .9), Math.sqrt(2 * BRK * d))); du = Math.min(this.v * dt, Math.max(0, d)); }
      if (d - du < .012) { this.u = this.stopU; this.v = this.a = du = 0; this.state = 'dwell'; this.timer = 0; this.emit('stop', this); }
    }
    this.u += this.rev ? -du : du;

    if (this.state === 'run' && !this.done) {
      if (!this.nextSaid && this.u - this.line.stopU(this.from, this.dir) > 110) { this.nextSaid = true; this.emit('next', this); }
      if (!this.announced && this.dist < this.lead) { this.announced = true; this.emit('approach', this); }
    }
  }
}

// 以自動駕駛試算一站區間的行駛時間，作為時刻表
export function runTime(line, from, dir) {
  const t = new TrainSim(line, dir, from); t.placeAtStation(); t.door = t.doorCmd = 0; t.advance();
  let s = 0; while (t.state === 'run' && s < 600) { t.step(.05); s += .05; }
  return s;
}
