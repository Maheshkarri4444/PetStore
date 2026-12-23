export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const tell = (name, data = {}) => window.webkit?.messageHandlers?.petStore?.postMessage({ name, ...data });

/* values that glide to where they are told to go; nothing runs once they have all arrived */
export class Springs {
  constructor(values, onChange) { this.at = { ...values }; this.to = { ...values }; this.v = Object.fromEntries(Object.keys(values).map(k => [k, 0])); this.k = {}; this.onChange = onChange; this.last = 0; }
  tune(name, stiffness, damping) { this.k[name] = [stiffness, damping]; return this; }
  go(to) { Object.assign(this.to, to); if (calm) this.set(to); else this.start(); }
  set(to) { for (const k in to) { this.at[k] = this.to[k] = to[k]; this.v[k] = 0; } this.onChange(this.at); }
  start() { if (!this.last) { this.last = performance.now(); requestAnimationFrame(t => this.step(t)); } }
  step(t) {
    let dt = clamp((t - this.last)/1000, .001, .05), moving = false; this.last = t;
    for (const n in this.at) {
      const [s, d] = this.k[n] || [260, 30], span = Math.max(1, Math.abs(this.to[n]));
      for (let left = dt; left > 0; left -= .004) { const h = Math.min(left, .004); this.v[n] += ((this.to[n] - this.at[n])*s - this.v[n]*d)*h; this.at[n] += this.v[n]*h; }
      if (Math.abs(this.to[n] - this.at[n]) < span*2e-4 && Math.abs(this.v[n]) < span*2e-3) { this.at[n] = this.to[n]; this.v[n] = 0; } else moving = true;
    }
    this.onChange(this.at); if (moving) requestAnimationFrame(u => this.step(u)); else this.last = 0;
  }
}
