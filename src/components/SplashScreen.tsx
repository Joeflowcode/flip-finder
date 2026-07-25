import { useState, useEffect } from 'react';
import { DollarSign, Camera, Zap } from 'lucide-react';

export default function SplashScreen({ onDone }: { onDone: () => void }) {
  const [phase, setPhase] = useState<'enter' | 'settle' | 'exit'>('enter');

  useEffect(() => {
    const settleTimer = setTimeout(() => setPhase('settle'), 800);
    const exitTimer = setTimeout(() => setPhase('exit'), 2200);
    const doneTimer = setTimeout(() => onDone(), 3000);
    return () => {
      clearTimeout(settleTimer);
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-900 transition-all duration-700 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none scale-105' : 'opacity-100'
      }`}
    >
      {/* Animated rings */}
      <div className="relative w-28 h-28 mb-6">
        {/* Outer pulse ring */}
        <div
          className={`absolute inset-0 rounded-full border-2 border-emerald-400/30 transition-all duration-1000 ${
            phase === 'settle' ? 'scale-150 opacity-0' : 'scale-100 opacity-100'
          }`}
          style={{ transitionDelay: '200ms' }}
        />
        {/* Middle pulse ring */}
        <div
          className={`absolute inset-2 rounded-full border-2 border-cyan-400/40 transition-all duration-1000 ${
            phase === 'settle' ? 'scale-150 opacity-0' : 'scale-100 opacity-100'
          }`}
          style={{ transitionDelay: '400ms' }}
        />
        {/* Core icon */}
        <div
          className={`absolute inset-0 flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 transition-all duration-700 ${
            phase === 'enter' ? 'scale-0 rotate-[-180deg]' : 'scale-100 rotate-0'
          }`}
        >
          <DollarSign className="w-12 h-12 text-white" strokeWidth={2.5} />
        </div>
        {/* Sparkle dots */}
        <div
          className={`absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-400 transition-all duration-500 ${
            phase === 'enter' ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
          }`}
          style={{ transitionDelay: '600ms' }}
        />
        <div
          className={`absolute -bottom-1 -left-2 w-3 h-3 rounded-full bg-cyan-400 transition-all duration-500 ${
            phase === 'enter' ? 'scale-0 opacity-0' : 'scale-100 opacity-100'
          }`}
          style={{ transitionDelay: '800ms' }}
        />
      </div>

      {/* Brand name */}
      <div
        className={`text-center transition-all duration-700 ${
          phase === 'enter' ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
        }`}
        style={{ transitionDelay: '300ms' }}
      >
        <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
          Flip Finder
        </h1>
        <p
          className={`text-slate-400 text-sm mt-2 flex items-center justify-center gap-2 transition-all duration-500 ${
            phase === 'enter' ? 'opacity-0' : 'opacity-100'
          }`}
          style={{ transitionDelay: '600ms' }}
        >
          <Camera className="w-3.5 h-3.5" />
          Snap it. Price it. Flip it.
          <Zap className="w-3.5 h-3.5" />
        </p>
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-12 left-8 right-8 h-0.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 rounded-full transition-all duration-[2500ms] ease-out"
          style={{
            width: phase === 'enter' ? '0%' : phase === 'settle' ? '70%' : '100%',
          }}
        />
      </div>
    </div>
  );
}
