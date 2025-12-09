import React, { useState, useMemo } from 'react';
import { BASIC_ELEMENTS, RECIPES, calculateStats, INITIAL_STATS } from '../constants';
import { ElementType, InventoryItem } from '../types';
import { generateElementLore } from '../services/geminiService';

interface CraftingScreenProps {
  inventory: InventoryItem[];
  onConfirm: (newInventory: InventoryItem[]) => void;
  round: number;
}

const MAX_INVENTORY = 10;

const ElementCard: React.FC<{ 
  type: ElementType, 
  selected?: boolean, 
  onClick?: () => void,
  isCompound?: boolean
}> = ({ type, selected, onClick, isCompound }) => {
  
  // Visual mapping
  const getIcon = (t: ElementType) => {
    switch(t) {
      case ElementType.Fire: return "🔥";
      case ElementType.Water: return "💧";
      case ElementType.Earth: return "🪨";
      case ElementType.Air: return "💨";
      case ElementType.Mud: return "💩"; 
      case ElementType.Sand: return "⏳"; 
      case ElementType.Steam: return "☁️"; 
      case ElementType.Magma: return "🌋";
      case ElementType.Storm: return "🌪️";
      case ElementType.Lightning: return "⚡";
      // Tier 2
      case ElementType.Glass: return "🔪"; // Glass Shard
      case ElementType.Obsidian: return "🛡️"; // Shield/Obsidian
      case ElementType.Plasma: return "⚛️"; // Atom/Energy
      case ElementType.Lifeblood: return "🩸"; // Blood drop
      default: return "❓";
    }
  };

  return (
    <div 
      onClick={onClick}
      className={`
        w-24 h-32 border-2 flex flex-col items-center justify-center cursor-pointer transition-all relative
        ${selected ? 'border-cyan-400 bg-zinc-800 scale-110 z-10' : 'border-zinc-600 bg-zinc-900 hover:border-zinc-400'}
        ${isCompound ? 'border-yellow-600' : ''}
      `}
    >
      <div className="text-3xl mb-2">{getIcon(type)}</div>
      <div className="text-xs text-center font-bold px-1">{type}</div>
    </div>
  );
};

