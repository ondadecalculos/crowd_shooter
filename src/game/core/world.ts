import { bossHpFactor, CFG, damageFactor, densityFactor, hpFactor, speedFactor, toughness } from '../../data/config';
import { CLASS, type ClassId } from '../../data/classes';
import { ENEMY } from '../../data/enemies';
import { ENVIRONMENTS, EVENTS, OBJECTIVES } from '../../data/environments';
import type { UpgradeId } from '../../data/upgrades';
import { WEAPON, WEAPONS } from '../../data/weapons';
import type { Behavior, Rarity } from '../../data/types';
import { damageEnemy, damageItem, explode, updateHazards, updateShots } from '../combat/combat';
import { pickWave, planRound, type RoundPlan } from '../directors/director';
import { updateBoss } from '../enemies/bosses';
import { updateEnemy } from '../enemies/behaviors';
import { chosenGate, makeGatePair, shootGate } from '../gates/gates';
import { rollChoices, type Build, type Choice } from '../progression/upgrades';
import { Squad } from '../squad/squad';
import type { Save } from '../storage/save';
import { addMod, computeStats, diminish, newWeapon, noBonuses, type Stats, type WeaponInstance } from '../weapons/stats';
import { Grid } from './grid';
import { Pool } from './pool';
import { Rng } from './rng';
import { canGo, isSimulating, type GameState } from './state';
import type { Enemy, Fx, GatePair, Hazard, Item, ItemKind, Shot, Soldier } from './types';

export type Mode = 'campaign' | 'survival';
export type AbilityId = 'shockwave' | 'shield' | 'repair' | 'orbital';
export const ABILITIES: { id: AbilityId; name: string; icon: string; cd: number }[] = [
  { id: 'shockwave', name: 'Onda', icon: '◠', cd: 18 },
  { id: 'shield', name: 'Escudo', icon: '⛨', cd: 24 },
  { id: 'repair', name: 'Reparar', icon: '✚', cd: 28 },
  { id: 'orbital', name: 'Orbital', icon: '☄', cd: 32 },
];
export interface Options { mode: Mode; env: number; save: Save; seed: number }
export interface RunStats { kills: number; bosses: number; cores: number; xp: number; score: number; upgrades: string[] }

const newShot = (): Shot => ({ active: false, hostile: false, mine: false, x: 0, y: 0, vx: 0, vy: 0, dmg: 0, critChance: 0, critMult: 2, life: 0, r: 4, color: '#fff', element: 'kinetic', pierce: 0, area: 0, bounce: 0, knock: 0, homing: 0, chain: 0, pull: 0, split: 0, arm: 0, burn: false, hits: [] });
const newEnemy = (): Enemy => ({ active: false, uid: 0, kind: 'walker', boss: null, elite: false, x: 0, y: 0, hp: 1, maxHp: 1, r: 10, speed: 0, dmg: 0, t: 0, st: 0, atk: 0, tx: 0, wob: 0, slow: 0, burn: 0, burnDps: 0, corrode: 0, corrodeDps: 0, noHit: 0, hidden: false, flash: 0, children: 0, parent: 0, phase: 0, open: 0, queue: 0, risk: false });

export class World {
  state: GameState = 'MENU';
  private resume: GameState = 'COMBAT';
  mode: Mode = 'campaign';
  env = 0;
  rng = new Rng(1);
  round = 1;
  plan!: RoundPlan;
  squad = new Squad();
  build: Build = { main: newWeapon('rifle'), aux: [], levels: {}, unlockedWeapons: ['rifle'], unlockedClasses: ['recruit'] };
  shots = new Pool(newShot, CFG.maxShots);
  enemies = new Pool(newEnemy, CFG.maxEnemies);
  grid = new Grid<Enemy>();
  hazards: Hazard[] = [];
  gates: GatePair[] = [];
  items: Item[] = [];
  fx: Fx[] = [];
  choices: Choice[] = [];
  stats: RunStats = { kills: 0, bosses: 0, cores: 0, xp: 0, score: 0, upgrades: [] };
  abilities: Record<AbilityId, number> = { shockwave: 0, shield: 0, repair: 0, orbital: 0 };
  overdrive = 0; overdriveTime = 0;
  roundTime = 0; introTime = 0; budget = 0; budgetStart = 0; gateIndex = 0;
  buffs = { haste: 0, slow: 0, drone: 0 };
  runBonus = noBonuses();
  message = '';
  private spawnTimer = 0; private uid = 0; private timers: Record<string, number> = {};
  private fireState = new Map<string, { cd: number; clip: number; reload: number }>();
  private permDmg = 0; private loot = 1; private weaponLevels: Record<string, number> = {};
  private orbital: { x: number; y: number; t: number } | null = null;
  private objectiveFailed = false;
  private killsForHeal = 0;

