import React, { useEffect, useRef, useState } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, calculateStats } from '../constants';
import { ElementType, GamePhase, InventoryItem } from '../types';
import { audioService } from '../services/audioService';

interface GameCanvasProps {
  round: number;
  inventory: InventoryItem[];
  onGameOver: (score: number) => void;
  onRoundComplete: () => void;
  gamePhase: GamePhase;
}

// Internal Game Entities
interface Entity {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  color: string;
  type: 'player' | 'enemy' | 'projectile_player' | 'projectile_enemy' | 'explosion';
  hp: number;
  maxHp: number;
  // Enemy specific AI props
  targetY?: number; 
  hoverOffset?: number;
  // Projectile specifics
  pierce?: number;
  hitList?: Set<number>;
  splashRadius?: number;
  // Explosion specifics
  life?: number; // frames to live
}

// Raycasting Helper
const getRayIntersection = (origin: {x: number, y: number}, angle: number, target: Entity): number | null => {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  
  // AABB - Ray Intersection (Slab method)
  const t1 = (target.x - origin.x) / dirX;
  const t2 = ((target.x + target.w) - origin.x) / dirX;
  const t3 = (target.y - origin.y) / dirY;
  const t4 = ((target.y + target.h) - origin.y) / dirY;

  const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
  const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

  if (tmax < 0) return null;
  if (tmin > tmax) return null;

  return tmin;
};

