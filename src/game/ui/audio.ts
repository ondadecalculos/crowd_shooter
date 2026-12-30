/** efeitos sonoros originais, sintetizados em tempo real (sem ficheiros) */
export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private last: Record<string, number> = {};
  unlock() {
    try { this.ctx ??= new AudioContext(); void this.ctx.resume(); } catch { this.ctx = null; }
  }
  play(name: 'shot' | 'boom' | 'gate' | 'hurt' | 'ability' | 'die' | 'click') {
    const c = this.ctx;
    if (!this.enabled || !c || c.state !== 'running') return;
    const gap = name === 'shot' ? 0.11 : 0.06;
    if (c.currentTime - (this.last[name] ?? -1) < gap) return;
    this.last[name] = c.currentTime;
    const [type, f0, f1, dur, vol] = ({
      shot: ['square', 520, 220, 0.05, 0.015], boom: ['sawtooth', 130, 35, 0.25, 0.08], gate: ['triangle', 440, 990, 0.22, 0.09],
      hurt: ['sawtooth', 220, 90, 0.12, 0.05], ability: ['sine', 200, 900, 0.35, 0.1], die: ['triangle', 300, 70, 0.1, 0.03], click: ['sine', 600, 500, 0.06, 0.05],
    } as const)[name];
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
  }
}
