import { ElementType, Recipe, StatModifiers } from './types';

export const BASIC_ELEMENTS = [ElementType.Fire, ElementType.Water, ElementType.Earth, ElementType.Air];

export const RECIPES: Recipe[] = [
  // Tier 1
  { ingredients: [ElementType.Water, ElementType.Earth], result: ElementType.Mud, description: "Viscous mud that slows the advance of darkness (-15% Enemy Speed)." },
  { ingredients: [ElementType.Air, ElementType.Earth], result: ElementType.Sand, description: "Gritty winds blind the eyes of evil (-20% Enemy Accuracy)." },
  { ingredients: [ElementType.Water, ElementType.Fire], result: ElementType.Steam, description: "Pressurized steam propels your wings (+15% Move Speed)." },
  { ingredients: [ElementType.Earth, ElementType.Fire], result: ElementType.Magma, description: "Molten core empowers your shots (+20% Damage)." },
  { ingredients: [ElementType.Air, ElementType.Water], result: ElementType.Storm, description: "Tempestuous winds push back enemies (+Knockback)." },
  { ingredients: [ElementType.Air, ElementType.Fire], result: ElementType.Lightning, description: "The fury of the skies accelerates your attacks (+15% Fire Rate)." },

  // Tier 2
  { ingredients: [ElementType.Sand, ElementType.Fire], result: ElementType.Glass, description: "Superheated silica shards that pierce through enemies (+1 Pierce)." },
  { ingredients: [ElementType.Magma, ElementType.Water], result: ElementType.Obsidian, description: "Hardened volcanic glass armors your soul (+15% Damage Reduction)." },
  { ingredients: [ElementType.Lightning, ElementType.Storm], result: ElementType.Plasma, description: "Unstable energy that explodes on impact (Area Damage)." },
  { ingredients: [ElementType.Mud, ElementType.Steam], result: ElementType.Lifeblood, description: "Primordial soup that knits wounds together (+HP Regen)." },
];

export const INITIAL_STATS: StatModifiers = {
  playerSpeed: 5,
  playerDamage: 10,
  playerFireRate: 20, // Frames between shots
  playerArmor: 0,
  playerRegen: 0,
  projectilePierce: 0,
  projectileSplash: 0,

  enemySpeed: 1.2, 
  enemyAccuracy: 0.9,
  enemyMaxHpMultiplier: 1,
};

// Helper to calculate current stats based on inventory
export const calculateStats = (inventory: ElementType[]): StatModifiers => {
  const stats = { ...INITIAL_STATS };

  inventory.forEach(item => {
    switch (item) {
      case ElementType.Mud:
        stats.enemySpeed *= 0.85;
        break;
      case ElementType.Sand:
        stats.enemyAccuracy -= 0.2;
        break;
      case ElementType.Steam:
        stats.playerSpeed *= 1.15;
        break;
      case ElementType.Magma:
        stats.playerDamage *= 1.2;
        break;
      case ElementType.Lightning:
        stats.playerFireRate = Math.max(5, stats.playerFireRate * 0.85);
        break;
      case ElementType.Storm:
         // Handled in physics logic (knockback)
        break;
      
      // Tier 2
      case ElementType.Glass:
        stats.projectilePierce += 1;
        break;
      case ElementType.Obsidian:
        stats.playerArmor = Math.min(0.8, stats.playerArmor + 0.15);
        break;
      case ElementType.Plasma:
        stats.projectileSplash += 60; // Increase radius
        break;
      case ElementType.Lifeblood:
        stats.playerRegen += 0.05; // approx 3 HP per sec at 60fps
        break;
    }
  });

  return stats;
};

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;