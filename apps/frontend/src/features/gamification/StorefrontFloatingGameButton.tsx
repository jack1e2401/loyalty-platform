import { useState } from "react";
import { createGamificationClient } from "../../api/gamification-client";
import { useResource } from "../../api/useResource";
import { GamificationHubModal } from "./GamificationHubModal";

const api = createGamificationClient();

export function StorefrontFloatingGameButton({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);

  const gamesRes = useResource(
    () => (slug ? api.listPublicGames(slug) : Promise.resolve({ merchant: { id: 0, name: "", slug: "" }, campaigns: [] })),
    [slug],
  );

  const campaigns = gamesRes.data?.campaigns ?? [];
  const primary = campaigns.find((c) => c.floatingButtonEnabled) ?? null;

  if (!primary) return null;

  const isLeft = primary.floatingButtonPosition === "LEFT";
  const color = primary.themeConfig?.primaryColor ?? "#E11D48";
  const thumb =
    primary.themeConfig?.floatingIconUrl ||
    (primary.gameType === "GIFT_BOX"
      ? "/images/gamification/mystery-gift-box.jpg"
      : primary.gameType === "SCRATCH_CARD"
        ? "/images/gamification/golden-coin-star.jpg"
        : "/images/gamification/lucky-wheel-badge.jpg");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`fixed bottom-20 z-40 flex cursor-pointer items-center rounded-full border-2 border-white/90 p-1 text-white shadow-xl transition-transform hover:scale-105 active:scale-95 sm:gap-2.5 sm:py-1.5 sm:pl-1.5 sm:pr-4 md:bottom-7 ${
          isLeft ? "left-4 sm:left-5" : "right-4 sm:right-5"
        }`}
        style={{
          background: `linear-gradient(135deg, ${color}, #F59E0B)`,
          boxShadow: "0 14px 30px -6px rgba(225, 29, 72, 0.45)",
        }}
        aria-label={primary.floatingButtonLabel || primary.title}
      >
        <img
          src={thumb}
          alt=""
          className="h-11 w-11 rounded-full border border-white/80 bg-white object-cover"
        />
        <div className="hidden text-left sm:block">
          <div className="text-xs font-extrabold leading-tight tracking-wide">
            {primary.floatingButtonLabel || "Quay thưởng"}
          </div>
          <div className="text-[10px] font-medium opacity-90">Nhận quà mỗi ngày</div>
        </div>
      </button>

      <GamificationHubModal
        slug={slug}
        campaigns={campaigns}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
