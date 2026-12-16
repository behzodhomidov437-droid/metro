import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Home,
  LogOut,
  Magnet,
  Minus,
  Pause,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Settings,
  ShoppingBag,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  JETPACK_DURATION,
  MAGNET_DURATION,
  SNEAKERS_DURATION,
  type AudioSettings,
  type GameSnapshot,
} from '../game/types';
import type { SkinId } from '../game/skins';
import { CoinMark, formatNum, ShopPanel, type ShopFeedback } from './ShopPanel';

export interface GameOverlayProps {
  snap: GameSnapshot;
  audio: AudioSettings;
  balance: number;
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
  previewSkin: SkinId;
  shopOpen: boolean;
  shopFeedback: ShopFeedback | null;
  settingsOpen: boolean;
  exitConfirmOpen: boolean;
  webglError: boolean;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnMenu: () => void;
  onOpenShop: () => void;
  onCloseShop: () => void;
  onPreviewSkin: (id: SkinId) => void;
  onBuySkin: (id: SkinId) => void;
  onEquipSkin: (id: SkinId) => void;
  onRotateShop: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onOpenExitConfirm: () => void;
  onCancelExit: () => void;
  onConfirmExit: () => void;
  onReenterFromExit: () => void;
  onSetVolume: (vol: number) => void;
  onMute: () => void;
  onUnmute: () => void;
  onKeyLeft: () => void;
  onKeyRight: () => void;
  onKeyJump: () => void;
  onKeyDuckDown: () => void;
  onKeyDuckUp: () => void;
}

