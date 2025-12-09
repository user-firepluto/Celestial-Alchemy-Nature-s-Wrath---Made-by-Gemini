export enum ElementType {
  None = "None",
  Fire = "Fire",
  Water = "Water",
  Earth = "Earth",
  Air = "Air",
  // Tier 1 Compounds
  Mud = "Mud",       // Water + Earth (Slow Enemies)
  Sand = "Sand",     // Air + Earth (Enemy Accuracy Down)
  Steam = "Steam",    // Water + Fire (Player Speed Up)
  Magma = "Magma",    // Earth + Fire (Player Damage Up)
  Storm = "Storm", // Air + Water (Knockback Up)
  Lightning = "Lightning", // Air + Fire (Fire Rate Up)
  
  // Tier 2 Compounds
  Obsidian = "Obsidian", // Magma + Water (Armor / Dmg Reduction)
  Glass = "Glass",       // Sand + Fire (Piercing Shots)
  Plasma = "Plasma",     // Lightning + Storm (Splash Damage)
  Lifeblood = "Lifeblood" // Mud + Steam (HP Regen)
}

export interface StatModifiers {
  playerSpeed: number;
  playerDamage: number;
  playerFireRate: number; // Lower is faster
  playerArmor: number; // 0 to 1 (percent reduction)
  playerRegen: number; // HP per frame
  projectilePierce: number; // How many enemies it can go through
  projectileSplash: number; // Radius of explosion (0 = none)
  
  enemySpeed: number;
  enemyAccuracy: number; // 0 to 1 (1 is perfect aim)
  enemyMaxHpMultiplier: number;
}

export interface InventoryItem {
  id: string;
  type: ElementType;
  isCompound: boolean;
  description?: string;
  lore?: string;
}

export interface Recipe {
  ingredients: [ElementType, ElementType];
  result: ElementType;
  description: string;
}

export type GamePhase = 'menu' | 'playing' | 'crafting' | 'gameover';