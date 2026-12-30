import { CFG } from '../../data/config';
import { CLASS, type ClassId } from '../../data/classes';
import type { Soldier } from '../core/types';

export class Squad {
  x = CFG.width / 2;
  soldiers: Soldier[] = [];
  veteran = 0;        // bónus por recrutas acima do limite
  shield = 0;
  constructor(public hpMult = 1) {}

  get count() { return this.soldiers.length; }
  get totalHp() { return this.soldiers.reduce((a, s) => a + s.hp, 0); }
  get totalMaxHp() { return this.soldiers.reduce((a, s) => a + s.maxHp, 0); }
  get halfWidth() { return this.soldiers.reduce((a, s) => Math.max(a, Math.abs(s.ox)), 0) + 7; }

  add(cls: ClassId, n = 1): number {
    let added = 0;
    for (let i = 0; i < n; i++) {
      if (this.count >= CFG.maxSquad) { this.veteran = Math.min(CFG.veteranCap, this.veteran + 0.02); continue; }
      const hp = CLASS[cls].hp * this.hpMult;
      this.soldiers.push({ cls, hp, maxHp: hp, ox: 0, oy: 0, disabled: 0, flash: 0 });
      added++;
    }
    this.reform();
    return added;
  }

  /** retira n combatentes, mas deixa sempre pelo menos um */
  lose(n: number): number {
    const k = Math.max(0, Math.min(n, this.count - 1));
    this.soldiers.splice(this.count - k, k);
    this.reform();
    return k;
  }

  reform() {
    const n = this.count, cols = Math.min(8, Math.max(1, Math.ceil(Math.sqrt(n * 1.6))));
    // guardiões à frente
    this.soldiers.sort((a, b) => Number(b.cls === 'guardian') - Number(a.cls === 'guardian'));
    this.soldiers.forEach((s, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
      s.ox = (i % cols - (inRow - 1) / 2) * 14;
      s.oy = row * 13;
    });
  }

  heal(frac: number) { for (const s of this.soldiers) s.hp = Math.min(s.maxHp, s.hp + s.maxHp * frac); }

  countOf(cls: ClassId) { return this.soldiers.filter(s => s.cls === cls && s.disabled <= 0).length; }

  /** poder de fogo agregado, sublinear para evitar escaladas */
  power() {
    let p = 0;
    for (const s of this.soldiers) if (s.disabled <= 0) p += CLASS[s.cls].power;
    return Math.pow(p, 0.72) * (1 + this.veteran);
  }

  hurt(s: Soldier, dmg: number) {
    if (s.cls !== 'guardian' && this.soldiers.some(g => g.cls === 'guardian' && Math.abs(g.ox - s.ox) <= 30)) dmg *= 0.65;
    const absorbed = Math.min(this.shield, dmg);
    this.shield -= absorbed; dmg -= absorbed;
    s.hp -= dmg; s.flash = 0.15;
  }

  removeDead(): number {
    const before = this.count;
    this.soldiers = this.soldiers.filter(s => s.hp > 0);
    if (this.count !== before) this.reform();
    return before - this.count;
  }
}