  get dmgMult() { return damageFactor(this.round); }
  /** escala dos efeitos passivos para não ficarem obsoletos */
  get killScale() { return hpFactor(this.round) * Math.sqrt(toughness(this.round)); }
  level(id: UpgradeId) { return this.build.levels[id] ?? 0; }

  setState(s: GameState) {
    if (!canGo(this.state, s)) throw new Error(`Transição inválida ${this.state} → ${s}`);
    this.state = s;
  }
  pause() { if (this.state === 'ROUND_INTRO' || isSimulating(this.state)) { this.resume = this.state; this.setState('PAUSED'); } }
  unpause() { if (this.state === 'PAUSED') this.setState(this.resume); }
  quit() { if (this.state !== 'MENU') { this.state = 'MENU'; this.reset(); } }

  private reset() {
    this.shots.clear(); this.enemies.clear(); this.grid.clear();
    this.hazards = []; this.gates = []; this.items = []; this.fx = []; this.choices = [];
    this.fireState.clear(); this.timers = {}; this.orbital = null;
    this.abilities = { shockwave: 0, shield: 0, repair: 0, orbital: 0 };
    this.overdrive = this.overdriveTime = 0;
    this.buffs = { haste: 0, slow: 0, drone: 0 };
    this.stats = { kills: 0, bosses: 0, cores: 0, xp: 0, score: 0, upgrades: [] };
    this.runBonus = noBonuses(); this.killsForHeal = 0; this.message = '';
  }

  start(o: Options) {
    if (this.state !== 'MENU') this.quit();
    this.reset();
    this.setState('PREPARATION');
    const p = o.save.perms;
    this.mode = o.mode; this.env = o.env; this.rng = new Rng(o.seed);
    this.permDmg = 0.04 * (p.dmg ?? 0); this.loot = 1 + 0.1 * (p.loot ?? 0); this.weaponLevels = o.save.weaponLevels;
    this.build = {
      main: newWeapon(o.save.loadout.weapon, o.save.weaponLevels[o.save.loadout.weapon] ?? 0),
      aux: [], levels: {}, unlockedWeapons: [...o.save.weapons], unlockedClasses: [...o.save.classes],
    };
    this.squad = new Squad(1 + 0.06 * (p.hp ?? 0));
    this.squad.add('recruit', 4 + (p.start ?? 0));
    this.squad.shield = 15 * (p.shield ?? 0);
    this.startRound(1);
  }

  startRound(round: number) {
    this.round = round;
    this.plan = planRound(round, this.rng);
    this.budget = this.budgetStart = this.plan.budget;
    this.roundTime = 0; this.introTime = 1.6; this.gateIndex = 0; this.spawnTimer = 1;
    this.shots.clear(); this.enemies.clear(); this.hazards = []; this.gates = []; this.items = []; this.orbital = null;
    this.objectiveFailed = false;
    this.setState('ROUND_INTRO');
    this.message = [this.plan.boss ? `CHEFE: ${this.plan.boss.name}` : '', EVENTS[this.plan.event], OBJECTIVES[this.plan.objective]].filter(Boolean).join(' · ')
      || ENVIRONMENTS[this.env].name;
    this.placeItems();
  }

  private addItem(kind: ItemKind, x: number, y: number, hp = 1, r = 14, vy = 0) {
    this.items.push({ kind, x, y, vy, hp, maxHp: hp, r, dead: false, t: 0 });
  }

  private placeItems() {
    const h = hpFactor(this.round);
    if (this.plan.objective === 'capsule') this.addItem('guard', this.rng.pick([60, 340]), CFG.squadY - 110, 100, 20);
    if (this.plan.objective === 'nest') this.addItem('nest', this.rng.range(80, 320), 90, 220 * h, 26);
    if (this.round >= 2 && !this.plan.boss) {
      const env = ENVIRONMENTS[this.env];
      if (env.obstacle === 'pillar' || env.obstacle === 'ice') this.addItem('cover', this.rng.range(60, 340), this.rng.range(240, 380), 70 * h, 18);
      if (env.obstacle === 'barrel' || env.obstacle === 'spore') this.addItem('barrel', this.rng.range(50, 350), this.rng.range(180, 330), 20 * h, 14);
    }
  }

