import { useCallback, useEffect, useRef, useState } from 'react';
import { MetroSprintEngine } from './game/engine';
import type { AudioSettings, GameSnapshot } from './game/types';
import { DEFAULT_SKIN_ID, getSkinById, isValidSkinId, type SkinId } from './game/skins';
import { GameOverlay } from './components/GameOverlay';
import { formatNum, type ShopFeedback } from './components/ShopPanel';

const STORAGE_KEY = 'metro_sprint_prefs_v1';

interface SavedPrefs {
  volume: number;
  muted: boolean;
  bestScore: number;
  balance: number;
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
}

function defaultPrefs(): SavedPrefs {
  return {
    volume: 0.7,
    muted: false,
    bestScore: 0,
    balance: 0,
    ownedSkins: [DEFAULT_SKIN_ID],
    equippedSkin: DEFAULT_SKIN_ID,
  };
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPrefs();
    const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : 0.7;
    const muted = Boolean(parsed.muted);
    const bestScore =
      typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore)
        ? Math.max(0, Math.floor(parsed.bestScore))
        : 0;
    const balance =
      typeof parsed.balance === 'number' && Number.isFinite(parsed.balance)
        ? Math.max(0, Math.floor(parsed.balance))
        : 0;
    const ownedSet = new Set<SkinId>([DEFAULT_SKIN_ID]);
    if (Array.isArray(parsed.ownedSkins)) {
      for (const item of parsed.ownedSkins) {
        if (isValidSkinId(item)) ownedSet.add(item);
      }
    }
    const ownedSkins = Array.from(ownedSet);
    const equippedSkin =
      isValidSkinId(parsed.equippedSkin) && ownedSet.has(parsed.equippedSkin)
        ? parsed.equippedSkin
        : DEFAULT_SKIN_ID;
    return { volume, muted, bestScore, balance, ownedSkins, equippedSkin };
  } catch {
    return defaultPrefs();
  }
}

