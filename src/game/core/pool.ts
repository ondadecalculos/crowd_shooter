/** reserva de objetos com limite máximo */
export class Pool<T extends { active: boolean }> {
  items: T[] = [];
  constructor(private make: () => T, public readonly max: number) {}
  get(): T | null {
    for (const i of this.items) if (!i.active) { i.active = true; return i; }
    if (this.items.length >= this.max) return null;
    const n = this.make(); n.active = true; this.items.push(n); return n;
  }
  get count() { let n = 0; for (const i of this.items) if (i.active) n++; return n; }
  clear() { for (const i of this.items) i.active = false; }
}