  // ---------------------------------------------------------------- ciclo
  step(dt: number) {
    if (this.state === 'ROUND_INTRO') {
      if ((this.introTime -= dt) <= 0) {
        this.setState(this.plan.boss ? 'BOSS' : 'COMBAT');
        if (this.plan.boss) this.spawnBoss();
      }
      return;
    }
    if (!isSimulating(this.state)) return;
    this.roundTime += dt;
    this.tickTimers(dt);
    this.direct(dt);
    this.grid.clear();
    for (const e of this.enemies.items) if (e.active) this.grid.insert(e);
    this.fire(dt);
    this.classActions(dt);
    for (const e of this.enemies.items) if (e.active) e.boss ? updateBoss(this, e, dt) : updateEnemy(this, e, dt);
    updateShots(this, dt);
    updateHazards(this, dt);
    this.updateGates(dt);
    this.updateItems(dt);
    this.bury();
    if (isSimulating(this.state)) this.checkRoundEnd();
  }

  private bury() {
    this.squad.removeDead();
    if (this.squad.count === 0 && isSimulating(this.state)) this.setState('GAME_OVER');
  }

  private tickTimers(dt: number) {
    for (const k of Object.keys(this.abilities) as AbilityId[]) this.abilities[k] = Math.max(0, this.abilities[k] - dt);
    this.overdriveTime = Math.max(0, this.overdriveTime - dt);
    this.buffs.haste -= dt; this.buffs.slow -= dt; this.buffs.drone -= dt;
    for (const s of this.squad.soldiers) { s.disabled -= dt; s.flash -= dt; }
    if (this.orbital && (this.orbital.t -= dt) <= 0) {
      explode(this, this.orbital.x, this.orbital.y, 110, 170 * hpFactor(this.round), 'energy');
      this.orbital = null;
    }
  }

  private every(key: string, period: number, dt: number) {
    const t = (this.timers[key] ?? period) - dt;
    if (t <= 0) { this.timers[key] = period; return true; }
    this.timers[key] = t;
    return false;
  }

  // ---------------------------------------------------------------- diretor
  private direct(dt: number) {
    const p = this.plan;
    if (this.gateIndex < p.gates.length && this.roundTime >= p.gates[this.gateIndex]) {
      this.gates.push(makeGatePair(this.rng, this.round)); this.gateIndex++;
    }
    if (this.round >= 2 && this.every('drop', 9, dt)) {
      const kind = this.rng.pick(['crate', 'crate', 'capsule', 'barrel', 'medkit', 'shieldkit', 'xp'] as const);
      this.addItem(kind, this.rng.range(40, 360), -20, (kind === 'capsule' ? 40 : 30) * hpFactor(this.round), 14, 45);
    }
    if (p.objective === 'wave' && this.budget <= 0 && !this.timers.waveDone) {
      this.timers.waveDone = 1;
      this.message = 'Vaga especial!';
      for (let i = 0; i < 4; i++) this.spawnEnemy(this.round >= 6 ? 'armored' : 'runner', 60 + i * 90, -20, { elite: true });
    }
    const nest = this.items.find(i => i.kind === 'nest' && !i.dead);
    if (nest && this.every('nest', 3.5, dt)) this.spawnEnemy('swarm', nest.x, nest.y + 20);
    if (this.budget <= 0 || (this.spawnTimer -= dt) > 0) return;
    this.spawnTimer = p.interval * 2.2;
    const alive: Record<string, number> = {};
    for (const e of this.enemies.items) if (e.active) alive[e.kind] = (alive[e.kind] ?? 0) + 1;
    const wave = pickWave(p, this.env, this.budget, alive, this.rng);
    const cx = this.rng.range(50, CFG.width - 50);
    let i = 0;
    for (const kind of wave) {
      const elite = (p.event === 'elites' && this.rng.chance(0.18)) || (this.round >= 25 && this.rng.chance(0.08));
      const x = Math.max(16, Math.min(CFG.width - 16, cx + this.rng.range(-90, 90)));
      if (this.spawnEnemy(kind, x, -20 - i++ * 16, { elite })) this.budget -= ENEMY[kind].cost;
      else break;
    }
    if (!wave.length) this.budget = 0;
  }

  spawnEnemy(kind: Behavior, x: number, y: number, o: { elite?: boolean; parent?: number; risk?: boolean } = {}): Enemy | null {
    const e = this.enemies.get();
    if (!e) return null;
    const d = ENEMY[kind], elite = !!o.elite;
    Object.assign(e, newEnemy(), {
      active: true, uid: ++this.uid, kind, elite, x, y, r: d.radius * (elite ? 1.3 : 1),
      hp: d.hp * hpFactor(this.round) * toughness(this.round) * (elite ? 2.5 : 1), speed: d.speed * speedFactor(this.round),
      dmg: d.damage * damageFactor(this.round) * (elite ? 1.4 : 1), parent: o.parent ?? 0, risk: !!o.risk, wob: this.rng.next() * 6,
    });
    e.maxHp = e.hp;
    return e;
  }

