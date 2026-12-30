import { CFG } from '../../data/config';
import { ENEMY } from '../../data/enemies';
import { damageEnemy, kill } from '../combat/combat';
import type { Enemy } from '../core/types';
import type { World } from '../core/world';

const LINE = CFG.squadY - 18;

function status(w: World, e: Enemy, dt: number) {
  e.t += dt; e.noHit += dt;
  e.slow -= dt; e.flash -= dt; e.open -= dt; e.atk -= dt;
  if (e.burn > 0) { e.burn -= dt; e.hp -= e.burnDps * dt; e.noHit = 0; }
  if (e.corrode > 0) { e.corrode -= dt; e.hp -= e.corrodeDps * dt; e.noHit = 0; }
  if (e.hp <= 0) kill(w, e);
}

function advance(w: World, e: Enemy, dt: number, speed: number, stopY = LINE) {
  if (e.y < stopY) e.y = Math.min(stopY, e.y + speed * dt);
  if (e.y > CFG.squadY - 110) {
    const dx = w.squad.x - e.x;
    e.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * 0.9 * dt);
  }
}

function contact(w: World, e: Enemy) {
  if (e.atk > 0 || e.y < CFG.squadY - 45) return false;
  if (Math.abs(e.x - w.squad.x) > e.r + w.squad.halfWidth) return false;
  e.atk = 0.9;
  w.hurtArea(e.x, CFG.squadY, e.r + 8, e.dmg);
  return true;
}

export function updateEnemy(w: World, e: Enemy, dt: number) {
  status(w, e, dt);
  if (!e.active) return;
  const speed = e.speed * (e.slow > 0 ? 0.55 : 1);
  switch (e.kind) {
    case 'walker':
      advance(w, e, dt, speed); break;
    case 'runner':
      if (e.st === 0 && e.y > 170) { e.st = 1; e.t = 0; e.tx = w.squad.x; }
      if (e.st === 0) advance(w, e, dt, speed);
      else if (e.st === 1) { if (e.t > 0.7) e.st = 2; } // antecipação
      else { e.y = Math.min(LINE, e.y + speed * 3.6 * dt); e.x += Math.sign(e.tx - e.x) * Math.min(Math.abs(e.tx - e.x), 130 * dt); if (e.y >= LINE) advance(w, e, dt, speed); }
      break;
    case 'armored':
      advance(w, e, dt, speed); break;
    case 'colossus':
      advance(w, e, dt, speed);
      if (e.y > 260 && e.t > 4.5) { e.t = 0; w.addHazard({ x: w.squad.x, y: CFG.squadY, r: 58, delay: 1.3, damage: 16 * w.dmgMult }); }
      break;
    case 'jumper':
      if (e.st === 0) {
        advance(w, e, dt, speed);
        if (e.t > 3 && e.y > 100 && e.y < 430) {
          e.st = 1; e.t = 0; e.tx = w.squad.x;
          w.addHazard({ x: e.tx, y: CFG.squadY - 20, r: 48, delay: 1.1, damage: 12 * w.dmgMult });
        }
      } else if (e.t >= 1.1) { e.x = e.tx; e.y = CFG.squadY - 50; e.st = 0; e.t = -4; }
      break;
    case 'spitter':
      advance(w, e, dt, speed, 210);
      if (e.y >= 200 && e.t > 3) { e.t = 0; e.open = 0.6; e.st = 1; }
      if (e.st === 1 && e.t > 0.6) { e.st = 0; w.hostileShot(e.x, e.y, w.squad.x, CFG.squadY, 190, e.dmg); }
      break;
    case 'regenerator':
      advance(w, e, dt, speed);
      if (e.noHit > 2 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12 * dt);
      break;
    case 'swarm':
      e.wob += dt * 5;
      e.x = Math.max(8, Math.min(CFG.width - 8, e.x + Math.sin(e.wob) * 80 * dt));
      advance(w, e, dt, speed); break;
    case 'exploder':
      advance(w, e, dt, speed);
      if (e.st === 0 && e.y > CFG.squadY - 70 && Math.abs(e.x - w.squad.x) < 60) {
        e.st = 1; e.t = 0; e.speed = 0;
        w.addHazard({ x: e.x, y: e.y, r: 65, delay: 0.9, damage: e.dmg });
      }
      if (e.st === 1 && e.t >= 0.9) { e.active = false; w.onKill(e); w.fx.push({ type: 'die', x: e.x, y: e.y, r: 30, color: '#ff3b30' }); }
      return; // o dano vem da explosão sinalizada
    case 'summoner':
      advance(w, e, dt, speed, 250);
      if (e.t > 4.5 && e.children < 9) {
        e.t = 0;
        for (let i = -1; i <= 1; i++) if (w.spawnEnemy('swarm', e.x + i * 22, e.y + 14, { parent: e.uid })) e.children++;
      }
      if (e.children >= 9) advance(w, e, dt, speed);
      break;
    case 'parasite':
      advance(w, e, dt, speed);
      if (e.y > CFG.squadY - 40 && Math.abs(e.x - w.squad.x) < e.r + w.squad.halfWidth) {
        const free = w.squad.soldiers.filter(s => s.disabled <= 0);
        if (free.length) { const s = w.rng.pick(free); s.disabled = 6; w.hurtArea(w.squad.x + s.ox, CFG.squadY + s.oy, 3, e.dmg); w.fx.push({ type: 'text', x: e.x, y: CFG.squadY - 30, text: 'PARASITA!', color: '#ff77e9' }); }
        e.active = false;
      }
      return;
    case 'shadow': {
      const reveal = w.squad.countOf('droneop') > 0 ? 3.2 : 2.4;
      e.hidden = e.t % (reveal + 1.4) > reveal;
      advance(w, e, dt, speed * (e.hidden ? 1.2 : 1));
      if (e.hidden) return; // intangível também não ataca
      break;
    }
  }
  contact(w, e);
}

export const enemyName = (e: Enemy) => e.boss?.name ?? ENEMY[e.kind].name;
export { damageEnemy };
