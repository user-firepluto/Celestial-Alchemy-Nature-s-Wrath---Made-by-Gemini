import React, { useState } from 'react';
import GameCanvas from './components/GameCanvas';
import CraftingScreen from './components/CraftingScreen';
import { GamePhase, InventoryItem } from './types';
import { BASIC_ELEMENTS } from './constants';
import { audioService } from './services/audioService';

const App: React.FC = () => {
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);

  const startGame = () => {
    audioService.init(); // Initialize audio context on interaction
    audioService.startDrone(); // Start ambient drone

    // Start with 1 random basic element
    const starter = BASIC_ELEMENTS[Math.floor(Math.random() * BASIC_ELEMENTS.length)];
    setInventory([{ id: 'init', type: starter, isCompound: false }]);
    setRound(1);
    setScore(0);
    setPhase('playing');
  };

  const handleRoundComplete = () => {
    setPhase('crafting');
  };

  const handleCraftingComplete = (newInventory: InventoryItem[]) => {
    setInventory(newInventory);
    setRound(prev => prev + 1);
    setPhase('playing');
  };

  const handleGameOver = (finalScore: number) => {
    setScore(finalScore);
    setPhase('gameover');
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4 select-none">
      {/* Header */}
      <h1 className="text-4xl md:text-5xl font-bold mb-6 text-transparent bg-clip-text bg-gradient-to-r from-zinc-200 to-zinc-500 tracking-tighter uppercase">
        Celestial Alchemy
      </h1>

      {/* Main Container */}
      <div className="w-full max-w-[800px] aspect-[4/3] bg-black shadow-2xl relative">
        
        {phase === 'menu' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/90 text-center space-y-6">
            <p className="max-w-md text-zinc-400">
              You are the Angel of Nature. Demons descend from the abyss above.
              Collect elements, combine them, and purify the skies.
            </p>
            <div className="space-y-2 text-sm text-zinc-500">
                <p>WASD / Arrows to Move</p>
                <p>Mouse to Aim & Shoot</p>
            </div>
            <button 
              onClick={startGame}
              className="px-8 py-3 bg-zinc-100 text-black font-bold text-xl hover:scale-105 transition-transform"
            >
              START PURGE
            </button>
          </div>
        )}

        {phase === 'playing' && (
           <GameCanvas 
             round={round}
             inventory={inventory}
             gamePhase={phase}
             onRoundComplete={handleRoundComplete}
             onGameOver={handleGameOver}
           />
        )}

        {phase === 'crafting' && (
          <CraftingScreen 
            round={round}
            inventory={inventory}
            onConfirm={handleCraftingComplete}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-red-950/90 text-center space-y-6">
            <h2 className="text-5xl font-bold text-red-500 animate-pulse">FALLEN</h2>
            <div className="text-2xl text-zinc-200">
              Round Reached: {round}<br/>
              Final Score: {score}
            </div>
            <button 
              onClick={() => setPhase('menu')}
              className="px-8 py-3 border-2 border-red-500 text-red-500 font-bold hover:bg-red-500 hover:text-white transition-colors"
            >
              TRY AGAIN
            </button>
          </div>
        )}

      </div>
      
      {/* Footer Instructions */}
      <div className="mt-4 text-xs text-zinc-600 font-mono">
        Build v1.3 | React + Tailwind | Powered by Gemini
      </div>
    </div>
  );
};

export default App;