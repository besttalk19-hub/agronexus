"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ECOSYSTEM_ANGLES } from "@/data/landing-data";
import { SafeImage } from "./SafeImage";

export function PinnedEcosystemScroll() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const progressScaleX = useTransform(scrollYProgress, [0, 1], [0.05, 1]);

  useEffect(() => {
    return scrollYProgress.on("change", (latest) => {
      const count = ECOSYSTEM_ANGLES.length;
      const next = Math.min(
        count - 1,
        Math.max(0, Math.floor(latest * count * 0.999))
      );
      setActiveIndex(next);
    });
  }, [scrollYProgress]);

  const jumpToAngle = (index: number) => {
    setActiveIndex(index);
    const el = trackRef.current;
    if (!el || window.innerWidth < 1024) return;
    const rect = el.getBoundingClientRect();
    const trackTop = window.scrollY + rect.top;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetScroll =
      trackTop + (index / ECOSYSTEM_ANGLES.length) * scrollable + 24;
    window.scrollTo({ top: targetScroll, behavior: "smooth" });
  };

  const active = ECOSYSTEM_ANGLES[activeIndex];

  return (
    <section
      id="ekosistem"
      className="relative bg-[#0C110E] text-[#F4F5F2] border-t border-white/10"
    >
      {/* Desktop Pinned Scroll Experience */}
      <div ref={trackRef} className="hidden lg:block relative h-[340vh]">
        <div className="sticky top-0 h-screen flex flex-col justify-center overflow-hidden">
          <div className="max-w-[1280px] w-full mx-auto px-10">
            {/* Section Header Row */}
            <div className="flex items-end justify-between gap-8 pb-8 border-b border-white/10">
              <div>
                <p className="text-xs font-medium text-[#9AC5A8] mb-2">
                  Perspektif Ekosistem · Rantai Nilai Pertanian Indonesia
                </p>
                <h2 className="font-display text-3xl xl:text-4xl font-semibold tracking-tight text-white text-balance">
                  Menghubungkan Seluruh Rantai Nilai Pertanian
                </h2>
              </div>

              {/* Interactive angle step selector */}
              <div
                className="flex items-center gap-1 p-1 bg-white/5 rounded-md border border-white/10 shrink-0"
                role="tablist"
                aria-label="Pilih sudut pandang ekosistem"
              >
                {ECOSYSTEM_ANGLES.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={activeIndex === idx}
                    onClick={() => jumpToAngle(idx)}
                    className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      activeIndex === idx
                        ? "bg-[#15803D] text-white font-medium"
                        : "text-[#A6B3AA] hover:text-white"
                    }`}
                  >
                    {item.index}
                  </button>
                ))}
              </div>
            </div>

            {/* 2-Column Pinned Stage */}
            <div className="grid grid-cols-12 gap-10 pt-10 items-stretch">
              {/* Narrative & Operational Output Column */}
              <div className="col-span-5 flex flex-col justify-between min-h-[450px]">
                <div>
                  <div className="flex items-center gap-3 text-xs font-mono text-[#9AC5A8] tabular-nums mb-4">
                    <span>{active.index} / 04</span>
                    <span className="text-white/25" aria-hidden="true">
                      —
                    </span>
                    <span className="font-sans text-[#C7D1C9]">
                      {active.role}
                    </span>
                  </div>

                  <motion.div
                    key={active.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <h3 className="font-display text-3xl font-semibold tracking-tight text-white text-balance">
                      {active.title}
                    </h3>

                    <p className="mt-4 text-base text-[#BDC8C0] leading-relaxed text-pretty">
                      {active.description}
                    </p>

                    <ul className="mt-6 space-y-3 border-t border-white/10 pt-5">
                      {active.keyOutputs.map((point) => (
                        <li
                          key={point}
                          className="text-sm text-[#DDE5DF] flex items-baseline gap-3"
                        >
                          <span
                            className="text-[#4ADE80] font-mono text-xs shrink-0"
                            aria-hidden="true"
                          >
                            +
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                </div>

                {/* Adjacent Quantitative Proof & Progress Track */}
                <div className="pt-6 border-t border-white/10">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#98A89D]">
                        {active.metricLabel}
                      </p>
                      <p className="text-xs text-[#7D8D82] mt-0.5">
                        {active.metricContext}
                      </p>
                    </div>
                    <span className="font-mono text-3xl font-medium text-[#4ADE80] tabular-nums shrink-0">
                      {active.metricValue}
                    </span>
                  </div>

                  <div className="mt-5 h-[2px] w-full bg-white/10 overflow-hidden">
                    <motion.div
                      className="h-full bg-[#4ADE80] origin-left"
                      style={{ scaleX: progressScaleX }}
                    />
                  </div>
                </div>
              </div>

              {/* Layered Immersive Photography Stage */}
              <div className="col-span-7 relative rounded-lg overflow-hidden border border-white/12 bg-[#131B16] min-h-[450px]">
                {ECOSYSTEM_ANGLES.map((angle, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <motion.div
                      key={angle.id}
                      initial={false}
                      animate={{
                        opacity: isCurrent ? 1 : 0,
                        scale: isCurrent ? 1 : 1.045,
                      }}
                      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0"
                      style={{ pointerEvents: isCurrent ? "auto" : "none" }}
                      aria-hidden={!isCurrent}
                    >
                      <SafeImage
                        src={angle.image}
                        alt={angle.imageAlt}
                        fallbackTitle={angle.title}
                        sizes="(max-width: 1024px) 100vw, 58vw"
                        priority={idx === 0}
                        className="object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-7 flex flex-col gap-1.5">
                        <p className="text-xs font-mono text-[#B7E1C4]">
                          {angle.locationLabel}
                        </p>
                        <p className="text-sm text-[#ECEFE9] max-w-xl">
                          {angle.caption}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Clean Interactive Layout */}
      <div className="lg:hidden max-w-[1280px] mx-auto px-6 py-16">
        <p className="text-xs font-medium text-[#9AC5A8] mb-2">
          Perspektif Ekosistem · Rantai Nilai Pertanian Indonesia
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
          Menghubungkan Seluruh Rantai Nilai Pertanian
        </h2>
        <p className="mt-2 text-sm text-[#B7C4BA]">
          Dirancang untuk pelaku usaha agribisnis B2B di Indonesia.
        </p>

        <div className="mt-8 space-y-8">
          {ECOSYSTEM_ANGLES.map((angle, idx) => (
            <article
              key={angle.id}
              className="rounded-lg overflow-hidden border border-white/10 bg-[#131B16]"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                <SafeImage
                  src={angle.image}
                  alt={angle.imageAlt}
                  fallbackTitle={angle.title}
                  sizes="100vw"
                  priority={idx === 0}
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <p className="absolute bottom-3 left-4 right-4 text-xs font-mono text-[#B7E1C4]">
                  {angle.index} · {angle.locationLabel}
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-[#9AC5A8]">{angle.role}</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-white">
                  {angle.title}
                </h3>
                <p className="mt-2.5 text-sm text-[#C1CCC4] leading-relaxed">
                  {angle.description}
                </p>
                <div className="mt-5 pt-4 border-t border-white/10 flex items-baseline justify-between gap-4">
                  <span className="text-xs text-[#98A89D]">
                    {angle.metricLabel}
                  </span>
                  <span className="font-mono text-xl font-medium text-[#4ADE80] tabular-nums">
                    {angle.metricValue}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
