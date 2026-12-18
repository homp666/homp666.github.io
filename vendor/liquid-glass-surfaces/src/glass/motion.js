// Motion adapted from Kyant0/AndroidLiquidGlass, b18eb0ff.
import { Spring, SUB_DT, clamp, cubicBezier } from './springs.js'

const easeOutCompose = cubicBezier(0, 0, 0.58, 1)

export class VelocityTracker {
  constructor() { this.samples = [] }
  reset() { this.samples.length = 0 }
  add(t, pos) {
    this.samples.push([t, pos])
    while (this.samples.length && t - this.samples[0][0] > 100) this.samples.shift()
  }
  velocity() {
    const s = this.samples
    if (s.length < 2) return 0
    let st = 0, sp = 0, stt = 0, stp = 0
    const t0 = s[0][0]
    for (const [t, p] of s) { const dt = (t - t0) / 1000; st += dt; sp += p; stt += dt * dt; stp += dt * p }
    const n = s.length
    const denom = n * stt - st * st
    if (Math.abs(denom) < 1e-9) return 0
    return (n * stp - st * sp) / denom
  }
}

export class GlassEngine {
  constructor(cfg, env) {
    this.cfg = cfg
    this.env = env
    this.tabCount = env.tabCount
    this.tabWidth = cfg.geometry.tabWidth

    const m = cfg.motion
    this.x = new Spring(this.centerOf(0), m.position)
    this.press = new Spring(0, m.pressUp)
    this.interactive = new Spring(0, m.interactiveHighlight)
    this.sx = new Spring(1, m.scaleX)
    this.sy = new Spring(1, m.scaleY)
    this.vel = new Spring(0, m.velocity)
    this.barRaw = new Spring(0, m.barReturn)
    this.themeMix = new Spring(0, { stiffness: 120, dampingRatio: 1 })
    this.springs = [this.x, this.press, this.interactive, this.sx, this.sy, this.vel, this.barRaw, this.themeMix]

    this.tracker = new VelocityTracker()
    this.reduced = false
    this.index = 0
    this.mode = 'rest'
    this.time = 0
    this._acc = 0
    this._raf = 0
    this._wantRun = false
    this._active = false
    this._drag = null
    this.clockRate = 1
  }

  centerOf(i) { return (i + 0.5) * this.tabWidth }
  get travel() { return this.tabWidth * Math.max(1, this.tabCount - 1) }

  setReduced(value) {
    this.reduced = value
    if (!value) return
    this._drag = null
    this.x.snap(this.centerOf(this.index))
    this.barRaw.snap(0)
    this.themeMix.snap(this.themeMix.target)
    this._calm()
    this._wake()
  }

  setTheme(theme) {
    this.themeMix.setTarget(theme === 'dark' ? 1 : 0)
    this._wake()
  }

  goTo(i, { animate = true } = {}) {
    i = clamp(i, 0, this.tabCount - 1)
    if (i === this.index && this.mode !== 'dragging') return
    if (!animate || this.reduced) {
      this.index = i
      this.x.snap(this.centerOf(i))
      this._calm()
      this.env.onFrame?.(this.frameState())
      return
    }
    this._launch(i, this.env.autoSelectSpeed ?? 1)
  }

  select(i, { holdAt, time } = {}) {
    i = clamp(i, 0, this.tabCount - 1)
    if (i === this.index) return
    this._launch(i)
    if (holdAt !== undefined) {
      this.mode = 'holding'
      this.heldX = holdAt
      this.heldTime = time
      if (!this.reduced) this.interactive.setTarget(1)
    }
    this.env.onSelect?.(i)
  }

  releasePress() {
    if (this.mode !== 'holding') return
    if (this.reduced) return this.setReduced(true)
    this.interactive.setTarget(0)
    this.mode = 'moving'
    this._wake()
  }

  _launch(i, rate = 1, momentum = false) {
    this.clockRate = rate
    this.index = i
    if (this.reduced) return this.setReduced(true)
    this.mode = 'moving'
    this.releaseAt = this.time + 1000 / 60
    this._press()
    const position = this.cfg.motion.position
    this.x.setParams(momentum ? { ...position, dampingRatio: .84 } : position).setTarget(this.centerOf(i))
    this.vel.setParams(this.cfg.motion.velocity).setTarget(0)
    this._wake()
  }

  _press() {
    const m = this.cfg.motion
    this.press.setParams(m.pressUp).setTarget(1)
    this.sx.setParams(m.scaleX).setTarget(m.pressedScale)
    this.sy.setParams(m.scaleY).setTarget(m.pressedScale)
  }

  _release() {
    const m = this.cfg.motion
    this.press.setParams(m.pressDown).setTarget(0)
    this.sx.setTarget(1)
    this.sy.setTarget(1)
    if (this.mode !== 'dragging') this.mode = 'settling'
  }

  _calm() {
    this.clockRate = 1
    this.mode = 'rest'
    this.press.snap(0)
    this.interactive.snap(0)
    this.sx.snap(1); this.sy.snap(1)
    this.vel.snap(0)
  }
  dragStart(barX, time, center = this.x.x) {
    this.clockRate = 1
    this.mode = 'dragging'
    this._drag = { grabOffset: barX - center, start: barX, panel: this.barRaw.x, moved: false }
    this.tracker.reset()
    this.tracker.add(time, barX)
    if (this.reduced) return
    this.interactive.setTarget(1)
    // Keep the current velocity when catching a moving lens.
    this.x.setTarget(center)
    this._press()
    this.x.setParams({ stiffness: 2025, dampingRatio: 1 })
    this.vel.setParams(this.cfg.motion.velocity)
    this._wake()
  }

