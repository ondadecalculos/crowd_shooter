import { CFG } from '../../data/config';
import { ENEMY } from '../../data/enemies';
import type { Element } from '../../data/types';
import type { Enemy, Item, Shot } from '../core/types';
import type { World } from '../core/world';

export interface DamageOpts { element?: Element; crit?: boolean; area?: boolean; pierce?: boolean; depth?: number }

/** aplica dano a um inimigo tendo em conta escudos, imunidades e janelas de vulnerabilidade */
export function damageEnemy(w: World, e: Enemy, amount: number, o: DamageOpts = {}): number {
  if (!e.active || e.hidden) return 0;
  const element = o.element ?? 'kinetic';
  let m = 1;
  if (!e.boss) {
    if (ENEMY[e.kind].immune?.includes(element)) m *= 0.3;
    if (e.kind === 'armored' && !o.area && !o.pierce && element !== 'corrosive' && e.corrode <= 0) m *= 0.35;
  } else {
    const style = e.boss.style;
    if (style === 'shield') m *= e.open > 0 ? 1.4 : 0.3;
    if (style === 'brood' && e.open > 0) m *= 1.6;
    if (style === 'regen' && e.open > 0) m *= 1.8;
    if (style === 'warden' && e.open > 0) m *= 1.4;
    if (style === 'phases' && e.st === 1) m = 0;
  }
  if (e.corrode > 0) m *= 1.25;
  const dealt = amount * m;
  e.hp -= dealt; e.noHit = 0; e.flash = 0.08;
  if (element === 'cryo') e.slow = Math.max(e.slow, e.boss ? 0.5 : 1.8);
  if (element === 'corrosive') { e.corrode = 4; e.corrodeDps = Math.max(e.corrodeDps, amount * 0.6); }
  w.fx.push({ type: o.crit ? 'crit' : 'hit', x: e.x, y: e.y - e.r * 0.5, text: o.crit ? String(Math.round(dealt)) : undefined });
  if (e.hp <= 0) kill(w, e, o.depth ?? 0);
  return dealt;
}

export function kill(w: World, e: Enemy, depth = 0) {
  if (!e.active) return;
  e.active = false;
  w.fx.push({ type: 'die', x: e.x, y: e.y, r: e.r, color: e.boss?.color ?? ENEMY[e.kind].color });
  if (e.boss) { w.onBossDefeated(e); return; }
  w.onKill(e);
  if (e.kind === 'exploder') w.addHazard({ x: e.x, y: e.y, r: 55, delay: 0.55, damage: 14 * w.dmgMult, friendly: true });
  if (depth > 1) return; // sem cadeias infinitas
  const ice = w.level('iceblast');
  if (ice) {
    w.fx.push({ type: 'boom', x: e.x, y: e.y, r: 30 + ice * 12, color: '#8ee7ff' });
    for (const o of w.enemiesNear(e.x, e.y, 30 + ice * 12)) damageEnemy(w, o, 8 * ice * w.killScale, { element: 'cryo', area: true, depth: depth + 1 });
  }
  const arc = w.level('chainkill');
  if (arc) {
    const t = w.nearest(e.x, e.y, 110);
    if (t) { w.fx.push({ type: 'arc', x: e.x, y: e.y, x2: t.x, y2: t.y }); damageEnemy(w, t, 14 * arc * w.killScale, { element: 'energy', depth: depth + 1 }); }
  }
}

export function explode(w: World, x: number, y: number, r: number, dmg: number, element: Element, pull = 0) {
  w.fx.push({ type: 'boom', x, y, r, color: element === 'gravity' ? '#b07bff' : element === 'cryo' ? '#8ee7ff' : '#ff9a4d' });
  for (const e of w.enemiesNear(x, y, r)) {
    if (pull && !e.boss && e.kind !== 'colossus') {
      const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1, k = Math.min(d, pull);
      e.x += (dx / d) * k; e.y += (dy / d) * k;
    }
    damageEnemy(w, e, dmg, { element, area: true });
  }
  for (const it of w.items) if (!it.dead && Math.hypot(it.x - x, it.y - y) < r + it.r) damageItem(w, it, dmg);
}

const BREAKABLE = new Set(['crate', 'barrel', 'capsule', 'nest', 'cover']);
export function damageItem(w: World, it: Item, dmg: number) {
  if (it.dead || !BREAKABLE.has(it.kind)) return false;
  it.hp -= dmg;
  if (it.hp > 0) return true;
  it.dead = true;
  w.onItemBroken(it);
  return true;
}

function burst(w: World, s: Shot) {
  if (s.area) explode(w, s.x, s.y, s.area, s.dmg, s.element, s.pull);
}

