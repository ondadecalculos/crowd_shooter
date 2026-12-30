import { CFG } from '../../data/config';
import { CLASS } from '../../data/classes';
import { ENEMY } from '../../data/enemies';
import { ENVIRONMENTS } from '../../data/environments';
import type { Enemy, Fx, Gate, Item } from '../core/types';
import type { World } from '../core/world';
import { gateText } from '../gates/gates';
import type { Settings } from '../storage/save';

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
interface Ring { x: number; y: number; r: number; life: number; color: string }
interface Label { x: number; y: number; text: string; color: string; life: number; size: number }
interface Line { x: number; y: number; x2: number; y2: number; color: string; w: number; life: number; jag: boolean }

const TAU = Math.PI * 2;

export class Renderer {
  private parts: Particle[] = []; private rings: Ring[] = []; private labels: Label[] = []; private lines: Line[] = [];
  private scroll = 0; private flash = 0;
  private ctx: CanvasRenderingContext2D;
  constructor(private canvas: HTMLCanvasElement, private settings: Settings) {
    this.ctx = canvas.getContext('2d')!;
  }
  clear() { this.parts = []; this.rings = []; this.labels = []; this.lines = []; this.flash = 0; }

  resize(cssW: number, cssH: number) {
    const dpr = Math.min(this.settings.lowQuality ? 1 : 2, window.devicePixelRatio || 1);
    this.canvas.style.width = cssW + 'px'; this.canvas.style.height = cssH + 'px';
    this.canvas.width = Math.round(cssW * dpr); this.canvas.height = Math.round(cssH * dpr);
  }

