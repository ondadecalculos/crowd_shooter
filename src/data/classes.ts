export type ClassId = 'recruit' | 'shooter' | 'sniper' | 'demolisher' | 'medic' | 'engineer' | 'guardian' | 'droneop';
export interface ClassDef {
  id: ClassId; name: string; role: string; color: string; glyph: string;
  hp: number; power: number; unlockLevel: number; cost: number;
}
export const CLASSES: ClassDef[] = [
  { id: 'recruit', name: 'Recruta', role: 'Unidade equilibrada', color: '#4fd1ff', glyph: '•', hp: 30, power: 1, unlockLevel: 1, cost: 0 },
  { id: 'shooter', name: 'Atirador', role: 'Dano contínuo', color: '#6ee7a8', glyph: '≡', hp: 28, power: 1.35, unlockLevel: 1, cost: 0 },
  { id: 'sniper', name: 'Precisão', role: 'Tiros extra em elites e alvos resistentes', color: '#e8f1ff', glyph: '+', hp: 24, power: 1.1, unlockLevel: 2, cost: 100 },
  { id: 'demolisher', name: 'Demolidor', role: 'Granadas de área', color: '#ff9d4d', glyph: '✹', hp: 34, power: 0.9, unlockLevel: 3, cost: 150 },
  { id: 'medic', name: 'Médico', role: 'Cura periódica', color: '#ff6b8b', glyph: '✚', hp: 30, power: 0.6, unlockLevel: 2, cost: 120 },
  { id: 'engineer', name: 'Engenheiro', role: 'Deixa minas temporárias', color: '#ffd23f', glyph: '⚙', hp: 32, power: 0.8, unlockLevel: 4, cost: 180 },
  { id: 'guardian', name: 'Guardião', role: 'Reduz o dano dos vizinhos', color: '#a9b4ff', glyph: '⛨', hp: 75, power: 0.6, unlockLevel: 4, cost: 180 },
  { id: 'droneop', name: 'Operador de Drones', role: 'Drone auxiliar e reconhecimento', color: '#b388ff', glyph: '⌬', hp: 26, power: 0.7, unlockLevel: 5, cost: 220 },
];
export const CLASS = Object.fromEntries(CLASSES.map(c => [c.id, c])) as Record<ClassId, ClassDef>;
