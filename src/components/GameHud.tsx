import { Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot, InputState } from '../game/types';
import { CoinIcon, GarageIcon, SnowflakeIcon } from './Icons';

interface GameHudProps {
  hud: HudSnapshot;
  onPause: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
  onTouchControl: (control: keyof InputState, pressed: boolean) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function GameHud({
  hud,
  onPause,
  onRestart,
  onOpenShop,
  onToggleMute,
  onTouchControl,
}: GameHudProps) {
  const pct = Math.min(100, Math.max(0, hud.clearedPercent));
  const progressRatio = Math.min(1, pct / Math.max(1, hud.targetPercent));
  const lowTime = hud.timeRemaining <= 15;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5">
      {/* Top Perimeter Bar: 2 compact corner clusters keeping center 100% clear */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Clear Progress & Shift Timer */}
        <div className="hud-card rounded-2xl px-2.5 sm:px-4 py-1.5 sm:py-2.5 flex items-center gap-2 sm:gap-4 text-[#fdf8ef] min-w-0">
          <div className="flex items-center gap-2">
            <SnowflakeIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 hidden sm:block" />
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#b8d4ea] leading-none truncate">
                <span className="sm:hidden">S{hud.shiftIndex + 1}</span>
                <span className="hidden sm:inline">Shift {hud.shiftIndex + 1} · {hud.shiftName}</span>
              </span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="font-display text-lg sm:text-2xl font-bold leading-none tabular-nums">
                  {Math.round(pct)}%
                </span>
                <span className="text-[10px] sm:text-xs font-semibold text-[#ffd166] tabular-nums">
                  /{hud.targetPercent}%
                </span>
              </div>
              <div className="w-16 sm:w-36 h-1.5 sm:h-2 rounded-full bg-[#0e1821] mt-1 sm:mt-1.5 overflow-hidden border border-white/10">
                <div
                  className="h-full rounded-full transition-transform duration-150 origin-left"
                  style={{
                    transform: `scaleX(${progressRatio})`,
                    backgroundColor: pct >= hud.targetPercent ? '#5ce69a' : '#7ec8f2',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="h-8 sm:h-9 w-px bg-white/15 shrink-0" aria-hidden="true" />

          <div className="flex flex-col items-end min-w-[44px] sm:min-w-[54px] shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#b8d4ea] leading-none">
              Time
            </span>
            <span
              className={`font-display text-xl sm:text-2xl font-bold leading-none mt-1 tabular-nums ${
                lowTime ? 'text-[#ff7d6b]' : 'text-[#fdf8ef]'
              }`}
            >
              {formatClock(hud.timeRemaining)}
            </span>
          </div>
        </div>

        {/* Top-Right: Coins + Garage Shop button + Compact Utility Squares */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <div className="hud-card rounded-2xl px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 sm:gap-2 text-[#fdf8ef]">
            <CoinIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="font-display text-lg sm:text-xl font-bold leading-none tabular-nums" aria-label="Coins">
              {hud.coins}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            aria-label="Open Garage Shop"
            className={`game-btn cursor-pointer rounded-2xl px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 sm:gap-2 font-bold text-sm border-2 ${
              hud.nearGarage
                ? 'bg-[#f5b32a] text-[#16222c] border-[#fdf8ef] shadow-[0_4px_0_#16222c]'
                : 'hud-card text-[#ffd166] hover:bg-[#233747]'
            }`}
          >
            <GarageIcon className="w-5 h-5 shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Shop</span>
            <span className="text-[11px] font-bold opacity-80 hidden sm:inline">[E]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="game-btn cursor-pointer hud-card w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[#fdf8ef] hover:bg-[#233747]"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart shift"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="hidden sm:flex game-btn cursor-pointer hud-card w-10 h-10 rounded-xl items-center justify-center text-[#fdf8ef] hover:bg-[#233747]"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="game-btn cursor-pointer hud-card w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[#fdf8ef] hover:bg-[#233747]"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Row: Speed & Active Drift Combo (Left) + Garage Prompt (Center) + Touch Controls (Mobile) */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Speedometer + Live Drift Combo Meter */}
        <div className="flex items-end gap-2.5">
          <div className="hud-card rounded-2xl px-3.5 py-2 text-[#fdf8ef] min-w-[78px] text-center">
            <span className="font-display text-2xl font-bold leading-none tabular-nums block">
              {hud.speedKmh}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#b8d4ea]">
              {hud.boostActive ? 'Boost!' : 'km/h'}
            </span>
          </div>

          {(hud.comboMultiplier > 1 || hud.comboPoints >= 4 || hud.isDrifting) && (
            <div className="hud-card rounded-2xl px-4 py-2 text-[#fdf8ef] border-[#ffd166]/60">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-[#ffd166] leading-none tabular-nums">
                  ×{hud.comboMultiplier}
                </span>
                <span className="text-xs font-bold uppercase tracking-wide text-[#fdf8ef]">
                  {hud.isDrifting ? 'Drifting' : 'Combo'}
                </span>
              </div>
              <div className="w-24 h-1.5 rounded-full bg-[#0e1821] mt-1.5 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#ffd166] origin-left"
                  style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Center Garage Bay Hint */}
        {hud.nearGarage && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="pointer-events-auto game-btn cursor-pointer hidden md:flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f5b32a] text-[#16222c] font-bold text-sm border-2 border-[#fdf8ef] shadow-[0_4px_0_#16222c]"
          >
            <GarageIcon className="w-5 h-5" />
            <span>Press E for Garage Upgrades</span>
          </button>
        )}

        {/* Mobile Touch Controls (hidden on desktop so viewport stays clean) */}
        <div className="md:hidden pointer-events-auto flex items-center gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-label="Steer left"
              onPointerDown={() => onTouchControl('left', true)}
              onPointerUp={() => onTouchControl('left', false)}
              onPointerLeave={() => onTouchControl('left', false)}
              className="hud-card w-12 h-12 rounded-xl text-[#fdf8ef] font-bold text-lg active:bg-[#314a5c]"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Steer right"
              onPointerDown={() => onTouchControl('right', true)}
              onPointerUp={() => onTouchControl('right', false)}
              onPointerLeave={() => onTouchControl('right', false)}
              className="hud-card w-12 h-12 rounded-xl text-[#fdf8ef] font-bold text-lg active:bg-[#314a5c]"
            >
              ›
            </button>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              aria-label="Drift"
              onPointerDown={() => onTouchControl('drift', true)}
              onPointerUp={() => onTouchControl('drift', false)}
              onPointerLeave={() => onTouchControl('drift', false)}
              className="rounded-xl px-3 h-12 bg-[#f5b32a] text-[#16222c] font-bold text-xs border-2 border-[#16222c]"
            >
              Drift
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              onPointerDown={() => onTouchControl('forward', true)}
              onPointerUp={() => onTouchControl('forward', false)}
              onPointerLeave={() => onTouchControl('forward', false)}
              className="rounded-xl px-4 h-12 bg-[#c94132] text-[#fdf8ef] font-bold text-xs border-2 border-[#fdf8ef]"
            >
              Go
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
