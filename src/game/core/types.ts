import type { BossAttack, BossDef } from '../../data/enemies';
import type { ClassId } from '../../data/classes';
import type { Behavior, Element } from '../../data/types';
import type { GateSpec } from '../../data/gates';

export interface Soldier { cls: ClassId; hp: number; maxHp: number; ox: number; oy: number; disabled: number; flash: number }

export interface Enemy {
  active: boolean; uid: number; kind: Behavior; boss: BossDef | null; elite: boolean;
  x: number; y: number; hp: number; maxHp: number; r: number; speed: number; dmg: number;
  t: number; st: number; atk: number; tx: number; wob: number;
  slow: number; burn: number; burnDps: number; corrode: number; corrodeDps: number;
  noHit: number; hidden: boolean; flash: number; children: number; parent: number;
  phase: number; open: number; queue: number; risk: boolean;
}

export interface Shot {
  active: boolean; hostile: boolean; mine: boolean; x: number; y: number; vx: number; vy: number;
  dmg: number; critChance: number; critMult: number; life: number; r: number; color: string; element: Element;
  pierce: number; area: number; bounce: number; knock: number; homing: number; chain: number; pull: number;
  split: number; arm: number; burn: boolean; hits: number[];
}

export interface Hazard {
  shape: 'circle' | 'rect'; x: number; y: number; r: number; w: number; h: number;
  delay: number; total: number; damage: number; friendly: boolean;
}

export interface Gate { spec: GateSpec; value: number; hits: number }
export interface GatePair { y: number; left: Gate; right: Gate; used: boolean }

export type ItemKind = 'crate' | 'barrel' | 'capsule' | 'medkit' | 'core' | 'shieldkit' | 'xp' | 'nest' | 'cover' | 'guard';
export interface Item { kind: ItemKind; x: number; y: number; vy: number; hp: number; maxHp: number; r: number; dead: boolean; t: number }

export interface Fx { type: 'hit' | 'crit' | 'boom' | 'gate' | 'shot' | 'arc' | 'beam' | 'hurt' | 'text' | 'ability' | 'die'; x: number; y: number; x2?: number; y2?: number; r?: number; color?: string; text?: string }

export type { BossAttack };
