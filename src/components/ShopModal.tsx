import { X } from 'lucide-react';
import { getUpgradeCost } from '../game/rules';
import { HudSnapshot, UPGRADE_DEFS, UpgradeId } from '../game/types';
import { CoinIcon, GarageIcon, UpgradeIcon } from './Icons';

interface ShopModalProps {
  hud: HudSnapshot;
  onBuy: (id: UpgradeId) => void;
  onClose: () => void;
}

export function ShopModal({ hud, onBuy, onClose }: ShopModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0f1b24]/65"
      role="dialog"
      aria-modal="true"
      aria-label="Timberline Garage Upgrades"
    >
      <div className="hud-card-warm rounded-2xl w-full max-w-xl p-5 sm:p-6 text-[#16222c]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#16222c]/15">
          <div className="flex items-center gap-3">
            <GarageIcon className="w-8 h-8 shrink-0" />
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight">Timberline Garage</h2>
              <p className="text-xs font-semibold text-[#425869]">
                Upgrades fit straight onto your truck and persist across shifts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16222c] text-[#fdf8ef]">
              <CoinIcon className="w-4 h-4" />
              <span className="font-display text-lg font-bold tabular-nums">{hud.coins}</span>
            </div>
            <button
              type="button"
              aria-label="Close garage shop"
              onClick={onClose}
              className="game-btn cursor-pointer w-9 h-9 rounded-xl bg-[#e7dfd0] hover:bg-[#dad0bc] flex items-center justify-center text-[#16222c] border border-[#16222c]/25"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Upgrade Rows */}
        <div className="mt-4 flex flex-col gap-2.5 max-h-[60vh] overflow-y-auto pr-0.5">
          {UPGRADE_DEFS.map((def) => {
            const level = hud.upgrades[def.id];
            const cost = getUpgradeCost(def.id, level);
            const isMax = cost === null;
            const affordable = !isMax && hud.coins >= cost;

            return (
              <div
                key={def.id}
                className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 bg-[#f3ecde] border border-[#16222c]/15"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#fdf8ef] border border-[#16222c]/20 flex items-center justify-center shrink-0">
                    <UpgradeIcon id={def.id} className="w-7 h-7" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm sm:text-base text-[#16222c] truncate">
                        {def.name}
                      </span>
                      <span className="text-xs font-bold text-[#c94132] tabular-nums whitespace-nowrap">
                        {def.statLabel(level)}
                      </span>
                    </div>
                    <p className="text-xs text-[#4a6070] truncate">{def.shortEffect}</p>
                    {/* Level sockets */}
                    <div className="flex items-center gap-1 mt-1.5" aria-label={`Level ${level} of ${def.maxLevel}`}>
                      {Array.from({ length: def.maxLevel }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-1.5 w-5 rounded-full border border-[#16222c]/40 ${
                            i < level ? 'bg-[#f5b32a]' : 'bg-[#dcd3c2]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => onBuy(def.id)}
                  className={`game-btn shrink-0 min-w-[96px] px-3.5 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 border-2 tabular-nums ${
                    isMax
                      ? 'bg-[#d8e3db] text-[#28593d] border-[#28593d]/30 cursor-default'
                      : affordable
                        ? 'cursor-pointer bg-[#c94132] hover:bg-[#d94d3d] text-[#fdf8ef] border-[#16222c] shadow-[0_3px_0_#16222c]'
                        : 'bg-[#e3dac9] text-[#6d7b85] border-[#16222c]/20 cursor-not-allowed'
                  }`}
                >
                  {isMax ? (
                    <span>Maxed</span>
                  ) : (
                    <>
                      <CoinIcon className="w-4 h-4" />
                      <span>{cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div className="mt-5 pt-3.5 border-t border-[#16222c]/15 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#556b7a]">Press E or Esc to roll back out</span>
          <button
            type="button"
            onClick={onClose}
            className="game-btn cursor-pointer px-6 py-2.5 rounded-xl bg-[#223442] hover:bg-[#2c4355] text-[#fdf8ef] font-bold text-sm border-2 border-[#16222c] shadow-[0_3px_0_#0f1820]"
          >
            Back to Plowing
          </button>
        </div>
      </div>
    </div>
  );
}