const GameCanvas: React.FC<GameCanvasProps> = ({ 
  round, 
  inventory, 
  onGameOver, 
  onRoundComplete,
  gamePhase
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | undefined>(undefined);
  const [playerHp, setPlayerHp] = useState(100);
  const [waveProgress, setWaveProgress] = useState(0);
  const entityIdCounter = useRef(0);

  const getNextId = () => {
    entityIdCounter.current += 1;
    return entityIdCounter.current;
  };

  // Mutable Game State
  const gameState = useRef({
    player: { id: 0, x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100, w: 24, h: 24, vx: 0, vy: 0, color: '#22d3ee', hp: 100, maxHp: 100, type: 'player' } as Entity,
    enemies: [] as Entity[],
    projectiles: [] as Entity[],
    explosions: [] as Entity[],
    keys: { w: false, a: false, s: false, d: false, space: false, mouse: false, mouseX: 0, mouseY: 0 },
    
    frameCount: 0,
    score: 0,
    enemiesToSpawn: 0,
    spawnTimer: 0,
    active: false
  });

  // Update logic stats when inventory changes
  const stats = useRef(calculateStats(inventory.map(i => i.type)));

  useEffect(() => {
    stats.current = calculateStats(inventory.map(i => i.type));
  }, [inventory]);

  // Input Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') gameState.current.keys.w = true;
      if (k === 'a' || k === 'arrowleft') gameState.current.keys.a = true;
      if (k === 's' || k === 'arrowdown') gameState.current.keys.s = true;
      if (k === 'd' || k === 'arrowright') gameState.current.keys.d = true;
      if (k === ' ') gameState.current.keys.space = true;
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'arrowup') gameState.current.keys.w = false;
      if (k === 'a' || k === 'arrowleft') gameState.current.keys.a = false;
      if (k === 's' || k === 'arrowdown') gameState.current.keys.s = false;
      if (k === 'd' || k === 'arrowright') gameState.current.keys.d = false;
      if (k === ' ') gameState.current.keys.space = false;
    };
    const handleMouseMove = (e: MouseEvent) => {
        if (!canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        // Scale mouse coordinates to canvas resolution
        const scaleX = CANVAS_WIDTH / rect.width;
        const scaleY = CANVAS_HEIGHT / rect.height;
        gameState.current.keys.mouseX = (e.clientX - rect.left) * scaleX;
        gameState.current.keys.mouseY = (e.clientY - rect.top) * scaleY;
    };
    const handleMouseDown = () => { gameState.current.keys.mouse = true; };
    const handleMouseUp = () => { gameState.current.keys.mouse = false; };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Initialize Round
  useEffect(() => {
    if (gamePhase === 'playing') {
      gameState.current.active = true;
      gameState.current.enemiesToSpawn = 5 + Math.floor(round * 2.5);
      gameState.current.spawnTimer = 0;
      // Heal player slightly between rounds
      gameState.current.player.hp = Math.min(100, gameState.current.player.hp + 20); 
      setPlayerHp(gameState.current.player.hp);
      gameState.current.explosions = [];
      
      if (!requestRef.current) {
        requestRef.current = requestAnimationFrame(gameLoop);
      }
    } else {
      gameState.current.active = false;
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
        requestRef.current = undefined;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gamePhase, round]);


  const spawnEnemy = () => {
    const isBoss = round % 5 === 0 && gameState.current.enemiesToSpawn === 1;
    const size = isBoss ? 60 : 30;
    const hp = (isBoss ? 500 : 30) * (1 + (round * 0.2)) * stats.current.enemyMaxHpMultiplier;
    
    // Target Y is in the top half of the screen
    const targetY = 50 + Math.random() * ((CANVAS_HEIGHT / 2) - 100);

    gameState.current.enemies.push({
      id: getNextId(),
      x: Math.random() * (CANVAS_WIDTH - size),
      y: -size - 20, 
      w: size,
      h: size,
      vx: 0,
      vy: 0, 
      color: isBoss ? '#ef4444' : '#f8fafc',
      type: 'enemy',
      hp: hp,
      maxHp: hp,
      targetY: targetY,
      hoverOffset: Math.random() * 100
    });
  };

  const gameLoop = () => {
    const state = gameState.current;
    if (!state.active) return;
    
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    state.frameCount++;

    // --- LOGIC ---
    
    // 0. Player Regen (Lifeblood)
    if (stats.current.playerRegen > 0 && state.player.hp < state.player.maxHp) {
      state.player.hp += stats.current.playerRegen;
      if (state.player.hp > state.player.maxHp) state.player.hp = state.player.maxHp;
      if (state.frameCount % 30 === 0) setPlayerHp(state.player.hp);
    }

    // 1. Inputs
    let moveX = 0;
    let moveY = 0;
    const speed = stats.current.playerSpeed;

    if (state.keys.w) moveY -= 1;
    if (state.keys.s) moveY += 1;
    if (state.keys.a) moveX -= 1;
    if (state.keys.d) moveX += 1;
    
    // Normalize if diagonal
    if (moveX !== 0 || moveY !== 0) {
      const len = Math.sqrt(moveX*moveX + moveY*moveY);
      moveX /= len;
      moveY /= len;
    }

    // Apply Movement
    state.player.x += moveX * speed;
    state.player.y += moveY * speed;

    // Clamp Player
    state.player.x = Math.max(0, Math.min(CANVAS_WIDTH - state.player.w, state.player.x));
    state.player.y = Math.max(0, Math.min(CANVAS_HEIGHT - state.player.h, state.player.y));

    // Calculate Aim Angle & Shooting Flag
    const pCenterX = state.player.x + state.player.w / 2;
    const pCenterY = state.player.y + state.player.h / 2;
    const aimAngle = Math.atan2(state.keys.mouseY - pCenterY, state.keys.mouseX - pCenterX);
    const shouldShoot = state.keys.mouse || state.keys.space;

    // Player Shooting
    if (shouldShoot && state.frameCount % Math.floor(stats.current.playerFireRate) === 0) {
      audioService.playShoot(); 
      state.projectiles.push({
        id: getNextId(),
        x: pCenterX - 4,
        y: pCenterY - 4,
        w: 8,
        h: 8,
        vx: Math.cos(aimAngle) * 10,
        vy: Math.sin(aimAngle) * 10,
        color: stats.current.projectilePierce > 0 ? '#fbbf24' : '#22d3ee', // Amber for Glass, Cyan for Normal
        type: 'projectile_player',
        hp: 1,
        maxHp: 1,
        pierce: stats.current.projectilePierce,
        hitList: new Set(),
        splashRadius: stats.current.projectileSplash
      });
    }

    // Spawning
    if (state.enemiesToSpawn > 0) {
      state.spawnTimer++;
      if (state.spawnTimer > 80) { 
        spawnEnemy();
        state.enemiesToSpawn--;
        state.spawnTimer = 0;
      }
    } else if (state.enemies.length === 0) {
      state.active = false;
      onRoundComplete();
      return;
    }
    
    setWaveProgress(state.enemiesToSpawn + state.enemies.length);

    // Update Enemies
    state.enemies.forEach(enemy => {
      const moveSpeed = stats.current.enemySpeed;
      if (enemy.targetY !== undefined) {
        if (enemy.y < enemy.targetY) {
            enemy.y += moveSpeed * 0.8;
        } else {
            enemy.y = enemy.targetY + Math.sin((state.frameCount * 0.05) + (enemy.hoverOffset || 0)) * 10;
        }
      }

      const centerX = enemy.x + enemy.w / 2;
      const playerCenterX = state.player.x + state.player.w / 2;
      const dx = playerCenterX - centerX;
      
      if (Math.abs(dx) > 10) {
          const accel = 0.05 * moveSpeed;
          enemy.vx += (dx > 0) ? accel : -accel;
      }
      enemy.vx *= 0.95;
      const maxStrafe = moveSpeed * 2.5; 
      if (enemy.vx > maxStrafe) enemy.vx = maxStrafe;
      if (enemy.vx < -maxStrafe) enemy.vx = -maxStrafe;
      enemy.x += enemy.vx;
      if (enemy.x <= 0) { enemy.x = 0; enemy.vx = 0; }
      if (enemy.x + enemy.w >= CANVAS_WIDTH) { enemy.x = CANVAS_WIDTH - enemy.w; enemy.vx = 0; }

      // Enemy Shooting
      if (Math.random() < 0.01) { 
        let angle = Math.atan2(state.player.y - enemy.y, state.player.x - enemy.x);
        const inaccuracy = (1 - stats.current.enemyAccuracy) * Math.PI; 
        angle += (Math.random() - 0.5) * inaccuracy;
        state.projectiles.push({
          id: getNextId(),
          x: enemy.x + enemy.w / 2,
          y: enemy.y + enemy.h,
          w: 6,
          h: 6,
          vx: Math.cos(angle) * 5,
          vy: Math.sin(angle) * 5,
          color: '#ef4444', 
          type: 'projectile_enemy',
          hp: 1,
          maxHp: 1
        });
      }
    });

    // Update Projectiles
    state.projectiles.forEach((p, idx) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -50 || p.y > CANVAS_HEIGHT + 50 || p.x < -50 || p.x > CANVAS_WIDTH + 50) {
        p.hp = 0;
      }
    });
    state.projectiles = state.projectiles.filter(p => p.hp > 0);

    // Update Explosions (Plasma)
    state.explosions.forEach(exp => {
      if (exp.life !== undefined) exp.life--;
    });
    state.explosions = state.explosions.filter(exp => (exp.life || 0) > 0);

    // Collisions
    const rectIntersect = (r1: Entity, r2: Entity) => {
      return !(r2.x > r1.x + r1.w || 
               r2.x + r2.w < r1.x || 
               r2.y > r1.y + r1.h || 
               r2.y + r2.h < r1.y);
    };

    // Helper for Splash Damage
    const triggerSplash = (x: number, y: number, radius: number) => {
       state.explosions.push({
         id: getNextId(),
         x: x, y: y, w: radius*2, h: radius*2, vx:0, vy:0, color: 'rgba(192, 132, 252, 0.5)', type: 'explosion', hp: 1, maxHp: 1, life: 10
       });
       state.enemies.forEach(e => {
          const dx = (e.x + e.w/2) - x;
          const dy = (e.y + e.h/2) - y;
          const dist = Math.sqrt(dx*dx + dy*dy);
          if (dist < radius) {
             e.hp -= stats.current.playerDamage * 0.5;
             if (e.hp <= 0 && e.hp + (stats.current.playerDamage * 0.5) > 0) {
                 state.score += 50; // Bonus for Splash kill
             }
          }
       });
    };

    // Player Projectiles vs Enemies
    state.projectiles.filter(p => p.type === 'projectile_player').forEach(p => {
      state.enemies.forEach(e => {
        // If we already hit this enemy with this projectile, skip
        if (p.hitList && p.hitList.has(e.id)) return;

        if (p.hp > 0 && e.hp > 0 && rectIntersect(p, e)) {
          // Register hit
          p.hitList?.add(e.id);
          
          // Deal Damage
          e.hp -= stats.current.playerDamage;
          audioService.playHit(); 

          // Splash Logic (Plasma)
          if (p.splashRadius && p.splashRadius > 0) {
            triggerSplash(e.x + e.w/2, e.y + e.h/2, p.splashRadius);
          }

          // Pierce Logic (Glass)
          if (p.pierce && p.pierce > 0) {
            p.pierce--;
          } else {
            p.hp = 0; // Destroy if out of pierces
          }

          const hasStorm = inventory.some(i => i.type === ElementType.Storm);
          if (hasStorm) {
            e.y -= 15;
            e.vx += (Math.random() - 0.5) * 10;
          }
          if (e.hp <= 0) {
             state.score += 100;
             audioService.playExplosion(); 
          }
        }
      });
    });

    // Enemy Projectiles vs Player
    state.projectiles.filter(p => p.type === 'projectile_enemy').forEach(p => {
      if (p.hp > 0 && rectIntersect(p, state.player)) {
        p.hp = 0;
        // Apply Armor (Obsidian)
        const rawDamage = 10;
        const damage = rawDamage * (1 - stats.current.playerArmor);
        state.player.hp -= damage;
        
        audioService.playHit();
        setPlayerHp(state.player.hp);
        if (state.player.hp <= 0) {
          state.active = false;
          audioService.playExplosion();
          onGameOver(state.score);
        }
      }
    });

    // Enemy Body vs Player Body
    state.enemies.forEach(e => {
      if (e.hp > 0 && rectIntersect(e, state.player)) {
        state.player.y += 20;
        // Apply Armor
        const rawDamage = 5;
        const damage = rawDamage * (1 - stats.current.playerArmor);
        state.player.hp -= damage;

        audioService.playHit(); 
        setPlayerHp(state.player.hp);
        if (state.player.hp <= 0) {
            state.active = false;
            audioService.playExplosion();
            onGameOver(state.score);
        }
      }
    });
    state.enemies = state.enemies.filter(e => e.hp > 0);


    // --- DRAW ---
    ctx.fillStyle = '#09090b'; 
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Grid
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 1;
    for(let i=0; i<CANVAS_WIDTH; i+=40) { ctx.beginPath(); ctx.moveTo(i,0); ctx.lineTo(i, CANVAS_HEIGHT); ctx.stroke(); }
    for(let i=0; i<CANVAS_HEIGHT; i+=40) { ctx.beginPath(); ctx.moveTo(0,i); ctx.lineTo(CANVAS_WIDTH, i); ctx.stroke(); }

    // --- AIM LINE ---
    // Raycasting for aim line
    let closestDist = CANVAS_WIDTH + CANVAS_HEIGHT; // Max dist
    let aimTargetX = pCenterX + Math.cos(aimAngle) * closestDist;
    let aimTargetY = pCenterY + Math.sin(aimAngle) * closestDist;

    // Check against all enemies
    state.enemies.forEach(e => {
      const t = getRayIntersection({x: pCenterX, y: pCenterY}, aimAngle, e);
      if (t !== null && t < closestDist) {
        closestDist = t;
      }
    });

    aimTargetX = pCenterX + Math.cos(aimAngle) * closestDist;
    aimTargetY = pCenterY + Math.sin(aimAngle) * closestDist;

    // Draw Line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(pCenterX, pCenterY);
    ctx.lineTo(aimTargetX, aimTargetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Reticle
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aimTargetX, aimTargetY, 5, 0, Math.PI * 2);
    ctx.stroke();

    // Draw Explosions
    state.explosions.forEach(exp => {
      ctx.fillStyle = exp.color;
      ctx.beginPath();
      ctx.arc(exp.x, exp.y, exp.w/2 * ((12 - (exp.life||0))/10), 0, Math.PI * 2); // Expanding
      ctx.fill();
    });


    // Player
    ctx.fillStyle = state.player.color;
    ctx.save();
    ctx.translate(state.player.x + state.player.w/2, state.player.y + state.player.h/2);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(10, 10);
    ctx.lineTo(0, 6);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = state.player.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(20, -10, 25, -20);
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-20, -10, -25, -20);
    ctx.stroke();
    
    // Shield visual (Obsidian)
    if (stats.current.playerArmor > 0) {
      ctx.strokeStyle = `rgba(100, 100, 100, ${stats.current.playerArmor})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Enemies
    state.enemies.forEach(e => {
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x, e.y, e.w, e.h);
      ctx.fillStyle = '#000';
      ctx.fillRect(e.x + e.w * 0.2, e.y + e.h * 0.3, e.w * 0.2, e.h * 0.2);
      ctx.fillRect(e.x + e.w * 0.6, e.y + e.h * 0.3, e.w * 0.2, e.h * 0.2);
      const hpPct = e.hp / e.maxHp;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(e.x, e.y - 6, e.w * hpPct, 4);
    });

    // Projectiles
    state.projectiles.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.w/2, 0, Math.PI * 2);
      ctx.fill();
    });

    requestRef.current = requestAnimationFrame(gameLoop);
  };

  return (
    <div className="relative border-4 border-zinc-800 bg-zinc-950 shadow-2xl rounded-lg overflow-hidden">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="block w-full h-auto cursor-crosshair touch-none select-none"
        style={{ maxWidth: '100%', touchAction: 'none' }}
      />
      
      {/* HUD Overlay */}
      <div className="absolute top-4 left-4 text-zinc-50 font-mono text-sm space-y-2 pointer-events-none select-none">
        <div className="flex items-center gap-2">
           <span className="text-red-500 font-bold">HP</span>
           <div className="w-32 h-4 bg-zinc-900 border border-zinc-700">
             <div 
               className="h-full bg-red-600 transition-all duration-200" 
               style={{ width: `${Math.max(0, playerHp)}%`}}
             />
           </div>
           <span>{Math.floor(playerHp)}%</span>
        </div>
        <div>ROUND: {round}</div>
        <div>REMAINING: {waveProgress}</div>
      </div>
    </div>
  );
};

export default GameCanvas;