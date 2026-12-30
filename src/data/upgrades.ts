export type UpgradeId =
  | 'rate' | 'damage' | 'crit' | 'range' | 'pierce' | 'triple' | 'split' | 'iceblast' | 'heal' | 'shield'
  | 'recruit' | 'drone' | 'mines' | 'ability' | 'chainkill' | 'vampire' | 'overdrive';
export interface UpgradeDef { id: UpgradeId; name: string; desc: string; max: number; rarity: 0 | 1 | 2 | 3 | 4 }
export const UPGRADES: UpgradeDef[] = [
  { id: 'rate', name: 'Gatilho leve', desc: '+12% de cadência', max: 6, rarity: 0 },
  { id: 'damage', name: 'Munição densa', desc: '+12% de dano', max: 8, rarity: 0 },
  { id: 'crit', name: 'Foco crítico', desc: '+6% crítico e +0,2× dano crítico', max: 5, rarity: 1 },
  { id: 'range', name: 'Canos longos', desc: '+12% de alcance', max: 3, rarity: 0 },
  { id: 'pierce', name: 'Ponta penetrante', desc: '+1 perfuração', max: 3, rarity: 1 },
  { id: 'triple', name: 'Disparo triplo', desc: '+2 projéteis com dano reduzido', max: 1, rarity: 3 },
  { id: 'split', name: 'Estilhaçar', desc: 'Projéteis dividem-se ao acertar', max: 2, rarity: 2 },
  { id: 'iceblast', name: 'Explosão glacial', desc: 'Abates explodem e abrandam vizinhos', max: 2, rarity: 3 },
  { id: 'heal', name: 'Reparação de campo', desc: 'Cura todo o esquadrão', max: 99, rarity: 0 },
  { id: 'shield', name: 'Campo protetor', desc: '+50 de escudo', max: 99, rarity: 1 },
  { id: 'recruit', name: 'Recrutamento', desc: '+4 combatentes', max: 99, rarity: 0 },
  { id: 'drone', name: 'Drone permanente', desc: 'Um drone ataca sozinho', max: 3, rarity: 2 },
  { id: 'mines', name: 'Rasto de minas', desc: 'Larga minas periodicamente', max: 2, rarity: 2 },
  { id: 'ability', name: 'Condensadores', desc: 'Habilidades recarregam 15% mais depressa', max: 3, rarity: 1 },
  { id: 'chainkill', name: 'Reação em cadeia', desc: 'Abates disparam um arco elétrico', max: 2, rarity: 3 },
  { id: 'vampire', name: 'Colheita vital', desc: 'Cada 15 abates curam o esquadrão', max: 2, rarity: 2 },
  { id: 'overdrive', name: 'Sobrecarga amplificada', desc: 'A sobrecarga carrega mais depressa', max: 2, rarity: 1 },
];
export type PermId = 'start' | 'hp' | 'dmg' | 'shield' | 'loot';
export const PERMANENTS: { id: PermId; name: string; desc: string; max: number; cost: number }[] = [
  { id: 'start', name: 'Reforço inicial', desc: '+1 combatente no início', max: 4, cost: 80 },
  { id: 'hp', name: 'Armadura', desc: '+6% de vida', max: 5, cost: 70 },
  { id: 'dmg', name: 'Calibragem', desc: '+4% de dano', max: 5, cost: 90 },
  { id: 'shield', name: 'Gerador', desc: '+15 de escudo inicial', max: 3, cost: 100 },
  { id: 'loot', name: 'Saqueador', desc: '+10% de núcleos', max: 5, cost: 60 },
];
