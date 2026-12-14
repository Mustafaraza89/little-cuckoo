'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import { formatPrice } from '@/lib/utils';
import { X, ArrowDown } from 'lucide-react';

export interface HeroVariantInfo {
  id: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: number;
}

export interface HeroProductItem {
  id: string;
  title: string;
  slug: string;
  sku: string;
  categoryName: string;
  description: string;
  price: number;
  regularPrice: number;
  images: string[];
  variants: HeroVariantInfo[];
}

interface RotatingGarmentHeroProps {
  products: HeroProductItem[];
  siteName: string;
  tagline: string;
  headline: string;
}

export default function RotatingGarmentHero({
  products,
  siteName,
  tagline,
  headline,
}: RotatingGarmentHeroProps) {
  const { addItem } = useCart();

  // Ensure exactly 6 ring slots from live DB products
  const ringProducts = React.useMemo(() => {
    if (!products || products.length === 0) return [];
    const out: HeroProductItem[] = [];
    for (let i = 0; i < 6; i++) {
      out.push(products[i % products.length]);
    }
    return out;
  }, [products]);

  // Unique colour choices per product from real DB variants
  const colorGroupsPerSlot = React.useMemo(() => {
    return ringProducts.map((p) => {
      const seen = new Map<string, HeroVariantInfo>();
      for (const v of p.variants) {
        if (!seen.has(v.colorName) || (seen.get(v.colorName)!.stock <= 0 && v.stock > 0)) {
          seen.set(v.colorName, v);
        }
      }
      return Array.from(seen.values());
    });
  }, [ringProducts]);

  const heroRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const dotsWrapRef = useRef<HTMLDivElement>(null);

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number>(-1);
  const [selectedColorIdx, setSelectedColorIdx] = useState<number[]>(() => ringProducts.map(() => 0));
  const [frontSlotIdx, setFrontSlotIdx] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [idxNumStr, setIdxNumStr] = useState('01');
  const [idxFlipPhase, setIdxFlipPhase] = useState<'rest' | 'out' | 'prep'>('rest');
  const [swatchBounce, setSwatchBounce] = useState(1);

  // Mutable animation refs
  const animState = useRef({
    base: 0,
    fling: 0,
    turnWeight: 1,
    dragging: false,
    dragMoved: false,
    pointerId: -1,
    lastX: 0,
    moveAcc: 0,
    vel: 0,
    lastMoveTime: 0,
    detailOpen: false,
    activeIdx: -1,
    d: 0,
    dAnim: null as null | { from: number; to: number; t0: number; dur: number; done?: () => void },
    bounceAnim: null as null | { t0: number; dur: number },
  });

  const displayIdx = detailOpen && activeIdx >= 0 ? activeIdx : hoveredIdx !== null ? hoveredIdx : 0;
  const activeProduct = ringProducts[displayIdx] || ringProducts[0];
  const detailProduct = activeIdx >= 0 ? ringProducts[activeIdx] : activeProduct;
  const detailColors = activeIdx >= 0 ? colorGroupsPerSlot[activeIdx] || [] : [];
  const chosenColorIdx = activeIdx >= 0 ? selectedColorIdx[activeIdx] || 0 : 0;
  const activeVariant = detailColors[chosenColorIdx] || detailProduct?.variants[0] || null;

  const updateIndexRoll = useCallback((num: number) => {
    const next = String(num).padStart(2, '0');
    setIdxNumStr((prev) => {
      if (prev === next) return prev;
      setIdxFlipPhase('out');
      setTimeout(() => {
        setIdxNumStr(next);
        setIdxFlipPhase('prep');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => setIdxFlipPhase('rest'));
        });
      }, 220);
      return prev;
    });
  }, []);

  useEffect(() => {
    updateIndexRoll(displayIdx + 1);
  }, [displayIdx, updateIndexRoll]);

  const isPhonePortrait = () =>
    typeof window !== 'undefined' && window.innerWidth <= 820 && window.innerHeight > 520;

  const isReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const openProduct = useCallback((i: number) => {
    const st = animState.current;
    if (st.detailOpen && st.activeIdx === i) return;
    st.activeIdx = i;
    st.detailOpen = true;
    st.fling = 0;
    setActiveIdx(i);
    setDetailOpen(true);
    setAddedFeedback(false);
    st.dAnim = {
      from: st.d,
      to: 1,
      t0: performance.now(),
      dur: isReducedMotion() ? 1 : 560,
    };
  }, []);

  const closeProduct = useCallback(() => {
    const st = animState.current;
    if (!st.detailOpen) return;
    st.detailOpen = false;
    setDetailOpen(false);
    st.dAnim = {
      from: st.d,
      to: 0,
      t0: performance.now(),
      dur: isReducedMotion() ? 1 : 560,
      done: () => {
        st.activeIdx = -1;
        setActiveIdx(-1);
      },
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && animState.current.detailOpen) {
        closeProduct();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeProduct]);

  // Main 60fps ring animation loop
  useEffect(() => {
    if (ringProducts.length === 0) return;

    const CX = 720;
    const CY = 420;
    const R = 405;
    const DROP = 105;
    const S0 = 0.96;
    const TILT = 8.5;
    const N = 6;
    const STEP = (Math.PI * 2) / N;
    const OMEGA = STEP / 4.2;

    let rafId = 0;
    let lastNow = performance.now();
    let lastDot = -1;

    const easeInOut = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const tick = (now: number) => {
      const rawDt = (now - lastNow) / 1000;
      lastNow = now;
      const dt = document.hidden ? 0 : Math.min(rawDt, 0.05);
      const st = animState.current;
      const reduced = isReducedMotion();

      if (st.dAnim) {
        const prog = Math.min(1, Math.max(0, (now - st.dAnim.t0) / st.dAnim.dur));
        st.d = st.dAnim.from + (st.dAnim.to - st.dAnim.from) * easeInOut(prog);
        if (prog >= 1) {
          st.d = st.dAnim.to;
          const cb = st.dAnim.done;
          st.dAnim = null;
          if (cb) cb();
        }
      }

      let bFactor = 1;
      if (st.bounceAnim) {
        const prog = Math.min(1, (now - st.bounceAnim.t0) / st.bounceAnim.dur);
        bFactor = 1 + 0.035 * Math.sin(Math.PI * prog);
        if (prog >= 1) {
          st.bounceAnim = null;
          bFactor = 1;
        }
      }

      if (!st.dragging && !st.detailOpen && !reduced) {
        if (Math.abs(st.fling) >= 0.0005) {
          st.base += st.fling * (dt * 60);
          st.fling *= Math.pow(0.92, dt * 60);
          if (Math.abs(st.fling) < 0.0005) st.fling = 0;
        }
        st.turnWeight = Math.min(1, st.turnWeight + 0.8 * dt);
        st.base += OMEGA * dt * st.turnWeight;
      }

      let frontI = 0;
      let maxC = -Infinity;
      const poses: Array<{ c: number; x: number; y: number; scale: number; z: number; rot: number }> = [];

      for (let i = 0; i < N; i++) {
        const theta = st.base + i * STEP;
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const k = (1 + c) / 2;
        const x = CX + R * s;
        const y = CY + (1 - k) * DROP;
        const scale = S0 * (0.72 + 0.28 * k);
        const z = Math.round(k * 100) + 1;
        const rot = TILT * s;
        poses.push({ c, x, y, scale, z, rot });
        if (c > maxC) {
          maxC = c;
          frontI = i;
        }
      }

      if (frontI !== lastDot) {
        lastDot = frontI;
        setFrontSlotIdx(frontI);
      }

      const activeDot = frontI % 5;
      dotRefs.current.forEach((dotEl, idx) => {
        if (dotEl) {
          dotEl.style.backgroundColor = idx === activeDot ? '#3E3A3C' : '#CFC6C2';
        }
      });
      if (dotsWrapRef.current) {
        dotsWrapRef.current.style.opacity = String(1 - st.d);
      }

      const phone = isPhonePortrait();
      const target = phone
        ? { x: 720, y: 255, scale: 0.74, shadowExtraY: -60 }
        : { x: 455, y: 425, scale: 1.08, shadowExtraY: 0 };

      const chosenRingX = st.activeIdx >= 0 && poses[st.activeIdx] ? poses[st.activeIdx].x : CX;

      for (let i = 0; i < N; i++) {
        const el = itemRefs.current[i];
        const pose = poses[i];
        if (!el || !pose) continue;

        if (st.d === 0) {
          el.style.transform = `translate(calc(${pose.x} * var(--hu)), calc(${pose.y} * var(--hu))) scale(${pose.scale}) rotate(${pose.rot}deg)`;
          el.style.zIndex = String(pose.z);
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        } else if (i === st.activeIdx) {
          const ix = pose.x + (target.x - pose.x) * st.d;
          const iy = pose.y + (target.y - pose.y) * st.d;
          const isc = (pose.scale + (target.scale - pose.scale) * st.d) * bFactor;
          const irot = pose.rot * (1 - st.d);
          el.style.transform = `translate(calc(${ix} * var(--hu)), calc(${iy} * var(--hu))) scale(${isc}) rotate(${irot}deg)`;
          el.style.zIndex = '300';
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        } else {
          const dir = pose.x >= chosenRingX ? 1 : -1;
          const ix = pose.x + dir * 240 * st.d;
          const isc = pose.scale * (1 - 0.45 * st.d);
          const op = Math.max(0, 1 - 1.4 * st.d);
          el.style.transform = `translate(calc(${ix} * var(--hu)), calc(${pose.y} * var(--hu))) scale(${isc}) rotate(${pose.rot}deg)`;
          el.style.zIndex = String(pose.z);
          el.style.opacity = String(op);
          el.style.pointerEvents = 'none';
        }
      }

      if (shadowRef.current) {
        if (st.d > 0) {
          const sx = (target.x - CX) * 0.82 * st.d;
          const sy = (target.y - CY + target.shadowExtraY) * st.d;
          const sxScale = 1 - 0.45 * st.d;
          shadowRef.current.style.transform = `translate(calc(${sx} * var(--hu)), calc(${sy} * var(--hu))) scaleX(${sxScale})`;
        } else {
          shadowRef.current.style.transform = 'none';
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [ringProducts.length]);

  // Pointer drag / fling handlers
  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || animState.current.detailOpen) return;
    const st = animState.current;
    st.dragging = true;
    st.dragMoved = false;
    st.pointerId = e.pointerId;
    st.lastX = e.clientX;
    st.moveAcc = 0;
    st.vel = 0;
    st.fling = 0;
    st.lastMoveTime = performance.now();
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = animState.current;
      if (!st.dragging || e.pointerId !== st.pointerId) return;
      const stageW = stageRef.current?.getBoundingClientRect().width || 1440;
      const unitPx = stageW / 1440;
      const designDx = (e.clientX - st.lastX) / unitPx;
      st.moveAcc += Math.abs(designDx);

      if (!st.dragMoved && st.moveAcc > 6) {
        st.dragMoved = true;
      }

      const now = performance.now();
      const dtMs = Math.max(1, now - st.lastMoveTime);
      const dTheta = designDx / 405;

      if (st.dragMoved) {
        st.base += dTheta;
        st.vel = 0.6 * st.vel + 0.4 * (dTheta * (16.7 / dtMs));
      }

      st.lastX = e.clientX;
      st.lastMoveTime = now;
    };

    const onUp = (e: PointerEvent) => {
      const st = animState.current;
      if (!st.dragging || e.pointerId !== st.pointerId) return;
      const wasDrag = st.dragMoved;
      st.dragging = false;
      st.pointerId = -1;
      if (wasDrag) {
        const stale = performance.now() - st.lastMoveTime > 80;
        st.fling = stale ? 0 : Math.max(-0.12, Math.min(0.12, st.vel));
        st.turnWeight = 0;
        setTimeout(() => {
          st.dragMoved = false;
        }, 0);
      } else {
        st.dragMoved = false;
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handleSelectColor = (colorIdx: number) => {
    if (activeIdx < 0) return;
    setSelectedColorIdx((prev) => prev.map((c, idx) => (idx === activeIdx ? colorIdx : c)));
    animState.current.bounceAnim = { t0: performance.now(), dur: 420 };
    setSwatchBounce((n) => n + 1);
  };

  const handleAddToBag = () => {
    if (!detailProduct || !activeVariant || activeVariant.stock <= 0) return;

    const chosenImage =
      detailProduct.images[chosenColorIdx % Math.max(1, detailProduct.images.length)] ||
      '/images/products/cloudsoft_ribbed_romper.jpg';

    addItem({
      productId: detailProduct.id,
      variantId: activeVariant.id,
      title: detailProduct.title,
      slug: detailProduct.slug,
      sku: activeVariant.sku,
      size: activeVariant.size,
      colorName: activeVariant.colorName,
      colorHex: activeVariant.colorHex,
      price: detailProduct.price,
      regularPrice: detailProduct.regularPrice,
      imageUrl: chosenImage,
      quantity: 1,
    });

    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);

    // Flying curved Bézier animation to Header shopping bag button
    if (!isReducedMotion() && activeIdx >= 0 && itemRefs.current[activeIdx]) {
      const bagTarget =
        document.getElementById('header-cart-btn') ||
        document.querySelector('[aria-label*="Bag"], [aria-label*="Shopping"]');
      const srcEl = itemRefs.current[activeIdx]!;
      if (bagTarget) {
        const srcRect = srcEl.getBoundingClientRect();
        const bagRect = bagTarget.getBoundingClientRect();

        const fly = document.createElement('div');
        fly.style.position = 'fixed';
        fly.style.left = `${srcRect.left}px`;
        fly.style.top = `${srcRect.top}px`;
        fly.style.width = `${srcRect.width}px`;
        fly.style.height = `${srcRect.height}px`;
        fly.style.borderRadius = '28px';
        fly.style.overflow = 'hidden';
        fly.style.zIndex = '1000';
        fly.style.pointerEvents = 'none';
        fly.style.boxShadow = '0 10px 24px rgba(90,70,60,0.22)';
        const img = document.createElement('img');
        img.src = chosenImage;
        img.alt = '';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        fly.appendChild(img);
        document.body.appendChild(fly);

        const sX = srcRect.left;
        const sY = srcRect.top;
        const eX = bagRect.left + bagRect.width / 2 - srcRect.width / 2;
        const eY = bagRect.top + bagRect.height / 2 - srcRect.height / 2;
        const cX = sX + 0.62 * (eX - sX);
        const cY = Math.max(8, Math.min(sY, eY) - 0.12 * srcRect.height);
        const minScale = Math.max(0.05, (bagRect.width * 0.85) / srcRect.width);

        const frames: Keyframe[] = [];
        const steps = 24;
        for (let step = 0; step <= steps; step++) {
          const t = step / steps;
          const omt = 1 - t;
          const bx = omt * omt * sX + 2 * omt * t * cX + t * t * eX;
          const by = omt * omt * sY + 2 * omt * t * cY + t * t * eY;
          const sc =
            t <= 0.12
              ? 1 + 0.06 * Math.sin((t / 0.12) * (Math.PI / 2))
              : minScale + (1.06 - minScale) * Math.pow(1 - (t - 0.12) / 0.88, 0.55);
          const rot = -14 * Math.sin(Math.PI * t);
          const op = t >= 0.9 ? 1 - ((t - 0.9) / 0.1) * 0.6 : 1;
          frames.push({
            transform: `translate(${bx - sX}px, ${by - sY}px) scale(${sc}) rotate(${rot}deg)`,
            opacity: op,
          });
        }

        const anim = fly.animate(frames, {
          duration: 920,
          easing: 'cubic-bezier(.45,0,.25,1)',
          fill: 'forwards',
        });
        anim.onfinish = () => fly.remove();
      }
    }
  };

  if (ringProducts.length === 0) return null;

  return (
    <section
      ref={heroRef}
      aria-label={`${siteName} Rotating Collection Hero`}
      className="lc-hero relative z-10 w-full overflow-hidden bg-[#F9F2E9] text-[#3E3A3C] border-b border-cocoa-500/10"
    >
      <style jsx>{`
        .lc-hero {
          --hn: calc(100vw / 1440);
          --hu: min(100vw / 1440, 740px / 900);
          height: clamp(560px, calc(100svh - 104px), 780px);
        }
        @media (max-width: 820px) and (min-height: 521px) {
          .lc-hero {
            --hu: min(100vw / 620, 560px / 1060);
            height: clamp(540px, calc(100svh - 92px), 740px);
          }
        }
        @media (max-width: 820px) and (max-height: 520px) {
          .lc-hero {
            --hu: min(100vw / 1440, 480px / 900);
            --hn: calc(100vw / 1000);
            height: 460px;
          }
        }
      `}</style>

      {/* Center Top Editorial Tagline + Semantic H1 */}
      <div className="relative z-20 text-center pt-4 sm:pt-6 px-4 pointer-events-none">
        <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.3em] text-cocoa-500">
          {tagline} • {siteName}
        </p>
        <h1 className="font-serif text-lg sm:text-2xl lg:text-[26px] text-charcoal-700 mt-1 leading-tight">
          {headline}
        </h1>
      </div>

      {/* Edge Chrome Labels (Desktop/Tablet) */}
      <p className="hidden md:block absolute left-[4%] top-[14%] z-20 text-[9.5px] font-medium uppercase tracking-[0.3em] text-cocoa-600 pointer-events-none">
        THE BASICS — {products.length} PIECES
      </p>
      <p className="hidden md:block absolute right-[4%] top-[14%] z-20 text-right text-[9.5px] font-medium uppercase tracking-[0.3em] text-cocoa-600 pointer-events-none leading-relaxed">
        100% GOTS ORGANIC<br />RAJKOT, INDIA
      </p>
      <p
        className="hidden lg:flex items-center justify-center absolute left-6 top-1/2 w-0 whitespace-nowrap -translate-y-1/2 -rotate-90 z-20 text-[9px] font-medium uppercase tracking-[0.32em] text-cocoa-500 pointer-events-none"
      >
        EVERYDAY ESSENTIALS FOR LITTLE WONDERS
      </p>

      {/* Interactive Stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        className={`absolute left-1/2 top-[53%] -translate-x-1/2 -translate-y-1/2 select-none ${
          detailOpen ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
        style={{
          width: 'calc(1440 * var(--hu))',
          height: 'calc(900 * var(--hu))',
          touchAction: 'pan-y',
        }}
      >
        {/* Ghost Brand Word */}
        <div
          aria-hidden="true"
          className="absolute left-0 w-full text-center font-bold select-none pointer-events-none leading-none"
          style={{
            top: 'calc(125 * var(--hu))',
            fontSize: 'calc(240 * var(--hu))',
            letterSpacing: '-0.025em',
            color: '#F3E3D5',
          }}
        >
          CUCKOO
        </div>

        {/* Radial Floor Shadow */}
        <div
          ref={shadowRef}
          aria-hidden="true"
          className="absolute rounded-full pointer-events-none"
          style={{
            left: 'calc(370 * var(--hu))',
            top: 'calc(685 * var(--hu))',
            width: 'calc(700 * var(--hu))',
            height: 'calc(46 * var(--hu))',
            background:
              'radial-gradient(ellipse at center, rgba(120,96,86,.16) 0%, rgba(120,96,86,.07) 55%, transparent 100%)',
            filter: 'blur(calc(3 * var(--hu)))',
          }}
        />

        {/* Pagination Dots */}
        <div
          ref={dotsWrapRef}
          aria-hidden="true"
          className="absolute left-1/2 -translate-x-1/2 flex pointer-events-none"
          style={{
            top: 'calc(748 * var(--hu))',
            gap: 'calc(18 * var(--hu))',
            transition: 'opacity 0.35s ease',
          }}
        >
          {[0, 1, 2, 3, 4].map((dIdx) => (
            <span
              key={dIdx}
              ref={(el) => {
                dotRefs.current[dIdx] = el;
              }}
              className="rounded-full transition-colors duration-500"
              style={{
                width: 'max(6px, calc(8.5 * var(--hu)))',
                height: 'max(6px, calc(8.5 * var(--hu)))',
                backgroundColor: frontSlotIdx % 5 === dIdx ? '#3E3A3C' : '#CFC6C2',
              }}
            />
          ))}
        </div>

        {/* 6 Rotating Live Database Garment Cards */}
        <div>
          {ringProducts.map((p, i) => {
            const cIdx = selectedColorIdx[i] || 0;
            const slotColors = colorGroupsPerSlot[i] || [];
            const chosenCol = slotColors[cIdx];
            const imgSrc =
              p.images[cIdx % Math.max(1, p.images.length)] ||
              '/images/products/cloudsoft_ribbed_romper.jpg';

            return (
              <div
                key={`${p.id}-${i}`}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role="button"
                tabIndex={0}
                aria-label={`${chosenCol?.colorName ? `${chosenCol.colorName} ` : ''}${p.title}`}
                onPointerEnter={() => {
                  if (!detailOpen) setHoveredIdx(i);
                }}
                onPointerLeave={() => {
                  if (!detailOpen) setHoveredIdx(null);
                }}
                onClick={() => {
                  if (animState.current.dragMoved) return;
                  openProduct(i);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openProduct(i);
                  }
                }}
                className="absolute left-0 top-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-charcoal-700 rounded-[36px]"
                style={{
                  width: 'calc(380 * var(--hu))',
                  height: 'calc(440 * var(--hu))',
                  marginLeft: 'calc(-190 * var(--hu))',
                  marginTop: 'calc(-220 * var(--hu))',
                  transformOrigin: 'center center',
                }}
              >
                <div
                  className="w-full h-full rounded-[32px] border-4 border-white overflow-hidden bg-white shadow-[0_20px_48px_rgba(90,70,60,0.16)] transition-shadow duration-300 hover:shadow-[0_26px_54px_rgba(90,70,60,0.22)] relative"
                  style={
                    i === activeIdx && chosenCol
                      ? { boxShadow: `0 20px 46px rgba(90,70,60,0.18), 0 0 0 3px ${chosenCol.colorHex}` }
                      : undefined
                  }
                >
                  <img
                    src={imgSrc}
                    alt={p.title}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    draggable={false}
                    className="w-full h-full object-cover object-center transition-opacity duration-300"
                  />
                  {/* Subtle colour chip & price label cleanly tucked in bottom corner */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 px-2.5 py-1.5 rounded-2xl bg-white/90 backdrop-blur-sm flex items-center justify-between gap-2 text-[10px] font-bold text-charcoal-700 shadow-xs">
                    <span className="truncate">{p.title}</span>
                    <span className="text-strawberry-600 shrink-0">{formatPrice(p.price)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Close Detail Button (top-right of opened garment) */}
        <button
          type="button"
          onClick={closeProduct}
          aria-label="Close product preview"
          className={`hidden md:flex items-center justify-center absolute z-[310] rounded-full border border-[#E6D9D2] bg-[#F9F2E9]/90 hover:border-[#3E3A3C] text-[#3E3A3C] transition-all duration-300 cursor-pointer ${
            detailOpen ? 'opacity-100 scale-100 pointer-events-auto' : 'opacity-0 scale-75 pointer-events-none'
          }`}
          style={{
            left: 'calc(645 * var(--hu))',
            top: 'calc(200 * var(--hu))',
            width: 'max(36px, calc(42 * var(--hu)))',
            height: 'max(36px, calc(42 * var(--hu)))',
          }}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Product Detail Overlay Panel (Desktop right side, Mobile bottom sheet inside hero) */}
        {detailProduct && (
          <div
            aria-hidden={!detailOpen}
            className={`z-[320] transition-all duration-500 ${
              detailOpen
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-4 pointer-events-none'
            } md:absolute md:left-[calc(760*var(--hu))] md:top-[calc(235*var(--hu))] md:w-[calc(520*var(--hu))] hidden md:block bg-white/85 backdrop-blur-md p-6 rounded-3xl border border-cocoa-500/10 shadow-soft`}
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#716D71]">
              {detailProduct.categoryName}
            </p>
            <h2 className="font-serif text-2xl lg:text-3xl text-[#3E3A3C] mt-2 leading-tight">
              {activeVariant ? `${activeVariant.colorName} ` : ''}
              {detailProduct.title}
            </h2>
            <div className="flex items-baseline gap-2.5 mt-2">
              <span className="text-lg font-bold text-strawberry-600">{formatPrice(detailProduct.price)}</span>
              {detailProduct.regularPrice > detailProduct.price && (
                <span className="text-xs line-through text-cocoa-400">
                  {formatPrice(detailProduct.regularPrice)}
                </span>
              )}
              {activeVariant && (
                <span className="text-[11px] font-semibold text-emerald-700 ml-auto">
                  {activeVariant.size} • {activeVariant.stock > 0 ? `${activeVariant.stock} in stock` : 'Out of stock'}
                </span>
              )}
            </div>
            <p className="text-xs lg:text-sm text-[#716D71] leading-relaxed mt-3 line-clamp-3">
              {detailProduct.description}
            </p>

            {/* Real Database Colour Swatches */}
            {detailColors.length > 0 && (
              <div className="mt-4">
                <span className="block text-[10px] font-bold uppercase tracking-widest text-cocoa-500 mb-2">
                  Colour: {activeVariant?.colorName}
                </span>
                <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Colour">
                  {detailColors.map((col, rIdx) => {
                    const checked = chosenColorIdx === rIdx;
                    return (
                      <button
                        key={col.sku}
                        type="button"
                        role="radio"
                        aria-label={col.colorName}
                        aria-checked={checked}
                        onClick={() => handleSelectColor(rIdx)}
                        className={`w-7 h-7 rounded-full border border-cocoa-500/25 relative transition-transform cursor-pointer ${
                          checked ? 'ring-2 ring-charcoal-700 ring-offset-2 ring-offset-white scale-110' : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: col.colorHex }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 mt-5 pt-4 border-t border-cocoa-500/10">
              <button
                type="button"
                disabled={!activeVariant || activeVariant.stock <= 0}
                onClick={handleAddToBag}
                className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#3E3A3C] border-b border-[#3E3A3C] pb-1 hover:text-strawberry-600 hover:border-strawberry-600 disabled:opacity-40 cursor-pointer"
              >
                {addedFeedback
                  ? 'ADDED TO BAG ✓'
                  : activeVariant && activeVariant.stock <= 0
                  ? 'OUT OF STOCK'
                  : 'ADD TO BAG →'}
              </button>
              <Link
                href={`/product/${detailProduct.slug}`}
                className="text-[11px] font-bold uppercase tracking-[0.2em] text-cocoa-500 hover:text-strawberry-600"
              >
                Full Details &amp; Sizes ↗
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Mobile / iPhone Portrait & Small Tablet Product Detail Sheet (Cleanly Stacked Below Piece, Zero Overflow) */}
      {detailOpen && detailProduct && (
        <div className="md:hidden absolute inset-x-3 bottom-3 z-[330] bg-white/95 backdrop-blur-md rounded-3xl p-4 border border-cocoa-500/15 shadow-lift space-y-2.5 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-cocoa-500">
                {detailProduct.categoryName}
              </p>
              <h2 className="font-serif text-lg text-charcoal-700 leading-snug line-clamp-1">
                {activeVariant ? `${activeVariant.colorName} ` : ''}
                {detailProduct.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeProduct}
              aria-label="Close product preview"
              className="w-8 h-8 rounded-full border border-cocoa-500/20 flex items-center justify-center text-charcoal-700 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <div className="flex items-baseline gap-2">
              <strong className="text-base text-strawberry-600">{formatPrice(detailProduct.price)}</strong>
              {detailProduct.regularPrice > detailProduct.price && (
                <span className="line-through text-[11px] text-cocoa-400">
                  {formatPrice(detailProduct.regularPrice)}
                </span>
              )}
            </div>
            {activeVariant && (
              <span className="text-[10px] font-semibold text-emerald-700">
                {activeVariant.colorName} • {activeVariant.size}
              </span>
            )}
          </div>

          {detailColors.length > 0 && (
            <div className="flex items-center gap-2.5 py-1" role="radiogroup" aria-label="Colour">
              {detailColors.map((col, rIdx) => {
                const checked = chosenColorIdx === rIdx;
                return (
                  <button
                    key={col.sku}
                    type="button"
                    role="radio"
                    aria-label={col.colorName}
                    aria-checked={checked}
                    onClick={() => handleSelectColor(rIdx)}
                    className={`w-7 h-7 rounded-full border border-cocoa-500/25 cursor-pointer ${
                      checked ? 'ring-2 ring-charcoal-700 ring-offset-2' : ''
                    }`}
                    style={{ backgroundColor: col.colorHex }}
                  />
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock <= 0}
              onClick={handleAddToBag}
              className="flex-1 py-2.5 px-4 rounded-full bg-strawberry-400 hover:bg-strawberry-500 text-white text-xs font-bold shadow-pill disabled:opacity-40 cursor-pointer"
            >
              {addedFeedback ? 'ADDED TO BAG ✓' : 'ADD TO BAG →'}
            </button>
            <Link
              href={`/product/${detailProduct.slug}`}
              className="py-2.5 px-4 rounded-full border border-cocoa-500/20 text-xs font-bold text-charcoal-700 shrink-0"
            >
              View Product
            </Link>
          </div>
        </div>
      )}

      {/* Bottom-Left Index Counter */}
      <div className={`absolute left-4 sm:left-[4%] bottom-4 sm:bottom-6 z-20 flex items-center pointer-events-none ${detailOpen ? 'hidden md:flex' : 'flex'}`}>
        <div className="h-[1em] overflow-hidden text-3xl sm:text-5xl font-extralight tracking-tight leading-none">
          <span
            className="block"
            style={{
              transition:
                idxFlipPhase === 'prep'
                  ? 'none'
                  : 'transform 0.55s cubic-bezier(.65,0,.35,1)',
              transform:
                idxFlipPhase === 'out'
                  ? 'translateY(-110%)'
                  : idxFlipPhase === 'prep'
                  ? 'translateY(110%)'
                  : 'translateY(0)',
            }}
          >
            {idxNumStr}
          </span>
        </div>
        <div className="w-px h-6 sm:h-7 bg-charcoal-700/40 mx-3 sm:mx-5" />
        <div className="relative min-w-[140px] sm:min-w-[180px] text-[8.5px] sm:text-[9.5px] font-medium uppercase tracking-[0.26em] leading-snug">
          <span
            className={`block transition-all duration-400 ${
              detailOpen ? 'opacity-0 -translate-y-2' : 'opacity-100 translate-y-0'
            }`}
          >
            {(activeProduct?.categoryName || 'ORGANIC').split(' ')[0]}
            <br />
            COLLECTION
          </span>
          <span
            className={`absolute left-0 top-0 transition-all duration-400 ${
              detailOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            }`}
          >
            CHOOSE
            <br />
            A COLOUR
          </span>
        </div>
      </div>

      {/* Bottom-Center Smooth Scroll Trigger */}
      <button
        type="button"
        onClick={() => {
          const el = document.getElementById('collections-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
        className={`absolute right-4 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 bottom-5 sm:bottom-7 z-20 flex items-center gap-2.5 text-[9px] font-medium uppercase tracking-[0.28em] text-cocoa-600 hover:text-strawberry-600 cursor-pointer ${
          detailOpen ? 'hidden md:flex' : 'flex'
        }`}
      >
        <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
        <span className="hidden sm:inline">EXPLORE COLLECTIONS</span>
      </button>
    </section>
  );
}
