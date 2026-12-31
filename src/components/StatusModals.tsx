import { HudSnapshot, SHIFT_CONFIGS } from '../game/types';
import { CoinIcon, GarageIcon } from './Icons';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenShop: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ hud, onResume, onOpenShop, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0f1b24]/65"
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div className="hud-card-warm rounded-2xl w-full max-w-sm p-6 text-[#16222c] text-center">
        <h2 className="font-display text-3xl font-bold">Paused</h2>
        <p className="text-sm font-semibold text-[#4a6070] mt-1">
          Shift {hud.shiftIndex + 1} · {hud.shiftName}
        </p>

        <div className="grid grid-cols-2 gap-3 my-5">
          <div className="rounded-xl bg-[#f3ecde] border border-[#16222c]/15 py-2.5 px-3">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#556b7a]">Cleared</span>
            <p className="font-display text-2xl font-bold tabular-nums mt-0.5">{Math.round(hud.clearedPercent)}%</p>
          </div>
          <div className="rounded-xl bg-[#f3ecde] border border-[#16222c]/15 py-2.5 px-3">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#556b7a]">Coins</span>
            <p className="font-display text-2xl font-bold tabular-nums mt-0.5 flex items-center justify-center gap-1">
              <CoinIcon className="w-5 h-5" />
              {hud.coins}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="game-btn cursor-pointer w-full py-3 rounded-xl bg-[#c94132] hover:bg-[#d94d3d] text-[#fdf8ef] font-bold border-2 border-[#16222c] shadow-[0_3px_0_#16222c]"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="game-btn cursor-pointer w-full py-2.5 rounded-xl bg-[#f5b32a] hover:bg-[#ffc03c] text-[#16222c] font-bold border-2 border-[#16222c] flex items-center justify-center gap-2"
          >
            <GarageIcon className="w-5 h-5" />
            <span>Open Garage Shop</span>
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="game-btn cursor-pointer py-2.5 rounded-xl bg-[#e7dfd0] hover:bg-[#dbd2c1] text-[#16222c] font-bold text-sm border border-[#16222c]/30"
            >
              Restart
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="game-btn cursor-pointer py-2.5 rounded-xl bg-[#e7dfd0] hover:bg-[#dbd2c1] text-[#16222c] font-bold text-sm border border-[#16222c]/30"
            >
              Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface OutcomeModalProps {
  hud: HudSnapshot;
  onPrimary: () => void;
  onOpenShop: () => void;
  onTitle: () => void;
}

export function OutcomeModal({ hud, onPrimary, onOpenShop, onTitle }: OutcomeModalProps) {
  const won = hud.shiftWon;
  const hasNextShift = won && hud.shiftIndex < SHIFT_CONFIGS.length - 1;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0f1b24]/65"
      role="dialog"
      aria-modal="true"
      aria-label={won ? 'Shift Complete' : 'Shift Over'}
    >
      <div className="hud-card-warm rounded-2xl w-full max-w-md p-6 text-[#16222c] text-center">
        <h2 className="font-display text-3xl font-bold text-[#16222c]">
          {won ? 'Shift Complete!' : 'Time Up'}
        </h2>
        <p className="text-sm font-semibold text-[#4a6070] mt-1">
          {won
            ? `${hud.shiftName} roads are open for town traffic.`
            : `Cleared ${Math.round(hud.clearedPercent)}% of ${hud.targetPercent}% target. Your coins are saved!`}
        </p>

        <div className="grid grid-cols-3 gap-2.5 my-5">
          <div className="rounded-xl bg-[#f3ecde] border border-[#16222c]/15 py-2.5 px-2">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#556b7a]">Cleared</span>
            <p className="font-display text-xl font-bold tabular-nums mt-0.5">{Math.round(hud.clearedPercent)}%</p>
          </div>
          <div className="rounded-xl bg-[#f3ecde] border border-[#16222c]/15 py-2.5 px-2">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#556b7a]">Best Combo</span>
            <p className="font-display text-xl font-bold text-[#c94132] tabular-nums mt-0.5">×{hud.maxCombo}</p>
          </div>
          <div className="rounded-xl bg-[#f3ecde] border border-[#16222c]/15 py-2.5 px-2">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#556b7a]">Score</span>
            <p className="font-display text-xl font-bold tabular-nums mt-0.5">{hud.score.toLocaleString()}</p>
          </div>
        </div>

        <p className="text-xs font-bold text-[#556b7a] mb-4 tabular-nums">
          Coins Banked: {hud.coins} · Best Score: {hud.bestScore.toLocaleString()}
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPrimary}
            className="game-btn cursor-pointer w-full py-3 rounded-xl bg-[#c94132] hover:bg-[#d94d3d] text-[#fdf8ef] font-display text-lg font-bold border-2 border-[#16222c] shadow-[0_3px_0_#16222c]"
          >
            {hasNextShift ? 'Next Shift' : won ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="game-btn cursor-pointer w-full py-2.5 rounded-xl bg-[#f5b32a] hover:bg-[#ffc03c] text-[#16222c] font-bold border-2 border-[#16222c] flex items-center justify-center gap-2"
          >
            <GarageIcon className="w-5 h-5" />
            <span>Spend Coins in Garage</span>
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="game-btn cursor-pointer py-2 rounded-xl bg-[#e7dfd0] hover:bg-[#dbd2c1] text-[#16222c] font-bold text-sm border border-[#16222c]/25"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}
