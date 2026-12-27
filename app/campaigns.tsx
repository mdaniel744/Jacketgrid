"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { link, motorPath, makePath, type Product } from "../lib/model";
import { useShop } from "./client";
import { shopPath } from "../lib/shop";
import "./campaigns.css";

const interval = 6500;
const campaigns = [
  {
    id: "RCJ-D-S002",
    image: "/campaign/papaya.webp",
    alt: "Black and papaya McLaren jacket at the pit wall at dusk",
    label: "Formula 1 collection",
    title: "McLaren Racing",
    shop: "Shop Formula 1",
    href: "/motorsport/formula-1",
    position: "77%",
  },
  {
    id: "RCJ-D-S075",
    image: "/campaign/moto.webp",
    alt: "Red, cream and black Ducati jacket beside a motorcycle in the garage",
    label: "Motorcycle collection",
    title: "Moto jackets",
    shop: "Shop moto jackets",
    href: "/motorsport/motorcycle",
    position: "70%",
  },
];

export function CampaignHero() {
  const { c } = useShop();
  const { heroLink, hero, heroImage, brand } = c.settings;
  const featured = c.products.find(
    (p) => p.id === heroLink && p.variants.some((v) => v.stock > 0),
  );
  const slides = [
    ...(featured
      ? [
          {
            id: featured.id,
            image: heroImage,
            alt: featured.name + " at the racetrack",
            label: "Motorsport collection",
            title: hero.trim().replace(/\.$/, ""),
            shop: "Shop racing jackets",
            href: motorPath,
            position: "71%",
            product: featured,
          },
        ]
      : []),
    ...campaigns.flatMap((item) => {
      const product = c.products.find((p) => p.id === item.id);
      return product &&
        product !== featured &&
        product.variants.some((v) => v.stock > 0)
        ? [{ ...item, product }]
        : [];
    }),
  ];
  const [index, select] = useState(0);
  const [automatic, setAutomatic] = useState(false);
  const [visible, setVisible] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const host = useRef<HTMLElement>(null);
  const timer = useRef<HTMLSpanElement>(null);
  const elapsed = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const count = slides.length;
  const current = count ? index % count : 0;
  const slide = slides[current];
  const running = count > 1 && visible && automatic && !interacting;
  useEffect(() => {
    const el = host.current;
    if (!el || count < 2) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => setAutomatic(!media.matches);
    let onScreen = false;
    const check = () => setVisible(onScreen && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        check();
      },
      { threshold: 0.1 },
    );
    preference();
    media.addEventListener("change", preference);
    document.addEventListener("visibilitychange", check);
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", check);
      media.removeEventListener("change", preference);
    };
  }, [count]);

  // Keep the image, progress line and slide switch on one clock so a pause
  // freezes the campaign in place, including while the cart is open.
  useEffect(() => {
    const bar = timer.current;
    if (!running || !bar) return;
    const photo =
      host.current?.querySelector<HTMLImageElement>(".campaignActive");
    let previous = performance.now(),
      frame: number;
    const tick = (now: number) => {
      if (!document.querySelector("dialog[open]"))
        elapsed.current += Math.max(0, Math.min(now - previous, 100));
      previous = now;
      if (elapsed.current >= interval) {
        elapsed.current = 0;
        select((current + 1) % count);
        return;
      }
      const progress = elapsed.current / interval;
      bar.style.transform = "scaleX(" + progress + ")";
      if (photo)
        photo.style.transform = "scale(" + (1 + progress * 0.045) + ")";
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, current, count]);

  if (!slide) return <h1 className="wrap">{brand}</h1>;
  const go = (next: number) => {
    elapsed.current = 0;
    if (timer.current) timer.current.style.transform = "scaleX(0)";
    select((next + count) % count);
  };
  const words = slide.title.split(" ");
  return (
    <section
      className="raceHero"
      aria-label="Featured collections"
      aria-roledescription="carousel"
      ref={host}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          setAutomatic(false);
          go(current + (e.key === "ArrowRight" ? 1 : -1));
        }
      }}
      onTouchStart={(e) => {
        const touch = e.touches[0];
        swipe.current =
          e.touches.length === 1
            ? { x: touch.clientX, y: touch.clientY }
            : null;
      }}
      onTouchCancel={() => {
        swipe.current = null;
      }}
      onTouchEnd={(e) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start || count < 2) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.4))
          go(current + (dx < 0 ? 1 : -1));
      }}
    >
      {slides.map((item, i) => (
        <img
          key={item.id}
          className={i === current ? "campaignActive" : ""}
          style={{ objectPosition: item.position + " center" }}
          fetchPriority={i === 0 ? "high" : "low"}
          src={item.image}
          title={item.product.name}
          alt={item.alt}
          aria-hidden={i !== current}
          onTransitionEnd={(e) => {
            if (i !== current)
              e.currentTarget.style.removeProperty("transform");
          }}
          draggable={false}
        />
      ))}
      <div className="wrap campaignBody">
        <div
          className="campaignCopy"
          key={slide.id}
          aria-live={automatic ? "off" : "polite"}
        >
          <div className="eyebrow">
            <i className="stripes" />
            {slide.label}
          </div>
          <h1>
            {words.length > 1 && (
              <>
                {words.slice(0, -1).join(" ")}
                <br />
              </>
            )}
            {words.at(-1)}
            <em>.</em>
          </h1>
        </div>
        <div
          className="row raceActions"
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setInteracting(true);
          }}
          onPointerLeave={() => setInteracting(false)}
          onFocus={() => setAutomatic(false)}
        >
          <a className="btn" href={slide.href}>
            {slide.shop} <ArrowRight size={19} />
          </a>
          <a href={link(slide.product)} className="raceLink">
            Shop this jacket <ArrowUpRight size={17} />
          </a>
        </div>
      </div>
      {count > 1 && (
        <div className="wrap campaignControls">
          <div className="campaignProgress">
            <button
              type="button"
              aria-label={automatic ? "Pause slideshow" : "Play slideshow"}
              onClick={() => setAutomatic(!automatic)}
            >
              {automatic ? (
                <Pause size={15} fill="currentColor" />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
            </button>
            {slides.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className="campaignSegment"
                aria-label={"Show " + item.title}
                aria-current={i === current ? "true" : undefined}
                onClick={() => go(i)}
              >
                {i === current && <span ref={timer} />}
              </button>
            ))}
            <span className="campaignNumber" aria-hidden="true">
              0{current + 1} <span>/ 0{count}</span>
            </span>
          </div>
          <div className="campaignSteps">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => go(current - 1)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => go(current + 1)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function OfferBanner() {
  const { s, update, busy } = useShop();
  const { promo, cart } = s;
  if (
    !promo?.enabled ||
    promo.percent <= 0 ||
    (cart.code && cart.code !== promo.code)
  )
    return null;
  const applied = cart.code === promo.code;
  return (
    <aside className="raceOffer" aria-label="Store offer">
      <div className="wrap">
        <strong>{promo.percent}% off</strong>
        <span>
          Full-price items with code <b>{promo.code}</b>
        </span>
        <button
          type="button"
          onClick={() => update({ action: "coupon", code: promo.code })}
          disabled={busy || applied}
          aria-live="polite"
        >
          {applied ? (
            <>
              Code applied <Check size={15} />
            </>
          ) : (
            <>
              Apply code <ArrowRight size={15} />
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

const promos = [
  { id: "RCJ-D-S003", theme: "navy" },
  { id: "RCJ-D-S036", theme: "rosso" },
];

export function JacketPromos({ jackets }: { jackets: Product[] }) {
  const { c } = useShop();
  const themes = new Map(c.themes.map((t) => [t.key, t]));
  const features = promos.flatMap(({ id, theme }) => {
    const product = jackets.find((p) => p.id === id);
    if (!product) return [];
    const team = themes.get(product.theme);
    const shot = product.media[product.colors[0]]?.find(
      (x) => x.view === "On body",
    );
    if (!team || !shot) return [];
    const count = jackets.filter(
      (p) => themes.get(p.theme)?.make === team.make,
    ).length;
    return [{ theme, shot, team, count }];
  });
  if (!features.length) return null;
  return (
    <section
      className="section teamCampaigns"
      aria-label="Featured jacket collections"
    >
      {features.map(({ theme, shot, team, count }) => (
        <a
          className={"teamCampaign " + theme}
          key={theme}
          href={shopPath(c, makePath(team))}
        >
          <img
            src={shot.src}
            loading="lazy"
            alt={shot.alt}
            title={shot.title}
          />
          <div>
            <span className="eyebrow">
              <i className="stripes" />
              {count} {count === 1 ? "style" : "styles"}
            </span>
            <h2>{team.make}</h2>
            <span className="teamAction">
              Shop jackets <ArrowUpRight size={17} />
            </span>
          </div>
        </a>
      ))}
    </section>
  );
}
