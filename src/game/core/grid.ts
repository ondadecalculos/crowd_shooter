/** grelha espacial para colisões */
export class Grid<T extends { x: number; y: number }> {
  private cells = new Map<number, T[]>();
  constructor(private size = 50) {}
  private key(cx: number, cy: number) { return (cx + 64) * 1024 + (cy + 64); }
  clear() { this.cells.clear(); }
  insert(o: T) {
    const k = this.key(Math.floor(o.x / this.size), Math.floor(o.y / this.size));
    const c = this.cells.get(k);
    if (c) c.push(o); else this.cells.set(k, [o]);
  }
  query(x: number, y: number, r: number, out: T[] = []): T[] {
    out.length = 0;
    const s = this.size;
    for (let cx = Math.floor((x - r) / s); cx <= Math.floor((x + r) / s); cx++)
      for (let cy = Math.floor((y - r) / s); cy <= Math.floor((y + r) / s); cy++) {
        const c = this.cells.get(this.key(cx, cy));
        if (c) for (const o of c) out.push(o);
      }
    return out;
  }
}
