import { Check, Lock, RotateCw, ShoppingBag, X } from 'lucide-react';
import { getSkinById, SKINS, type SkinId, type SkinSwatch } from '../game/skins';

export function formatNum(n: number): string {
  return Math.max(0, Math.floor(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function CoinMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14.2" fill="#132038" />
      <circle cx="16" cy="16" r="11.8" fill="#f7931a" />
      <circle cx="16" cy="16" r="9.4" fill="none" stroke="#ffd269" strokeWidth="1.2" />
      <g transform="translate(16 16) rotate(-12.5) scale(0.056)">
        <path
          fill="#fffdf5"
          fillRule="evenodd"
          d="M-90 -104 H-42 V-148 H-14 V-104 H14 V-148 H42 V-102 C92 -98 108 -74 106 -48 C104 -24 86 -8 56 -4 C98 2 118 24 116 54 C114 86 86 104 42 106 V148 H14 V106 H-14 V148 H-42 V106 H-90 V76 H-64 V-74 H-90 Z M-26 -70 H30 C66 -70 66 -18 30 -18 H-26 Z M-26 14 H38 C78 14 78 72 38 72 H-26 Z"
        />
      </g>
    </svg>
  );
}

function SkinAvatar({ swatch }: { swatch: SkinSwatch }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-15 w-15 shrink-0 rounded-2xl border-2 border-[#132038] sm:h-16 sm:w-16"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="64" height="64" fill={swatch.bg} />

      {/* Golden wings behind shoulders (Legend skin) */}
      {swatch.wings && (
        <g stroke="#132038" strokeWidth="2" strokeLinejoin="round">
          <path d="M18 40 L4 28 L8 38 L3 42 L15 47 Z" fill="#ffc633" />
          <path d="M46 40 L60 28 L56 38 L61 42 L49 47 Z" fill="#ffc633" />
        </g>
      )}

      {/* Cyber energy halo glow (Cyber skin) */}
      {swatch.cyberGlow && (
        <circle cx="32" cy="36" r="21" fill="none" stroke={swatch.cyberGlow} strokeWidth="2" strokeDasharray="5 4" />
      )}

      {/* Hoodie shoulders & torso */}
      <path
        d="M12 64 C12 48 19 41 32 41 C45 41 52 48 52 64 Z"
        fill={swatch.hoodie}
        stroke="#132038"
        strokeWidth="2.5"
      />
      {/* Chest stripe */}
      <rect x="17" y="51" width="30" height="5.5" rx="2" fill={swatch.stripe} stroke="#132038" strokeWidth="1.4" />

      {/* Headphones band */}
      <path d="M18 30 A14 14 0 0 1 46 30" fill="none" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />

      {/* Head */}
      <circle cx="32" cy="30" r="11.5" fill="#f2b88b" stroke="#132038" strokeWidth="2.4" />

      {/* Backwards cap dome & brim accent */}
      <path d="M20.5 28 A11.5 11.5 0 0 1 43.5 28 Z" fill={swatch.cap} stroke="#132038" strokeWidth="2.2" />
      <rect x="28" y="21.5" width="8" height="3.2" rx="1.2" fill={swatch.capAccent} />

      {/* Crown (Legend skin) */}
      {swatch.crown && (
        <g stroke="#132038" strokeWidth="1.9" strokeLinejoin="round">
          <path d="M22 19 L20 10 L27 14.5 L32 7 L37 14.5 L44 10 L42 19 Z" fill="#ffc633" />
          <circle cx="32" cy="14.5" r="2" fill="#ff3b5c" stroke="none" />
        </g>
      )}

      {/* Headphone ear cups */}
      <rect x="15.5" y="25.5" width="5" height="9.5" rx="2.5" fill={swatch.headphones} stroke="#132038" strokeWidth="2" />
      <rect x="43.5" y="25.5" width="5" height="9.5" rx="2.5" fill={swatch.headphones} stroke="#132038" strokeWidth="2" />

      {/* Visor shades or cheerful eyes */}
      {swatch.visor ? (
        <rect
          x="22"
          y="27"
          width="20"
          height="6"
          rx="2.6"
          fill={swatch.visor}
          stroke="#132038"
          strokeWidth="1.8"
        />
      ) : (
        <g fill="#132038">
          <circle cx="28" cy="30.5" r="1.8" />
          <circle cx="36" cy="30.5" r="1.8" />
        </g>
      )}
      <path d="M29 35.5 Q32 38 35 35.5" fill="none" stroke="#40241b" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export interface ShopFeedback {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

export interface ShopPanelProps {
  balance: number;
  ownedSkins: SkinId[];
  equippedSkin: SkinId;
  previewSkin: SkinId;
  feedback: ShopFeedback | null;
  onPreview: (id: SkinId) => void;
  onBuy: (id: SkinId) => void;
  onEquip: (id: SkinId) => void;
  onRotate: () => void;
  onClose: () => void;
}

export function ShopPanel({
  balance,
  ownedSkins,
  equippedSkin,
  previewSkin,
  feedback,
  onPreview,
  onBuy,
  onEquip,
  onRotate,
  onClose,
}: ShopPanelProps) {
  const activeSkin = getSkinById(previewSkin);
  const activeOwned = ownedSkins.includes(activeSkin.id);
  const activeEquipped = equippedSkin === activeSkin.id;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-end md:flex-row md:items-stretch md:justify-end">
      {/* Open live 3D runner showcase stage (left on desktop, top on mobile) */}
      <div className="pointer-events-none relative flex flex-1 flex-col items-center justify-between px-4 pt-4 pb-3 md:items-start md:p-6">
        <div className="anim-pop-down text-center md:text-left">
          <div className="hud-num text-2xl font-extrabold text-white sm:text-3xl">
            {activeSkin.name}
          </div>
          <div className="mt-0.5 text-xs font-extrabold tracking-wide text-[#ffe24a] drop-shadow-[0_2px_0_#132038] sm:text-sm">
            {activeEquipped
              ? 'Hozir kiyilgan'
              : activeOwned
                ? 'Sizda bor · Kiyish uchun bosing'
                : `${activeSkin.tier} · Ko‘rib chiqish`}
          </div>
        </div>

        <button
          type="button"
          onClick={onRotate}
          aria-label="Qahramonni aylantirish"
          className="btn-arcade btn-arcade-cream pointer-events-auto font-display flex h-10 items-center gap-2 self-end rounded-xl px-4 text-sm font-extrabold md:h-11 md:self-start"
        >
          <RotateCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Aylantirish</span>
        </button>
      </div>

      {/* Tactile Magazin wardrobe drawer */}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="arcade-card anim-drawer-enter pointer-events-auto flex max-h-[54dvh] w-full flex-col rounded-t-3xl p-4 sm:p-5 md:my-4 md:mr-4 md:max-h-[calc(100dvh-2rem)] md:w-[440px] md:rounded-3xl lg:w-[476px]"
      >
        {/* Header with title, live balance, and close */}
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#132038] bg-[#38bdf8] text-white shadow-[0_3px_0_#075985]">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id="shop-title"
              className="font-display text-2xl font-extrabold text-[#132038] sm:text-3xl"
            >
              Magazin
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div
              aria-label={`Balans: ${formatNum(balance)} tanga`}
              className="balance-chip flex h-10 items-center gap-1.5 rounded-xl px-3"
            >
              <CoinMark className="h-5 w-5 shrink-0" />
              <span className="font-display text-base font-extrabold text-[#ffe24a] tabular-nums sm:text-lg">
                {formatNum(balance)}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Magazinni yopish"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#132038] bg-[#f1e7d4] text-[#132038] transition-colors hover:bg-[#ffe24a]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Transient purchase/insufficient-balance notice */}
        {feedback && (
          <div
            key={feedback.id}
            role="status"
            className={`mb-3 rounded-xl border-2 px-3.5 py-2 text-center text-sm font-bold ${
              feedback.tone === 'success'
                ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
                : 'border-[#c2410c] bg-[#ffedd5] text-[#9a3412]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Scrollable skin list */}
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5 pb-1 touch-pan-y">
          {SKINS.map((skin) => {
            const isOwned = ownedSkins.includes(skin.id);
            const isEquipped = equippedSkin === skin.id;
            const isPreviewed = previewSkin === skin.id;
            const canAfford = balance >= skin.price;
            const isLegend = skin.id === 'legend';

            return (
              <div
                key={skin.id}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border-[2.5px] p-2.5 transition-colors sm:gap-3 sm:p-3 ${
                  isPreviewed
                    ? 'border-[#132038] bg-[#fff0bd] shadow-[0_4px_0_#132038]'
                    : isLegend
                      ? 'border-[#d97706] bg-[#fff7dc] hover:bg-[#fff0bd]'
                      : 'border-[#d8ccb5] bg-[#fffdf8] hover:border-[#132038] hover:bg-[#fdf5e6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPreview(skin.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#132038]"
                >
                  <SkinAvatar swatch={skin.swatch} />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display truncate text-lg font-extrabold text-[#132038]">
                        {skin.name}
                      </span>
                      <span className={`shrink-0 text-xs font-extrabold ${skin.tierTextClass}`}>
                        {skin.tier}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-[#4f5f7a]">
                      {skin.tagline}
                    </p>
                  </div>
                </button>

                <div className="shrink-0">
                  {isEquipped ? (
                    <div className="font-display flex h-11 min-w-[104px] items-center justify-center gap-1.5 rounded-xl border-2 border-[#132038] bg-[#dcfce7] px-3 text-sm font-extrabold text-[#15803d] sm:min-w-[114px]">
                      <Check className="h-4 w-4 shrink-0 stroke-[3]" aria-hidden="true" />
                      <span>Kiyilgan</span>
                    </div>
                  ) : isOwned ? (
                    <button
                      type="button"
                      onClick={() => onEquip(skin.id)}
                      className="btn-arcade btn-arcade-amber font-display flex h-11 min-w-[104px] items-center justify-center rounded-xl px-3.5 text-sm font-extrabold whitespace-nowrap sm:min-w-[114px]"
                    >
                      Kiyish
                    </button>
                  ) : canAfford ? (
                    <button
                      type="button"
                      onClick={() => onBuy(skin.id)}
                      aria-label={`${skin.name} kiyimini ${formatNum(skin.price)} tangaga sotib olish`}
                      className="btn-arcade btn-arcade-primary flex h-12 min-w-[104px] flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 sm:min-w-[114px]"
                    >
                      <span className="text-[11px] leading-none font-extrabold opacity-95">
                        Sotib olish
                      </span>
                      <span className="font-display flex items-center gap-1 text-sm leading-none font-extrabold tabular-nums">
                        <CoinMark className="h-4 w-4 shrink-0" />
                        <span>{formatNum(skin.price)}</span>
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onBuy(skin.id)}
                      aria-label={`${skin.name} — ${formatNum(skin.price)} tanga (balans yetarli emas)`}
                      className="btn-arcade btn-arcade-locked flex h-12 min-w-[104px] items-center justify-center gap-1.5 rounded-xl px-2.5 sm:min-w-[114px]"
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <CoinMark className="h-4 w-4 shrink-0" />
                      <span className="font-display text-sm leading-none font-extrabold tabular-nums">
                        {formatNum(skin.price)}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer close button */}
        <div className="pt-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-arcade btn-arcade-cream font-display flex h-11 w-full items-center justify-center rounded-2xl px-6 text-base font-extrabold whitespace-nowrap"
          >
            Orqaga
          </button>
        </div>
      </section>
    </div>
  );
}
