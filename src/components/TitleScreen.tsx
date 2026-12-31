import { Volume2, VolumeX } from 'lucide-react';
import { TitleLockup } from './Icons';

interface TitleScreenProps {
  bestScore: number;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({ bestScore, muted, onStart, onToggleMute }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10">
      {/* Subtle corner/edge scrims so title typography reads crisply over snow without boxing it */}
      <div
        className="fixed inset-x-0 top-0 h-56 pointer-events-none -z-10"
        style={{
          background:
            'radial-gradient(ellipse 58% 90% at 14% 10%, rgba(16, 28, 40, 0.56) 0%, rgba(16, 28, 40, 0) 75%)',
        }}
      />
      <div
        className="fixed inset-x-0 bottom-0 h-24 pointer-events-none -z-10"
        style={{
          background:
            'linear-gradient(to top, rgba(16, 28, 40, 0.58) 0%, rgba(16, 28, 40, 0) 100%)',
        }}
      />

      {/* Upper-left calm negative space: Title lockup + single focused Start CTA */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col items-start gap-5 max-w-lg">
          <TitleLockup />
          <div className="flex items-center gap-4">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="game-btn cursor-pointer px-8 py-3.5 rounded-xl bg-[#c94132] hover:bg-[#d94d3d] text-[#fdf8ef] font-display text-xl font-bold tracking-wide border-2 border-[#fdf8ef] shadow-[0_6px_0_#16222c,0_14px_28px_rgba(14,24,34,0.48)]"
            >
              Play
            </button>
            {bestScore > 0 && (
              <div
                className="text-[#fdf8ef] text-sm font-bold tabular-nums"
                style={{ textShadow: '0 2px 6px rgba(14,24,34,0.85)' }}
              >
                Best {bestScore.toLocaleString()}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="pointer-events-auto game-btn cursor-pointer hud-card w-11 h-11 rounded-xl flex items-center justify-center text-[#fdf8ef]"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Flat, borderless single-line control hint in bottom safe margin */}
      <div className="flex items-center justify-center">
        <p
          className="text-xs sm:text-sm font-bold text-[#fdf8ef] tracking-wide text-center"
          style={{ textShadow: '0 2px 8px rgba(10, 18, 28, 0.95), 0 1px 0 #16222c' }}
        >
          WASD / Arrows Drive · Space Drift · E Shop · Esc Pause
        </p>
      </div>
    </div>
  );
}
