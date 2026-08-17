import { createFileRoute } from "@tanstack/react-router";
import { createContext, useContext, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import useEmblaCarousel from "embla-carousel-react";
import {
  X, Check, Phone, Leaf, Truck, Sparkles, Send, Plus, ArrowRight,
  Flame, Heart, Crown, Home, UtensilsCrossed, Calculator as CalcIcon, FlaskConical, Target,
  MessageCircle, Instagram, ChevronLeft, ChevronRight,
  Apple, Salad, Fish, Beef, Egg, Carrot, Dumbbell, Wheat, Star, Zap,
  type LucideIcon,
} from "lucide-react";

import lineLight from "../assets/line-light.jpg";
import lineBalance from "../assets/line-balance.jpg";
import linePower from "../assets/line-power.jpg";
import lineMom from "../assets/line-mom.jpg";
import linePro from "../assets/line-pro.jpg";
import heroDesktopAsset from "../assets/hero-desktop.png.asset.json";
import heroMobileAsset from "../assets/hero-mobile.png.asset.json";
import { getLandingData, type LandingData } from "../fn/landing";
import { SITE_URL } from "../lib/site";
import { initTelegramMode, telegramUserName, orderSource } from "../lib/telegram";
import { createOrder } from "../fn/orders";

const FITERA_LOGO = "/uploads/fitera-logo.png";

const HERO_BG_DESKTOP = heroDesktopAsset.url;
const HERO_BG_MOBILE = heroMobileAsset.url;


export const Route = createFileRoute("/")({
  head: ({ loaderData }) => {
    // Домен для canonical/OG/JSON-LD берём из настроек (если задан валидный http-URL),
    // иначе — сборочный SITE_URL. Город/почта — из настроек с фолбэком.
    const rawSite = loaderData?.settings?.siteUrl?.trim();
    const base = (rawSite && /^https?:\/\//.test(rawSite) ? rawSite : SITE_URL).replace(/\/+$/, "");
    const ogImage = base + "/og-image.jpg";
    const locality = loaderData?.settings?.address || "Ростов-на-Дону";
    const email = loaderData?.settings?.email || "";

    // JSON-LD @graph: Organization + FoodEstablishment (с меню) + FAQPage — всё из БД.
    const s = loaderData?.settings;
    const tgRaw = s?.telegram || "";
    const tgUrl = tgRaw ? (tgRaw.startsWith("http") ? tgRaw : `https://t.me/${tgRaw.replace(/^@/, "")}`) : "";
    const sameAs = [s?.instagram, s?.whatsapp, s?.maxUrl, tgUrl].filter(
      (u): u is string => typeof u === "string" && /^https?:\/\//.test(u),
    );
    const rationRows = loaderData?.rations ?? [];
    // Секции меню = рационы (название + описание + цена). Перечислять все 182 блюда
    // как MenuItem намеренно НЕ стали — это раздувало HTML ради малого профита на лендинге.
    const menuSections = rationRows.map((r) => ({
      "@type": "MenuSection",
      name: r.title,
      ...(r.description ? { description: r.description } : {}),
      offers: { "@type": "Offer", price: r.pricePerDay, priceCurrency: "RUB" },
    }));
    const graph: Record<string, unknown>[] = [
      {
        "@type": "Organization",
        "@id": base + "/#org",
        name: "FITERA",
        url: base,
        logo: base + "/uploads/fitera-logo.png",
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": ["FoodEstablishment", "LocalBusiness"],
        "@id": base + "/#business",
        name: "FITERA",
        description: "Доставка готовых рационов с расчётом КБЖУ в Ростове-на-Дону.",
        url: base,
        image: ogImage,
        parentOrganization: { "@id": base + "/#org" },
        servesCuisine: "Здоровое питание",
        priceRange: "₽₽",
        telephone: s?.phone || "+7 (996) 610-00-06",
        ...(email ? { email } : {}),
        address: { "@type": "PostalAddress", addressLocality: locality, addressCountry: "RU" },
        areaServed: locality,
        ...(menuSections.length
          ? { hasMenu: { "@type": "Menu", name: "Меню недели FITERA", hasMenuSection: menuSections } }
          : {}),
      },
    ];
    const faqRows = loaderData?.faq ?? [];
    if (faqRows.length) {
      graph.push({
        "@type": "FAQPage",
        "@id": base + "/#faq",
        mainEntity: faqRows.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      });
    }

    return {
    meta: [
      { title: "FITERA — Доставка готовых рационов КБЖУ в Ростове-на-Дону" },
      { name: "description", content: "Готовые рационы FITERA с расчётом КБЖУ: LIGHT, BALANCE, POWER, MOM, PRO. Доставка по Ростову-на-Дону ежедневно. Без готовки и подсчётов." },
      { name: "keywords", content: "доставка еды Ростов, рационы питания, КБЖУ, правильное питание, готовая еда, ПП доставка, FITERA" },
      { name: "robots", content: "index, follow" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "FITERA" },
      { property: "og:locale", content: "ru_RU" },
      { property: "og:title", content: "FITERA — Ешь для результата" },
      { property: "og:description", content: "Готовые рационы FITERA с расчётом КБЖУ. Доставка по Ростову-на-Дону ежедневно." },
      { property: "og:url", content: base + "/" },
      { property: "og:image", content: ogImage },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "FITERA — Ешь для результата" },
      { name: "twitter:description", content: "Готовые рационы с расчётом КБЖУ. Доставка по Ростову-на-Дону." },
      { name: "twitter:image", content: ogImage },
    ],
    links: [
      { rel: "canonical", href: base + "/" },
      { rel: "preload", as: "image", href: loaderData?.settings?.heroBgDesktop || HERO_BG_DESKTOP, fetchPriority: "high" } as unknown as { rel: string; href: string },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }),
      },
    ],
    };
  },
  loader: async () => await getLandingData(),
  component: Landing,
});

/* ────────── Data ────────── */

type LineId = "LIGHT" | "BALANCE" | "POWER" | "MOM" | "PRO";

type Line = {
  id: LineId;
  title: string;
  kcal: string;
  desc: string;
  priceFrom: string;
  popular?: boolean;
  accent: string;
  tint: string;
  pastel: string;
  image: string;
  Icon: LucideIcon;
  features: string[];
  dishesPerDay: string;
  dishPhotos: string[];
};

const LINE_PHOTO_SET = [lineLight, lineBalance, linePower, lineMom, linePro];
const dishPhotoSet = (start: number, count: number) =>
  Array.from({ length: count }, (_, i) => LINE_PHOTO_SET[(start + i) % LINE_PHOTO_SET.length]);
const loadedDishPhotoCache = new Set<string>();
const failedDishPhotoCache = new Set<string>();
const preloadingDishPhotoCache = new Map<string, Promise<boolean>>();

function preloadDishPhoto(src?: string) {
  if (!src || typeof window === "undefined") return Promise.resolve(false);
  if (loadedDishPhotoCache.has(src)) return Promise.resolve(true);
  if (failedDishPhotoCache.has(src)) return Promise.resolve(false);

  const cached = preloadingDishPhotoCache.get(src);
  if (cached) return cached;

  const preload = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.loading = "eager";
    img.onload = async () => {
      try {
        await img.decode?.();
      } catch {
        // The image is still usable after onload even if decode() rejects on some mobile browsers.
      }
      loadedDishPhotoCache.add(src);
      preloadingDishPhotoCache.delete(src);
      resolve(true);
    };
    img.onerror = () => {
      failedDishPhotoCache.add(src);
      preloadingDishPhotoCache.delete(src);
      resolve(false);
    };
    img.src = src;
  });

  preloadingDishPhotoCache.set(src, preload);
  return preload;
}

function preloadDishPhotos(sources: Array<string | undefined>) {
  Array.from(new Set(sources.filter(Boolean) as string[])).forEach((src) => {
    void preloadDishPhoto(src);
  });
}

type Dish = {
  name: string;
  meal: "ЗАВТРАК" | "ВТОРОЙ ЗАВТРАК" | "ПЕРЕКУС" | "ОБЕД" | "ПОЛДНИК" | "УЖИН";
  kcal: number;
  p: number; f: number; c: number;
  line: LineId;
  ingredients: string;
  description: string;
  weight: number;
  photo: string;
};

const DAYS = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
const DAYS_FULL = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];

/* ────────── Landing data model (из БД) ────────── */

const ICONS: Record<string, LucideIcon> = {
  Leaf, Sparkles, Flame, Heart, Crown,
  Apple, Salad, Fish, Beef, Egg, Carrot, Dumbbell, Wheat, Star, Zap,
};

const RATION_ASSETS: Record<string, string> = {
  "line-light.jpg": lineLight,
  "line-balance.jpg": lineBalance,
  "line-power.jpg": linePower,
  "line-mom.jpg": lineMom,
  "line-pro.jpg": linePro,
};

function formatThousands(n: number) {
  return n.toLocaleString("ru-RU").replace(/[,  ]/g, " ");
}

function pluralDishes(n: number) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "блюдо";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "блюда";
  return "блюд";
}

type Contacts = {
  phone: string;
  phoneHref: string;
  whatsapp: string;
  maxUrl: string;
  telegram: string;
  telegramUrl: string;
  instagram: string;
  email: string;
  address: string;
  companyName: string;
};

type LandingModel = {
  lines: Line[];
  weekMenu: Record<LineId, Dish[][]>;
  faq: { q: string; a: string }[];
  lineDayPrice: Record<LineId, number>;
  heroBgDesktop: string;
  heroBgMobile: string;
  contacts: Contacts;
  delivery: string;
  /** Скидки за период подписки, доли единицы (0.12 = 12%). Задаются в админке. */
  discountWeek: number;
  discountMonth: number;
};

/** % из админки → доля единицы. Защита от мусора в БД: только 0…90%. */
function toDiscountRate(percent: number | undefined | null, fallback: number): number {
  const n = Number(percent);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(90, Math.max(0, Math.round(n))) / 100;
}