const CraftingScreen: React.FC<CraftingScreenProps> = ({ inventory, onConfirm, round }) => {
  const [currentInventory, setCurrentInventory] = useState<InventoryItem[]>(inventory);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [rewardCards] = useState<ElementType[]>(() => {
    // Generate 3 random basic cards
    return Array.from({ length: 3 }, () => BASIC_ELEMENTS[Math.floor(Math.random() * BASIC_ELEMENTS.length)]);
  });
  const [cardsPicked, setCardsPicked] = useState(false);
  const [craftingMessage, setCraftingMessage] = useState<string>("");
  const [loadingLore, setLoadingLore] = useState(false);

  // Memoized stats calculation ensures update when currentInventory changes
  const currentStats = useMemo(() => {
    return calculateStats(currentInventory.map(i => i.type));
  }, [currentInventory]);

  // Helper to format percentage change
  const getPct = (current: number, initial: number, inverse = false) => {
    const ratio = inverse ? (initial / current) : (current / initial);
    const pct = Math.round((ratio - 1) * 100);
    return pct > 0 ? `+${pct}%` : `${pct}%`;
  };

  const handlePickReward = (type: ElementType) => {
    if (currentInventory.length >= MAX_INVENTORY) {
      setCraftingMessage(`Inventory Full! (${MAX_INVENTORY} items max)`);
      setTimeout(() => setCraftingMessage(""), 2000);
      return;
    }
    setCurrentInventory(prev => [...prev, { id: Math.random().toString(), type, isCompound: false }]);
    setCardsPicked(true);
  };

  const handleSelect = (index: number) => {
    if (selectedIndices.includes(index)) {
      setSelectedIndices(prev => prev.filter(i => i !== index));
    } else {
      if (selectedIndices.length < 2) {
        setSelectedIndices(prev => [...prev, index]);
      }
    }
  };

  const handleCombine = async () => {
    if (selectedIndices.length !== 2) return;

    const item1 = currentInventory[selectedIndices[0]];
    const item2 = currentInventory[selectedIndices[1]];

    // Find recipe
    const recipe = RECIPES.find(r => 
      (r.ingredients[0] === item1.type && r.ingredients[1] === item2.type) ||
      (r.ingredients[1] === item1.type && r.ingredients[0] === item2.type)
    );

    if (recipe) {
      setLoadingLore(true);
      const lore = await generateElementLore(recipe.result);
      setLoadingLore(false);

      const newItem: InventoryItem = {
        id: Math.random().toString(),
        type: recipe.result,
        isCompound: true,
        description: recipe.description,
        lore: lore
      };

      // Remove ingredients, add result
      const newInv = currentInventory.filter((_, idx) => !selectedIndices.includes(idx));
      newInv.push(newItem);
      
      setCurrentInventory(newInv);
      setSelectedIndices([]);
      setCraftingMessage(`Fusion Successful: ${recipe.result}!`);
    } else {
      setCraftingMessage("Incompatible Elements.");
      setTimeout(() => setCraftingMessage(""), 2000);
      setSelectedIndices([]);
    }
  };

  const handleSkip = () => {
      setCardsPicked(true);
  }

  return (
    <div className="w-full h-[600px] bg-zinc-950 flex flex-col items-center p-8 text-zinc-100 font-mono relative">
      <h2 className="text-2xl font-bold mb-4 border-b border-zinc-700 pb-2 w-full text-center">
        Sanctuary of Alchemy - Round {round} Complete
      </h2>

      {!cardsPicked ? (
        <div className="flex flex-col items-center justify-center h-full gap-8 animate-fade-in w-full">
          <p className="text-lg text-zinc-400">Choose an essence from the defeated spirits:</p>
          <div className="flex gap-8 justify-center">
            {rewardCards.map((card, idx) => (
              <ElementCard 
                key={idx} 
                type={card} 
                onClick={() => handlePickReward(card)} 
              />
            ))}
          </div>
          {currentInventory.length >= MAX_INVENTORY && (
              <div className="text-red-500 font-bold">Inventory Full! You must skip or fuse items.</div>
          )}
          {craftingMessage && <div className="text-red-500 font-bold animate-pulse">{craftingMessage}</div>}

           <button onClick={handleSkip} className="mt-8 text-zinc-500 underline hover:text-zinc-300">
               Skip Reward
           </button>
        </div>
      ) : (
        <div className="flex flex-col w-full h-full gap-4">
          <div className="flex justify-between items-start h-2/3 gap-8">
            {/* Inventory Grid */}
            <div className="flex-1 bg-zinc-900/50 p-4 border border-zinc-800 rounded overflow-y-auto">
              <div className="flex justify-between items-center mb-4 sticky top-0 bg-zinc-900/90 py-2 z-10 border-b border-zinc-800">
                  <h3 className="text-zinc-400 text-sm uppercase tracking-widest">Inventory (Select 2)</h3>
                  <span className={`${currentInventory.length >= MAX_INVENTORY ? 'text-red-500' : 'text-zinc-500'} text-xs`}>
                      Capacity: {currentInventory.length}/{MAX_INVENTORY}
                  </span>
              </div>
              <div className="flex flex-wrap gap-4 content-start pb-4">
                {currentInventory.map((item, idx) => (
                  <div key={item.id} className="relative group">
                     <ElementCard 
                      type={item.type} 
                      isCompound={item.isCompound}
                      selected={selectedIndices.includes(idx)}
                      onClick={() => handleSelect(idx)}
                    />
                    {/* Tooltip */}
                    {(item.isCompound || item.description) && (
                      <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 w-48 bg-black border border-zinc-600 p-3 text-xs mb-2 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-xl rounded">
                         <div className="font-bold text-white mb-1">{item.type}</div>
                         {item.description && <div className="text-cyan-400 mb-1 leading-tight">{item.description}</div>}
                         {item.lore && <div className="italic text-zinc-500 leading-tight">"{item.lore}"</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Actions & Stats */}
            <div className="w-1/3 flex flex-col h-full border-l border-zinc-800 pl-8 gap-4">
              
              {/* Stats Panel */}
              <div className="bg-zinc-900 border border-zinc-700 p-4 rounded shadow-lg">
                <h4 className="text-cyan-500 text-xs font-bold uppercase mb-3 border-b border-zinc-800 pb-1">Angel Stats</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Damage</span>
                    <span className="font-bold text-green-400">{getPct(currentStats.playerDamage, INITIAL_STATS.playerDamage)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Atk Spd</span>
                    <span className="font-bold text-green-400">{getPct(currentStats.playerFireRate, INITIAL_STATS.playerFireRate, true)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Move Spd</span>
                    <span className="font-bold text-green-400">{getPct(currentStats.playerSpeed, INITIAL_STATS.playerSpeed)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Pierce</span>
                    <span className="font-bold text-green-400">{currentStats.projectilePierce}</span>
                  </div>
                   <div className="flex justify-between">
                    <span className="text-zinc-400">Regen</span>
                    <span className="font-bold text-green-400">{currentStats.playerRegen.toFixed(2)}/f</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Armor</span>
                    <span className="font-bold text-green-400">{Math.round(currentStats.playerArmor * 100)}%</span>
                  </div>
                </div>
                
                <h4 className="text-red-500 text-xs font-bold uppercase mt-4 mb-3 border-b border-zinc-800 pb-1">Demon Debuffs</h4>
                <div className="space-y-2 text-xs">
                   <div className="flex justify-between">
                    <span className="text-zinc-400">Slowness</span>
                    <span className="font-bold text-yellow-500">{Math.round((1 - (currentStats.enemySpeed / INITIAL_STATS.enemySpeed)) * 100)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-400">Blindness</span>
                    <span className="font-bold text-yellow-500">{Math.round((1 - currentStats.enemyAccuracy) * 100)}%</span>
                  </div>
                </div>
                <div className="mt-2 text-[10px] text-zinc-500 italic text-center">
                    Basic elements provide no stats until combined.
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-end gap-4">
                 <button 
                  onClick={handleCombine}
                  disabled={selectedIndices.length !== 2 || loadingLore}
                  className={`
                    w-full py-4 px-6 border-2 font-bold uppercase tracking-widest transition-all rounded shadow-lg
                    ${selectedIndices.length === 2 
                      ? 'border-cyan-500 text-cyan-500 hover:bg-cyan-500/10 active:scale-95' 
                      : 'border-zinc-700 text-zinc-700 cursor-not-allowed'}
                  `}
                >
                  {loadingLore ? "Divining..." : "Combine"}
                </button>

                {craftingMessage && (
                  <div className="text-yellow-500 animate-pulse text-center text-sm">{craftingMessage}</div>
                )}

                <button 
                  onClick={() => onConfirm(currentInventory)}
                  className="w-full py-3 bg-zinc-100 text-zinc-950 font-bold hover:bg-zinc-300 transition-colors rounded shadow-lg"
                >
                  Enter Next Round
                </button>
              </div>

            </div>
          </div>
          
          <div className="bg-zinc-900 p-4 text-xs text-zinc-500 border border-zinc-800 rounded">
             TIP: Fuse [Sand + Fire] for Glass (Pierce), [Magma + Water] for Obsidian (Armor).
          </div>
        </div>
      )}
    </div>
  );
};

export default CraftingScreen;