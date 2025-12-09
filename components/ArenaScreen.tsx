import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Contestant, Winner } from '../types';
import { Button } from './Button';
import { WinnerCircle } from './WinnerCircle';
import { ICONS, ANIMATION_DURATION_MS, BATCH_SPIN_DURATION_MS, BATCH_STEP_DELAY_MS, WINNER_DELAY_MS, CURTAIN_DURATION_MS, SOUNDS } from '../constants';

// Declare canvas-confetti global
declare global {
  interface Window {
    confetti: any;
  }
}

interface ArenaScreenProps {
  contestants: Contestant[];
  winners: Winner[];
  onWinnerSelected: (winners: Contestant[]) => void;
  onReset: () => void;
}

export const ArenaScreen: React.FC<ArenaScreenProps> = ({ 
  contestants, 
  winners, 
  onWinnerSelected,
  onReset 
}) => {
  const [drawCount, setDrawCount] = useState<number>(1);
  const [curtainsOpen, setCurtainsOpen] = useState(false); // Default closed
  
  // Batch State
  const [batchWinners, setBatchWinners] = useState<Contestant[]>([]);
  
  const [displayParams, setDisplayParams] = useState({
    name: "PLACES...",
    isWinner: false,
    isSpinning: false,
    blur: false,
    scale: 1,
  });

  const [interactionDisabled, setInteractionDisabled] = useState(false);
  const spinRequestRef = useRef<number | null>(null);
  const winnerCircleRef = useRef<HTMLDivElement>(null);
  
  // Audio Refs
  const audioRefs = useRef<{
    drumroll: HTMLAudioElement;
    cymbal: HTMLAudioElement;
    applause: HTMLAudioElement;
    tick: HTMLAudioElement;
  }>({
    drumroll: new Audio(SOUNDS.DRUMROLL),
    cymbal: new Audio(SOUNDS.CYMBAL),
    applause: new Audio(SOUNDS.APPLAUSE),
    tick: new Audio(SOUNDS.TICK),
  });

  // Init audio settings
  useEffect(() => {
    audioRefs.current.drumroll.loop = true;
    audioRefs.current.drumroll.volume = 0.6;
    audioRefs.current.cymbal.volume = 0.5;
    audioRefs.current.applause.volume = 0.6;
    audioRefs.current.tick.volume = 0.4;

    // Preload
    (Object.values(audioRefs.current) as HTMLAudioElement[]).forEach(audio => audio.load());
  }, []);

  const warmupAudio = () => {
    // Briefly play and pause all sounds (volume 0) to unlock AudioContext on user gesture
    (Object.values(audioRefs.current) as HTMLAudioElement[]).forEach(audio => {
      const originalVol = audio.volume;
      audio.volume = 0;
      audio.play().then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = originalVol;
      }).catch(e => {
        // Ignore errors here, just an attempt to unlock
      });
    });
  };

  const playSound = (type: 'drumroll' | 'cymbal' | 'applause' | 'tick' | 'stop_drums') => {
    try {
      if (type === 'stop_drums') {
        audioRefs.current.drumroll.pause();
        audioRefs.current.drumroll.currentTime = 0;
      } else if (type === 'drumroll') {
        audioRefs.current.drumroll.currentTime = 0;
        audioRefs.current.drumroll.play().catch(e => console.log('Audio play blocked', e));
      } else {
        // Clone for overlapping sounds (like multiple cymbals in a batch or rapid ticks)
        const sound = audioRefs.current[type].cloneNode() as HTMLAudioElement;
        sound.volume = audioRefs.current[type].volume;
        sound.play().catch(e => console.log('Audio play blocked', e));
      }
    } catch (err) {
      console.warn("Audio playback failed", err);
    }
  };

  // Ensure drawCount is valid when contestants decrease
  useEffect(() => {
    if (drawCount > contestants.length && contestants.length > 0) {
      setDrawCount(contestants.length);
    } else if (contestants.length === 0 && drawCount > 0) {
      setDrawCount(1);
    }
  }, [contestants.length, drawCount]);

  const triggerConfetti = () => {
    if (window.confetti) {
      const duration = 3000;
      const end = Date.now() + duration;

      // Confetti Colors: Gold, Silver, Deep Red
      const colors = ['#fbbf24', '#ffffff', '#7f1d1d'];

      const frame = () => {
        window.confetti({
          particleCount: 5,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors: colors,
          shapes: ['star']
        });
        window.confetti({
          particleCount: 5,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors: colors,
          shapes: ['star']
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        }
      };
      frame();
    }
  };

  const handleMainAction = () => {
    // Unlock audio immediately on click
    warmupAudio();

    if (displayParams.isWinner) {
      // RESET PHASE: Close Curtains -> Reset Data
      setCurtainsOpen(false);
      
      // Wait for curtain close to finish before resetting text
      setTimeout(() => {
        setDisplayParams({
          name: "PLACES...",
          isWinner: false,
          isSpinning: false,
          blur: false,
          scale: 1,
        });
        setBatchWinners([]);
      }, CURTAIN_DURATION_MS);
      return;
    }

    // DRAW PHASE: Open Curtains -> Start Sequence
    setInteractionDisabled(true);
    setCurtainsOpen(true);

    // Wait for curtains to open fully before starting spin
    setTimeout(() => {
      runBatchSequence();
    }, CURTAIN_DURATION_MS);
  };

  /**
   * Spins with a deceleration curve, landing on `targetWinner`.
   */
  const spinToWinner = (pool: Contestant[], targetWinner: Contestant, duration: number) => {
    playSound('drumroll');
    
    return new Promise<void>((resolve) => {
      const startTime = Date.now();
      let lastTick = startTime;
      
      // Initial state
      let currentInterval = 30; // ms (approx 30fps start)
      const maxInterval = 400; // Slowest tick at the end
      
      const tick = () => {
        const now = Date.now();
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Time to stop?
        if (progress >= 1) {
           playSound('stop_drums');
           // Ensure we land on the winner
           setDisplayParams(prev => ({
             ...prev,
             isSpinning: true,
             name: targetWinner.name,
             blur: false,
             scale: 1.1
           }));
           resolve();
           return;
        }

        // Calculate dynamic interval based on ease-out curve (quadratic)
        // starts at 30, ends at maxInterval
        const ease = progress * progress; // Quadratic ease-in for interval duration (means it gets larger/slower)
        const targetInterval = 30 + ((maxInterval - 30) * ease);

        if (now - lastTick > targetInterval) {
           // Update Name
           const randomIdx = Math.floor(Math.random() * pool.length);
           // While spinning, show random names. 
           // If we are very close to end (last frame), we could force winner, 
           // but the final check above handles that.
           
           // Sound Logic: fast = drumroll, slow = ticks
           if (targetInterval > 120) {
              playSound('stop_drums'); // Stop background roll if it gets slow enough
              playSound('tick');
           }

           setDisplayParams(prev => ({
             ...prev,
             isSpinning: true,
             name: pool[randomIdx].name,
             blur: targetInterval < 100, // Only blur when moving fast
             scale: 1
           }));
           
           lastTick = now;
        }

        spinRequestRef.current = requestAnimationFrame(tick);
      };

      tick();
    });
  };

  const runBatchSequence = async () => {
    const results: Contestant[] = [];
    let currentPool = [...contestants];

    // Determine loop count
    const totalToDraw = drawCount;

    for (let i = 0; i < totalToDraw; i++) {
      // 1. Pick Winner Early (So we know where to land)
      const winnerIndex = Math.floor(Math.random() * currentPool.length);
      const winner = currentPool[winnerIndex];

      // 2. Spin Animation (Fast for batch, Normal for single, but both decelerate)
      const duration = totalToDraw > 1 ? BATCH_SPIN_DURATION_MS : ANIMATION_DURATION_MS;
      await spinToWinner(currentPool, winner, duration);

      // 3. Lock-in Visuals (Spotlight moment)
      playSound('cymbal');
      setDisplayParams(prev => ({
        ...prev,
        isSpinning: false,
        name: winner.name,
        blur: false,
        scale: 1.2
      }));

      // 4. Remove from local pool so they aren't picked again this batch
      currentPool.splice(winnerIndex, 1);

      // 5. Short Delay to read name / let the "Cymbal" decay
      await new Promise(r => setTimeout(r, BATCH_STEP_DELAY_MS));

      // 6. Add to Batch List (The Grid)
      results.push(winner);
      setBatchWinners([...results]);
    }

    // Sequence Complete
    playSound('applause');
    triggerConfetti();
    setDisplayParams(prev => ({
      ...prev,
      isWinner: true,
      name: totalToDraw === 1 ? results[0].name : "CAST COMPLETE", // Reel Text at end
      scale: 1.5
    }));

    setTimeout(() => {
      onWinnerSelected(results);
      setInteractionDisabled(false);
    }, WINNER_DELAY_MS);
  };

  useEffect(() => {
    return () => {
      if (spinRequestRef.current) cancelAnimationFrame(spinRequestRef.current);
      playSound('stop_drums');
    };
  }, []);

  const handleDrawCountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value);
    if (!isNaN(val) && val > 0 && val <= contestants.length) {
      setDrawCount(val);
    } else if (val > contestants.length) {
      setDrawCount(contestants.length);
    }
  };

  const scrollToCastList = () => {
    winnerCircleRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Dynamic Styles for Batch Grid
  const getDynamicGridStyles = (count: number) => {
    if (count <= 1) return { grid: 'grid-cols-1', text: 'text-2xl', padding: 'p-4' };
    if (count <= 2) return { grid: 'grid-cols-2', text: 'text-xl md:text-3xl', padding: 'p-4 md:p-6' };
    if (count <= 4) return { grid: 'grid-cols-2 md:grid-cols-2', text: 'text-lg md:text-2xl', padding: 'p-3 md:p-4' };
    if (count <= 9) return { grid: 'grid-cols-3', text: 'text-sm md:text-xl', padding: 'p-2 md:p-3' };
    if (count <= 16) return { grid: 'grid-cols-4', text: 'text-xs md:text-lg', padding: 'p-2' };
    return { grid: 'grid-cols-5 md:grid-cols-6', text: 'text-[10px] md:text-sm', padding: 'p-1' };
  };

  const gridStyles = getDynamicGridStyles(batchWinners.length);

  return (
    <div className="flex flex-col min-h-screen w-full relative">
      
      {/* 
        TOP SECTION: THE STAGE 
        This takes up at least 90vh, ensuring the list below is "below the fold"
      */}
      <div className="flex flex-col items-center justify-start min-h-[90vh] w-full p-4 pt-8 md:pt-12 relative z-10">

        {/* HUD Controls */}
        <div className="flex justify-between items-start w-[90%] md:w-[95%] max-w-none mx-auto mb-4 z-20">
          <div className="flex flex-col gap-2">
            <button onClick={onReset} className="flex items-center gap-2 text-theatre-gold/60 hover:text-theatre-gold transition-colors text-xs uppercase tracking-wider font-serif">
              <ICONS.RefreshCw size={14} /> Clear Stage
            </button>
            
            <div className="flex items-center gap-2 bg-theatre-black/80 border border-theatre-gold/30 rounded p-1.5 backdrop-blur-sm">
               <span className="text-xs text-theatre-gold uppercase font-bold pl-1 tracking-widest font-serif">Cast Size:</span>
               <input 
                 type="number" 
                 min="1" 
                 max={contestants.length || 1}
                 value={drawCount}
                 onChange={handleDrawCountChange}
                 disabled={interactionDisabled || displayParams.isSpinning || contestants.length === 0}
                 className="w-12 bg-transparent text-center font-serif font-bold text-theatre-cream focus:outline-none border-b border-theatre-gold focus:border-white"
               />
            </div>
          </div>
          
          <div className="flex flex-col items-end gap-2">
            <div className="bg-theatre-dark border-2 border-theatre-gold px-6 py-2 rounded-lg shadow-[0_0_15px_rgba(251,191,36,0.3)]">
              <div className="text-[10px] text-theatre-gold uppercase tracking-[0.2em] mb-1 text-center">Remaining Talent</div>
              <div className="text-3xl font-black text-white font-serif text-center tabular-nums">
                {contestants.length.toString().padStart(3, '0')}
              </div>
            </div>

            {winners.length > 0 && (
              <button onClick={scrollToCastList} className="flex items-center gap-2 text-theatre-gold/80 hover:text-theatre-gold transition-colors text-xs uppercase tracking-wider font-serif bg-black/50 px-3 py-1 rounded border border-theatre-gold/20 hover:border-theatre-gold">
                View Cast List <ICONS.ArrowDown size={12} />
              </button>
            )}
          </div>
        </div>

        {/* 
          STAGE CONTAINER 
          Wide width (90-95%), Responsive Height
        */}
        <div className="relative w-[90%] md:w-[95%] max-w-none h-[65vh] md:h-[75vh] border-t-8 border-x-8 border-theatre-dark bg-theatre-black shadow-2xl overflow-hidden rounded-t-lg flex flex-col perspective-[1000px]">
            
            {/* STAGE CONTENT LAYER */}
            <div className="absolute inset-0 z-0 p-4 md:p-8 flex flex-col">
                
                {/* 1. Batch Winners Grid (Collected at Top) */}
                {/* This grows as winners are added, pushing the reel down or overlaying */}
                <div className={`relative z-10 w-full flex-shrink-0 max-h-[60%] overflow-y-auto no-scrollbar transition-all duration-500`}>
                   <div className={`grid ${gridStyles.grid} gap-2 md:gap-4 w-full`}>
                      {batchWinners.map((w, idx) => (
                        <div 
                          key={w.id} 
                          className={`
                            animate-zoom-in bg-theatre-gold text-theatre-black rounded font-bold font-serif shadow-lg 
                            flex items-center justify-center text-center gap-2 border-2 border-white
                            ${gridStyles.padding}
                          `}
                          style={{ animationDelay: '0ms' }}
                        >
                           <ICONS.Zap size={14} className="fill-black hidden md:block" />
                           <span className={`uppercase tracking-wider leading-tight ${gridStyles.text}`}>{w.name}</span>
                        </div>
                      ))}
                   </div>
                </div>

                {/* 2. The Reel (Center Stage - Flexible Area) */}
                <div className="flex-1 flex items-center justify-center relative min-h-0">
                   
                    {/* Spotlight Overlay */}
                    {displayParams.isWinner && !displayParams.isSpinning && (
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.15)_0%,transparent_70%)] animate-spotlight-fall z-0 pointer-events-none"></div>
                    )}
                    {/* Beam */}
                    {displayParams.isWinner && !displayParams.isSpinning && (
                         <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[20%] h-full bg-gradient-to-b from-white/10 to-transparent blur-xl origin-top animate-spotlight-fall pointer-events-none"></div>
                    )}

                    {/* The Reel Text */}
                    <h2 
                      className={`
                        text-center select-none break-words max-w-full uppercase font-serif z-10 transition-all duration-100
                        ${displayParams.blur ? 'blur-[2px] opacity-80 scale-95 text-theatre-cream' : 'blur-0 opacity-100'}
                        ${displayParams.isWinner ? 'text-theatre-gold scale-110' : 'text-white'}
                        ${!displayParams.isWinner && !displayParams.isSpinning ? 'text-theatre-gold/20' : ''}
                        ${drawCount > 1 ? 'text-4xl md:text-6xl' : 'text-5xl md:text-8xl lg:text-9xl'} 
                      `}
                      style={{
                        textShadow: displayParams.isWinner 
                          ? '0 0 30px #fbbf24, 0 4px 0 #7f1d1d' 
                          : '0 4px 0 #333'
                      }}
                    >
                      {displayParams.name}
                    </h2>
                </div>
            </div>

            {/* Stage Floor */}
            <div className="absolute bottom-0 w-full h-24 bg-wood origin-bottom transform-gpu z-0 shadow-[inset_0_20px_50px_rgba(0,0,0,0.8)]" style={{ transform: 'rotateX(45deg)' }}></div>

            {/* CURTAINS */}
            <div 
                className={`absolute top-0 left-0 h-full w-1/2 bg-theatre-red bg-velvet curtain-shadow z-20 transition-transform ease-in-out border-r-4 border-theatre-dark/50`}
                style={{ 
                    transitionDuration: `${CURTAIN_DURATION_MS}ms`,
                    transform: curtainsOpen ? 'translateX(-100%)' : 'translateX(0)' 
                }}
            ></div>
            <div 
                className={`absolute top-0 right-0 h-full w-1/2 bg-theatre-red bg-velvet curtain-shadow z-20 transition-transform ease-in-out border-l-4 border-theatre-dark/50`}
                style={{ 
                    transitionDuration: `${CURTAIN_DURATION_MS}ms`,
                    transform: curtainsOpen ? 'translateX(100%)' : 'translateX(0)' 
                }}
            ></div>
        </div>

        {/* The Action Button (Overlaying stage slightly) */}
        <div className="relative z-30 -mt-12 md:-mt-16 pointer-events-auto">
             <Button 
                variant={displayParams.isWinner ? "primary" : "danger"} 
                className={`
                  px-12 py-6 md:px-20 md:py-8 text-xl md:text-3xl rounded-xl active:translate-y-[2px] transition-all shadow-[0_20px_50px_rgba(0,0,0,0.5)] border-4 
                  ${displayParams.isWinner ? 'text-theatre-black bg-theatre-gold border-white hover:bg-white' : 'border-theatre-gold text-white bg-theatre-red'}
                `}
                onClick={handleMainAction}
                disabled={(!displayParams.isWinner && contestants.length === 0) || interactionDisabled}
             >
                {displayParams.isSpinning 
                  ? 'CASTING...' 
                  : displayParams.isWinner 
                    ? 'NEXT ACT' 
                    : !curtainsOpen ? 'OPEN CURTAIN' : drawCount > 1 ? `CAST ${drawCount} STARS` : 'CAST A STAR'}
             </Button>
        </div>
      </div>

      {/* 
        BOTTOM SECTION: WINNERS LIST 
        Visible only on scroll
      */}
      <div className="w-full relative z-10 pb-20" ref={winnerCircleRef}>
        <WinnerCircle winners={winners} remainingContestants={contestants} />
      </div>

    </div>
  );
};