export function updateShots(w: World, dt: number) {
  const q: Enemy[] = [];
  for (const s of w.shots.items) {
    if (!s.active) continue;
    if (s.hostile) { updateHostile(w, s, dt); continue; }
    if (s.mine) { updateMine(w, s, dt); continue; }
    if (s.homing) {
      const t = w.nearest(s.x, s.y, 260);
      if (t) {
        const speed = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), want = Math.atan2(t.y - s.y, t.x - s.x);
        let d = want - a; d = Math.atan2(Math.sin(d), Math.cos(d));
        const na = a + Math.max(-s.homing * dt, Math.min(s.homing * dt, d));
        s.vx = Math.cos(na) * speed; s.vy = Math.sin(na) * speed;
      }
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.life -= Math.hypot(s.vx, s.vy) * dt;
    if (s.x < 4 || s.x > CFG.width - 4) {
      if (s.bounce > 0) { s.bounce--; s.vx = -s.vx; s.x = Math.max(4, Math.min(CFG.width - 4, s.x)); s.hits.length = 0; }
      else { s.active = false; continue; }
    }
    if (s.life <= 0 || s.y < -30 || s.y > CFG.height) { burst(w, s); s.active = false; continue; }
    if (w.hitGate(s) || w.hitItem(s)) { if (s.area) burst(w, s); s.active = false; continue; }
    for (const e of w.grid.query(s.x, s.y, s.r + 50, q)) {
      if (!e.active || e.hidden || s.hits.includes(e.uid)) continue;
      if (Math.hypot(e.x - s.x, e.y - s.y) > e.r + s.r) continue;
      s.hits.push(e.uid);
      hitEnemy(w, s, e);
      if (!s.active) break;
    }
  }
}

function hitEnemy(w: World, s: Shot, e: Enemy) {
  const crit = w.rng.chance(s.critChance), dmg = s.dmg * (crit ? s.critMult : 1);
  if (s.knock && !e.boss && e.kind !== 'colossus') e.y -= s.knock;
  if (s.burn) { e.burn = 3; e.burnDps = Math.max(e.burnDps, s.dmg * 0.35); }
  if (s.area) explode(w, s.x, s.y, s.area, dmg, s.element, s.pull);
  else damageEnemy(w, e, dmg, { element: s.element, crit, pierce: s.pierce >= 2 });
  if (s.chain) {
    let from = e; const seen = new Set([e.uid]);
    for (let i = 0; i < s.chain; i++) {
      const t = w.nearest(from.x, from.y, 90, seen);
      if (!t) break;
      seen.add(t.uid);
      w.fx.push({ type: 'arc', x: from.x, y: from.y, x2: t.x, y2: t.y });
      damageEnemy(w, t, dmg * Math.pow(0.65, i + 1), { element: 'energy' });
      from = t;
    }
  }
  if (s.split) {
    // fragmentos não voltam a dividir-se
    for (let i = 0; i < s.split + 1; i++) {
      const a = -Math.PI / 2 + (i - s.split / 2) * 0.7;
      const c = w.spawnShot({ x: s.x, y: s.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, dmg: s.dmg * 0.35, life: 140, r: 3, color: s.color, element: s.element });
      if (c) c.hits.push(e.uid);
    }
    s.split = 0;
  }
  if (s.pierce > 0) s.pierce--; else s.active = false;
}

function updateMine(w: World, s: Shot, dt: number) {
  if (s.arm > 0) {
    s.arm -= dt; s.y += s.vy * dt; s.x += s.vx * dt;
    if (s.arm <= 0) s.vx = s.vy = 0;
    return;
  }
  s.life -= dt;
  const near = w.nearest(s.x, s.y, 34);
  if (near || s.life <= 0) { explode(w, s.x, s.y, s.area, s.dmg, s.element); s.active = false; }
}

function updateHostile(w: World, s: Shot, dt: number) {
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.y > CFG.height + 20 || s.x < -20 || s.x > CFG.width + 20) { s.active = false; return; }
  for (const so of w.squad.soldiers) {
    if (Math.hypot(w.squad.x + so.ox - s.x, CFG.squadY + so.oy - s.y) < s.r + 7) {
      w.hurtArea(s.x, s.y, 20, s.dmg); s.active = false; return;
    }
  }
}

export function updateHazards(w: World, dt: number) {
  for (const h of w.hazards) {
    h.delay -= dt;
    if (h.delay > 0) continue;
    if (h.shape === 'circle') {
      w.fx.push({ type: 'boom', x: h.x, y: h.y, r: h.r, color: '#ff5d5d' });
      w.hurtArea(h.x, h.y, h.r, h.damage);
      if (h.friendly) for (const e of w.enemiesNear(h.x, h.y, h.r)) damageEnemy(w, e, 30 * w.killScale, { element: 'thermal', area: true });
    } else {
      w.fx.push({ type: 'beam', x: h.x + h.w / 2, y: h.y, x2: h.x + h.w / 2, y2: h.y + h.h, r: h.w / 2, color: '#ff5d5d' });
      w.hurtRect(h.x, h.w, h.damage);
    }
  }
  w.hazards = w.hazards.filter(h => h.delay > 0);
}