  dragMove(barX, time) {
    if (this.mode === 'holding' && Math.abs(barX - this.heldX) >= 6) {
      this.dragStart(this.heldX, this.heldTime, this.x.target)
    }
    const d = this._drag
    if (!d) return
    this.tracker.add(time, barX)
    if (!d.moved && Math.abs(barX - d.start) < 6) return
    d.moved = true
    const raw = barX - d.grabOffset
    const bound = clamp(raw, this.centerOf(0), this.centerOf(this.tabCount - 1))
    const excess = raw - bound
    const limit = this.tabWidth * .12
    const resistance = excess * .35 * limit / (limit + Math.abs(excess) * .35)
    const target = bound + (this.reduced ? 0 : resistance)
    // Only the visible lens trails by ~44 ms. Hit testing uses the live target.
    if (this.reduced) this.x.snap(target)
    else this.x.setTarget(target)
    if (!this.reduced) {
      this.barRaw.snap(d.panel + barX - d.start)
      this.vel.setTarget(this.tracker.velocity() / this.travel)
      d.lastMove = this.time
    }
    this._wake()
  }

  dragEnd(barX, time) {
    if (!this._drag) return
    this.dragMove(barX, time)
    const moved = this._drag.moved
    this._drag = null
    this.interactive.setTarget(0)
    // Project a flick by at most half a slot so deliberate stops never skip a tab.
    const v = moved && !this.reduced ? this.tracker.velocity() : 0
    const rate = .988
    const half = this.tabWidth * .49
    const lead = clamp(v / 1000 * rate / (1 - rate), -half, half)
    const i = moved ? clamp(Math.round((this.x.target + lead) / this.tabWidth - .5), 0, this.tabCount - 1) : this.index
    const cap = this.tabWidth * 8
    if (moved) this.x.v = clamp(.7 * this.x.v + .3 * v, -cap, cap)
    if ((i === 0 && v < 0) || (i === this.tabCount - 1 && v > 0)) this.x.v *= .35
    const changed = i !== this.index
    this.barRaw.setParams(this.cfg.motion.barReturn).setTarget(0)
    this._launch(i, 1, Math.abs(v) > this.tabWidth)
    if (changed) this.env.onSelect?.(i)
  }

  cancelDrag() {
    if (!this._drag) return
    this._drag = null
    this.interactive.setTarget(0)
    this.barRaw.setTarget(0)
    this._launch(this.index)
  }

  step(dtMs) {
    let remain = dtMs
    while (remain > 0) {
      const chunk = Math.min(remain, SUB_DT * 1000)
      this.time += chunk

      this._acc += chunk / 1000
      while (this._acc + 1e-12 >= SUB_DT) {
        for (const s of this.springs) s.step(SUB_DT)
        this._acc -= SUB_DT
      }
      this._postStep()
      remain -= chunk
    }
  }

  _postStep() {
    const m = this.cfg.motion
    if (this._drag?.moved && this.time - this._drag.lastMove > 50) this.vel.setTarget(0)
    if (this.mode === 'moving' && this.time >= this.releaseAt
      && this.press.target === 1
      && Math.abs(this.x.x - this.x.target) < m.arriveThreshold * this.travel) {
      this._release()
    }
    if (this.mode === 'settling'
      && this.press.target === 0 && this.press.x < 0.004
      && this.interactive.settled(0.002)
      && this.x.settled(0.1) && this.sx.settled(0.002) && this.sy.settled(0.002)) {
      this._calm()
    }
  }

  _settledAll() {
    if (this.mode === 'dragging' || this.mode === 'holding') return this.springs.every(s => s.settled())
    return this.mode === 'rest'
      && this.themeMix.settled(0.002)
      && this.interactive.settled(0.002)
      && this.barRaw.settled(0.05)
  }

  frameState() {
    const cfg = this.cfg
    const m = cfg.motion
    const press = clamp(this.press.x, 0, 1)
    const v = this.vel.x / m.squash.vDiv
    const cx = clamp(v * m.squash.xGain, -m.squash.max, m.squash.max)
    const cy = clamp(v * m.squash.yGain, -m.squash.max, m.squash.max)
    const sxq = 1 / (1 - cx)
    const syq = 1 - cy

    const f = clamp(this.barRaw.x / Math.max(1, this.env.barW || 1), -1, 1)
    const barShift = m.barShiftMax * Math.sign(f) * easeOutCompose(Math.abs(f))

    return {
      mode: this.mode,
      index: this.index,
      time: this.time,
      xCenter: this.x.x,
      press,
      interactive: clamp(this.interactive.x, 0, 1),
      sx: this.sx.x * sxq,
      sy: this.sy.x * syq,
      barShift,
      themeMix: clamp(this.themeMix.x, 0, 1),
    }
  }
  run() {
    this._wantRun = true
    this._wake()
  }

  _wake() {
    if (!this._wantRun || this._active) return
    this._active = true
    let last = performance.now()
    const loop = now => {
      if (!this._active) return
      this.step(Math.min(now - last, 50) * this.clockRate)
      last = now
      this.env.onFrame?.(this.frameState())
      if (this._settledAll()) {
        this._active = false
        return
      }
      this._raf = requestAnimationFrame(loop)
    }
    this._raf = requestAnimationFrame(loop)
  }

  pause() {
    this._wantRun = false
    this._active = false
    cancelAnimationFrame(this._raf)
  }

  destroy() { this.pause() }
}