  consume(events: Fx[]) {
    const rich = this.settings.effects && !this.settings.lowQuality;
    const limit = rich ? CFG.maxParticles : 60;
    const burst = (x: number, y: number, n: number, color: string, speed: number) => {
      for (let i = 0; i < n && this.parts.length < limit; i++) {
        const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
        this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4, color, size: 2 + Math.random() * 2 });
      }
    };
    for (const f of events) {
      if (f.type === 'hit') burst(f.x, f.y, 2, '#ffffff', 60);
      else if (f.type === 'crit') { burst(f.x, f.y, 4, '#ffe27a', 100); if (this.labels.length < 24) this.labels.push({ x: f.x, y: f.y, text: '✦' + (f.text ?? ''), color: '#ffe27a', life: 0.55, size: 13 }); }
      else if (f.type === 'die') { burst(f.x, f.y, rich ? 10 : 4, f.color ?? '#fff', 120); }
      else if (f.type === 'boom') { if (this.rings.length < 30) this.rings.push({ x: f.x, y: f.y, r: f.r ?? 40, life: 0.3, color: f.color ?? '#fa4' }); }
      else if (f.type === 'arc' || f.type === 'beam') { if (this.lines.length < 40) this.lines.push({ x: f.x, y: f.y, x2: f.x2!, y2: f.y2!, color: f.color ?? '#aab4ff', w: (f.r ?? 1.5) * 2, life: 0.1, jag: f.type === 'arc' }); }
      else if (f.type === 'shot') burst(f.x + (Math.random() - 0.5) * 30, f.y, 1, f.color ?? '#fff', 40);
      else if (f.type === 'hurt') { burst(f.x, f.y, 2, '#ff5d5d', 70); this.flash = 0.18; }
      else if (f.type === 'gate' || f.type === 'text' || f.type === 'ability') {
        this.labels.push({ x: Math.max(70, Math.min(CFG.width - 70, f.x)), y: f.y, text: f.text ?? '', color: f.color ?? '#fff', life: 1.3, size: 20 });
        burst(f.x, f.y, 14, f.color ?? '#fff', 150);
      }
    }
  }

  private animate(dt: number) {
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for (const a of [this.rings, this.labels, this.lines]) for (const o of a) o.life -= dt;
    for (const l of this.labels) l.y -= 25 * dt;
    this.parts = this.parts.filter(p => p.life > 0); this.rings = this.rings.filter(p => p.life > 0);
    this.labels = this.labels.filter(p => p.life > 0); this.lines = this.lines.filter(p => p.life > 0);
    this.flash -= dt;
  }

  private poly(x: number, y: number, r: number, sides: number, rot = -Math.PI / 2) {
    const c = this.ctx; c.beginPath();
    if (!sides) c.arc(x, y, r, 0, TAU);
    else for (let i = 0; i < sides; i++) { const a = rot + (i * TAU) / sides; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }

  private text(t: string, x: number, y: number, size: number, color = '#fff', bold = true) {
    const c = this.ctx;
    c.font = `${bold ? '700 ' : ''}${size}px system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(t, x, y);
    c.fillStyle = color; c.fillText(t, x, y);
  }

  draw(w: World, dt: number) {
    const c = this.ctx, env = ENVIRONMENTS[w.env], k = this.canvas.width / CFG.width;
    const frozen = w.state === 'PAUSED' || w.state === 'UPGRADE_SELECTION' || w.state === 'GAME_OVER' || w.state === 'VICTORY';
    if (!frozen) { this.animate(dt); this.scroll = (this.scroll + 40 * dt) % 60; }
    c.setTransform(k, 0, 0, k, 0, 0);
    c.fillStyle = env.bg; c.fillRect(0, 0, CFG.width + 5, CFG.height + 5);
    c.strokeStyle = env.line; c.lineWidth = 2; c.beginPath();
    for (let y = this.scroll - 60; y < CFG.height; y += 60) { c.moveTo(0, y); c.lineTo(CFG.width, y); }
    for (const x of [1, 100, 200, 300, 399]) { c.moveTo(x, 0); c.lineTo(x, CFG.height); }
    c.stroke();
    c.fillStyle = env.accent; c.fillRect(0, CFG.squadY + 68, CFG.width, 2);
    if (w.state === 'MENU') return;

    for (const it of w.items) this.item(it);
    for (const e of w.enemies.items) if (e.active && !e.boss) this.enemy(w, e);
    if (w.boss) this.enemy(w, w.boss); // por cima, para o ponto fraco ficar visível
    this.shots(w);
    this.squad(w);
    for (const g of w.gates) { this.gate(g.left, 4, g.y); this.gate(g.right, 204, g.y); }
    this.effects();
    if (w.plan?.event === 'fog') this.fog(w);
    this.hazards(w);
    for (const l of this.labels) this.text(l.text, l.x, l.y, l.size, l.color);
    this.bossBar(w);
    if (w.state === 'ROUND_INTRO') {
      this.text(`Ronda ${w.round}`, 200, 280, 34);
      this.text(w.message, 200, 320, 15, env.accent);
    } else if (w.plan?.objective !== 'none' && w.roundTime < 4) this.text(w.message, 200, 120, 15, env.accent);
    if (this.flash > 0 && this.settings.flashes) { c.fillStyle = `rgba(255,60,60,${this.flash * 0.6})`; c.fillRect(0, CFG.squadY - 30, CFG.width, 110); }
  }

  private item(it: Item) {
    const c = this.ctx;
    const look: Record<Item['kind'], [number, string, string]> = {
      crate: [4, '#8a6a3a', '?'], barrel: [8, '#c9502e', '⚡'], capsule: [6, '#2f7fa8', '♟\uFE0E'], medkit: [0, '#2f9e5f', '✚'],
      core: [6, '#a88a20', '◆'], shieldkit: [5, '#4a5fc0', '⛨'], xp: [3, '#7a4ac0', 'XP'], nest: [7, '#6b2a5e', 'NINHO'],
      cover: [4, '#4b5568', ''], guard: [8, '#1f8f8f', '◈'],
    };
    const [sides, color, glyph] = look[it.kind];
    c.fillStyle = color; this.poly(it.x, it.y, it.r, sides, Math.PI / 4); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
    if (glyph) this.text(glyph, it.x, it.y, 12);
    if (it.kind === 'barrel') { c.setLineDash([4, 5]); c.strokeStyle = 'rgba(255,140,60,.35)'; this.poly(it.x, it.y, 80, 0); c.stroke(); c.setLineDash([]); }
    if (it.maxHp > 1 && it.hp < it.maxHp) this.bar(it.x, it.y - it.r - 7, it.r * 2, it.hp / it.maxHp, '#ffd23f');
    if (it.kind === 'guard') this.text('PROTEGER', it.x, it.y + it.r + 10, 10);
  }

  private bar(x: number, y: number, w: number, f: number, color: string) {
    const c = this.ctx;
    c.fillStyle = '#000a'; c.fillRect(x - w / 2, y, w, 4);
    c.fillStyle = color; c.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, f)), 4);
  }

  private enemy(w: World, e: Enemy) {
    const c = this.ctx;
    if (e.boss) { this.bossBody(e); return; }
    const d = ENEMY[e.kind];
    c.globalAlpha = e.hidden ? 0.18 : 1;
    const blink = (e.kind === 'runner' && e.st === 1) || (e.kind === 'exploder' && e.st === 1) || (e.kind === 'spitter' && e.st === 1);
    c.fillStyle = e.flash > 0 || (blink && Math.floor(e.t * 10) % 2) ? '#fff' : d.color;
    this.poly(e.x, e.y, e.r, d.sides, e.kind === 'runner' || e.kind === 'parasite' ? Math.PI / 2 : -Math.PI / 2); c.fill();
    c.fillStyle = '#12060c';
    for (const s of [-1, 1]) { this.poly(e.x + s * e.r * 0.3, e.y + e.r * 0.1, Math.max(1.5, e.r * 0.14), 0); c.fill(); }
    if (e.kind === 'armored' && e.corrode <= 0) { c.strokeStyle = '#eef4ff'; c.lineWidth = 4; c.beginPath(); c.arc(e.x, e.y, e.r + 3, 0.25, Math.PI - 0.25); c.stroke(); }
    if (e.kind === 'exploder') { c.setLineDash([3, 4]); c.strokeStyle = '#ff6b5d'; c.lineWidth = 1; this.poly(e.x, e.y, 65, 0); c.stroke(); c.setLineDash([]); }
    if (e.kind === 'regenerator') this.text('+', e.x, e.y - 4, 14, e.noHit > 2 ? '#7dff9a' : '#fff');
    if (e.kind === 'summoner') { c.strokeStyle = '#cbbcff'; c.lineWidth = 2; this.poly(e.x, e.y, e.r + 5, 3, e.t); c.stroke(); }
    if (e.kind === 'shadow' && !e.hidden) { c.strokeStyle = '#fff'; c.lineWidth = 2; this.poly(e.x, e.y, e.r + 3, 0); c.stroke(); }
    if (e.kind === 'runner' && e.st === 1) this.text('!', e.x, e.y - e.r - 9, 16, '#ffb43a');
    if (e.elite) { c.strokeStyle = '#ffd23f'; c.lineWidth = 2; this.poly(e.x, e.y, e.r + 6, 0); c.stroke(); this.text('★', e.x, e.y - e.r - 8, 12, '#ffd23f'); }
    if (e.slow > 0) this.text('❄', e.x + e.r, e.y - e.r, 10, '#8ee7ff');
    if (e.corrode > 0) this.text('☣', e.x - e.r, e.y - e.r, 10, '#a4f23c');
    if (e.hp < e.maxHp && !e.hidden) this.bar(e.x, e.y - e.r - 5, e.r * 2, e.hp / e.maxHp, '#ff6b7d');
    c.globalAlpha = 1;
  }

  private bossBody(e: Enemy) {
    const c = this.ctx, b = e.boss!, t = e.wob;
    c.fillStyle = e.flash > 0 ? '#fff' : b.color;
    if (b.style === 'shield') {
      this.poly(e.x, e.y, e.r, 6, 0); c.fill();
      if (e.open <= 0) { c.strokeStyle = '#eef4ff'; c.lineWidth = 7; c.beginPath(); c.arc(e.x, e.y, e.r + 8, 0.2, Math.PI - 0.2); c.stroke(); }
    } else if (b.style === 'brood') {
      this.poly(e.x, e.y, e.r * 0.85, 0); c.fill();
      for (let i = 0; i < 6; i++) { this.poly(e.x + Math.cos(t + i * 1.05) * e.r, e.y + Math.sin(t + i * 1.05) * e.r * 0.8, 11, 0); c.fill(); }
    } else if (b.style === 'warden') {
      c.fillRect(e.x - e.r * 1.4, e.y - 10, e.r * 2.8, 20); this.poly(e.x, e.y, e.r, 4); c.fill();
    } else if (b.style === 'regen') {
      this.poly(e.x, e.y, e.r, 9, t); c.fill();
    } else {
      this.poly(e.x, e.y, e.r, 5 + e.phase * 2, t); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 2;
      for (let i = 0; i <= e.phase; i++) { this.poly(e.x, e.y, e.r + 6 + i * 6, 3, -t * (i + 1)); c.stroke(); }
    }
    const open = e.open > 0;
    c.fillStyle = open ? '#ffe27a' : '#240812';
    this.poly(e.x, e.y, open ? 15 : 10, 0); c.fill();
    if (open) this.text('PONTO FRACO', e.x, e.y + e.r + 16, 11, '#ffe27a');
    if (e.st === 1) this.text('IMUNE', e.x, e.y + e.r + 16, 13);
    if (e.queue > 0) this.text('⚠', e.x, e.y - e.r - 6, 24, '#ffb43a');
  }

  private bossBar(w: World) {
    const b = w.boss;
    if (!b) return;
    const c = this.ctx;
    this.text(b.boss!.name, 200, 16, 14);
    c.fillStyle = '#000b'; c.fillRect(30, 28, 340, 10);
    c.fillStyle = b.boss!.color; c.fillRect(30, 28, 340 * Math.max(0, b.hp / b.maxHp), 10);
    c.fillStyle = '#fff';
    for (const p of b.boss!.phases) if (p.below < 1) c.fillRect(30 + 340 * p.below, 26, 2, 14);
  }

  private shots(w: World) {
    const c = this.ctx;
    for (const s of w.shots.items) {
      if (!s.active) continue;
      c.fillStyle = s.color;
      if (s.hostile) { this.poly(s.x, s.y, s.r, 4); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); }
      else if (s.mine) { this.poly(s.x, s.y, s.r, 3, s.life * 2); c.fill(); if (s.arm <= 0) { c.strokeStyle = 'rgba(255,210,63,.3)'; c.lineWidth = 1; this.poly(s.x, s.y, 34, 0); c.stroke(); } }
      else if (s.element === 'sonic') { c.strokeStyle = s.color; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y + 8, s.r, -2.4, -0.75); c.stroke(); }
      else if (s.element === 'gravity') { this.poly(s.x, s.y, s.r + 2, 0); c.fill(); c.strokeStyle = '#fff'; this.poly(s.x, s.y, s.r + 6, 0); c.lineWidth = 1; c.stroke(); }
      else if (s.r >= 6) { this.poly(s.x, s.y, s.r, 0); c.fill(); }
      else {
        const m = Math.hypot(s.vx, s.vy) || 1;
        c.strokeStyle = s.color; c.lineWidth = s.r; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - (s.vx / m) * 9, s.y - (s.vy / m) * 9); c.stroke();
      }
    }
  }

  private squad(w: World) {
    const c = this.ctx, sq = w.squad;
    for (const s of sq.soldiers) {
      const def = CLASS[s.cls], x = sq.x + s.ox, y = CFG.squadY + s.oy;
      c.globalAlpha = s.disabled > 0 ? 0.4 : 1;
      c.fillStyle = s.flash > 0 ? '#ff5d5d' : def.color;
      c.fillRect(x - 5, y - 2, 10, 9); this.poly(x, y - 6, 4.5, 0); c.fill();
      c.fillStyle = '#fff'; c.fillRect(x - 1, y - 13, 2, 6);
      this.text(def.glyph, x, y + 3, 8, '#fff');
      if (s.disabled > 0) this.text('✖', x, y - 12, 10, '#ff77e9');
    }
    c.globalAlpha = 1;
    if (sq.shield > 0) {
      c.strokeStyle = 'rgba(140,180,255,.8)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(sq.x, CFG.squadY + 14, sq.halfWidth + 12, 40, 0, Math.PI, TAU); c.stroke();
    }
    const drones = w.level('drone') + (w.buffs.drone > 0 ? 1 : 0) + (sq.countOf('droneop') ? 1 : 0);
    for (let i = 0; i < drones; i++) this.text('⌬', sq.x + (i % 2 ? 40 : -40) * (1 + i / 3), CFG.squadY - 40, 18, '#6ad1ff');
    this.text(String(sq.count), sq.x + (sq.x > 200 ? -1 : 1) * (sq.halfWidth + 20), CFG.squadY + 8, 18);
  }

  private gate(g: Gate, x: number, y: number) {
    const c = this.ctx, good = g.spec.good;
    c.fillStyle = good ? 'rgba(30,150,90,.86)' : 'rgba(170,40,50,.88)';
    c.beginPath(); c.roundRect(x, y - 22, 192, 44, good ? 14 : 2); c.fill();
    c.strokeStyle = good ? '#9dffc4' : '#ffc0c0'; c.lineWidth = 3; if (!good) c.setLineDash([9, 5]); c.stroke(); c.setLineDash([]);
    this.text(`${good ? '▲' : '▼'} ${g.spec.icon} ${gateText(g)}`, x + 96, y, 16);
  }

  private hazards(w: World) {
    const c = this.ctx;
    for (const h of w.hazards) {
      const f = 1 - Math.max(0, h.delay / h.total);
      c.fillStyle = `rgba(255,60,60,${0.12 + 0.25 * f})`; c.strokeStyle = '#ff6b6b'; c.lineWidth = 2; c.setLineDash([7, 5]);
      if (h.shape === 'circle') {
        this.poly(h.x, h.y, h.r, 0); c.fill(); c.stroke(); c.setLineDash([]);
        this.poly(h.x, h.y, h.r * f, 0); c.stroke();
        this.text('⚠', h.x, h.y - 28, 18, '#ffb43a');
      } else {
        c.fillRect(h.x, h.y, h.w, h.h); c.strokeRect(h.x + 1, h.y, h.w - 2, h.h); c.setLineDash([]);
        this.text('⚠', h.x + h.w / 2, CFG.squadY - 70, 26, '#ffb43a');
      }
    }
    const o = w.orbitalTarget;
    if (o) { c.strokeStyle = '#7dffea'; c.lineWidth = 3; this.poly(o.x, o.y, 110 * (o.t / 0.8) + 10, 0); c.stroke(); this.text('☄', o.x, o.y, 22); }
  }

  private effects() {
    const c = this.ctx;
    for (const l of this.lines) {
      c.strokeStyle = l.color; c.lineWidth = l.w; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(l.x, l.y);
      if (l.jag) c.lineTo((l.x + l.x2) / 2 + (Math.random() - 0.5) * 18, (l.y + l.y2) / 2 + (Math.random() - 0.5) * 18);
      c.lineTo(l.x2, l.y2); c.stroke();
    }
    for (const r of this.rings) { c.globalAlpha = this.settings.flashes ? r.life / 0.3 : 0.4; c.strokeStyle = r.color; c.lineWidth = 4; this.poly(r.x, r.y, r.r * (1 - r.life), 0); c.stroke(); }
    for (const p of this.parts) { c.globalAlpha = Math.min(1, p.life * 3); c.fillStyle = p.color; c.fillRect(p.x, p.y, p.size, p.size); }
    c.globalAlpha = 1;
  }

  /** o nevoeiro nunca cobre os avisos, chefes ou elites */
  private fog(w: World) {
    const c = this.ctx, clear = w.squad.countOf('droneop') ? 200 : 260;
    const g = c.createLinearGradient(0, 0, 0, clear + 140);
    g.addColorStop(0, 'rgba(180,190,200,.93)'); g.addColorStop(clear / (clear + 140), 'rgba(180,190,200,.8)'); g.addColorStop(1, 'rgba(180,190,200,0)');
    c.fillStyle = g; c.fillRect(0, 0, CFG.width, clear + 140);
    for (const e of w.enemies.items) if (e.active && (e.elite || e.boss)) this.enemy(w, e);
    for (const x of w.gates) { this.gate(x.left, 4, x.y); this.gate(x.right, 204, x.y); }
  }
}