function buildLandingModel(data: LandingData): LandingModel {
  const lines: Line[] = data.rations.map((r) => ({
    id: r.code as LineId,
    title: r.title,
    kcal: `${r.kcalMin}–${r.kcalMax}`,
    desc: r.description,
    priceFrom: `от ${formatThousands(r.pricePerDay)} ₽`,
    popular: r.popular || undefined,
    accent: r.accent,
    tint: r.tint,
    pastel: r.pastel,
    image:
      r.previewImage && (r.previewImage.startsWith("/") || r.previewImage.startsWith("http"))
        ? r.previewImage
        : (RATION_ASSETS[r.previewImage] ?? lineLight),
    Icon: ICONS[r.icon] ?? Leaf,
    features: r.features,
    dishesPerDay: `${r.dishesPerDay} ${pluralDishes(r.dishesPerDay)} в день`,
    dishPhotos: dishPhotoSet(r.sortOrder, Math.max(1, r.dishesPerDay)),
  }));

  const codeById = new Map(data.rations.map((r) => [r.id, r.code as LineId]));
  const weekMenu = {} as Record<LineId, Dish[][]>;
  for (const r of data.rations) {
    weekMenu[r.code as LineId] = Array.from({ length: 7 }, () => [] as Dish[]);
  }
  for (const d of data.dishes) {
    const code = codeById.get(d.rationId);
    if (!code || !weekMenu[code]) continue;
    const dayIndex = Math.min(6, Math.max(0, d.dayOfWeek));
    weekMenu[code][dayIndex].push({
      name: d.name,
      meal: d.meal,
      kcal: d.kcal,
      p: d.protein,
      f: d.fat,
      c: d.carbs,
      line: code,
      ingredients: d.ingredients,
      description: d.description,
      weight: d.weight,
      photo: d.photo,
    });
  }

  const lineDayPrice = {} as Record<LineId, number>;
  for (const r of data.rations) lineDayPrice[r.code as LineId] = r.pricePerDay;

  const s = data.settings;
  const phone = s?.phone || "+7 (996) 610-00-06";
  const tg = s?.telegram || "@fitera_rstv";
  const contacts: Contacts = {
    phone,
    phoneHref: "tel:+" + phone.replace(/\D/g, ""),
    whatsapp: s?.whatsapp || "https://wa.me/79966100006",
    maxUrl: s?.maxUrl || "https://max.ru",
    telegram: tg,
    telegramUrl: tg.startsWith("http") ? tg : `https://t.me/${tg.replace(/^@/, "")}`,
    instagram: s?.instagram || "",
    email: s?.email || "",
    address: s?.address || "г. Ростов-на-Дону",
    companyName: s?.companyName || "FITERA",
  };

  const intervalLabels = data.deliveryIntervals.map((i) => i.label).filter(Boolean);
  const delivery = intervalLabels.length ? intervalLabels.join(", ") : "17:00–21:00";

  return {
    lines,
    weekMenu,
    faq: data.faq.map((f) => ({ q: f.question, a: f.answer })),
    lineDayPrice,
    heroBgDesktop: data.settings?.heroBgDesktop ?? "",
    heroBgMobile: data.settings?.heroBgMobile ?? "",
    contacts,
    delivery,
    discountWeek: toDiscountRate(s?.discountWeek, 0.12),
    discountMonth: toDiscountRate(s?.discountMonth, 0.2),
  };
}

const LandingDataContext = createContext<LandingModel | null>(null);

function useLandingModel(): LandingModel {
  const model = useContext(LandingDataContext);
  if (!model) throw new Error("useLandingModel must be used within <LandingDataContext.Provider>");
  return model;
}

/* ────────── Helpers ────────── */

function useReveal() {
  // Появление секций теперь на чистом CSS (.reveal в styles.css) — JS/наблюдатель не нужны,
  // ре-рендеры React не сбрасывают анимацию, контент всегда виден.
}

function useFocusTrap<T extends HTMLElement>(enabled: boolean) {
  const ref = useRef<T>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const container = ref.current;
    if (!container) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const focusable = () =>
      Array.from(
        container.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => {
        if (el.getAttribute("aria-hidden") === "true") return false;
        // visibility check: offsetParent is null for display:none
        if (el.offsetParent === null && getComputedStyle(el).position !== "fixed") return false;
        return true;
      });

    const first = () => focusable()[0];
    const last = () => focusable()[focusable().length - 1];

    // Focus the first element after a short tick to allow render to settle
    const initialTimer = setTimeout(() => {
      const f = first();
      if (f) f.focus();
    }, 0);

    const handler = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = focusable();
      if (list.length === 0) return;
      const f = list[0];
      const l = list[list.length - 1];
      if (e.shiftKey && document.activeElement === f) {
        e.preventDefault();
        l.focus();
      } else if (!e.shiftKey && document.activeElement === l) {
        e.preventDefault();
        f.focus();
      }
    };

    document.addEventListener("keydown", handler, true);
    return () => {
      clearTimeout(initialTimer);
      document.removeEventListener("keydown", handler, true);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
        previousFocusRef.current.focus();
      }
    };
  }, [enabled]);

  return ref;
}


