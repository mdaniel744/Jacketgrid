"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { Product } from "../lib/model";
import { Card } from "./client";
import "./arrivalRail.css";

const twoDigits = (n: number) => String(n).padStart(2, "0");

export function ArrivalRail({ products }: { products: Product[] }) {
  const viewport = useRef<HTMLDivElement>(null),
    step = useRef<(direction: number) => void>(() => {}),
    [playing, setPlaying] = useState(false),
    [loop, setLoop] = useState(false),
    [overflow, setOverflow] = useState(false),
    [current, setCurrent] = useState(0),
    count = products.length;

  useEffect(() => {
    const rail = viewport.current!;
    const slides = Array.from(rail.children) as HTMLElement[];
    if (!slides.length) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setPlaying(!motion.matches);
    preference();
    motion.addEventListener("change", preference);

    let pitch = 0,
      limit = 0,
      origin = 0;
    const wrap = (n: number) => (n + count) % count;
    const align = (offset: number) => {
      const shift =
        limit >= pitch * 3 ? Math.round((limit / 2 - offset) / pitch) : 0;
      origin = wrap(origin - shift);
      slides.forEach((slide, i) => {
        slide.style.order = String(wrap(i - origin));
      });
      rail.scrollLeft = offset + shift * pitch;
    };
    // Keep one live, focusable card per product. At either end of the
    // native scroll range, recycle only cards outside the viewport.
    const sync = () => {
      if (!pitch) return;
      const left = rail.scrollLeft;
      setCurrent(wrap(origin + Math.round(left / pitch)));
      if (limit < pitch * 3 || (left >= pitch && left <= limit - pitch)) return;
      align(left);
    };
    const measure = () => {
      const index = pitch
        ? wrap(origin + Math.round(rail.scrollLeft / pitch))
        : 0;
      pitch =
        slides[0].getBoundingClientRect().width +
        parseFloat(getComputedStyle(rail).columnGap);
      limit = rail.scrollWidth - rail.clientWidth;
      setOverflow(limit > 1);
      setLoop(limit >= pitch * 3);
      origin = 0;
      align(index * pitch);
      sync();
    };
    const size = new ResizeObserver(measure);
    size.observe(rail);
    rail.addEventListener("scroll", sync);
    step.current = (direction) => {
      // Leave enough space for a complete smooth step in either direction.
      const space = direction < 0 ? rail.scrollLeft : limit - rail.scrollLeft;
      if (limit >= pitch * 3 && space < pitch * 2) align(rail.scrollLeft);
      const left = rail.scrollLeft;
      let next = (Math.round(left / pitch) + direction) * pitch;
      if (left >= limit - 1 && direction > 0) next = 0;
      if (left <= 1 && direction < 0) next = limit;
      rail.scrollTo({
        left: next,
        behavior: motion.matches ? "instant" : "smooth",
      });
    };
    return () => {
      size.disconnect();
      rail.removeEventListener("scroll", sync);
      motion.removeEventListener("change", preference);
    };
  }, [count]);

  useEffect(() => {
    if (!loop || !playing) return;
    const rail = viewport.current!;
    let frame = 0,
      previous = 0,
      fraction = 0,
      resume = 0,
      hovering = matchMedia("(hover: hover)").matches && rail.matches(":hover");
    const hold = () => {
      resume = performance.now() + 2400;
    };
    const enter = (event: PointerEvent) => {
      hovering = event.pointerType === "mouse";
    };
    const leave = () => {
      hovering = false;
    };
    const advance = (now: number) => {
      frame = requestAnimationFrame(advance);
      const elapsed = Math.min(now - previous, 50);
      previous = now;
      if (
        hovering ||
        now < resume ||
        rail.matches(":focus-within") ||
        rail.querySelector(".quick") ||
        document.querySelector("dialog[open]")
      )
        return;
      // Native scrolling rounds to pixels. Retain subpixel travel across frames.
      fraction += elapsed * 0.03;
      if (fraction >= 1) {
        rail.scrollLeft += Math.floor(fraction);
        fraction %= 1;
      }
    };
    const visible = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(advance);
    });
    visible.observe(rail);
    rail.addEventListener("pointerenter", enter);
    rail.addEventListener("pointerleave", leave);
    rail.addEventListener("wheel", hold, { passive: true });
    rail.addEventListener("touchmove", hold, { passive: true });
    rail.addEventListener("pointerdown", hold);
    return () => {
      visible.disconnect();
      cancelAnimationFrame(frame);
      rail.removeEventListener("pointerenter", enter);
      rail.removeEventListener("pointerleave", leave);
      rail.removeEventListener("wheel", hold);
      rail.removeEventListener("touchmove", hold);
      rail.removeEventListener("pointerdown", hold);
    };
  }, [loop, playing]);

  const move = (direction: number) => {
    setPlaying(false);
    step.current(direction);
  };

  return (
    <div
      className="arrivalRail"
      role="region"
      aria-roledescription="carousel"
      aria-label="New arrivals"
    >
      {overflow && (
        <div className="arrivalControls">
          <span className="arrivalCounter" aria-hidden="true">
            <b>{twoDigits(current + 1)}</b> / {twoDigits(count)}
          </span>
          <div className="arrivalMeter" aria-hidden="true">
            <span
              style={{
                width: 100 / count + "%",
                transform: "translateX(" + current * 100 + "%)",
              }}
            />
          </div>
          <button
            type="button"
            aria-label="Previous product"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          {loop && (
            <button
              type="button"
              aria-label={playing ? "Pause carousel" : "Play carousel"}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? (
                <Pause size={15} fill="currentColor" />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
            </button>
          )}
          <button
            type="button"
            aria-label="Next product"
            onClick={() => move(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      )}
      <div
        className="arrivalViewport"
        ref={viewport}
        onFocus={(event) => {
          const slide = event.target.closest(".arrivalSlide");
          if (slide && event.target.matches(":focus-visible")) {
            slide.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
        }}
      >
        {products.map((product, i) => (
          <div
            className="arrivalSlide"
            key={product.id}
            role="group"
            aria-roledescription="slide"
            aria-label={i + 1 + " of " + count}
          >
            <Card p={product} swipePhoto={false} />
          </div>
        ))}
      </div>
    </div>
  );
}
