import { CFG } from '../../data/config';

/** controlos unificados: Pointer Events (toque/rato/caneta) e teclado */
export class Input {
  private pointer: number | null = null;
  private keys = new Set<string>();
  target: number | null = null;
  constructor(canvas: HTMLCanvasElement, onKey: (k: string) => void) {
    const toWorld = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * CFG.width; };
    canvas.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (this.pointer !== null) return; // um segundo dedo não rouba o movimento
      this.pointer = e.pointerId; this.target = toWorld(e);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* ignorar */ }
    });
    canvas.addEventListener('pointermove', e => { if (e.pointerId === this.pointer) this.target = toWorld(e); });
    const up = (e: PointerEvent) => { if (e.pointerId === this.pointer) this.pointer = null; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) { this.keys.add(k); this.target = null; e.preventDefault(); }
      else if (!e.repeat) onKey(k);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.reset());
    for (const ev of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(ev, e => e.preventDefault());
  }
  get axis() {
    return (this.keys.has('arrowright') || this.keys.has('d') ? 1 : 0) - (this.keys.has('arrowleft') || this.keys.has('a') ? 1 : 0);
  }
  reset() { this.keys.clear(); this.pointer = null; this.target = null; }
}