function SmartImage({
  src, alt = "", className = "", style, light = false, aspectRatio = "1 / 1", eager = false,
}: {
  src: string; alt?: string; className?: string; style?: React.CSSProperties;
  light?: boolean; aspectRatio?: string; eager?: boolean;
}) {
  const [loaded, setLoaded] = useState(eager);
  return (
    <div
      className={`${loaded ? "" : `img-skel ${light ? "light" : ""}`} ${className}`}
      style={{ position: "relative", aspectRatio, overflow: "hidden", ...style }}
    >
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={eager ? "high" : "auto"}
        onLoad={() => setLoaded(true)}
        className={`img-fade ${loaded ? "loaded" : ""}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
      />
    </div>
  );
}

function SectionHeader({
  eyebrow, title, desc, dark = false, accent = "#2E7D32", center = false, titleAccent,
}: {
  eyebrow: string; title: React.ReactNode; desc?: string;
  dark?: boolean; accent?: string; center?: boolean; titleAccent?: React.ReactNode;
}) {
  const titleColor = dark ? "#FFFFFF" : "#0E0F0E";
  const descColor = dark ? "#A0A89A" : "#6A6F68";
  return (
    <div className={`reveal ${center ? "text-center mx-auto" : ""}`} style={{ maxWidth: center ? 640 : undefined }}>
      <span style={{
        fontFamily: "Inter", fontWeight: 600, fontSize: 12,
        color: accent, letterSpacing: "0.14em", textTransform: "uppercase",
      }}>
        {eyebrow}
      </span>
      <h2 className="mt-2" style={{
        fontFamily: "Unbounded", fontWeight: 800,
        fontSize: "clamp(26px, 4.2vw, 38px)",
        lineHeight: 1.08, letterSpacing: "-0.025em", color: titleColor,
      }}>
        {title}{titleAccent ? <> <span style={{ transition: "color 240ms ease" }}>{titleAccent}</span></> : null}
      </h2>
      {desc && (
        <p className="mt-2" style={{ fontFamily: "Inter", fontSize: 14, color: descColor, lineHeight: 1.5 }}>
          {desc}
        </p>
      )}
    </div>
  );
}

/* ────────── Scroll progress bar ────────── */

function ScrollProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setPct(max > 0 ? (h.scrollTop / max) * 100 : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="fixed top-0 left-0 right-0 z-50 pointer-events-none" style={{ height: 2 }}>
      <div
        style={{
          width: `${pct}%`,
          height: "100%",
          background: "linear-gradient(90deg, #2E7D32, #D4AF37)",
          transition: "width 80ms linear",
          boxShadow: "0 0 8px rgba(212,175,55,0.6)",
        }}
      />
    </div>
  );
}

/* ────────── Logo / Navbar ────────── */

function Logo({ className = "", lazy = false }: { className?: string; lazy?: boolean }) {
  return (
    <a href="#top" aria-label="FITERA — Ешь для результата" className={`flex items-center select-none shrink-0 ${className}`}>
      <img
        src={FITERA_LOGO}
        alt="FITERA — Ешь для результата"
        width={288}
        height={96}
        className="block w-auto h-[64px] md:h-[96px]"
        decoding="async"
        loading={lazy ? "lazy" : "eager"}
      />
    </a>
  );
}



function Navbar({ onOrder }: { onOrder: () => void }) {
  const items = [
    { l: "Рационы", h: "#lines" }, { l: "Меню", h: "#menu" },
    { l: "Калории", h: "#calc" }, { l: "Подписки", h: "#subs" },
    { l: "FAQ", h: "#faq" },
  ];
  const { contacts } = useLandingModel();
  return (
    <header
      className="sticky z-40 backdrop-blur-xl"
      style={{ top: 2, background: "rgba(14,15,14,0.78)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
    >
      <div className="mx-auto px-4 flex items-center justify-between gap-3 h-20 md:h-28" style={{ maxWidth: 1200 }}>
        <Logo />
        <nav className="hidden lg:flex items-center gap-7">
          {items.map((i) => (
            <a key={i.h} href={i.h} className="text-sm text-[#A0A89A] hover:text-white transition-colors">{i.l}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={contacts.phoneHref}
            aria-label="Позвонить"
            className="press lg:hidden grid place-items-center rounded-full"
            style={{ width: 40, height: 40, background: "rgba(212,175,55,0.12)", border: "1px solid rgba(212,175,55,0.35)", color: "#D4AF37" }}
          >
            <Phone size={17} />
          </a>
          <a href={contacts.phoneHref} className="hidden lg:inline-block text-sm font-semibold" style={{ color: "#FFFFFF" }}>
            {contacts.phone}
          </a>
          <button
            onClick={onOrder}
            className="press rounded-full inline-flex items-center justify-center gap-1.5 shrink-0"
            style={{ background: "#D4AF37", color: "#0E0F0E", fontFamily: "Inter", fontWeight: 700, fontSize: 13, height: 52, padding: "0 20px", borderRadius: 50 }}
          >
            Заказать <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}

/* ────────── Hero ────────── */

function Hero({ onOrder, onCalc }: { onOrder: () => void; onCalc: () => void }) {
  const { heroBgDesktop, heroBgMobile } = useLandingModel();
  const heroDesktop = heroBgDesktop || HERO_BG_DESKTOP;
  const heroMobile = heroBgMobile || HERO_BG_MOBILE;
  return (
    <section id="top" className="relative" style={{ background: "#0E0F0E", overflow: "hidden" }}>
      <picture className="absolute inset-0 block">
        <source media="(max-width: 767px)" srcSet={heroMobile} />
        <img
          src={heroDesktop}
          alt="Готовый рацион FITERA"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          width={1920}
          height={1080}
          className="absolute inset-0 w-full h-full"
          style={{ objectFit: "cover", objectPosition: "center right" }}
        />
      </picture>

      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          "radial-gradient(ellipse at 70% 30%, rgba(14,15,14,0.35) 0%, rgba(14,15,14,0.8) 60%, rgba(14,15,14,0.98) 100%)",
      }} />
      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          "linear-gradient(180deg, rgba(14,15,14,0.5) 0%, rgba(14,15,14,0) 30%, rgba(14,15,14,0) 60%, rgba(14,15,14,1) 100%)",
      }} />


      <div className="relative mx-auto px-4 flex flex-col justify-end md:justify-center"
        style={{ maxWidth: 1200, minHeight: "min(640px, 86vh)", paddingTop: 32, paddingBottom: 44 }}>
        <div className="reveal in" style={{ maxWidth: 620, minHeight: 580 }}>


          <h1
            className="mt-5"
            style={{
              fontFamily: "Unbounded, 'Unbounded Fallback', sans-serif", fontWeight: 900,
              fontSize: "clamp(38px, 8vw, 72px)", lineHeight: 1.02, letterSpacing: "-0.035em",
              color: "#FFFFFF",
              minHeight: "calc(2 * clamp(38px, 8vw, 72px) * 1.02)",
            }}
          >
            Умное питание<br />
            <span style={{
              background: "linear-gradient(90deg, #D4AF37 0%, #F5E08F 100%)",
              WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent",
            }}>под твою цель.</span>
          </h1>

          <p className="mt-5" style={{ color: "#C8CCC4", fontFamily: "Inter", fontSize: 16, lineHeight: 1.55, maxWidth: 480 }}>
            5 линеек готовых рационов с точным расчётом КБЖУ. Свежее, без готовки, доставка к двери.
          </p>

          <div className="mt-7 flex flex-col sm:flex-row gap-3 sm:items-center">
            <button onClick={onOrder} className="press rounded-full inline-flex items-center justify-center gap-2"
              style={{
                background: "#D4AF37", color: "#0E0F0E",
                height: 52, padding: "0 26px", borderRadius: 50,
                fontFamily: "Inter", fontWeight: 700, fontSize: 15,
                boxShadow: "0 12px 32px -8px rgba(212,175,55,0.5)",
              }}>
              Выбрать рацион <ArrowRight size={18} />
            </button>
            <button onClick={onCalc} className="press rounded-full inline-flex items-center justify-center gap-2"
              style={{
                background: "rgba(255,255,255,0.04)", border: "1.5px solid rgba(46,125,50,0.7)",
                color: "#FFFFFF", height: 52, padding: "0 22px", borderRadius: 50,
                fontFamily: "Inter", fontWeight: 600, fontSize: 15, backdropFilter: "blur(8px)",
              }}>
              <CalcIcon size={16} /> Рассчитать калории
            </button>
          </div>

          <div className="mt-7 flex flex-wrap gap-2" style={{ minHeight: 168 }}>
            {[
              { Icon: FlaskConical, text: "Научный подход" },
              { Icon: Target, text: "Индивидуальный рацион" },
              { Icon: Sparkles, text: "Премиальные ингредиенты" },
              { Icon: Truck, text: "Доставка каждый день" },
            ].map((item) => (
              <span key={item.text} className="inline-flex items-center gap-2 rounded-full"
                style={{
                  background: "rgba(14,15,14,0.55)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  backdropFilter: "blur(8px)",
                  padding: "8px 14px",
                  fontFamily: "Inter",
                  fontSize: 12,
                  color: "#E0E2DD",
                  whiteSpace: "nowrap",
                }}>
                <item.Icon size={14} color="#D4AF37" />
                {item.text}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────── Lines — always-open pastel cards with photo slider ────────── */





function LinesSection({ selected, onChoose }: {
  selected: LineId;
  openId?: LineId | null;
  onOpen?: (id: LineId) => void;
  onChoose: (id: LineId) => void;
}) {
  const { lines } = useLandingModel();
  return (
    <section id="lines" style={{ background: "#F7F7F5", padding: "48px 16px 40px" }}>
      <div className="mx-auto" style={{ maxWidth: 1200 }}>
        <SectionHeader
          eyebrow="Наши рационы"
          title="Выбери линейку"
          desc="Под каждую цель — свой рацион с точным КБЖУ. Меню недели ниже подстроится автоматически."
          accent="#2E7D32"
          center
        />

        <div className="reveal mt-8 mx-auto flex flex-col" style={{ maxWidth: 1040, gap: 18 }}>
          {lines.map((line) => {
            const isSelected = selected === line.id;
            const cells = [
              { icon: <Flame size={15} />, text: `${line.kcal} ккал`, strong: true },
              { icon: <UtensilsCrossed size={15} />, text: line.dishesPerDay, strong: false },
              ...line.features.map((f) => ({ icon: <Check size={13} strokeWidth={3} />, text: f, strong: false })),
            ];
            return (
              <article
                key={line.id}
                className="overflow-hidden tile-trans flex flex-col md:flex-row"
                style={{
                  background: line.pastel,
                  border: `1.5px solid ${isSelected ? line.accent : "rgba(14,15,14,0.06)"}`,
                  borderRadius: 24,
                  boxShadow: isSelected
                    ? `0 18px 40px -18px ${line.accent}80`
                    : "0 4px 14px rgba(0,0,0,0.05)",
                }}
              >
                <div
                  className="md:w-[40%] md:shrink-0 relative overflow-hidden aspect-[16/10] md:aspect-auto"
                  style={{ background: line.pastel, minHeight: 210 }}
                >
                  <img
                    src={line.image}
                    alt={`Рацион ${line.id}`}
                    loading="lazy"
                    decoding="async"
                    width={1280}
                    height={900}
                    className="absolute inset-0 w-full h-full"
                    style={{ objectFit: "cover", display: "block" }}
                  />
                </div>

                <div className="flex-1 flex flex-col" style={{ padding: "22px 26px 22px" }}>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="grid place-items-center rounded-full shrink-0"
                      style={{ width: 50, height: 50, background: line.accent, color: "#FFFFFF" }}>
                      <line.Icon size={24} />
                    </div>
                    <span style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 30, letterSpacing: "-0.03em", color: "#0E0F0E", lineHeight: 1 }}>
                      {line.id}
                    </span>
                    <span style={{ fontFamily: "Inter", fontSize: 15, color: "#7A8076" }}>
                      {line.title.toLowerCase()}
                    </span>
                    {line.popular && (
                      <span
                        style={{
                          background: "#0E0F0E", color: "#D4AF37",
                          borderRadius: 50, padding: "4px 10px",
                          fontFamily: "Inter", fontWeight: 700, fontSize: 10, letterSpacing: "0.08em",
                        }}
                      >ХИТ</span>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2" style={{ rowGap: 11, columnGap: 22 }}>
                    {cells.map((c, i) => (
                      <div key={i} className="flex items-center gap-2.5">
                        <span className="grid place-items-center rounded-full shrink-0"
                          style={{ width: 26, height: 26, background: "#FFFFFF", color: line.accent, boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
                          {c.icon}
                        </span>
                        <span style={{ fontFamily: "Inter", fontSize: 14, fontWeight: c.strong ? 700 : 500, color: c.strong ? "#0E0F0E" : "#3A3F38" }}>
                          {c.text}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="mt-4" style={{ fontFamily: "Inter", fontSize: 14, color: "#5A5F58", lineHeight: 1.5 }}>
                    {line.desc}
                  </p>

                  <div className="mt-5 flex items-center justify-between flex-wrap" style={{ gap: 12 }}>
                    <div className="tabular">
                      <span style={{ fontFamily: "Unbounded", fontWeight: 700, fontSize: 18, color: "#0E0F0E" }}>
                        {line.priceFrom}
                      </span>
                      <span style={{ fontFamily: "Inter", fontSize: 12, color: "#5A5F58", marginLeft: 4 }}>/ день</span>
                    </div>
                    <button
                      onClick={() => onChoose(line.id)}
                      data-ration-select={line.id}
                      className="press inline-flex items-center justify-center gap-2"
                      style={{
                        background: "#0E0F0E", color: "#FFFFFF",
                        height: 50, padding: "0 22px", borderRadius: 50,
                        fontFamily: "Inter", fontWeight: 600, fontSize: 14,
                      }}
                    >
                      Выбрать рацион <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}


/* ────────── Menu (swipeable slider, day pills) ────────── */

function DishPhotoPlaceholder({ line }: { line: Line }) {
  return (
    <div
      className="slider-photo-fallback"
      role="img"
      aria-label={`Фото блюда ${line.id} скоро появится`}
      style={{ "--line-accent": line.accent } as React.CSSProperties}
    >
      <UtensilsCrossed size={30} strokeWidth={1.8} />
      <span>Фото блюда скоро появится</span>
    </div>
  );
}

function SliderDishPhoto({ src, alt, line }: { src?: string; alt: string; line: Line }) {
  const hasSource = Boolean(src && src.trim());
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(() => Boolean(src && loadedDishPhotoCache.has(src)));
  const [failed, setFailed] = useState(() => Boolean(src && failedDishPhotoCache.has(src)));

  useEffect(() => {
    if (!src) {
      setFailed(false);
      setLoaded(false);
      return;
    }

    if (loadedDishPhotoCache.has(src)) {
      setFailed(false);
      setLoaded(true);
      return;
    }

    if (failedDishPhotoCache.has(src)) {
      setFailed(true);
      setLoaded(false);
      return;
    }

    let cancelled = false;
    setFailed(false);
    setLoaded(false);

    const markLoadedIfReady = () => {
      const img = imgRef.current;
      if (!cancelled && img?.complete && img.naturalWidth > 0) {
        loadedDishPhotoCache.add(src);
        setLoaded(true);
      }
    };

    // Ниже первого экрана: не форсим загрузку через new Image() — полагаемся на нативный
    // loading="lazy" + onLoad/onError у <img>. rAF ловит уже закэшированные браузером фото.
    const frame = requestAnimationFrame(markLoadedIfReady);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [src]);

  if (!hasSource || failed) {
    return (
      <div
        className="slider-photo-shell"
        data-menu-photo
        data-photo-state="fallback"
        style={{ "--line-accent": line.accent } as React.CSSProperties}
      >
        <DishPhotoPlaceholder line={line} />
      </div>
    );
  }

  return (
    <div
      className="slider-photo-shell"
      data-menu-photo
      data-photo-state={loaded ? "loaded" : "loading"}
      style={{ "--line-accent": line.accent } as React.CSSProperties}
    >
      {!loaded && (
        <div className="slider-photo-skeleton" aria-hidden="true">
          <span className="slider-photo-spinner" />
        </div>
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        draggable={false}
        loading="lazy"
        decoding="async"
        width={800}
        height={800}
        onLoad={() => {
          loadedDishPhotoCache.add(src!);
          setLoaded(true);
        }}
        onError={() => {
          failedDishPhotoCache.add(src!);
          setFailed(true);
          setLoaded(false);
        }}
        className={`slider-photo-img ${loaded ? "is-loaded" : ""}`}
      />
    </div>
  );
}

function getDishPhoto(line: Line, index: number) {
  if (!line.dishPhotos.length) return "";
  return line.dishPhotos[index % line.dishPhotos.length] || "";
}

function getNearbyDishPhotos(line: Line, day: number, selectedIndex: number, dishesCount: number) {
  const current = Array.from({ length: dishesCount }, (_, i) => getDishPhoto(line, i));
  const previous = getDishPhoto(line, Math.max(0, selectedIndex - 1));
  const selected = getDishPhoto(line, selectedIndex);
  const next = getDishPhoto(line, Math.min(Math.max(0, dishesCount - 1), selectedIndex + 1));
  const nextDaySeed = getDishPhoto(line, day + 1);
  const prevDaySeed = getDishPhoto(line, Math.max(0, day - 1));
  return [selected, next, previous, ...current, nextDaySeed, prevDaySeed];
}

const menuArrowBtn: CSSProperties = {
  position: "absolute",
  top: "33%",
  transform: "translateY(-50%)",
  zIndex: 3,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 38,
  height: 38,
  borderRadius: 999,
  background: "rgba(255,255,255,0.92)",
  color: "#141614",
  border: "none",
  cursor: "pointer",
  boxShadow: "0 4px 14px rgba(0,0,0,0.35)",
};

function MenuDishSlider({ dishes, line, day, onOpenDish }: { dishes: Dish[]; line: Line; day: number; onOpenDish: (d: Dish) => void }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", dragFree: false });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);
  const pointerMoved = useRef(false);

  // Загруженное фото блюда (dishes.photo) приоритетнее встроенной картинки линейки.
  const photoSignature = useMemo(
    () => dishes.map((d, i) => d.photo || getDishPhoto(line, i)).join("|"),
    [dishes, line],
  );

  // На первом рендере (меню ниже экрана) НЕ форсим загрузку — работает нативный lazy.
  // Предзагружаем только при смене дня/рациона, когда пользователь уже внутри меню.
  const preloadedRef = useRef(false);
  useEffect(() => {
    if (!preloadedRef.current) {
      preloadedRef.current = true;
      return;
    }
    preloadDishPhotos(dishes.map((d, i) => d.photo || getDishPhoto(line, i)));
  }, [day, line, photoSignature, dishes]);

  const onSelect = useCallback(() => {
    if (emblaApi) setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const sync = () => {
      setScrollSnaps(emblaApi.scrollSnapList());
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };
    sync();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", sync);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", sync);
    };
  }, [emblaApi, onSelect]);

  // Меню дня сменилось — пересобрать Embla и вернуться к первому слайду.
  useEffect(() => {
    if (!emblaApi) return;
    emblaApi.reInit();
    emblaApi.scrollTo(0, true);
    setScrollSnaps(emblaApi.scrollSnapList());
    setSelectedIndex(0);
  }, [emblaApi, day, dishes.length, photoSignature]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);
  const multiple = scrollSnaps.length > 1;

  return (
    <div className="reveal mt-5" data-menu-slider data-line={line.id} data-day={day} data-expected-dishes={dishes.length}>
      <div style={{ position: "relative" }}>
        <div
          className="overflow-hidden"
          ref={emblaRef}
          onPointerDownCapture={() => { pointerMoved.current = false; }}
          onPointerMoveCapture={(e) => { if (e.buttons === 1) pointerMoved.current = true; }}
        >
          <div className="flex" style={{ gap: 14 }}>
            {dishes.map((d, i) => {
              const photo = d.photo || getDishPhoto(line, i);
              return (
                <div
                  key={`menu-dish-${i}`}
                  className="shrink-0 grow-0 basis-[80%] sm:basis-[47%] md:basis-[31.5%] xl:basis-[23.5%]"
                >
                  <article
                    data-menu-slide
                    data-slide-index={i}
                    role="button"
                    tabIndex={0}
                    onClick={() => { if (!pointerMoved.current) onOpenDish(d); }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onOpenDish(d);
                      }
                    }}
                    className="press text-left flex flex-col overflow-hidden tile-trans h-full"
                    style={{
                      background: "#161816", border: "1px solid #2A2E2A", borderRadius: 18,
                      cursor: "pointer",
                    }}
                  >
                    <SliderDishPhoto src={photo} alt={d.name} line={line} />
                    <div className="flex-1 flex flex-col" style={{ padding: 14 }}>
                      <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 10, color: line.accent, letterSpacing: "0.12em", textTransform: "uppercase" }}>
                        {d.meal}
                      </div>
                      <div
                        className="mt-1"
                        style={{
                          fontFamily: "Inter", fontWeight: 700, fontSize: 14.5, color: "#FFFFFF", lineHeight: 1.25,
                          display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
                          overflow: "hidden", wordBreak: "break-word", minHeight: 36,
                        }}
                      >
                        {d.name}
                      </div>
                      <div className="mt-2 tabular flex items-center flex-wrap" style={{ fontFamily: "Inter", fontSize: 11.5, color: "#A0A89A", gap: 8 }}>
                        <span style={{ color: "#D4AF37", fontWeight: 700 }}>{d.kcal} ккал</span>
                        <span style={{ opacity: 0.4 }}>·</span>
                        <span>Б {d.p} · Ж {d.f} · У {d.c}</span>
                      </div>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        </div>

        {multiple && (
          <>
            <button type="button" aria-label="Предыдущее блюдо" onClick={scrollPrev} className="press" style={{ ...menuArrowBtn, left: -4 }}>
              <ChevronLeft size={20} />
            </button>
            <button type="button" aria-label="Следующее блюдо" onClick={scrollNext} className="press" style={{ ...menuArrowBtn, right: -4 }}>
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>

      {multiple && (
        <div className="flex items-center justify-center mt-4" style={{ gap: 7 }}>
          {scrollSnaps.map((_, i) => {
            const active = i === selectedIndex;
            return (
              <button
                key={i}
                type="button"
                aria-label={`Показать блюдо ${i + 1}`}
                aria-current={active}
                onClick={() => emblaApi?.scrollTo(i)}
                className="press"
                style={{
                  height: 7, width: active ? 22 : 7, borderRadius: 999, border: "none", cursor: "pointer",
                  padding: 0, background: active ? "#D4AF37" : "#3A3E3A",
                  transition: "width 200ms ease, background 200ms ease",
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function MenuSection({ lineId, onOpenDish, onOrder }: { lineId: LineId; onOpenDish: (d: Dish) => void; onOrder: () => void }) {
  const [day, setDay] = useState(0);
  const { lines, weekMenu } = useLandingModel();
  const line = lines.find((l) => l.id === lineId) ?? lines[0];
  const dayMeals = (weekMenu[lineId] && weekMenu[lineId][day]) || [];
  const hasMeals = dayMeals.length > 0;

  const totalKcal = dayMeals.reduce((s, d) => s + d.kcal, 0);
  const totalP = dayMeals.reduce((s, d) => s + d.p, 0);
  const totalF = dayMeals.reduce((s, d) => s + d.f, 0);
  const totalC = dayMeals.reduce((s, d) => s + d.c, 0);

  return (
    <section id="menu" style={{ background: "#0E0F0E", padding: "48px 16px" }}>
      <div className="mx-auto" style={{ maxWidth: 1200 }}>
        <SectionHeader
          eyebrow="Меню недели"
          title="Рацион"
          titleAccent={<span style={{ color: line.accent }}>{line.id}</span>}
          desc={`${line.desc} · ${line.kcal} ккал в день`}
          dark
          accent="#D4AF37"
        />

        {/* Days — round pills */}
        <div className="reveal mt-7 flex overflow-x-auto hide-scrollbar -mx-4 px-4" style={{ gap: 12, paddingTop: 6, paddingBottom: 6, scrollSnapType: "x mandatory" }}>
          {DAYS.map((d, i) => {
            const active = i === day;
            return (
              <button
                key={d}
                data-menu-day={i}
                onClick={() => setDay(i)}
                aria-pressed={active}
                aria-label={DAYS_FULL[i]}
                className="press shrink-0 flex flex-col items-center justify-center rounded-full tile-trans"
                style={{
                  width: 56, height: 56,
                  aspectRatio: "1 / 1",
                  scrollSnapAlign: "start",
                  background: active ? "#D4AF37" : "transparent",
                  color: active ? "#0E0F0E" : "#A0A89A",
                  border: active ? "none" : "1.5px solid #2A2E2A",
                  fontFamily: "Inter",
                  boxShadow: active ? "0 0 0 4px rgba(212,175,55,0.18)" : "none",
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 600, opacity: 0.7, letterSpacing: "0.05em" }}>{d}</span>
                <span className="tabular" style={{ fontWeight: 800, fontSize: 16, lineHeight: 1 }}>{i + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="reveal mt-3" style={{ fontFamily: "Inter", fontSize: 13, color: "#7A8278" }}>
          {DAYS_FULL[day]}
        </div>

        {/* Dishes — swipeable slider or empty state */}
        {hasMeals ? (
          <MenuDishSlider
            dishes={dayMeals}
            line={line}
            day={day}
            onOpenDish={onOpenDish}
          />
        ) : (
          <div
            className="reveal mt-5 rounded-2xl text-center"
            role="status"
            aria-live="polite"
            style={{
              background: "#161816", border: "1px dashed #2A2E2A", padding: "28px 18px",
              color: "#A0A89A", fontFamily: "Inter", fontSize: 14,
            }}
          >
            <div style={{ color: "#FFFFFF", fontFamily: "Unbounded", fontWeight: 700, fontSize: 15, marginBottom: 6 }}>
              Меню на этот день готовится
            </div>
            Загляните позже — мы обновляем рацион еженедельно.
          </div>
        )}

        {/* Totals + CTA */}
        {hasMeals && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl"
            style={{ background: "#161816", border: "1px solid #2A2E2A", padding: 18 }}>
            <div className="tabular" style={{ fontFamily: "Inter", color: "#A0A89A", fontSize: 12, letterSpacing: "0.1em", textTransform: "uppercase" }}>
              Итого за день
              <div className="mt-1" style={{ color: "#FFFFFF", fontFamily: "Unbounded", fontWeight: 800, fontSize: 22, letterSpacing: "-0.02em" }}>
                {totalKcal} <span style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A", fontWeight: 500, letterSpacing: 0, textTransform: "none" }}>ккал · Б {totalP} · Ж {totalF} · У {totalC}</span>
              </div>
            </div>
            <button onClick={onOrder} className="press rounded-full inline-flex items-center gap-2"
              style={{ background: "#D4AF37", color: "#0E0F0E", height: 52, padding: "0 22px", borderRadius: 50, fontFamily: "Inter", fontWeight: 700, fontSize: 14 }}>
              Заказать {line.id} <ArrowRight size={16} />
            </button>
          </div>
        )}


      </div>
    </section>
  );
}

/* ────────── Dish Modal (bottom sheet) ────────── */

function DishModal({ dish, onClose, onOrder }: { dish: Dish; onClose: () => void; onOrder: (line: LineId) => void }) {
  const { lines } = useLandingModel();
  const line = lines.find((l) => l.id === dish.line)!;
  const modalRef = useFocusTrap<HTMLDivElement>(true);
  const mouseDownOnBackdropRef = useRef(false);

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    const body = document.body;
    const html = document.documentElement;
    const sbw = window.innerWidth - html.clientWidth;
    const prev = {
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      htmlOverflow: html.style.overflow,
    };
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    return () => {
      document.removeEventListener("keydown", h);
      body.style.overflow = prev.bodyOverflow;
      body.style.paddingRight = prev.bodyPaddingRight;
      html.style.overflow = prev.htmlOverflow;
    };
  }, [onClose]);

  const onBackdropMouseDown = (e: React.MouseEvent) => {
    mouseDownOnBackdropRef.current = e.target === e.currentTarget;
  };
  const onBackdropMouseUp = (e: React.MouseEvent) => {
    if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) onClose();
    mouseDownOnBackdropRef.current = false;
  };

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center animate-fade-in"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      onMouseDown={onBackdropMouseDown}
      onMouseUp={onBackdropMouseUp}
      onTouchEnd={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onWheel={(e) => e.preventDefault()}
      onTouchMove={(e) => e.preventDefault()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dish-modal-title"
      aria-describedby="dish-modal-desc"
      tabIndex={-1}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        onMouseUp={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-[420px] animate-slide-up flex flex-col"
        style={{
          background: "#161816",
          borderRadius: "20px 20px 0 0",
          border: "1px solid #2A2E2A",
          maxHeight: "92dvh",
        }}
      >
        <div className="mx-auto mt-2 mb-0.5 rounded-full sm:hidden shrink-0" style={{ width: 36, height: 4, background: "#2A2E2A" }} />
        <button
          onClick={onClose}
          className="absolute top-2 right-2 z-10 h-8 w-8 grid place-items-center rounded-full"
          style={{ background: "rgba(0,0,0,0.6)", color: "#FFFFFF" }}
          aria-label="Закрыть"
        >
          <X size={16} />
        </button>
        <SmartImage
          src={dish.photo || line.image}
          alt={dish.name}
          eager
          style={{ background: "#0E0F0E", borderRadius: "20px 20px 0 0", flexShrink: 0 }}
          aspectRatio="21 / 9"
        />

        <div className="p-3.5 space-y-2.5">
          <div>
            <span style={{ background: line.accent, color: "#0E0F0E", fontFamily: "Inter", fontWeight: 700, fontSize: 10, padding: "3px 9px", borderRadius: 50 }}>
              {dish.line}
            </span>
            <h3 id="dish-modal-title" className="mt-1.5" style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 16, lineHeight: 1.2, letterSpacing: "-0.02em", color: "#FFFFFF" }}>
              {dish.name}
            </h3>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              { l: "ккал", v: dish.kcal },
              { l: "Б", v: dish.p },
              { l: "Ж", v: dish.f },
              { l: "У", v: dish.c },
            ].map((m) => (
              <div key={m.l} className="rounded-lg py-1.5 text-center" style={{ background: "#1C1E1C" }}>
                <div style={{ fontSize: 9, color: "#A0A89A", textTransform: "uppercase", letterSpacing: "0.06em" }}>{m.l}</div>
                <div className="tabular" style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 14, color: "#D4AF37" }}>{m.v}</div>
              </div>
            ))}
          </div>

          {dish.weight > 0 && (
            <div style={{ fontFamily: "Inter", fontSize: 12.5, color: "#C5C9BD" }}>
              <span style={{ color: "#A0A89A", fontWeight: 600, textTransform: "uppercase", fontSize: 10, letterSpacing: "0.08em", marginRight: 6 }}>Вес порции</span>
              <span style={{ fontWeight: 700 }}>≈ {dish.weight} г</span>
            </div>
          )}

          {dish.description && (
            <p style={{ fontFamily: "Inter", fontSize: 12.5, lineHeight: 1.45, color: "#C5C9BD" }}>
              {dish.description}
            </p>
          )}

          {dish.ingredients && (
            <p id="dish-modal-desc" style={{ fontFamily: "Inter", fontSize: 12.5, lineHeight: 1.45, color: "#C5C9BD" }}>
              <span style={{ color: "#A0A89A", fontWeight: 600, textTransform: "uppercase", fontSize: 10, letterSpacing: "0.08em", marginRight: 6 }}>Состав:</span>
              {dish.ingredients}
            </p>
          )}

          <button
            onClick={() => { onOrder(dish.line); onClose(); }}
            className="press w-full rounded-full inline-flex items-center justify-center gap-2"
            style={{ height: 52, borderRadius: 50, background: "linear-gradient(180deg,#E6C04A 0%,#D4AF37 100%)", color: "#0E0F0E", fontFamily: "Inter", fontWeight: 700, fontSize: 14, boxShadow: "0 8px 24px rgba(212,175,55,0.28)" }}
          >
            Заказать {dish.line} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}


/* ────────── Order Modal ────────── */

type PaymentMethod = "Наличными" | "Перевод на карту" | "Безналичный расчёт";

function OrderModal({
  initialLine,
  initialPeriod,
  onClose,
}: {
  initialLine: LineId | null;
  initialPeriod?: string;
  onClose: () => void;
}) {
  const modalRef = useFocusTrap<HTMLDivElement>(true);
  const mouseDownOnBackdropRef = useRef(false);
  const { lines } = useLandingModel();
  // Рацион выбирается прямо в форме, если пришли из общей кнопки «Заказать»
  // (в шапке / нижней панели / доставке). Раньше в этом случае блок скрывался
  // целиком, и заявка уходила без рациона, а период молча ставился «1 неделя».
  const [lineId, setLineId] = useState<LineId | null>(initialLine);
  const line = lineId ? lines.find((l) => l.id === lineId) ?? null : null;

  const [period, setPeriod] = useState<string>(initialPeriod ?? "1 неделя");
  // В миниаппе Телеграм знает имя пользователя — подставляем сразу (можно стереть/поменять).
  const [name, setName] = useState(() => telegramUserName());
  const [phone, setPhone] = useState("+7 (");
  const [payment, setPayment] = useState<PaymentMethod>("Наличными");
  const [agree, setAgree] = useState(true);
  const [sent, setSent] = useState(false);
  const sendOrder = useServerFn(createOrder);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function maskPhone(v: string) {
    const d = v.replace(/\D/g, "").replace(/^7?/, "");
    const p = d.slice(0, 10);
    let out = "+7";
    if (p.length > 0) out += " (" + p.slice(0, 3);
    if (p.length >= 4) out += ") " + p.slice(3, 6);
    if (p.length >= 7) out += "-" + p.slice(6, 8);
    if (p.length >= 9) out += "-" + p.slice(8, 10);
    return out;
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    const body = document.body;
    const html = document.documentElement;
    const sbw = window.innerWidth - html.clientWidth;
    const prev = {
      bodyOverflow: body.style.overflow,
      bodyPaddingRight: body.style.paddingRight,
      htmlOverflow: html.style.overflow,
    };
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    if (sbw > 0) body.style.paddingRight = `${sbw}px`;
    return () => {
      document.removeEventListener("keydown", h);
      body.style.overflow = prev.bodyOverflow;
      body.style.paddingRight = prev.bodyPaddingRight;
      html.style.overflow = prev.htmlOverflow;
    };
  }, [onClose]);

  const onBackdropMouseDown = (e: React.MouseEvent) => {
    mouseDownOnBackdropRef.current = e.target === e.currentTarget;
  };
  const onBackdropMouseUp = (e: React.MouseEvent) => {
    if (mouseDownOnBackdropRef.current && e.target === e.currentTarget) onClose();
    mouseDownOnBackdropRef.current = false;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!agree || !name.trim() || phone.replace(/\D/g, "").length < 11 || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await sendOrder({
        data: {
          name,
          phone,
          rationCode: line?.id ?? lineId ?? "",
          period,
          payment,
          source: orderSource("заказ"),
        },
      });
      if (res.ok) setSent(true);
      else setError(res.error ?? "Не удалось отправить заявку");
    } catch {
      setError("Ошибка сети, попробуйте ещё раз");
    } finally {
      setSending(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: "100%", height: 52, padding: "0 18px", borderRadius: 50,
    background: "#1C1E1C", color: "#FFFFFF", border: "1px solid #2A2E2A",
    fontFamily: "Inter", fontSize: 15, fontWeight: 500, outline: "none",
  };

  const canSubmit = agree && name.trim().length > 0 && phone.replace(/\D/g, "").length >= 11;

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center animate-fade-in"
      style={{ background: "rgba(0,0,0,0.72)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}
      onMouseDown={onBackdropMouseDown}
      onMouseUp={onBackdropMouseUp}
      onTouchEnd={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      tabIndex={-1}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        onMouseUp={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onTouchEnd={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-[460px] animate-slide-up flex flex-col"
        style={{
          background: "#161816",
          borderRadius: "24px 24px 0 0",
          border: "1px solid #2A2E2A",
          maxHeight: "92dvh",
          overflowY: "auto",
        }}
      >
        <div className="mx-auto mt-2 rounded-full sm:hidden shrink-0" style={{ width: 36, height: 4, background: "#2A2E2A" }} />
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 h-9 w-9 grid place-items-center rounded-full"
          style={{ background: "rgba(0,0,0,0.6)", color: "#FFFFFF" }}
          aria-label="Закрыть"
        >
          <X size={18} />
        </button>

        <div className="p-5 sm:p-6">
          <h3 id="order-modal-title" style={{
            fontFamily: "Unbounded", fontWeight: 800, fontSize: 22,
            letterSpacing: "-0.02em", color: "#FFFFFF", paddingRight: 36,
          }}>
            Оформление заказа
          </h3>

          {/* Рацион: пришли с карточки — показываем выбранный (с возможностью сменить);
              пришли из общей кнопки «Заказать» — даём выбрать здесь. */}
          {line ? (
            <div className="mt-3" style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A" }}>
              Рацион <span style={{ color: line.accent, fontWeight: 700 }}>«{line.title}»</span>
              {lines.length > 1 && (
                <button
                  type="button"
                  onClick={() => setLineId(null)}
                  style={{
                    marginLeft: 8, background: "transparent", border: "none", padding: 0,
                    color: "#D4AF37", fontFamily: "Inter", fontSize: 12, fontWeight: 600,
                    textDecoration: "underline", cursor: "pointer",
                  }}
                >
                  изменить
                </button>
              )}
            </div>
          ) : (
            <div className="mt-3">
              <div style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A" }}>Выберите рацион</div>
              <div className="mt-2 flex flex-wrap" style={{ gap: 8 }}>
                {lines.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLineId(l.id)}
                    className="press"
                    style={{
                      height: 36, padding: "0 14px", borderRadius: 50,
                      background: "rgba(255,255,255,0.06)", color: "#FFFFFF",
                      border: "1px solid #2A2E2A",
                      fontFamily: "Inter", fontSize: 13, fontWeight: 600,
                    }}
                  >
                    {l.id}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Период показываем всегда — раньше он был скрыт вместе с рационом,
              из-за чего в заявку молча уходило значение по умолчанию. */}
          <div className="mt-3" style={{ fontFamily: "Inter", fontSize: 13, color: "#A0A89A" }}>
            Период
          </div>
          <div className="mt-2 flex flex-wrap" style={{ gap: 8 }}>
            {["1 день", "1 неделя", "1 месяц"].map((p) => {
              const on = period === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className="press"
                  style={{
                    height: 36, padding: "0 14px", borderRadius: 50,
                    background: on ? "#D4AF37" : "rgba(255,255,255,0.06)",
                    color: on ? "#0E0F0E" : "#FFFFFF",
                    border: `1px solid ${on ? "#D4AF37" : "#2A2E2A"}`,
                    fontFamily: "Inter", fontSize: 13, fontWeight: 600,
                  }}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {sent ? (
            <div className="mt-5 text-center" style={{
              background: "rgba(212,175,55,0.10)", border: "1px solid rgba(212,175,55,0.3)",
              borderRadius: 18, padding: 22, color: "#FFFFFF", fontFamily: "Inter",
            }}>
              <div style={{ fontFamily: "Unbounded", fontSize: 18, fontWeight: 700, color: "#D4AF37" }}>Заявка принята</div>
              <div className="mt-1.5" style={{ fontSize: 13, color: "#A0A89A" }}>Свяжемся в течение 30 минут</div>
              <button onClick={onClose} className="press mt-4" style={{
                height: 44, padding: "0 22px", borderRadius: 50, background: "#1C1E1C",
                color: "#FFFFFF", fontFamily: "Inter", fontWeight: 600, fontSize: 13,
                border: "1px solid #2A2E2A",
              }}>Закрыть</button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-5" style={{ display: "grid", gap: 12 }}>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ваше имя"
                style={inputStyle}
              />
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(maskPhone(e.target.value))}
                placeholder="+7 (___) ___-__-__"
                style={inputStyle}
              />
              <div style={{ position: "relative" }}>
                <select
                  value={payment}
                  onChange={(e) => setPayment(e.target.value as PaymentMethod)}
                  style={{
                    ...inputStyle,
                    appearance: "none",
                    WebkitAppearance: "none",
                    paddingRight: 40,
                    cursor: "pointer",
                  }}
                  aria-label="Способ оплаты"
                >
                  <option value="Наличными">Наличными</option>
                  <option value="Перевод на карту">Перевод на карту</option>
                  <option value="Безналичный расчёт">Безналичный расчёт</option>
                </select>
                <span style={{
                  position: "absolute", right: 18, top: "50%", transform: "translateY(-50%)",
                  color: "#A0A89A", pointerEvents: "none", fontSize: 12,
                }}>▾</span>
              </div>

              <label className="flex items-start" style={{
                gap: 10, color: "#A0A89A", fontFamily: "Inter", fontSize: 12.5, lineHeight: 1.55,
                marginTop: 2,
              }}>
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  style={{ marginTop: 3, accentColor: "#D4AF37", width: 16, height: 16, flexShrink: 0 }}
                />
                <span>
                  Я согласен с{" "}
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: "#D4AF37", textDecoration: "underline" }}>политикой конфиденциальности</a>{" "}
                  и даю{" "}
                  <a href="/consent" target="_blank" rel="noopener noreferrer" style={{ color: "#D4AF37", textDecoration: "underline" }}>согласие на обработку персональных данных</a>
                </span>
              </label>

              {error && (
                <div style={{ color: "#FF6B6B", fontFamily: "Inter", fontSize: 13, textAlign: "center" }}>{error}</div>
              )}
              <button
                type="submit"
                disabled={!canSubmit || sending}
                className="press w-full inline-flex items-center justify-center gap-2"
                style={{
                  height: 52, borderRadius: 50,
                  background: canSubmit && !sending ? "linear-gradient(180deg,#E6C04A 0%,#D4AF37 100%)" : "rgba(212,175,55,0.4)",
                  color: "#0E0F0E", fontFamily: "Inter", fontWeight: 700, fontSize: 15,
                  letterSpacing: "-0.01em", cursor: canSubmit && !sending ? "pointer" : "not-allowed",
                  boxShadow: canSubmit && !sending ? "0 8px 24px rgba(212,175,55,0.28)" : "none",
                }}
              >
                {sending ? "Отправка…" : "Заказать"} <ArrowRight size={16} />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}


/* ────────── Calculator ────────── */


function Calculator({ onOrder }: { onOrder: (line: LineId) => void }) {
  const [sex, setSex] = useState<"M" | "F">("M");
  const [age, setAge] = useState(30);
  const [height, setHeight] = useState(178);
  const [weight, setWeight] = useState(78);
  const [act, setAct] = useState(1.375);
  const [goal, setGoal] = useState<"loss" | "keep" | "gain">("keep");
  const [result, setResult] = useState<{ kcal: number; line: LineId } | null>(null);
  const { lines } = useLandingModel();

  function compute() {
    const a = Math.max(14, Math.min(100, age || 0));
    const h = Math.max(120, Math.min(230, height || 0));
    const w = Math.max(30, Math.min(250, weight || 0));
    const bmr = sex === "M"
      ? 10 * w + 6.25 * h - 5 * a + 5
      : 10 * w + 6.25 * h - 5 * a - 161;
    let kcal = Math.round(bmr * act);
    if (goal === "loss") kcal -= 400;
    if (goal === "gain") kcal += 400;
    let line: LineId = "PRO";
    if (kcal <= 1450) line = "LIGHT";
    else if (kcal <= 1850) line = "BALANCE";
    else if (kcal <= 2300) line = "POWER";
    setResult({ kcal, line });
  }

  const inputStyle: React.CSSProperties = {
    background: "#F5F5F5", border: "1px solid transparent", borderRadius: 14,
    padding: "14px 16px", fontFamily: "Inter", fontWeight: 500, fontSize: 16,
    color: "#0E0F0E", height: 56, width: "100%", outline: "none",
  };
  const lbl: React.CSSProperties = {
    fontFamily: "Inter", fontWeight: 600, fontSize: 12, color: "#555",
    textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8, display: "block",
  };

  return (
    <section id="calc" style={{ background: "#F7F7F5", padding: "48px 16px" }}>
      <div className="mx-auto" style={{ maxWidth: 1200 }}>
        <SectionHeader
          eyebrow="Калькулятор КБЖУ"
          title="Рассчитай свою норму калорий"
          desc="Подберём подходящий рацион автоматически."
          accent="#2E7D32"
          center
        />

        <div className="mt-8 mx-auto grid md:grid-cols-[1fr_1fr] gap-5 items-start" style={{ maxWidth: 980 }}>
          {/* Form column */}
          <div className="reveal space-y-5 rounded-3xl" style={{ background: "#FFFFFF", padding: 24, boxShadow: "0 24px 60px -30px rgba(0,0,0,0.18)" }}>
            <div>
              <label style={lbl}>Пол</label>
              <div className="flex" style={{ gap: 8 }}>
                {(["M", "F"] as const).map((s) => {
                  const active = sex === s;
                  return (
                    <button key={s} onClick={() => setSex(s)} type="button" className="press inline-flex items-center justify-center"
                      style={{
                        flex: 1, minWidth: 0, height: 52, borderRadius: 14,
                        background: active ? "#0E0F0E" : "#F5F5F5",
                        color: active ? "#FFFFFF" : "#555",
                        fontFamily: "Inter", fontWeight: 600,
                        fontSize: "clamp(13px, 3.6vw, 15px)",
                        whiteSpace: "nowrap", textAlign: "center",
                        transition: "all 180ms ease",
                      }}>{s === "M" ? "Мужчина" : "Женщина"}</button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { l: "Возраст", v: age, set: setAge, min: 18, max: 80 },
                { l: "Рост, см", v: height, set: setHeight, min: 120, max: 220 },
                { l: "Вес, кг", v: weight, set: setWeight, min: 35, max: 200 },
              ].map((f) => (
                <div key={f.l}>
                  <label style={lbl}>{f.l}</label>
                  <input type="number" inputMode="numeric" min={f.min} max={f.max} value={f.v}
                    onChange={(e) => f.set(parseInt(e.target.value) || 0)}
                    className="tabular"
                    style={{ ...inputStyle, fontWeight: 700 }} />
                </div>
              ))}
            </div>

            <div>
              <label style={lbl}>Активность</label>
              <select value={act} onChange={(e) => setAct(parseFloat(e.target.value))} style={inputStyle}>
                <option value={1.2}>Сидячий образ жизни</option>
                <option value={1.375}>Лёгкая активность (1–3 раза)</option>
                <option value={1.55}>Умеренная (3–5 раз)</option>
                <option value={1.725}>Высокая (6–7 раз)</option>
              </select>
            </div>

            <div>
              <label style={lbl}>Цель</label>
              <div className="flex" style={{ gap: 8 }}>
                {([
                  ["loss", "Снижение"], ["keep", "Норма"], ["gain", "Набор"],
                ] as const).map(([k, l]) => {
                  const active = goal === k;
                  return (
                    <button key={k} onClick={() => setGoal(k)} type="button" className="press inline-flex items-center justify-center"
                      style={{
                        flex: 1, minWidth: 0, height: 52, borderRadius: 14,
                        background: active ? "#0E0F0E" : "#F5F5F5",
                        color: active ? "#FFFFFF" : "#555",
                        fontFamily: "Inter", fontWeight: 600,
                        fontSize: "clamp(12px, 3.4vw, 14px)",
                        whiteSpace: "nowrap", textAlign: "center",
                      }}>{l}</button>
                  );
                })}
              </div>
            </div>

            <button onClick={compute} className="press"
              style={{
                width: "100%", height: 52, borderRadius: 50,
                background: "linear-gradient(135deg, #D4AF37 0%, #E9C75A 100%)",
                color: "#0E0F0E",
                fontFamily: "Unbounded", fontWeight: 800, fontSize: 16, letterSpacing: "-0.01em",
                boxShadow: "0 14px 30px -10px rgba(212,175,55,0.55)",
              }}>
              Рассчитать норму
            </button>
          </div>

          {/* Result column */}
          <div className="reveal rounded-3xl flex flex-col md:sticky md:top-20" style={{
            background: result
              ? "linear-gradient(160deg, #0E0F0E 0%, #1B2E1B 100%)"
              : "#FFFFFF",
            padding: 24, minHeight: result ? 360 : 280,
            border: result ? "none" : "1.5px dashed #E0E0DC",
            boxShadow: result ? "0 24px 60px -30px rgba(46,125,50,0.4)" : "0 12px 30px -20px rgba(0,0,0,0.1)",
            transition: "background 320ms ease",
          }}>
            {result ? (
              <div className="animate-fade-in flex-1 flex flex-col">
                <div style={{ fontFamily: "Inter", fontSize: 12, color: "#A0A89A", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                  Ваша норма
                </div>
                <div className="tabular mt-2" style={{ fontFamily: "Unbounded", fontWeight: 900, fontSize: 56, color: "#D4AF37", lineHeight: 1, letterSpacing: "-0.03em" }}>
                  {result.kcal}
                </div>
                <div className="mt-1" style={{ fontFamily: "Inter", fontSize: 14, color: "#A0A89A" }}>
                  ккал в день
                </div>

                <div className="mt-6 rounded-2xl" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", padding: 16 }}>
                  <div style={{ fontFamily: "Inter", fontSize: 11, color: "#A0A89A", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                    Рекомендуем
                  </div>
                  <div className="mt-1" style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 22, color: "#FFFFFF", letterSpacing: "-0.02em" }}>
                    Рацион {result.line}
                  </div>
                  <div className="mt-1" style={{ fontFamily: "Inter", fontSize: 13, color: "#9AA197" }}>
                    {lines.find(l => l.id === result.line)?.desc}
                  </div>
                </div>

                <button onClick={() => onOrder(result.line)} className="press mt-auto"
                  style={{
                    width: "100%", height: 52, borderRadius: 50, marginTop: 24,
                    background: "#D4AF37", color: "#0E0F0E",
                    fontFamily: "Inter", fontWeight: 700, fontSize: 15,
                  }}>
                  Выбрать рацион {result.line}
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center">
                <div className="grid place-items-center rounded-full mb-4" style={{ width: 72, height: 72, background: "#F0F4EE" }}>
                  <CalcIcon size={32} color="#2E7D32" />
                </div>
                <div style={{ fontFamily: "Unbounded", fontWeight: 700, fontSize: 18, color: "#0E0F0E", letterSpacing: "-0.02em" }}>
                  Здесь появится подходящий вам рацион
                </div>
                <div className="mt-2" style={{ fontFamily: "Inter", fontSize: 13.5, color: "#777", maxWidth: 280, lineHeight: 1.5 }}>
                  после использования калькулятора.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────── Subscriptions ────────── */

function formatRub(n: number) {
  return n.toLocaleString("ru-RU").replace(/,/g, " ") + " ₽";
}

function Subscription({
  selectedLine,
  onSelect,
}: {
  selectedLine: LineId;
  onSelect: (line: LineId, period: string) => void;
}) {
  const [period, setPeriod] = useState<"1 день" | "1 неделя" | "1 месяц">("1 день");

  const { lines, lineDayPrice, contacts, delivery, discountWeek, discountMonth } = useLandingModel();

  // Скидки за неделю/месяц задаёт админ (Настройки → Скидки за период).
  // Бейдж «HOT!» показываем только когда скидка реально есть.
  const periods: { id: "1 день" | "1 неделя" | "1 месяц"; label: string; suffix: string; mult: number; discount: number; hot?: boolean }[] = [
    { id: "1 день",   label: "1 день", suffix: "× 1 день",  mult: 1,  discount: 0 },
    { id: "1 неделя", label: "Неделя", suffix: "× 7 дней",  mult: 7,  discount: discountWeek,  hot: discountWeek > 0 },
    { id: "1 месяц",  label: "Месяц",  suffix: "× 30 дней", mult: 30, discount: discountMonth, hot: discountMonth > 0 },
  ];
  const line = lines.find((l) => l.id === selectedLine) ?? lines[0];
  const cur = periods.find((p) => p.id === period)!;
  const dayPrice = lineDayPrice[selectedLine] ?? 0;
  const total = Math.round((dayPrice * cur.mult * (1 - cur.discount)) / 10) * 10;
  const oldTotal = cur.discount > 0 ? dayPrice * cur.mult : null;

  const features = [
    "Блюда не повторяются в течение недели",
    "Возможно внесение новых блюд от шеф-повара",
    "На внешний вид блюдо может отличаться от фото, представленных на сайте",
  ];

  const dashed = "repeating-linear-gradient(to right, #C9A84C 0 8px, transparent 8px 16px)";

  return (
    <section id="subs" style={{ background: "#0E0F0E", padding: "48px 16px" }}>
      <div className="mx-auto" style={{ maxWidth: 560 }}>
        <SectionHeader
          eyebrow="Подписки"
          title="Выбери формат"
          desc="Чем длиннее период — тем выгоднее цена за день"
          dark
          accent="#D4AF37"
          center
        />

        {/* Period switcher */}
        <div className="mt-8 grid grid-cols-3" style={{ gap: 10 }}>
          {periods.map((p) => {
            const active = p.id === period;
            return (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className="press relative flex flex-col items-center justify-center"
                style={{
                  height: 52, borderRadius: 50,
                  background: "transparent",
                  border: active ? "1.5px solid #2E7D32" : "1px solid #2A2E2A",
                  color: active ? "#FFFFFF" : "#A0A89A",
                  fontFamily: "Inter", fontWeight: 600, fontSize: 14,
                  transition: "all .25s ease",
                }}
              >
                {p.hot && (
                  <span className="absolute" style={{
                    top: -10, left: "50%", transform: "translateX(-50%)",
                    display: "inline-flex", alignItems: "center", gap: 3,
                    background: "#0E0F0E", padding: "0 6px",
                    fontFamily: "Inter", fontWeight: 800, fontSize: 9,
                    letterSpacing: "0.08em", color: "#EF4444",
                  }}>
                    <Flame size={10} color="#EF4444" /> HOT!
                  </span>
                )}
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Single dynamic card */}
        <div
          key={`${selectedLine}-${period}`}
          className="reveal mt-5"
          style={{
            background: "#141614",
            border: "1.5px solid #C9A84C",
            borderRadius: 28,
            padding: 24,
            boxShadow: "0 30px 60px -30px rgba(201,168,76,0.25)",
            animation: "fadeInUp .35s ease both",
          }}
        >
          <div style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 28, letterSpacing: "-0.02em", color: "#FFFFFF", textTransform: "uppercase" }}>
            {line.title}
          </div>
          <div className="mt-2 flex items-center flex-wrap" style={{ gap: 10 }}>
            <span style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 15, color: "#C5C9BD" }}>
              {line.kcal} ккал
            </span>
            <span style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 15, color: "#7CB342" }}>
              {cur.suffix}
            </span>
          </div>

          <div style={{ height: 1, background: dashed, marginBlock: 20 }} />

          <ul className="space-y-3">
            {features.map((f) => (
              <li key={f} className="flex items-start" style={{ gap: 12 }}>
                <span className="grid place-items-center shrink-0" style={{
                  width: 22, height: 22, borderRadius: "50%",
                  border: "1.5px solid #2E7D32", color: "#7CB342",
                  marginTop: 1,
                }}>
                  <Check size={13} strokeWidth={3} />
                </span>
                <span style={{ fontFamily: "Inter", fontSize: 14.5, color: "#D4D7CC", lineHeight: 1.5 }}>{f}</span>
              </li>
            ))}
          </ul>

          <div style={{ height: 1, background: dashed, marginBlock: 22 }} />

          <div className="text-center">
            <div className="tabular" style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 44, letterSpacing: "-0.03em", color: "#D4AF37", lineHeight: 1 }}>
              {formatRub(total)}
            </div>
            {oldTotal && (
              <div className="tabular mt-1.5" style={{ fontFamily: "Inter", fontSize: 14, color: "#777", textDecoration: "line-through" }}>
                {formatRub(oldTotal)}
              </div>
            )}
          </div>

          <button onClick={() => onSelect(selectedLine, period)} className="press mt-5 w-full"
            style={{
              height: 52, borderRadius: 50, background: "#D4AF37", color: "#0E0F0E", border: "none",
              fontFamily: "Inter", fontWeight: 700, fontSize: 15,
            }}>
            Заказать
          </button>

          <a href={contacts.maxUrl} target="_blank" rel="noopener noreferrer"
            className="press mt-3 w-full inline-flex items-center justify-center"
            style={{
              gap: 10, height: 52, borderRadius: 50, background: "transparent",
              border: "1.5px solid #2E7D32", color: "#FFFFFF",
              fontFamily: "Inter", fontWeight: 600, fontSize: 14,
            }}>
            <span className="grid place-items-center" style={{ width: 22, height: 22, borderRadius: "50%", border: "1.5px solid #2E7D32", color: "#7CB342" }}>
              <MessageCircle size={12} />
            </span>
            Написать в MAX
          </a>

          <a href={contacts.whatsapp} target="_blank" rel="noopener noreferrer"
            className="press mt-3 w-full inline-flex items-center justify-center"
            style={{
              gap: 10, height: 52, borderRadius: 50, background: "transparent",
              border: "1.5px solid #2E7D32", color: "#FFFFFF",
              fontFamily: "Inter", fontWeight: 600, fontSize: 14,
            }}>
            <span className="grid place-items-center" style={{ width: 22, height: 22, borderRadius: "50%", border: "1.5px solid #2E7D32", color: "#7CB342" }}>
              <Phone size={12} />
            </span>
            Написать в WhatsApp
          </a>

          <div className="mt-6 flex items-center" style={{ gap: 12 }}>
            <Truck size={36} color="#7CB342" strokeWidth={1.5} />
            <div>
              <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 14, color: "#FFFFFF" }}>Бесплатная доставка</div>
              <div style={{ fontFamily: "Inter", fontSize: 13, color: "#7A8278" }}>{delivery}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────── Delivery ────────── */

function Delivery({ onAsk }: { onAsk: () => void }) {
  const { delivery } = useLandingModel();
  return (
    <section id="delivery" style={{ background: "#FFFFFF", padding: "48px 16px" }}>
      <div className="mx-auto" style={{ maxWidth: 1200 }}>
        <SectionHeader
          eyebrow="Доставка"
          title="Доставка"
          desc="По Ростову бесплатно, в пригороды — по согласованию"
          accent="#2E7D32"
          center
        />

        <div className="mt-8 grid sm:grid-cols-2" style={{ gap: 12, maxWidth: 880, marginInline: "auto" }}>
          <div className="reveal" style={{ background: "#E8F5E9", borderRadius: 22, padding: 22 }}>
            <div className="grid place-items-center rounded-2xl" style={{ width: 44, height: 44, background: "#2E7D32" }}>
              <Truck size={22} color="#FFFFFF" />
            </div>
            <div className="mt-3" style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 19, letterSpacing: "-0.02em", color: "#0E0F0E" }}>
              Бесплатно по Ростову
            </div>
            <div className="mt-1" style={{ fontFamily: "Inter", fontSize: 14, color: "#555", lineHeight: 1.5 }}>
              Доставка {delivery}, курьер предварительно позвонит
            </div>
          </div>

          <div className="reveal" style={{ background: "#FFF8E1", borderRadius: 22, padding: 22 }}>
            <div className="grid place-items-center rounded-2xl" style={{ width: 44, height: 44, background: "#D4AF37" }}>
              <Phone size={22} color="#0E0F0E" />
            </div>
            <div className="mt-3" style={{ fontFamily: "Unbounded", fontWeight: 800, fontSize: 19, letterSpacing: "-0.02em", color: "#0E0F0E" }}>
              Пригороды
            </div>
            <div className="mt-1" style={{ fontFamily: "Inter", fontSize: 14, color: "#555", lineHeight: 1.5 }}>
              Батайск, Аксай, Чалтырь — уточняйте стоимость у менеджера
            </div>
            <button onClick={onAsk} className="press mt-4 inline-flex items-center gap-1.5"
              style={{
                background: "#0E0F0E", color: "#D4AF37", borderRadius: 50,
                height: 52, padding: "0 20px", fontFamily: "Inter", fontWeight: 600, fontSize: 13,
              }}>
              Уточнить <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────── FAQ ────────── */

function CantDecideSection() {
  const [phone, setPhone] = useState("+7 ");
  const [agree, setAgree] = useState(true);
  const [sent, setSent] = useState(false);
  const sendOrder = useServerFn(createOrder);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function maskPhone(v: string) {
    const d = v.replace(/\D/g, "").replace(/^7?/, "");
    const p = d.slice(0, 10);
    let out = "+7";
    if (p.length > 0) out += " " + p.slice(0, 3);
    if (p.length >= 4) out += " " + p.slice(3, 6);
    if (p.length >= 7) out += "-" + p.slice(6, 8);
    if (p.length >= 9) out += "-" + p.slice(8, 10);
    return out;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!agree || phone.replace(/\D/g, "").length < 11 || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await sendOrder({ data: { phone, source: orderSource("подбор") } });
      if (res.ok) setSent(true);
      else setError(res.error ?? "Не удалось отправить заявку");
    } catch {
      setError("Ошибка сети, попробуйте ещё раз");
    } finally {
      setSending(false);
    }
  }

  return (
    <section id="cant-decide" style={{ background: "#0E0F0E", padding: "48px 16px" }}>
      <div className="mx-auto" style={{ maxWidth: 560 }}>
        <SectionHeader
          eyebrow="Помощь с выбором"
          title="Не смогли определиться с выбором?"
          desc="Оставьте заявку — менеджер подберёт идеальный вариант для вас"
          dark
          accent="#D4AF37"
          center
        />

        {sent ? (
          <div className="reveal mt-7 text-center" style={{
            background: "rgba(212,175,55,0.10)", border: "1px solid rgba(212,175,55,0.3)",
            borderRadius: 22, padding: 28, color: "#FFFFFF", fontFamily: "Inter",
          }}>
            <div style={{ fontFamily: "Unbounded", fontSize: 20, fontWeight: 700, color: "#D4AF37" }}>Заявка принята</div>
            <div className="mt-2" style={{ fontSize: 14, color: "#A0A89A" }}>Свяжемся в течение 30 минут</div>
          </div>
        ) : (
          <form onSubmit={submit} className="reveal mt-7" style={{ display: "grid", gap: 14 }}>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(maskPhone(e.target.value))}
              placeholder="+7 999 000-00-00"
              style={{
                height: 52, padding: "0 18px", borderRadius: 50,
                background: "rgba(255,255,255,0.06)", color: "#FFFFFF",
                border: "1px solid rgba(255,255,255,0.12)",
                fontFamily: "Inter", fontSize: 15, fontWeight: 500, outline: "none",
              }}
            />
            <label className="flex items-start" style={{ gap: 10, color: "#A0A89A", fontFamily: "Inter", fontSize: 13, lineHeight: 1.55 }}>
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                style={{ marginTop: 3, accentColor: "#D4AF37", width: 16, height: 16, flexShrink: 0 }}
              />
              <span>
                Я согласен с{" "}
                <a href="/privacy" style={{ color: "#D4AF37", textDecoration: "underline" }}>политикой конфиденциальности</a>{" "}
                и даю{" "}
                <a href="/consent" style={{ color: "#D4AF37", textDecoration: "underline" }}>согласие на обработку персональных данных</a>
              </span>
            </label>
            {error && (
              <div style={{ color: "#FF6B6B", fontFamily: "Inter", fontSize: 13, textAlign: "center" }}>{error}</div>
            )}
            <button
              type="submit"
              disabled={!agree || sending}
              className="press"
              style={{
                height: 52, borderRadius: 50, background: agree && !sending ? "#D4AF37" : "rgba(212,175,55,0.4)",
                color: "#0E0F0E", fontFamily: "Inter", fontWeight: 700, fontSize: 15,
                letterSpacing: "-0.01em", cursor: agree && !sending ? "pointer" : "not-allowed",
              }}
            >
              {sending ? "Отправка…" : "Хочу получить"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function FAQSection() {
  const [open, setOpen] = useState<number | null>(0);
  const { faq } = useLandingModel();

  return (
    <section id="faq" style={{ background: "#0E0F0E", padding: "48px 16px" }}>
      <div className="mx-auto" style={{ maxWidth: 720 }}>
        <SectionHeader
          eyebrow="FAQ"
          title="Частые вопросы"
          desc="Коротко о доставке, меню и оформлении"
          dark
          accent="#D4AF37"
          center
        />

        <div className="reveal mt-7">
          {faq.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={item.q} style={{ borderBottom: "1px solid #2A2E2A" }}>
                <button onClick={() => setOpen(isOpen ? null : i)}
                  className="w-full flex items-center justify-between text-left"
                  style={{ padding: "18px 0", fontFamily: "Inter", fontWeight: 600, fontSize: 16, color: "#FFFFFF" }}>
                  <span style={{ paddingRight: 16 }}>{item.q}</span>
                  <span
                    className="grid place-items-center rounded-full shrink-0 tile-trans"
                    style={{
                      width: 28, height: 28, background: isOpen ? "#D4AF37" : "rgba(255,255,255,0.06)",
                      color: isOpen ? "#0E0F0E" : "#D4AF37",
                      transform: isOpen ? "rotate(45deg)" : "rotate(0deg)",
                    }}
                  >
                    <Plus size={16} />
                  </span>
                </button>
                <div style={{
                  maxHeight: isOpen ? 320 : 0, overflow: "hidden",
                  transition: "max-height 280ms ease",
                }}>
                  <p style={{
                    fontFamily: "Inter", fontWeight: 400, fontSize: 15,
                    color: "#A0A89A", lineHeight: 1.7,
                    paddingTop: 2, paddingBottom: 18,
                  }}>{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ────────── Footer ────────── */

function Footer() {
  const labelStyle = { fontFamily: "Unbounded", fontWeight: 700, fontSize: 13, letterSpacing: "0.08em", color: "#FFFFFF", textTransform: "uppercase" as const, marginBottom: 16 };
  const linkStyle = { fontFamily: "Inter", fontSize: 14, color: "#A0A89A", lineHeight: 1.8, display: "block" as const };
  const socialStyle = { width: 40, height: 40, background: "#1A1E1A", color: "#D4AF37", borderRadius: 999, display: "grid", placeItems: "center" } as const;
  const { contacts } = useLandingModel();

  return (
    <footer id="footer" style={{ background: "#0A0B0A", borderTop: "1px solid #1A1E1A", padding: "56px 16px 32px" }}>
      <div className="mx-auto" style={{ maxWidth: 1200 }}>
        <div className="grid gap-10" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          {/* Left */}
          <div>
            <Logo lazy />
            <p className="mt-3" style={{ fontFamily: "Inter", fontSize: 14, color: "#A0A89A", maxWidth: 280, lineHeight: 1.6 }}>
              Доставка здорового питания
            </p>
          </div>

          {/* Middle */}
          <div>
            <div style={labelStyle}>Полезная информация</div>
            <a href="/offer" style={linkStyle}>Публичная оферта</a>
            <a href="/privacy" style={linkStyle}>Политика обработки персональных данных</a>
            <a href="/consent" style={linkStyle}>Согласие на обработку персональных данных</a>
            <a href="/terms" style={linkStyle}>Пользовательское соглашение</a>
          </div>

          {/* Right */}
          <div>
            <div style={labelStyle}>Контакты</div>
            <div style={{ ...linkStyle, color: "#C5C9BD" }}>{contacts.address}</div>
            <a href={contacts.phoneHref} style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 18, color: "#D4AF37", display: "inline-block", marginTop: 6 }}>
              {contacts.phone}
            </a>
            {contacts.email && (
              <a href={`mailto:${contacts.email}`} style={{ ...linkStyle, color: "#A0A89A", marginTop: 4 }}>
                {contacts.email}
              </a>
            )}
            <div className="mt-5 flex" style={{ gap: 10 }}>
              <a href={contacts.maxUrl} aria-label="MAX" target="_blank" rel="noopener noreferrer" style={socialStyle}>
                <span style={{ fontFamily: "Inter", fontWeight: 800, fontSize: 13, color: "#D4AF37" }}>М</span>
              </a>
              <a href={contacts.telegramUrl} aria-label="Telegram" target="_blank" rel="noopener noreferrer" style={socialStyle}>
                <Send size={18} />
              </a>
              <a href={contacts.whatsapp} aria-label="WhatsApp" target="_blank" rel="noopener noreferrer" style={socialStyle}>
                <MessageCircle size={18} />
              </a>
              <a href={contacts.instagram || "#"} aria-label="Instagram" target="_blank" rel="noopener noreferrer" style={socialStyle}>
                <Instagram size={18} />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 flex flex-wrap items-center justify-between" style={{ borderTop: "1px solid #1A1E1A", gap: 12 }}>
          <div style={{ fontFamily: "Inter", fontSize: 12, color: "#555" }}>
            © {new Date().getFullYear()} {contacts.companyName}. Все права защищены
          </div>
          <div style={{ fontFamily: "Inter", fontSize: 12, color: "#555" }}>
            Разработка — <a href="https://neeklo.ru" target="_blank" rel="noopener noreferrer" style={{ color: "#A0A89A", textDecoration: "underline" }}>neeklo.ru</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ────────── Mobile Bottom Nav (4 tabs + order pill) ────────── */

function MobileBottomBar({
  activeId,
  onTab,
  onOrder,
}: {
  activeId: string;
  onTab: (id: string, hash: string) => void;
  onOrder: () => void;
}) {
  const tabs = [
    { id: "top", label: "Главная", Icon: Home, hash: "#top" },
    { id: "lines", label: "Рационы", Icon: UtensilsCrossed, hash: "#lines" },
    { id: "menu", label: "Меню", Icon: Sparkles, hash: "#menu" },
    { id: "calc", label: "Калории", Icon: CalcIcon, hash: "#calc" },
  ];
  return (
    <div
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe"
      style={{
        background: "rgba(14,15,14,0.88)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderTop: "1px solid rgba(255,255,255,0.08)",
        paddingTop: 8,
        paddingLeft: 8,
        paddingRight: 8,
      }}
    >
      <div className="flex items-center" style={{ gap: 4 }}>
        {tabs.map((t) => {
          const active = activeId === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onTab(t.id, t.hash)}
              className="press flex flex-col items-center justify-center rounded-xl"
              style={{
                flex: 1, height: 52,
                background: active ? "rgba(212,175,55,0.12)" : "transparent",
                color: active ? "#D4AF37" : "#A0A89A",
                transition: "background 200ms ease, color 200ms ease",
              }}
              aria-label={t.label}
              aria-current={active ? "page" : undefined}
            >
              <t.Icon size={18} />
              <span style={{ fontFamily: "Inter", fontSize: 9.5, marginTop: 3, fontWeight: 600, letterSpacing: "0.02em" }}>
                {t.label}
              </span>
            </button>
          );
        })}
        <button
          onClick={onOrder}
          className="press inline-flex items-center justify-center gap-1 shrink-0"
          style={{
            height: 52, paddingInline: 14, borderRadius: 50,
            background: "#D4AF37",
            color: "#0E0F0E",
            fontFamily: "Inter",
            fontWeight: 700,
            fontSize: 13,
            boxShadow: "0 8px 22px -6px rgba(212,175,55,0.55)",
          }}
        >
          Заказать <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

/* ────────── Active section tracker ────────── */

function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: [0, 0.25, 0.5, 1] }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids.join(",")]);
  return active;
}

/* ────────── Root ────────── */

function Landing() {
  useReveal();
  const data = Route.useLoaderData();
  const model = useMemo(() => buildLandingModel(data), [data]);
  // Дефолтная линейка берётся из данных (популярная → первая), а не из литерала "POWER":
  // иначе переименование/выключение POWER в админке роняло бы страницу.
  const initialLine = ((data.rations.find((r) => r.popular) ?? data.rations[0])?.code ?? "POWER") as LineId;
  const [dish, setDish] = useState<Dish | null>(null);
  const [selectedLine, setSelectedLine] = useState<LineId>(initialLine);
  const [openLine, setOpenLine] = useState<LineId | null>(initialLine);
  const [orderModal, setOrderModal] = useState<{ line: LineId | null; period?: string } | null>(null);
  const active = useActiveSection(["top", "lines", "menu", "calc", "subs", "delivery", "faq", "cant-decide"]);

  // Самолечение: если выбранной линейки больше нет (админ переименовал/выключил) — откатываемся на первую.
  useEffect(() => {
    if (model.lines.length && !model.lines.some((l) => l.id === selectedLine)) {
      const fallback = model.lines[0].id;
      setSelectedLine(fallback);
      setOpenLine((cur) => (cur && model.lines.some((l) => l.id === cur) ? cur : fallback));
    }
  }, [model.lines, selectedLine]);

  // Telegram Mini App: ready/expand/цвета + класс tg-mini-app (см. lib/telegram.ts).
  // SDK может догрузиться позже нашего маунта (async script) — пробуем с ретраями.
  const tgInitRan = useRef(false);
  useEffect(() => {
    if (tgInitRan.current) return;
    tgInitRan.current = true;
    if (initTelegramMode()) return;
    // SDK telegram.org может грузиться медленно (мобильные сети/фильтрация) — ждём до ~12с.
    let tries = 0;
    const t = window.setInterval(() => {
      tries += 1;
      if (initTelegramMode() || tries >= 40) window.clearInterval(t);
    }, 300);
    return () => window.clearInterval(t);
  }, []);

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openOrder(line: LineId | null = null, period?: string) {
    if (line) {
      setSelectedLine(line);
      setOpenLine(line);
    }
    setOrderModal({ line, period });
  }

  function openLineAccordion(id: LineId) {
    setSelectedLine(id);
    setOpenLine((cur) => (cur === id ? null : id));
  }

  function chooseLine(id: LineId) {
    setSelectedLine(id);
    setTimeout(() => {
      document.getElementById("menu")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  return (
    <LandingDataContext.Provider value={model}>
      <div className="has-bottom-bar" style={{ background: "#0E0F0E", minHeight: "100vh" }}>
      <ScrollProgress />
      <Navbar onOrder={() => openOrder()} />
      <main>
        <Hero onOrder={() => scrollTo("lines")} onCalc={() => scrollTo("calc")} />
        <LinesSection
          selected={selectedLine}
          openId={openLine}
          onOpen={openLineAccordion}
          onChoose={chooseLine}
        />
        <MenuSection lineId={selectedLine} onOpenDish={setDish} onOrder={() => openOrder(selectedLine)} />
        <Subscription selectedLine={selectedLine} onSelect={(line, period) => openOrder(line, period)} />
        <Delivery onAsk={() => openOrder()} />
        <Calculator onOrder={(line) => openOrder(line)} />
        <FAQSection />
        <CantDecideSection />
      </main>
      <Footer />
      {dish && <DishModal dish={dish} onClose={() => setDish(null)} onOrder={(line) => openOrder(line)} />}
      {orderModal && (
        <OrderModal
          initialLine={orderModal.line}
          initialPeriod={orderModal.period}
          onClose={() => setOrderModal(null)}
        />
      )}
      <MobileBottomBar
        activeId={active}
        onTab={(_id, hash) => scrollTo(hash.slice(1))}
        onOrder={() => openOrder()}
      />
      </div>
    </LandingDataContext.Provider>
  );
}