  private spawnBoss() {
    const b = this.plan.boss!;
    // abre espaço caso o limite esteja ocupado
    const e = this.enemies.get();
    if (!e) return;
    const hp = b.hp * bossHpFactor(this.round) * toughness(this.round);
    Object.assign(e, newEnemy(), { active: true, uid: ++this.uid, boss: b, x: CFG.width / 2, y: -b.radius, r: b.radius, hp, maxHp: hp, atk: 2 });
    this.message = b.hint;
  }

  get boss() { return this.enemies.items.find(e => e.active && e.boss) ?? null; }

  enemiesNear(x: number, y: number, r: number) {
    return this.enemies.items.filter(e => e.active && !e.hidden && Math.hypot(e.x - x, e.y - y) < r + e.r);
  }
  nearest(x: number, y: number, max: number, skip?: Set<number>) {
    let best: Enemy | null = null, bd = max;
    for (const e of this.enemies.items) {
      if (!e.active || e.hidden || e.y < -10 || skip?.has(e.uid)) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  addHazard(h: Partial<Hazard> & { x: number; y: number; delay: number; damage: number }) {
    this.hazards.push({ shape: 'circle', r: 40, w: 0, h: 0, friendly: false, ...h, total: h.delay });
  }

  hurtArea(x: number, y: number, r: number, dmg: number) {
    let hit = 0;
    for (const s of this.squad.soldiers)
      if (Math.hypot(this.squad.x + s.ox - x, CFG.squadY + s.oy - y) < r + 6) { this.hurt(s, dmg); hit++; }
    // garante que um contacto junto ao esquadrão atinge alguém
    if (!hit && y >= CFG.squadY - 45 && Math.abs(x - this.squad.x) < r + this.squad.halfWidth && this.squad.count) {
      const s = this.squad.soldiers.reduce((a, b) => (Math.abs(this.squad.x + a.ox - x) <= Math.abs(this.squad.x + b.ox - x) ? a : b));
      this.hurt(s, dmg);
    }
  }
  hurtRect(x: number, w: number, dmg: number) {
    for (const s of this.squad.soldiers) { const sx = this.squad.x + s.ox; if (sx >= x && sx < x + w) this.hurt(s, dmg); }
  }
  private hurt(s: Soldier, dmg: number) {
    this.squad.hurt(s, dmg);
    this.fx.push({ type: 'hurt', x: this.squad.x + s.ox, y: CFG.squadY + s.oy });
  }

  onKill(e: Enemy) {
    const d = ENEMY[e.kind];
    this.stats.kills++; this.stats.score += Math.round(d.cost * 10 * (e.elite ? 3 : 1));
    this.stats.xp += d.xp * 0.5;
    this.stats.cores += 0.25 * d.cost * (e.elite ? 3 : 1) * this.loot * (this.plan.event === 'bounty' ? 2 : 1);
    this.overdrive += (1 + 0.3 * this.level('overdrive')) * 0.025;
    if (this.overdrive >= 1) { this.overdrive = 0; this.overdriveTime = 6; this.fx.push({ type: 'text', x: CFG.width / 2, y: 330, text: 'SOBRECARGA!', color: '#ffe27a' }); }
    const v = this.level('vampire');
    if (v && ++this.killsForHeal >= 15) { this.killsForHeal = 0; this.squad.heal(0.08 * v); }
    if (e.risk) { this.stats.cores += 8; if (!this.enemies.items.some(o => o.active && o.risk)) this.raiseRarity(); }
    if (e.parent) { const p = this.enemies.items.find(o => o.active && o.uid === e.parent); if (p) p.children--; }
  }

  onBossDefeated(e: Enemy) {
    this.stats.bosses++; this.stats.kills++;
    this.stats.score += 500 + this.round * 40; this.stats.xp += 60 + this.round * 2;
    this.stats.cores += (50 + this.round * 2) * this.loot;
    this.budget = 0; this.hazards = [];
    for (const s of this.shots.items) if (s.hostile) s.active = false;
    for (const o of this.enemies.items) if (o.active && o !== e) o.active = false;
    this.raiseRarity();
    this.squad.add('recruit', 3); this.squad.heal(0.3);
  }

  private raiseRarity() {
    const m = this.build.main;
    if (m.rarity < 4) { m.rarity = (m.rarity + 1) as Rarity; this.fx.push({ type: 'text', x: CFG.width / 2, y: 370, text: 'Arma melhorada!', color: '#ffb43a' }); }
    else this.runBonus.damage += 0.1;
  }

  // ---------------------------------------------------------------- armas
  bonuses() {
    const b = noBonuses(), l = (id: UpgradeId) => this.level(id);
    b.damage = 0.12 * l('damage') + this.permDmg + this.runBonus.damage;
    b.rate = 0.12 * l('rate') + this.runBonus.rate;
    b.crit = 0.06 * l('crit'); b.critMult = 0.2 * l('crit');
    b.range = 0.12 * l('range'); b.pierce = l('pierce'); b.proj = 2 * l('triple') + this.runBonus.proj; b.split = l('split');
    return b;
  }
  get rateMult() {
    return (this.overdriveTime > 0 ? 1.8 : 1) * (this.buffs.slow > 0 ? 0.7 : 1);
  }

  private fire(dt: number) {
    const b = this.bonuses(), power = this.squad.power();
    if (!power) return;
    const list: { w: WeaponInstance; main: boolean }[] = [{ w: this.build.main, main: true }, ...this.build.aux.map(w => ({ w, main: false }))];
    list.forEach(({ w, main }, slot) => {
      const s = computeStats(w, b);
      const st = this.fireState.get(slot + w.id) ?? { cd: 0.2 * slot, clip: s.clip, reload: 0 };
      this.fireState.set(slot + w.id, st);
      if (st.reload > 0) { if ((st.reload -= dt) <= 0) st.clip = s.clip; return; }
      if ((st.cd -= dt) > 0) return;
      st.cd += 1 / (s.rate * this.rateMult);
      if (st.cd < 0) st.cd = 0;
      const streams = main ? Math.min(CFG.maxStreams, this.squad.count, Math.max(1, Math.floor(60 / (s.rate * s.count)))) : 1;
      const mult = (main ? power : power * 0.45) / streams;
      const ready = this.squad.soldiers.filter(so => so.disabled <= 0);
      for (let i = 0; i < streams; i++) {
        const so = ready[Math.floor((i * ready.length) / streams)];
        if (!so) break;
        const ox = main ? so.ox : (slot === 1 ? -1 : 1) * (this.squad.halfWidth + 6);
        this.shoot(s, this.squad.x + ox, CFG.squadY + (main ? so.oy : 0) - 8, mult);
      }
      this.fx.push({ type: 'shot', x: this.squad.x, y: CFG.squadY - 10, color: s.color });
      if (s.clip && --st.clip <= 0) st.reload = s.reload;
    });
    const drones = this.level('drone') + (this.buffs.drone > 0 ? 1 : 0);
    if (drones && this.every('drone', 0.55, dt)) for (let i = 0; i < drones; i++) this.autoShot(this.squad.x + (i % 2 ? 40 : -40) * (1 + i / 3), CFG.squadY - 40, 7 * hpFactor(this.round) ** 0.6, '#6ad1ff');
  }

  private autoShot(x: number, y: number, dmg: number, color: string) {
    const t = this.nearest(x, y, 480);
    if (!t) return;
    const a = Math.atan2(t.y - y, t.x - x);
    this.spawnShot({ x, y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, dmg, life: 700, color, element: 'energy', homing: 5, r: 3 });
  }

  spawnShot(p: Partial<Shot>): Shot | null {
    const s = this.shots.get();
    if (!s) return null;
    const hits = s.hits; hits.length = 0;
    Object.assign(s, newShot(), p, { active: true, hits });
    return s;
  }

  hostileShot(x: number, y: number, tx: number, ty: number, speed: number, dmg: number) {
    const a = Math.atan2(ty - y, tx - x);
    this.spawnShot({ hostile: true, x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg, r: 7, color: '#ff4d6d' });
  }

  shoot(s: Stats, x: number, y: number, mult: number) {
    const base = { dmg: s.damage * mult, critChance: s.critChance, critMult: s.critMult, color: s.color, element: s.element, area: s.area, burn: s.burn };
    if (s.delivery === 'beam') { this.beam(s, x, y, base.dmg); return; }
    if (s.delivery === 'mine') {
      for (let i = 0; i < s.count; i++) {
        const tx = (i - (s.count - 1) / 2) * 90 + this.rng.range(-30, 30);
        this.spawnShot({ ...base, mine: true, x, y, vx: tx, vy: -s.range * this.rng.range(0.6, 1.3), arm: 0.7, life: 7, r: 8 });
      }
      return;
    }
    const drone = s.delivery === 'drone';
    for (let i = 0; i < s.count; i++) {
      let a = -Math.PI / 2 + (i - (s.count - 1) / 2) * s.spread, sx = x;
      if (s.bounce) a += this.rng.range(-0.55, 0.55);
      else a += this.rng.range(-0.02, 0.02);
      if (drone) sx = this.squad.x + (i % 2 ? 1 : -1) * (48 + 10 * i);
      this.spawnShot({
        ...base, x: sx, y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, life: s.range,
        r: s.element === 'sonic' ? 16 : s.area ? 7 : 4, pierce: s.pierce, bounce: s.bounce, knock: s.knockback,
        homing: s.homing, chain: s.chain, pull: s.pull, split: s.split,
      });
    }
  }

  private beam(s: Stats, x: number, y: number, dmg: number) {
    const width = s.pierce >= 50 ? 9 : 4;
    const line = this.enemies.items
      .filter(e => e.active && !e.hidden && e.y < y && e.y > y - s.range && Math.abs(e.x - x) < e.r + width)
      .sort((a, b) => b.y - a.y);
    const max = 1 + s.pierce, hit = line.slice(0, max);
    let end = hit.length === max ? hit[hit.length - 1].y : y - s.range;
    for (const e of hit) {
      const crit = this.rng.chance(s.critChance);
      if (s.burn) { e.burn = 2; e.burnDps = Math.max(e.burnDps, dmg * 0.3); }
      damageEnemy(this, e, dmg * (crit ? s.critMult : 1), { element: s.element, crit, pierce: s.pierce >= 50 });
    }
    if (hit.length < max) {
      for (const g of this.gates) if (!g.used && g.y > end && g.y < y) { shootGate(x < CFG.width / 2 ? g.left : g.right); }
      for (const it of this.items) if (!it.dead && it.y < y && it.y > end && Math.abs(it.x - x) < it.r + width && damageItem(this, it, dmg)) { end = it.y; break; }
    }
    this.fx.push({ type: 'beam', x, y, x2: x, y2: end, r: width / 2, color: s.color });
  }

  hitGate(s: Shot) {
    for (const g of this.gates) {
      if (g.used || Math.abs(s.y - g.y) > 18) continue;
      if (shootGate(s.x < CFG.width / 2 ? g.left : g.right)) return true;
    }
    return false;
  }
  hitItem(s: Shot) {
    for (const it of this.items) if (!it.dead && Math.hypot(it.x - s.x, it.y - s.y) < it.r + s.r && damageItem(this, it, s.dmg)) return true;
    return false;
  }

  private classActions(dt: number) {
    const n = (c: ClassId) => this.squad.countOf(c);
    const k = hpFactor(this.round) ** 0.6, x = this.squad.x, y = CFG.squadY - 14;
    const sn = n('sniper');
    if (sn && this.every('sniper', 1.6, dt)) {
      let t: Enemy | null = null;
      for (const e of this.enemies.items) if (e.active && !e.hidden && e.y > 0 && (!t || (e.boss || e.elite ? 1e9 : e.hp) > (t.boss || t.elite ? 1e9 : t.hp))) t = e;
      if (t) { const a = Math.atan2(t.y - y, t.x - x); this.spawnShot({ x, y, vx: Math.cos(a) * 1100, vy: Math.sin(a) * 1100, dmg: 28 * sn ** 0.72 * k, life: 800, color: '#e8f1ff', pierce: 2 }); }
    }
    const dm = n('demolisher');
    if (dm && this.every('demo', 2.4, dt)) this.spawnShot({ x, y, vx: 0, vy: -340, dmg: 20 * dm ** 0.72 * k, life: 420, r: 7, area: 60, color: '#ff9d4d', element: 'thermal' });
    const md = n('medic');
    if (md && this.every('medic', 2, dt)) this.squad.heal(Math.min(0.12, 0.03 * md));
    const en = n('engineer');
    if (en && this.every('engineer', 5, dt)) this.dropMine(30 * en ** 0.72 * k);
    const dr = n('droneop');
    if (dr && this.every('droneop', 0.9, dt)) this.autoShot(x, y - 40, 9 * dr ** 0.72 * k, '#b388ff');
    const m = this.level('mines');
    if (m && this.every('mines', 4 / m, dt)) this.dropMine(36 * k);
  }
  private dropMine(dmg: number) {
    this.spawnShot({ mine: true, x: this.squad.x, y: CFG.squadY - 60, vx: this.rng.range(-70, 70), vy: -90, arm: 0.6, life: 8, r: 8, dmg, area: 65, color: '#ffd23f', element: 'thermal' });
  }

  // ---------------------------------------------------------------- portais e itens
  private updateGates(dt: number) {
    for (const g of this.gates) {
      g.y += 68 * dt;
      if (!g.used && g.y >= CFG.squadY - 16) { g.used = true; this.applyGate(chosenGate(g, this.squad.x)); }
    }
    this.gates = this.gates.filter(g => !g.used);
  }

  applyGate(g: GatePair['left']) {
    const s = this.squad, v = g.value;
    let text = g.spec.label;
    switch (g.spec.kind) {
      case 'add': s.add('recruit', v); text = `+${v}`; break;
      case 'mult': s.add('recruit', Math.min(CFG.multiplierGainCap, Math.round(s.count * (v - 1)))); break;
      case 'rate': this.runBonus.rate += v; break;
      case 'damage': this.runBonus.damage += v; break;
      case 'proj': this.runBonus.proj = Math.min(3, this.runBonus.proj + 1); break;
      case 'rarity': this.raiseRarity(); break;
      case 'shield': s.shield = Math.min(200, s.shield + v); break;
      case 'heal': s.heal(v); break;
      case 'drone': this.buffs.drone = v; break;
      case 'haste': this.buffs.haste = v; break;
      case 'lose': s.lose(v); break;
      case 'slow': this.buffs.slow = v; break;
      case 'risk': for (let i = 0; i < v; i++) this.spawnEnemy('runner', 60 + i * 90, -30, { elite: i < 2, risk: true }); break;
      case 'sacrifice':
        if (s.shield >= v) {
          s.shield -= v;
          const rare = WEAPONS.filter(w => w.rarity >= 2 && w.id !== this.build.main.id);
          const w = this.rng.pick(rare);
          this.equip(w.id, 'main'); text = w.name;
        } else text = 'Sem escudo: nada acontece';
        break;
    }
    this.fx.push({ type: 'gate', x: s.x, y: CFG.squadY - 40, text, color: g.spec.good ? '#5fe08a' : '#ff5d5d' });
  }

  private updateItems(dt: number) {
    for (const it of this.items) {
      if (it.dead) continue;
      it.t += dt;
      it.y += it.vy * dt;
      if (it.kind === 'guard') {
        for (const e of this.enemies.items) if (e.active && !e.boss && Math.hypot(e.x - it.x, e.y - it.y) < e.r + it.r + 14) it.hp -= e.dmg * dt;
        // atrai os inimigos próximos
        for (const e of this.enemies.items) if (e.active && !e.boss && e.y < it.y && it.y - e.y < 170) e.x += Math.sign(it.x - e.x) * 22 * dt;
        if (it.hp <= 0) { it.dead = true; this.objectiveFailed = true; this.message = 'Cápsula perdida'; }
      }
      if (it.kind === 'cover') for (const e of this.enemies.items) if (e.active && !e.boss && Math.hypot(e.x - it.x, e.y - it.y) < e.r + it.r) e.x += (e.x < it.x ? -1 : 1) * 60 * dt;
      if (it.vy && Math.abs(it.y - CFG.squadY) < 20 && Math.abs(it.x - this.squad.x) < this.squad.halfWidth + it.r) this.collect(it);
      if (it.y > CFG.height + 30) it.dead = true;
    }
    this.items = this.items.filter(i => !i.dead);
  }

  private collect(it: Item) {
    const say = (t: string) => this.fx.push({ type: 'gate', x: it.x, y: CFG.squadY - 30, text: t, color: '#5fe08a' });
    if (it.kind === 'medkit') { this.squad.heal(0.3); say('Cura'); }
    else if (it.kind === 'shieldkit') { this.squad.shield = Math.min(200, this.squad.shield + 35); say('Escudo'); }
    else if (it.kind === 'xp') { this.stats.xp += 12; this.stats.cores += 3 * this.loot; say('+XP'); }
    else if (it.kind === 'core') { this.stats.cores += 6 * this.loot; say('+núcleos'); }
    else return;
    it.dead = true;
  }

  onItemBroken(it: Item) {
    const h = hpFactor(this.round);
    this.fx.push({ type: 'die', x: it.x, y: it.y, r: it.r, color: '#ffd23f' });
    if (it.kind === 'barrel') explode(this, it.x, it.y, 80, 60 * h, 'thermal');
    else if (it.kind === 'capsule') { const k = this.rng.pick(this.build.unlockedClasses); this.squad.add(k, 2); this.fx.push({ type: 'text', x: it.x, y: it.y, text: `+2 ${CLASS[k].name}`, color: '#5fe08a' }); }
    else if (it.kind === 'crate') {
      if (this.rng.chance(0.3)) {
        const pool = this.build.unlockedWeapons.filter(id => id !== this.build.main.id && !this.build.aux.some(a => a.id === id));
        if (pool.length) {
          const id = this.rng.pick(pool);
          this.equip(id, this.build.aux.length < 2 ? 'aux' : 'main');
          this.fx.push({ type: 'text', x: it.x, y: it.y, text: WEAPON[id].name, color: WEAPON[id].color });
          return;
        }
      }
      this.addItem(this.rng.pick(['medkit', 'core', 'shieldkit'] as const), it.x, it.y, 1, 12, 90);
    } else if (it.kind === 'nest') { this.stats.cores += 20 * this.loot; this.stats.xp += 30; this.message = 'Ninho destruído'; }
  }

  equip(id: string, slot: 'main' | 'aux') {
    const w = newWeapon(id, this.weaponLevels[id] ?? 0);
    if (slot === 'main') { this.build.main = w; this.build.aux = this.build.aux.filter(a => a.id !== id); }
    else { if (this.build.aux.length >= 2) this.build.aux.shift(); this.build.aux.push(w); }
  }

  // ---------------------------------------------------------------- habilidades
  useAbility(id: AbilityId) {
    if (!isSimulating(this.state) || this.abilities[id] > 0) return false;
    const def = ABILITIES.find(a => a.id === id)!;
    this.abilities[id] = def.cd * (1 - diminish(0.15 * this.level('ability'), 0.2));
    this.fx.push({ type: 'ability', x: this.squad.x, y: CFG.squadY, text: def.name, color: '#7dffea' });
    if (id === 'shockwave') {
      for (const e of this.enemies.items) if (e.active && e.y > CFG.squadY - 260) {
        if (!e.boss) e.y -= 100;
        damageEnemy(this, e, 25 * hpFactor(this.round), { element: 'sonic', area: true });
      }
      for (const s of this.shots.items) if (s.hostile) s.active = false;
    } else if (id === 'shield') this.squad.shield = Math.min(200, this.squad.shield + 70);
    else if (id === 'repair') { this.squad.heal(0.55); for (const s of this.squad.soldiers) s.disabled = 0; this.squad.reform(); }
    else {
      let best: Enemy | null = null, bn = -1;
      for (const e of this.enemies.items) if (e.active && e.y > 0) { const n = e.boss ? 99 : this.enemiesNear(e.x, e.y, 110).length; if (n > bn) { bn = n; best = e; } }
      this.orbital = { x: best?.x ?? CFG.width / 2, y: best?.y ?? 250, t: 0.8 };
    }
    return true;
  }
  get orbitalTarget() { return this.orbital; }

  move(targetX: number, dt: number) {
    if (!isSimulating(this.state) && this.state !== 'ROUND_INTRO') return;
    const speed = CFG.squadSpeed * (this.buffs.haste > 0 ? 1.5 : 1), half = Math.min(this.squad.halfWidth, 60);
    const tx = Math.max(half, Math.min(CFG.width - half, targetX));
    this.squad.x += Math.sign(tx - this.squad.x) * Math.min(Math.abs(tx - this.squad.x), speed * dt);
  }

  // ---------------------------------------------------------------- fim de ronda
  private checkRoundEnd() {
    const p = this.plan;
    if (this.budget > 0 || this.gates.length || this.gateIndex < p.gates.length || this.enemies.count) return;
    if (p.objective === 'wave' && !this.timers.waveDone) return;
    if (this.items.some(i => i.kind === 'nest')) return;
    if (p.objective !== 'none' && !this.objectiveFailed) {
      this.stats.cores += 15 * this.loot; this.stats.xp += 25;
      if (p.objective === 'capsule') this.squad.add('recruit', 3);
    }
    this.stats.xp += 10 + this.round; this.stats.score += this.round * 100;
    for (const s of this.shots.items) s.active = false;
    this.hazards = [];
    this.timers = {};
    if (this.mode === 'campaign' && this.round === CFG.campaignRounds) { this.setState('VICTORY'); return; }
    this.offerUpgrades();
  }

  private offerUpgrades() {
    this.choices = rollChoices(this.build, this.rng, this.round, this.squad.totalHp < this.squad.totalMaxHp * 0.95);
    this.setState('UPGRADE_SELECTION');
  }

  /** após a vitória da campanha, segue em modo infinito */
  continueEndless() {
    if (this.state !== 'VICTORY') return;
    this.mode = 'survival';
    this.offerUpgrades();
  }

  choose(i: number) {
    const c = this.choices[i];
    if (this.state !== 'UPGRADE_SELECTION' || !c) return false;
    this.choices = [];
    this.stats.upgrades.push(c.name);
    if (c.type === 'mod') addMod(this.build.main, c.id);
    else if (c.type === 'weapon') this.equip(c.id, c.slot);
    else if (c.type === 'class') this.squad.add(c.id, 2);
    else {
      this.build.levels[c.id] = this.level(c.id) + 1;
      if (c.id === 'heal') this.squad.heal(1);
      if (c.id === 'shield') this.squad.shield = Math.min(200, this.squad.shield + 50);
      if (c.id === 'recruit') this.squad.add('recruit', 4);
    }
    // pequena recuperação entre rondas
    this.squad.heal(0.25);
    this.startRound(this.round + 1);
    return true;
  }
}
