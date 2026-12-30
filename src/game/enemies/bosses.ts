import { CFG } from '../../data/config';
import type { BossAttack } from '../../data/enemies';
import type { Enemy } from '../core/types';
import type { World } from '../core/world';

const W = CFG.width, Y = CFG.squadY;

export function bossPhase(e: Enemy) {
  const f = e.hp / e.maxHp;
  let p = 0;
  e.boss!.phases.forEach((ph, i) => { if (f <= ph.below) p = i; });
  return p;
}

/** executa um padrão; todos são sinalizados antes de causar dano */
export function bossAttack(w: World, e: Enemy, a: BossAttack) {
  const dmg = w.dmgMult;
  switch (a) {
    case 'slam':
      w.addHazard({ x: w.squad.x, y: Y, r: 72, delay: 1.3, damage: 22 * dmg });
      break;
    case 'volley':
      e.queue = 0.8; // aviso antes dos projéteis
      break;
    case 'summon':
      for (let i = 0; i < 6; i++) w.spawnEnemy(i % 3 === 0 ? 'walker' : 'swarm', e.x - 75 + i * 30, e.y + 40);
      break;
    case 'lanes': {
      const free = w.rng.int(4);
      for (let i = 0; i < 4; i++) if (i !== free) w.addHazard({ shape: 'rect', x: i * (W / 4), y: 0, w: W / 4, h: CFG.height, delay: 1.7, damage: 20 * dmg });
      break;
    }
    case 'pulse':
      if (w.rng.chance(0.5)) w.addHazard({ x: W / 2, y: Y, r: 105, delay: 1.5, damage: 24 * dmg });
      else for (const x of [30, W - 30]) w.addHazard({ x, y: Y, r: 110, delay: 1.5, damage: 24 * dmg });
      break;
    case 'rain':
      for (let i = 0; i < 6; i++) w.addHazard({ x: 30 + w.rng.next() * (W - 60), y: Y + w.rng.range(-10, 30), r: 36, delay: 1.2 + i * 0.22, damage: 14 * dmg });
      break;
  }
}

export function updateBoss(w: World, e: Enemy, dt: number) {
  const b = e.boss!;
  e.t += dt; e.noHit += dt; e.flash -= dt; e.open -= dt; e.slow -= dt;
  if (e.burn > 0) { e.burn -= dt; e.hp -= e.burnDps * dt * 0.5; e.noHit = 0; }
  if (e.corrode > 0) { e.corrode -= dt; e.hp -= e.corrodeDps * dt * 0.5; e.noHit = 0; }
  if (e.hp <= 0) { e.active = false; w.fx.push({ type: 'die', x: e.x, y: e.y, r: e.r * 2, color: b.color }); w.onBossDefeated(e); return; }
  if (e.y < 150) { e.y += 70 * dt; return; }
  e.wob += dt * (e.slow > 0 ? 0.35 : 0.7);
  e.x = W / 2 + Math.sin(e.wob) * 110;

  if (b.style === 'regen' && e.noHit > 1.5) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.025 * dt);

  const phase = bossPhase(e);
  if (phase > e.phase) {
    e.phase = phase; e.st = 1; e.tx = 1.6; e.atk = 2.4; e.queue = 0;
    w.fx.push({ type: 'text', x: W / 2, y: 230, text: `FASE ${phase + 1}`, color: b.color });
  }
  if (e.st === 1 && (e.tx -= dt) <= 0) e.st = 0; // transição invulnerável

  if (e.queue > 0 && (e.queue -= dt) <= 0) {
    const n = 5 + phase;
    for (let i = 0; i < n; i++) w.hostileShot(e.x, e.y + 20, w.squad.x + (i - (n - 1) / 2) * 55, Y, 165, 9 * w.dmgMult);
  }

  if (e.atk <= 0) e.atk = 1;
  if ((e.atk -= dt) <= 0.0001) {
    const list = b.phases[phase].attacks;
    const a = list[e.children++ % list.length];
    bossAttack(w, e, a);
    e.atk = Math.max(2.4, 3.6 - 0.02 * w.round) - phase * 0.2;
    // janela de vulnerabilidade
    if (b.style === 'shield' || b.style === 'warden') e.open = 2.2;
    if (b.style === 'brood' && a === 'summon') e.open = 3;
    if (b.style === 'regen' && a === 'pulse') e.open = 3;
  }
}
