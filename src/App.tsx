/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { ShopModal } from './components/ShopModal';
import { OutcomeModal, PauseModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { TimberlineGameEngine } from './game/engine';
import { createInitialUpgrades } from './game/rules';
import { FloatingPopup, HudSnapshot, SHIFT_CONFIGS } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  shiftIndex: 0,
  shiftName: SHIFT_CONFIGS[0].name,
  clearedPercent: 0,
  targetPercent: SHIFT_CONFIGS[0].targetPercent,
  timeRemaining: SHIFT_CONFIGS[0].durationSec,
  coins: 0,
  totalEarned: 0,
  score: 0,
  bestScore: 0,
  speedKmh: 0,
  comboMultiplier: 1,
  comboPoints: 0,
  comboTimerRatio: 0,
  isDrifting: false,
  boostActive: false,
  nearGarage: false,
  upgrades: createInitialUpgrades(),
  muted: false,
  districtsCleared: 0,
  totalDistricts: 6,
  maxCombo: 1,
  clearTime: 0,
  driftsCleared: 0,
  totalDrifts: SHIFT_CONFIGS[0].driftCount,
  shiftWon: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TimberlineGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';

    let engine: TimberlineGameEngine | null = null;
    try {
      engine = new TimberlineGameEngine(
        container,
        {
          onHudUpdate: (snapshot) => {
            setHud(snapshot);
          },
          onPopup: (popup) => {
            setPopups((prev) => [...prev.slice(-7), popup]);
            window.setTimeout(() => {
              setPopups((prev) => prev.filter((p) => p.id !== popup.id));
            }, 980);
          },
        },
        autoStart
      );
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-[#c2d8ee] text-[#16222c] p-6">
        <div className="hud-card-warm rounded-2xl p-8 max-w-md text-center">
          <h1 className="font-display text-3xl font-bold mb-2">Timberline Plow</h1>
          <p className="text-sm text-[#4a6070]">
            WebGL is unavailable in this browser context. Please enable hardware acceleration or try a modern browser.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#c2d8ee]">
      {/* Isolated WebGL canvas container — never re-mounted by HUD state updates */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Floating world-projected reward popups */}
      {hud.phase === 'playing' && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {popups.map((p) => (
            <div
              key={p.id}
              className="animate-float-up absolute flex flex-col items-center whitespace-nowrap"
              style={{ left: `${p.screenX}px`, top: `${p.screenY}px` }}
            >
              <span
                className="font-display text-xl font-bold leading-none hud-text-shadow"
                style={{ color: p.color }}
              >
                {p.text}
              </span>
              {p.subtext && (
                <span className="text-[11px] font-bold text-[#fdf8ef] hud-text-shadow mt-0.5">
                  {p.subtext}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Title Screen */}
      {hud.phase === 'title' && (
        <TitleScreen
          bestScore={hud.bestScore}
          muted={hud.muted}
          onStart={() => engineRef.current?.startShift(0)}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          onPause={() => engineRef.current?.pauseGame()}
          onRestart={() => engineRef.current?.restartShift()}
          onOpenShop={() => engineRef.current?.openShop()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onTouchControl={(ctrl, pressed) => engineRef.current?.setTouchControl(ctrl, pressed)}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => engineRef.current?.resumeGame()}
          onOpenShop={() => engineRef.current?.openShop()}
          onRestart={() => engineRef.current?.restartShift()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Timberline Garage Upgrade Shop */}
      {hud.phase === 'shop' && (
        <ShopModal
          hud={hud}
          onBuy={(id) => engineRef.current?.buyUpgrade(id)}
          onClose={() => engineRef.current?.closeShop()}
        />
      )}

      {/* Victory / Shift Over Modal */}
      {(hud.phase === 'victory' || hud.phase === 'gameover') && (
        <OutcomeModal
          hud={hud}
          onPrimary={() => {
            if (hud.shiftWon && hud.shiftIndex < SHIFT_CONFIGS.length - 1) {
              engineRef.current?.nextShift();
            } else {
              engineRef.current?.restartShift();
            }
          }}
          onOpenShop={() => engineRef.current?.openShop()}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
}
