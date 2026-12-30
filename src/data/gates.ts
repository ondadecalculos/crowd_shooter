export type GateKind =
  | 'add' | 'mult' | 'rate' | 'damage' | 'proj' | 'rarity' | 'shield' | 'heal' | 'drone' | 'haste'
  | 'lose' | 'slow' | 'risk' | 'sacrifice';
export interface GateSpec { kind: GateKind; value: number; good: boolean; icon: string; label: string; shootable?: boolean; max?: number }

const g = (kind: GateKind, value: number, icon: string, label: string, good = true): GateSpec => ({ kind, value, icon, label, good });

export const GOOD_GATES: GateSpec[] = [
  g('add', 1, '♟\uFE0E', '+1'), g('add', 3, '♟\uFE0E', '+3'), g('add', 5, '♟\uFE0E', '+5'), g('add', 10, '♟\uFE0E', '+10'),
  g('mult', 1.5, '✖', '×1,5'), g('mult', 2, '✖', '×2'),
  g('rate', 0.2, '»', '+20% cadência'), g('damage', 0.15, '⚔', '+15% dano'),
  g('proj', 1, '⋔', '+1 projétil'), g('rarity', 1, '★', '+1 raridade'),
  g('shield', 60, '⛨', 'Escudo'), g('heal', 0.4, '✚', 'Cura 40%'),
  g('drone', 15, '⌬', 'Drone de apoio'), g('haste', 10, '➠', 'Velocidade'),
  { kind: 'add', value: 1, icon: '◎', label: 'Dispare! +1', good: true, shootable: true, max: 8 },
];
export const BAD_GATES: GateSpec[] = [
  g('lose', 3, '☠', '−3', false), g('lose', 5, '☠', '−5', false),
  g('slow', 8, '⏳', 'Cadência −30%', false),
  g('risk', 4, '⚠', 'Risco: elites + prémio', false),
  g('sacrifice', 40, '♻', 'Escudo por arma rara', false),
];
