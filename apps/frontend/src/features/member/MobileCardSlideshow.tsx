import type { ReactNode } from "react";
import { Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";

type MobileCardSlideshowProps<T> = {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => ReactNode;
  label: string;
  autoPlayMs?: number;
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Horizontal swipeable card carousel powered by Swiper (touch + mouse drag).
 * Shows a peek of the next card on mobile and adapts columns across breakpoints.
 */
export function MobileCardSlideshow<T>({
  items,
  getKey,
  renderItem,
  label,
  autoPlayMs = 4500,
}: MobileCardSlideshowProps<T>) {
  const hasMultiple = items.length > 1;
  const allowAutoplay = hasMultiple && !prefersReducedMotion();

  return (
    <div role="region" aria-label={label}>
      <Swiper
        modules={[Pagination, Autoplay]}
        grabCursor={hasMultiple}
        spaceBetween={12}
        slidesPerView={hasMultiple ? 1.08 : 1}
        breakpoints={{
          640: {
            slidesPerView: hasMultiple ? 2 : 1,
            spaceBetween: 16,
          },
          1024: {
            slidesPerView: items.length >= 3 ? 2.35 : hasMultiple ? 2 : 1,
            spaceBetween: 16,
          },
        }}
        pagination={
          hasMultiple
            ? {
                clickable: true,
                renderBullet: (index, className) =>
                  `<button type="button" class="${className}" aria-label="Xem thẻ ${index + 1}"></button>`,
              }
            : false
        }
        autoplay={
          allowAutoplay
            ? { delay: autoPlayMs, disableOnInteraction: false, pauseOnMouseEnter: true }
            : false
        }
        className={`incomsg-swiper ${hasMultiple ? "pb-8" : ""}`}
      >
        {items.map((item) => (
          <SwiperSlide key={getKey(item)} className="!h-auto">
            {renderItem(item)}
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
