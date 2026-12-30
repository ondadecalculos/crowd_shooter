export type Element = 'kinetic' | 'thermal' | 'cryo' | 'energy' | 'corrosive' | 'sonic' | 'gravity';
export type Rarity = 0 | 1 | 2 | 3 | 4;
export const RARITY_NAMES = ['Comum', 'Incomum', 'Rara', 'Épica', 'Lendária'] as const;
export const RARITY_COLORS = ['#b9c4d0', '#5fe08a', '#4fb4ff', '#c077ff', '#ffb43a'] as const;

export type Delivery = 'bullet' | 'beam' | 'mine' | 'drone';

export interface WeaponDef {
  id: string; name: string; role: string; icon: string; color: string;
  delivery: Delivery; element: Element;
  damage: number; critMult: number; critChance: number;
  rate: number;        // disparos por segundo
  range: number;       // unidades do mundo
  speed: number;       // velocidade do projétil
  spread: number;      // radianos entre projéteis
  count: number; pierce: number; area: number;
  reload: number;      // segundos de recarga (0 = sem recarga)
  clip: number;        // disparos antes de recarregar (0 = infinito)
  bounce?: number; knockback?: number; homing?: number; chain?: number; pull?: number;
  rarity: Rarity; cost: number; unlockLevel: number;
  growth: number;      // ganho de dano por nível de melhoria
}

export type Behavior =
  | 'walker' | 'runner' | 'armored' | 'colossus' | 'jumper' | 'spitter'
  | 'regenerator' | 'swarm' | 'exploder' | 'summoner' | 'parasite' | 'shadow';

export interface EnemyDef {
  id: Behavior; name: string; hint: string; color: string; sides: number;
  hp: number; speed: number; radius: number; damage: number; cost: number; minRound: number;
  xp: number; immune?: Element[];
}