export function GameOverlay({
  snap,
  audio,
  balance,
  ownedSkins,
  equippedSkin,
  previewSkin,
  shopOpen,
  shopFeedback,
  settingsOpen,
  exitConfirmOpen,
  webglError,
  onPlay,
  onPause,
  onResume,
  onRestart,
  onReturnMenu,
  onOpenShop,
  onCloseShop,
  onPreviewSkin,
  onBuySkin,
  onEquipSkin,
  onRotateShop,
  onOpenSettings,
  onCloseSettings,
  onOpenExitConfirm,
  onCancelExit,
  onConfirmExit,
  onReenterFromExit,
  onSetVolume,
  onMute,
  onUnmute,
  onKeyLeft,
  onKeyRight,
  onKeyJump,
  onKeyDuckDown,
  onKeyDuckUp,
}: GameOverlayProps) {
  const effectivePct = audio.muted ? 0 : Math.round(audio.volume * 100);
  const litBars = Math.round(effectivePct / 10);
  const veilVisible = snap.veilOpacity > 0.08;

  if (webglError) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-[#2b7cd3] via-[#77c5f0] to-[#fae0ba] p-6">
        <div className="arcade-card w-full max-w-md rounded-3xl p-7 text-center">
          <h1 className="font-display text-3xl font-extrabold text-[#132038]">Metro Sprint</h1>
          <p className="mt-3 text-base font-medium text-[#344460]">
            Brauzeringizda 3D grafika (WebGL) faol emas. Iltimos, sahifani yangilang yoki boshqa zamonaviy brauzerdan foydalaning.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* MAIN MENU */}
      {snap.phase === 'menu' && !shopOpen && (
        <div className="flex h-full w-full flex-col items-center justify-between px-4 pt-20 pb-7 sm:pt-10 sm:pb-9">
          {/* Persistent top-left coin balance (tap to open Magazin) */}
          <button
            type="button"
            onClick={onOpenShop}
            aria-label={`Balans: ${formatNum(balance)} tanga. Magazinni ochish`}
            className="balance-chip anim-pop-down pointer-events-auto absolute top-4 left-4 flex items-center gap-2 rounded-2xl px-3 py-1.5 text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5 sm:top-5 sm:left-6 sm:px-3.5 sm:py-2"
          >
            <CoinMark className="h-6 w-6 shrink-0 sm:h-7 sm:w-7" />
            <div className="leading-none">
              <div className="text-[10px] font-bold tracking-wide text-[#cbd5e1] uppercase sm:text-[11px]">
                Balans
              </div>
              <div className="font-display mt-0.5 text-lg font-extrabold text-[#ffe24a] tabular-nums sm:text-xl">
                {formatNum(balance)}
              </div>
            </div>
          </button>

          {/* Quiet best score in top-right (only when player already has a record) */}
          {snap.bestScore > 0 && (
            <div className="pointer-events-none absolute top-5 right-5 flex items-center gap-2 text-sm font-bold text-white drop-shadow-[0_2px_0_#132038] sm:top-6 sm:right-6 sm:text-base">
              <span>Rekord</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-[#ffe24a]">{formatNum(snap.bestScore)}</span>
            </div>
          )}

          {/* Upper-sky tilted game title */}
          <header className="anim-pop-down text-center">
            <h1 className="anim-title-float inline-flex flex-col items-center select-none">
              <span className="arcade-title-top text-[clamp(3rem,8vw,5.6rem)]">METRO</span>
              <span className="arcade-title-bottom -mt-2 text-[clamp(2.4rem,6.4vw,4.5rem)] sm:-mt-3">
                SPRINT
              </span>
            </h1>
          </header>

          {/* Bottom-center staged arcade menu (keeps center 3D runner fully unobstructed) */}
          <nav
            aria-label="Asosiy menyu"
            className={`pointer-events-auto flex w-full max-w-[468px] flex-col items-center gap-3 transition-opacity duration-200 ${
              settingsOpen || exitConfirmOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={onPlay}
              className="btn-arcade btn-arcade-primary anim-pop-up font-display flex h-16 w-full max-w-[310px] items-center justify-center gap-3 rounded-2xl px-8 text-2xl font-extrabold tracking-wide whitespace-nowrap focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ffe24a]"
            >
              <Play className="h-7 w-7 fill-current" aria-hidden="true" />
              <span>O‘ynash</span>
            </button>

            <div className="grid w-full grid-cols-3 gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onOpenShop}
                className="btn-arcade btn-arcade-sky anim-pop-up-d1 font-display flex h-13 items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-extrabold whitespace-nowrap focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white sm:gap-2 sm:px-4 sm:text-base"
              >
                <ShoppingBag className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                <span>Magazin</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="btn-arcade btn-arcade-amber anim-pop-up-d2 font-display flex h-13 items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-extrabold whitespace-nowrap focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white sm:gap-2 sm:px-4 sm:text-base"
              >
                <Settings className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                <span>Sozlamalar</span>
              </button>

              <button
                type="button"
                onClick={onOpenExitConfirm}
                className="btn-arcade btn-arcade-coral anim-pop-up-d3 font-display flex h-13 items-center justify-center gap-1.5 rounded-2xl px-2 text-xs font-extrabold whitespace-nowrap focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white sm:gap-2 sm:px-4 sm:text-base"
              >
                <LogOut className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
                <span>Chiqish</span>
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {(snap.phase === 'playing' || snap.phase === 'starting' || snap.phase === 'paused') && (
        <>
          {/* Top bar: Pause + total Balans (left) and Score + run Bitcoin (right) */}
          <div className="anim-pop-down flex w-full items-start justify-between px-4 pt-4 sm:px-6 sm:pt-5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={snap.phase === 'paused' ? onResume : onPause}
                disabled={snap.phase === 'starting'}
                aria-label={snap.phase === 'paused' ? 'Davom etish' : 'Pauza'}
                className="btn-arcade btn-arcade-cream pointer-events-auto flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#ffe24a] disabled:opacity-60"
              >
                {snap.phase === 'paused' ? (
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                ) : (
                  <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                )}
              </button>

              <div
                aria-label={`Balans: ${formatNum(balance)} tanga`}
                className="balance-chip flex h-12 items-center gap-2 rounded-2xl px-3"
              >
                <CoinMark className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
                <div className="leading-none">
                  <div className="text-[10px] font-bold tracking-wide text-[#cbd5e1] uppercase">
                    Balans
                  </div>
                  <div className="font-display mt-0.5 text-base font-extrabold text-[#ffe24a] tabular-nums sm:text-lg">
                    {formatNum(balance)}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-end leading-none">
              <div className="hud-num text-3xl font-extrabold text-white sm:text-4xl">
                {formatNum(snap.score)}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <CoinMark className="h-6 w-6" />
                <span className="hud-num text-xl font-extrabold text-[#ffe24a] sm:text-2xl">
                  {formatNum(snap.coins)}
                </span>
              </div>
            </div>
          </div>

          {/* Active power-up countdown chips (Magnit / Uchish / Krasofka) */}
          {(snap.phase === 'playing' || snap.phase === 'paused') &&
            (snap.powerups.magnet > 0 || snap.powerups.jetpack > 0 || snap.powerups.sneakers > 0) && (
              <div
                aria-label="Faol kuchaytirgichlar"
                className="pointer-events-none absolute top-20 left-4 flex flex-col gap-2 sm:top-22 sm:left-6"
              >
                {snap.powerups.magnet > 0 && (
                  <div
                    className={`flex w-36 items-center gap-2 rounded-xl border-[2.5px] border-[#ff334e] bg-[#132038]/95 px-2.5 py-1.5 shadow-[0_3px_0_#0b1322] sm:w-40 ${
                      snap.phase === 'playing' && snap.powerups.magnet <= 2.5 ? 'animate-pulse' : ''
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ff334e] text-white">
                      <Magnet className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 leading-none">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[11px] font-extrabold tracking-wide text-white uppercase">
                          Magnit
                        </span>
                        <span className="font-display text-xs font-extrabold text-[#ff9aa8] tabular-nums">
                          {Math.ceil(snap.powerups.magnet)}s
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="mt-1 h-1.5 w-full overflow-hidden rounded-full"
                      >
                        <rect width="100" height="6" rx="3" className="fill-white/15" />
                        <rect
                          width={Math.max(0, Math.min(100, (snap.powerups.magnet / MAGNET_DURATION) * 100))}
                          height="6"
                          rx="3"
                          className="fill-[#ff334e]"
                        />
                      </svg>
                    </div>
                  </div>
                )}

                {snap.powerups.jetpack > 0 && (
                  <div
                    className={`flex w-36 items-center gap-2 rounded-xl border-[2.5px] border-[#ff8c1a] bg-[#132038]/95 px-2.5 py-1.5 shadow-[0_3px_0_#0b1322] sm:w-40 ${
                      snap.phase === 'playing' && snap.powerups.jetpack <= 2.5 ? 'animate-pulse' : ''
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ff7b1a] text-white">
                      <Rocket className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 leading-none">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[11px] font-extrabold tracking-wide text-white uppercase">
                          Uchish
                        </span>
                        <span className="font-display text-xs font-extrabold text-[#ffd08a] tabular-nums">
                          {Math.ceil(snap.powerups.jetpack)}s
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="mt-1 h-1.5 w-full overflow-hidden rounded-full"
                      >
                        <rect width="100" height="6" rx="3" className="fill-white/15" />
                        <rect
                          width={Math.max(0, Math.min(100, (snap.powerups.jetpack / JETPACK_DURATION) * 100))}
                          height="6"
                          rx="3"
                          className="fill-[#ff8c1a]"
                        />
                      </svg>
                    </div>
                  </div>
                )}

                {snap.powerups.sneakers > 0 && (
                  <div
                    className={`flex w-36 items-center gap-2 rounded-xl border-[2.5px] border-[#2ee64d] bg-[#132038]/95 px-2.5 py-1.5 shadow-[0_3px_0_#0b1322] sm:w-40 ${
                      snap.phase === 'playing' && snap.powerups.sneakers <= 2.5 ? 'animate-pulse' : ''
                    }`}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#22c55e] text-white">
                      <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 leading-none">
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-[11px] font-extrabold tracking-wide text-white uppercase">
                          Krasofka
                        </span>
                        <span className="font-display text-xs font-extrabold text-[#9effb0] tabular-nums">
                          {Math.ceil(snap.powerups.sneakers)}s
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 100 6"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                        className="mt-1 h-1.5 w-full overflow-hidden rounded-full"
                      >
                        <rect width="100" height="6" rx="3" className="fill-white/15" />
                        <rect
                          width={Math.max(0, Math.min(100, (snap.powerups.sneakers / SNEAKERS_DURATION) * 100))}
                          height="6"
                          rx="3"
                          className="fill-[#2ee64d]"
                        />
                      </svg>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Floating thrill bonus toast when sliding cleanly under a barrier */}
          {snap.bonusId > 0 && snap.phase === 'playing' && (
            <div
              key={snap.bonusId}
              className="anim-bonus-pop hud-num pointer-events-none absolute top-36 left-1/2 text-2xl font-extrabold whitespace-nowrap text-[#4dff88] sm:top-28 sm:text-3xl"
            >
              {snap.bonusLabel}
            </div>
          )}

          {/* Compact live interactive W / A S D keycap cluster at very bottom */}
          {snap.phase === 'playing' && (
            <div
              aria-label="Boshqaruv tugmalari"
              className="anim-pop-up pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5"
            >
              <button
                type="button"
                aria-label="Sakrash (W)"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onKeyJump();
                }}
                className={`flex h-10 min-w-[60px] items-center justify-center gap-1.5 rounded-xl border-[2.5px] border-[#132038] px-3 font-extrabold transition-transform duration-100 ${
                  snap.activeKeys.jump
                    ? 'translate-y-1 bg-[#38bdf8] text-[#132038] shadow-[0_1px_0_#132038]'
                    : 'bg-[#fff9ee]/92 text-[#132038] shadow-[0_3px_0_#132038]'
                }`}
              >
                <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="font-display text-base leading-none">W</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Chapga harakatlanish (A)"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onKeyLeft();
                  }}
                  className={`flex h-10 min-w-[54px] items-center justify-center gap-1 rounded-xl border-[2.5px] border-[#132038] px-2.5 font-extrabold transition-transform duration-100 ${
                    snap.activeKeys.left
                      ? 'translate-y-1 bg-[#ffe24a] text-[#132038] shadow-[0_1px_0_#132038]'
                      : 'bg-[#fff9ee]/92 text-[#132038] shadow-[0_3px_0_#132038]'
                  }`}
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-display text-base leading-none">A</span>
                </button>

                <button
                  type="button"
                  aria-label="Egilish (S)"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onKeyDuckDown();
                  }}
                  onPointerUp={onKeyDuckUp}
                  onPointerLeave={onKeyDuckUp}
                  onPointerCancel={onKeyDuckUp}
                  className={`flex h-10 min-w-[60px] items-center justify-center gap-1 rounded-xl border-[2.5px] border-[#132038] px-3 font-extrabold transition-transform duration-100 ${
                    snap.activeKeys.duck
                      ? 'translate-y-1 bg-[#32d66b] text-white shadow-[0_1px_0_#132038]'
                      : 'bg-[#fff9ee]/92 text-[#132038] shadow-[0_3px_0_#132038]'
                  }`}
                >
                  <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-display text-base leading-none">S</span>
                </button>

                <button
                  type="button"
                  aria-label="O‘ngga harakatlanish (D)"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onKeyRight();
                  }}
                  className={`flex h-10 min-w-[54px] items-center justify-center gap-1 rounded-xl border-[2.5px] border-[#132038] px-2.5 font-extrabold transition-transform duration-100 ${
                    snap.activeKeys.right
                      ? 'translate-y-1 bg-[#ffe24a] text-[#132038] shadow-[0_1px_0_#132038]'
                      : 'bg-[#fff9ee]/92 text-[#132038] shadow-[0_3px_0_#132038]'
                  }`}
                >
                  <span className="font-display text-base leading-none">D</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* PAUSE MODAL */}
      {snap.phase === 'paused' && !settingsOpen && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#0d182b]/52 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-title"
            className="arcade-card anim-modal-enter w-full max-w-sm rounded-3xl p-6 sm:p-7"
          >
            <h2
              id="pause-title"
              className="font-display text-center text-3xl font-extrabold text-[#132038]"
            >
              Pauza
            </h2>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={onResume}
                className="btn-arcade btn-arcade-primary font-display flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-lg font-extrabold whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>Davom etish</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="btn-arcade btn-arcade-amber font-display flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-extrabold whitespace-nowrap"
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
                <span>Sozlamalar</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                className="btn-arcade btn-arcade-cream font-display flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-extrabold whitespace-nowrap"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                <span>Qayta boshlash</span>
              </button>

              <button
                type="button"
                onClick={onReturnMenu}
                className="btn-arcade btn-arcade-coral font-display flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-extrabold whitespace-nowrap"
              >
                <Home className="h-5 w-5" aria-hidden="true" />
                <span>Bosh menyu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL (Sozlamalar) */}
      {settingsOpen && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#0d182b]/56 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            className="arcade-card anim-modal-enter w-full max-w-md rounded-3xl p-6 sm:p-7"
          >
            <div className="flex items-center justify-between gap-4">
              <h2
                id="settings-title"
                className="font-display text-3xl font-extrabold text-[#132038]"
              >
                Sozlamalar
              </h2>
              <button
                type="button"
                onClick={onCloseSettings}
                aria-label="Sozlamalarni yopish"
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#132038] bg-[#f1e7d4] text-[#132038] transition-colors hover:bg-[#ffe24a]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Volume section */}
            <div className="mt-6">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="volume-range" className="text-base font-bold text-[#132038]">
                  O‘yin ovozi
                </label>
                <span className="text-sm font-bold text-[#3f506e] tabular-nums">
                  {effectivePct === 0 ? 'O‘chirilgan · 0%' : `Yoqilgan · ${effectivePct}%`}
                </span>
              </div>

              {/* Tactile 10-bar volume meter */}
              <div className="mt-3 flex h-5 items-end gap-1.5" aria-hidden="true">
                {Array.from({ length: 10 }, (_, idx) => {
                  const active = idx < litBars;
                  return (
                    <div
                      key={idx}
                      className={`h-full flex-1 rounded-sm border-2 border-[#132038] transition-colors duration-150 ${
                        active
                          ? idx >= 7
                            ? 'bg-[#ff7a2f]'
                            : 'bg-[#26c963]'
                          : 'bg-[#e6dcc8]'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Lower (-), slider, Raise (+) */}
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSetVolume(Math.max(0, Math.round((effectivePct - 10) / 5) * 5 / 100))}
                  disabled={effectivePct === 0}
                  aria-label="Ovozni pasaytirish"
                  title="Ovozni pasaytirish"
                  className="btn-arcade btn-arcade-cream flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Minus className="h-5 w-5" aria-hidden="true" />
                </button>

                <input
                  id="volume-range"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={effectivePct}
                  onChange={(e) => onSetVolume(Number(e.target.value) / 100)}
                  className="volume-slider flex-1"
                  aria-label="Ovoz balandligi"
                />

                <button
                  type="button"
                  onClick={() => onSetVolume(Math.min(1, Math.round((effectivePct + 10) / 5) * 5 / 100))}
                  disabled={effectivePct === 100}
                  aria-label="Ovozni oshirish"
                  title="Ovozni oshirish"
                  className="btn-arcade btn-arcade-cream flex h-11 w-11 shrink-0 items-center justify-center rounded-xl disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Explicit Mute & Unmute buttons */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onMute}
                  aria-pressed={effectivePct === 0}
                  className={`btn-arcade font-display flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold whitespace-nowrap sm:text-base ${
                    effectivePct === 0 ? 'btn-arcade-coral' : 'btn-arcade-cream'
                  }`}
                >
                  <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>O‘chirish</span>
                </button>

                <button
                  type="button"
                  onClick={onUnmute}
                  aria-pressed={effectivePct > 0}
                  className={`btn-arcade font-display flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold whitespace-nowrap sm:text-base ${
                    effectivePct > 0 ? 'btn-arcade-primary' : 'btn-arcade-cream'
                  }`}
                >
                  <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Yoqish</span>
                </button>
              </div>
            </div>

            {/* Compact unboxed key controls summary */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t-2 border-[#e3d8c2] pt-4 text-center text-sm font-semibold text-[#3f506e]">
              <span><span className="font-display font-extrabold text-[#132038]">W</span> Sakrash</span>
              <span className="text-[#a6987e]" aria-hidden="true">·</span>
              <span><span className="font-display font-extrabold text-[#132038]">S</span> Egilish</span>
              <span className="text-[#a6987e]" aria-hidden="true">·</span>
              <span><span className="font-display font-extrabold text-[#132038]">A</span> Chapga</span>
              <span className="text-[#a6987e]" aria-hidden="true">·</span>
              <span><span className="font-display font-extrabold text-[#132038]">D</span> O‘ngga</span>
            </div>

            <button
              type="button"
              onClick={onCloseSettings}
              className="btn-arcade btn-arcade-amber font-display mt-5 flex h-12 w-full items-center justify-center rounded-2xl px-6 text-base font-extrabold whitespace-nowrap"
            >
              Orqaga
            </button>
          </div>
        </div>
      )}

      {/* EXIT CONFIRMATION MODAL */}
      {exitConfirmOpen && snap.phase === 'menu' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#0d182b]/56 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-title"
            className="arcade-card anim-modal-enter w-full max-w-sm rounded-3xl p-6 text-center sm:p-7"
          >
            <h2 id="exit-title" className="font-display text-2xl font-extrabold text-[#132038]">
              O‘yindan chiqish
            </h2>
            <p className="mt-2.5 text-base font-medium text-[#3f506e]">
              Haqiqatan ham o‘yindan chiqmoqchimisiz?
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onCancelExit}
                className="btn-arcade btn-arcade-cream font-display flex h-12 items-center justify-center rounded-2xl px-4 text-base font-extrabold whitespace-nowrap"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={onConfirmExit}
                className="btn-arcade btn-arcade-coral font-display flex h-12 items-center justify-center rounded-2xl px-4 text-base font-extrabold whitespace-nowrap"
              >
                Chiqish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXITED SCREEN */}
      {snap.phase === 'exited' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#101c33]/84 p-4">
          <div className="arcade-card anim-modal-enter w-full max-w-sm rounded-3xl p-7 text-center">
            <h2 className="font-display text-3xl font-extrabold text-[#132038]">
              O‘yindan chiqildi
            </h2>
            <p className="mt-3 text-base font-medium text-[#3f506e]">
              O‘ynaganingiz uchun rahmat. Brauzer yorlig‘ini yopishingiz mumkin.
            </p>
            <button
              type="button"
              onClick={onReenterFromExit}
              className="btn-arcade btn-arcade-primary font-display mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl px-6 text-lg font-extrabold whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>Qayta kirish</span>
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {snap.phase === 'gameover' && !shopOpen && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#0d182b]/52 p-4">
          {/* Keep persistent balance visible at top */}
          <div
            aria-label={`Balans: ${formatNum(balance)} tanga`}
            className="balance-chip absolute top-4 left-4 flex items-center gap-2 rounded-2xl px-3 py-1.5 sm:top-5 sm:left-6 sm:px-3.5 sm:py-2"
          >
            <CoinMark className="h-6 w-6 shrink-0" />
            <div className="leading-none">
              <div className="text-[10px] font-bold tracking-wide text-[#cbd5e1] uppercase">
                Balans
              </div>
              <div className="font-display mt-0.5 text-lg font-extrabold text-[#ffe24a] tabular-nums">
                {formatNum(balance)}
              </div>
            </div>
          </div>

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gameover-title"
            className="arcade-card anim-modal-enter w-full max-w-sm rounded-3xl p-6 text-center sm:p-7"
          >
            <h2
              id="gameover-title"
              className="font-display text-3xl font-extrabold text-[#132038]"
            >
              O‘yin tugadi
            </h2>

            {snap.isNewBest && (
              <p className="font-display mt-1.5 text-base font-extrabold text-[#15803d]">
                Yangi rekord!
              </p>
            )}

            <div className="mt-5 grid grid-cols-3 divide-x-2 divide-[#e3d8c2] border-y-2 border-[#e3d8c2] py-4">
              <div>
                <div className="text-xs font-bold text-[#566785]">Natija</div>
                <div className="font-display mt-1 text-xl font-extrabold text-[#132038] tabular-nums">
                  {formatNum(snap.score)}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[#566785]">Yig‘ildi</div>
                <div className="font-display mt-1 flex items-center justify-center gap-1 text-xl font-extrabold text-[#b45309] tabular-nums">
                  <CoinMark className="h-5 w-5" />
                  <span>{snap.coins > 0 ? `+${formatNum(snap.coins)}` : '0'}</span>
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[#566785]">Rekord</div>
                <div className="font-display mt-1 text-xl font-extrabold text-[#132038] tabular-nums">
                  {formatNum(snap.bestScore)}
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex items-center justify-center gap-2 text-sm font-bold text-[#3f506e]">
              <span>Balans:</span>
              <span className="font-display inline-flex items-center gap-1 text-base font-extrabold text-[#132038] tabular-nums">
                <CoinMark className="h-4.5 w-4.5" />
                {formatNum(balance)}
              </span>
              {snap.coins > 0 && (
                <span className="text-xs font-extrabold text-[#15803d]">(qo‘shildi)</span>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={onRestart}
                className="btn-arcade btn-arcade-primary font-display flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-lg font-extrabold whitespace-nowrap"
              >
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
                <span>Qayta o‘ynash</span>
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="btn-arcade btn-arcade-sky font-display flex h-12 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold whitespace-nowrap sm:text-base"
                >
                  <ShoppingBag className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span>Magazin</span>
                </button>

                <button
                  type="button"
                  onClick={onReturnMenu}
                  className="btn-arcade btn-arcade-amber font-display flex h-12 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold whitespace-nowrap sm:text-base"
                >
                  <Home className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span>Bosh menyu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MAGAZIN (SKIN SHOP) */}
      {shopOpen && !exitConfirmOpen && (
        <ShopPanel
          balance={balance}
          ownedSkins={ownedSkins}
          equippedSkin={equippedSkin}
          previewSkin={previewSkin}
          feedback={shopFeedback}
          onPreview={onPreviewSkin}
          onBuy={onBuySkin}
          onEquip={onEquipSkin}
          onRotate={onRotateShop}
          onClose={onCloseShop}
        />
      )}

      {/* Smooth warm transition curtain for menu return & quick restart */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-40 bg-[#fae0ba] transition-opacity duration-200 ${
          veilVisible ? 'opacity-90' : 'opacity-0'
        }`}
      />
    </div>
  );
}
