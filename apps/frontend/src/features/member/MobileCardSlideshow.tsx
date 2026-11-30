import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

type MobileCardSlideshowProps<T> = {
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => ReactNode;
  label: string;
  autoPlayMs?: number;
};

export function MobileCardSlideshow<T>({
  items,
  getKey,
  renderItem,
  label,
  autoPlayMs = 4000,
}: MobileCardSlideshowProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    if (trackRef.current) {
      trackRef.current.scrollLeft = 0;
    }
  }, [items.length]);

  useEffect(() => {
    if (items.length <= 1 || paused || isDragging) return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % items.length;
        const track = trackRef.current;
        const slide = track?.children[next] as HTMLElement | undefined;
        if (track && slide && typeof track.scrollTo === "function") {
          track.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
        }
        return next;
      });
    }, autoPlayMs);

    return () => window.clearInterval(timer);
  }, [items.length, paused, isDragging, autoPlayMs]);

  useEffect(() => {
    if (!isDragging) return;

    function handleMouseMove(event: globalThis.MouseEvent) {
      const track = trackRef.current;
      if (!track || !dragRef.current.active) return;
      const deltaX = event.clientX - dragRef.current.startX;
      if (Math.abs(deltaX) > 6) {
        dragRef.current.moved = true;
      }
      track.scrollLeft = dragRef.current.startScrollLeft - deltaX;
    }

    function handleMouseUp() {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      setIsDragging(false);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  function handleMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.button !== 0 || items.length <= 1) return;
    const track = trackRef.current;
    if (!track) return;
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (dragRef.current.moved) {
      event.preventDefault();
      event.stopPropagation();
      dragRef.current.moved = false;
    }
  }

  function handleScroll() {
    const track = trackRef.current;
    if (!track || items.length <= 1) return;
    const slides = Array.from(track.children) as HTMLElement[];
    let closestIndex = 0;
    let minDistance = Infinity;
    for (let i = 0; i < slides.length; i++) {
      const distance = Math.abs(slides[i].offsetLeft - track.scrollLeft);
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = i;
      }
    }
    setActiveIndex(closestIndex);
  }

  function jumpTo(index: number) {
    setActiveIndex(index);
    const track = trackRef.current;
    const slide = track?.children[index] as HTMLElement | undefined;
    if (track && slide && typeof track.scrollTo === "function") {
      track.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
    }
  }

  return (
    <div>
      <div
        ref={trackRef}
        role="region"
        aria-label={label}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className={`flex gap-3 overflow-x-auto pb-2 [-ms-overflow-style:none] [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden ${
          isDragging ? "cursor-grabbing select-none snap-none" : "cursor-grab snap-x snap-mandatory sm:cursor-auto"
        }`}
      >
        {items.map((item) => (
          <div
            key={getKey(item)}
            className={`${items.length === 1 ? "w-full" : "w-[86%]"} shrink-0 snap-center sm:w-auto sm:shrink`}
          >
            {renderItem(item)}
          </div>
        ))}
      </div>

      {items.length > 1 && (
        <div className="mt-2 flex items-center justify-center gap-1.5 sm:hidden" aria-label="Điều hướng slide">
          {items.map((item, idx) => (
            <button
              key={getKey(item)}
              type="button"
              aria-label={`Xem thẻ ${idx + 1}`}
              aria-current={activeIndex === idx ? "true" : undefined}
              onClick={() => jumpTo(idx)}
              className={`h-1.5 rounded-full transition-all ${
                activeIndex === idx ? "w-5 bg-[#315e3c]" : "w-1.5 bg-[#cdd9cb]"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