function savePrefs(prefs: SavedPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

export default function App() {
  const initialPrefs = useRef<SavedPrefs>(loadPrefs());
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MetroSprintEngine | null>(null);
  const lastNonZeroVolRef = useRef<number>(
    initialPrefs.current.volume > 0.05 ? initialPrefs.current.volume : 0.7,
  );
  const bestScoreRef = useRef<number>(initialPrefs.current.bestScore);
  const balanceRef = useRef<number>(initialPrefs.current.balance);
  const ownedSkinsRef = useRef<SkinId[]>(initialPrefs.current.ownedSkins);
  const equippedSkinRef = useRef<SkinId>(initialPrefs.current.equippedSkin);
  const audioRef = useRef<AudioSettings>({
    volume: initialPrefs.current.volume,
    muted: initialPrefs.current.muted,
  });
  const feedbackTimerRef = useRef<number>(0);

  const persistAll = useCallback(() => {
    savePrefs({
      volume: audioRef.current.volume,
      muted: audioRef.current.muted,
      bestScore: bestScoreRef.current,
      balance: balanceRef.current,
      ownedSkins: ownedSkinsRef.current,
      equippedSkin: equippedSkinRef.current,
    });
  }, []);

  const [audio, setAudio] = useState<AudioSettings>({
    volume: initialPrefs.current.volume,
    muted: initialPrefs.current.muted,
  });
  const [balance, setBalance] = useState<number>(initialPrefs.current.balance);
  const [ownedSkins, setOwnedSkins] = useState<SkinId[]>(initialPrefs.current.ownedSkins);
  const [equippedSkin, setEquippedSkin] = useState<SkinId>(initialPrefs.current.equippedSkin);
  const [previewSkin, setPreviewSkin] = useState<SkinId>(initialPrefs.current.equippedSkin);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopFeedback, setShopFeedback] = useState<ShopFeedback | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const [snap, setSnap] = useState<GameSnapshot>({
    phase: 'menu',
    score: 0,
    coins: 0,
    bestScore: initialPrefs.current.bestScore,
    isNewBest: false,
    speedRatio: 0,
    activeKeys: { left: false, right: false, duck: false, jump: false },
    powerups: { magnet: 0, jetpack: 0, sneakers: 0 },
    bonusId: 0,
    bonusLabel: '',
    veilOpacity: 0,
  });

  // Mount WebGL engine once into an isolated empty container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new MetroSprintEngine(
      el,
      { volume: initialPrefs.current.volume, muted: initialPrefs.current.muted },
      initialPrefs.current.bestScore,
      initialPrefs.current.equippedSkin,
      {
        onSnapshot: (next) => setSnap(next),
        onBestScore: (best) => {
          bestScoreRef.current = best;
          persistAll();
        },
        onCoinsEarned: (amount) => {
          if (amount <= 0) return;
          balanceRef.current += Math.floor(amount);
          setBalance(balanceRef.current);
          persistAll();
        },
        onWebGLError: () => setWebglError(true),
      },
    );
    engineRef.current = engine;

    return () => {
      window.clearTimeout(feedbackTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [persistAll]);

  // Keep saved preferences synced whenever audio changes
  useEffect(() => {
    audioRef.current = audio;
    if (audio.volume > 0.05) {
      lastNonZeroVolRef.current = audio.volume;
    }
    engineRef.current?.updateAudioSettings(audio);
    persistAll();
  }, [audio, persistAll]);

  // Also persist bestScore cleanly when a run sets a new record
  useEffect(() => {
    if (snap.bestScore > bestScoreRef.current) {
      bestScoreRef.current = snap.bestScore;
    }
    if (snap.isNewBest && snap.phase === 'gameover') {
      persistAll();
    }
  }, [snap.bestScore, snap.isNewBest, snap.phase, persistAll]);

  const showShopMessage = useCallback((tone: 'success' | 'error', text: string) => {
    window.clearTimeout(feedbackTimerRef.current);
    setShopFeedback({ id: Date.now(), tone, text });
    feedbackTimerRef.current = window.setTimeout(() => {
      setShopFeedback(null);
    }, 2800);
  }, []);

  const handleCloseShop = useCallback(() => {
    engineRef.current?.audio.playClick();
    setShopOpen(false);
    setShopFeedback(null);
    setPreviewSkin(equippedSkinRef.current);
    engineRef.current?.setShopMode(false, equippedSkinRef.current);
  }, []);

  // Escape closes Shop / Settings / Exit modal or resumes from Pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.repeat) return;
      if (shopOpen) {
        handleCloseShop();
      } else if (settingsOpen) {
        engineRef.current?.audio.playClick();
        setSettingsOpen(false);
      } else if (exitConfirmOpen) {
        engineRef.current?.audio.playClick();
        setExitConfirmOpen(false);
      } else if (snap.phase === 'paused') {
        engineRef.current?.resumeGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shopOpen, settingsOpen, exitConfirmOpen, snap.phase, handleCloseShop]);

  const handlePlay = useCallback(() => {
    setShopOpen(false);
    setShopFeedback(null);
    setSettingsOpen(false);
    setExitConfirmOpen(false);
    setPreviewSkin(equippedSkinRef.current);
    engineRef.current?.startGame(equippedSkinRef.current);
  }, []);

  const handleOpenShop = useCallback(() => {
    setSettingsOpen(false);
    setExitConfirmOpen(false);
    setShopFeedback(null);
    setPreviewSkin(equippedSkinRef.current);
    if (snap.phase === 'menu') {
      engineRef.current?.audio.playClick();
      engineRef.current?.setShopMode(true, equippedSkinRef.current);
    } else {
      engineRef.current?.openShopFromOverlay(equippedSkinRef.current);
    }
    setShopOpen(true);
  }, [snap.phase]);

  const handlePreviewSkin = useCallback((id: SkinId) => {
    setPreviewSkin(id);
    engineRef.current?.audio.playClick();
    engineRef.current?.setSkin(id);
  }, []);

  const handleEquipSkin = useCallback((id: SkinId) => {
    if (!ownedSkinsRef.current.includes(id)) return;
    equippedSkinRef.current = id;
    setEquippedSkin(id);
    setPreviewSkin(id);
    persistAll();
    engineRef.current?.celebrateEquip(id);
    showShopMessage('success', `${getSkinById(id).name} kiyildi`);
  }, [persistAll, showShopMessage]);

  const handleBuySkin = useCallback((id: SkinId) => {
    const skin = getSkinById(id);
    setPreviewSkin(id);
    if (ownedSkinsRef.current.includes(id)) {
      handleEquipSkin(id);
      return;
    }
    if (balanceRef.current < skin.price) {
      const missing = skin.price - balanceRef.current;
      engineRef.current?.setSkin(id);
      engineRef.current?.audio.playBump();
      showShopMessage('error', `Yana ${formatNum(missing)} tanga yetmayapti`);
      return;
    }
    const nextBalance = balanceRef.current - skin.price;
    const nextOwned = [...ownedSkinsRef.current, id];
    balanceRef.current = nextBalance;
    ownedSkinsRef.current = nextOwned;
    equippedSkinRef.current = id;
    setBalance(nextBalance);
    setOwnedSkins(nextOwned);
    setEquippedSkin(id);
    persistAll();
    engineRef.current?.celebratePurchase(id);
    showShopMessage('success', `${skin.name} sotib olindi va kiyildi!`);
  }, [handleEquipSkin, persistAll, showShopMessage]);

  const handleRotateShop = useCallback(() => {
    engineRef.current?.rotateShopPreview(Math.PI / 2);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.resumeGame();
  }, []);

  const handleRestart = useCallback(() => {
    setSettingsOpen(false);
    engineRef.current?.restartGame();
  }, []);

  const handleReturnMenu = useCallback(() => {
    setSettingsOpen(false);
    setExitConfirmOpen(false);
    engineRef.current?.returnToMenu();
  }, []);

  const handleOpenSettings = useCallback(() => {
    engineRef.current?.audio.playClick();
    setExitConfirmOpen(false);
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    engineRef.current?.audio.playClick();
    setSettingsOpen(false);
  }, []);

  const handleOpenExitConfirm = useCallback(() => {
    engineRef.current?.audio.playClick();
    setSettingsOpen(false);
    setExitConfirmOpen(true);
  }, []);

  const handleCancelExit = useCallback(() => {
    engineRef.current?.audio.playClick();
    setExitConfirmOpen(false);
  }, []);

  const handleConfirmExit = useCallback(() => {
    setExitConfirmOpen(false);
    engineRef.current?.exitGame();
    try {
      window.close();
    } catch {
      // Browser/iframe tabs may disallow programmatic close; exited screen remains visible
    }
  }, []);

  const handleReenterFromExit = useCallback(() => {
    engineRef.current?.reenterFromExit();
  }, []);

  const handleSetVolume = useCallback((rawVol: number) => {
    const clamped = Math.max(0, Math.min(1, Math.round(rawVol * 100) / 100));
    const muted = clamped <= 0.001;
    setAudio((prev) => ({
      volume: muted ? prev.volume : clamped,
      muted,
    }));
    engineRef.current?.updateAudioSettings({ volume: clamped, muted });
    if (!muted) {
      engineRef.current?.audio.playVolumeTick();
    }
  }, []);

  const handleMute = useCallback(() => {
    setAudio((prev) => ({
      volume: prev.volume > 0.05 ? prev.volume : lastNonZeroVolRef.current,
      muted: true,
    }));
    engineRef.current?.updateAudioSettings({ volume: lastNonZeroVolRef.current, muted: true });
  }, []);

  const handleUnmute = useCallback(() => {
    const restored = lastNonZeroVolRef.current > 0.05 ? lastNonZeroVolRef.current : 0.7;
    setAudio({ volume: restored, muted: false });
    engineRef.current?.updateAudioSettings({ volume: restored, muted: false });
    engineRef.current?.audio.playVolumeTick();
  }, []);

  const handleKeyLeft = useCallback(() => {
    engineRef.current?.moveLeft(true);
  }, []);

  const handleKeyRight = useCallback(() => {
    engineRef.current?.moveRight(true);
  }, []);

  const handleKeyJump = useCallback(() => {
    engineRef.current?.triggerJump(true);
  }, []);

  const handleKeyDuckDown = useCallback(() => {
    engineRef.current?.triggerDuck(false);
  }, []);

  const handleKeyDuckUp = useCallback(() => {
    engineRef.current?.releaseDuck();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-gradient-to-b from-[#2b7cd3] via-[#77c5f0] to-[#fae0ba]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Semantic Uzbek UI & HUD overlays */}
      <GameOverlay
        snap={snap}
        audio={audio}
        balance={balance}
        ownedSkins={ownedSkins}
        equippedSkin={equippedSkin}
        previewSkin={previewSkin}
        shopOpen={shopOpen}
        shopFeedback={shopFeedback}
        settingsOpen={settingsOpen}
        exitConfirmOpen={exitConfirmOpen}
        webglError={webglError}
        onPlay={handlePlay}
        onPause={handlePause}
        onResume={handleResume}
        onRestart={handleRestart}
        onReturnMenu={handleReturnMenu}
        onOpenShop={handleOpenShop}
        onCloseShop={handleCloseShop}
        onPreviewSkin={handlePreviewSkin}
        onBuySkin={handleBuySkin}
        onEquipSkin={handleEquipSkin}
        onRotateShop={handleRotateShop}
        onOpenSettings={handleOpenSettings}
        onCloseSettings={handleCloseSettings}
        onOpenExitConfirm={handleOpenExitConfirm}
        onCancelExit={handleCancelExit}
        onConfirmExit={handleConfirmExit}
        onReenterFromExit={handleReenterFromExit}
        onSetVolume={handleSetVolume}
        onMute={handleMute}
        onUnmute={handleUnmute}
        onKeyLeft={handleKeyLeft}
        onKeyRight={handleKeyRight}
        onKeyJump={handleKeyJump}
        onKeyDuckDown={handleKeyDuckDown}
        onKeyDuckUp={handleKeyDuckUp}
      />
    </main>
  );
}
