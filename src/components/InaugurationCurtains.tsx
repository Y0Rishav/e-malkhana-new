"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowCounterClockwise, Scissors } from "@phosphor-icons/react";
import { GovEmblem } from "./GovEmblem";

type CurtainPhase = "closed" | "ribbon-cut" | "opening" | "done";

const SESSION_STORAGE_KEY = "emalkhana_inaugurated";

const PETALS = [
  { left: "6%", delay: "0s", duration: "3.0s", drift: "-28px", color: "#ff9933" },
  { left: "14%", delay: "0.14s", duration: "3.2s", drift: "30px", color: "#fbbf24" },
  { left: "22%", delay: "0.06s", duration: "2.8s", drift: "-20px", color: "#ffffff" },
  { left: "30%", delay: "0.22s", duration: "3.1s", drift: "26px", color: "#138808" },
  { left: "39%", delay: "0.09s", duration: "2.9s", drift: "-34px", color: "#fbbf24" },
  { left: "48%", delay: "0.18s", duration: "3.4s", drift: "20px", color: "#ff9933" },
  { left: "56%", delay: "0.04s", duration: "2.7s", drift: "-18px", color: "#ffffff" },
  { left: "65%", delay: "0.16s", duration: "3.2s", drift: "28px", color: "#fbbf24" },
  { left: "74%", delay: "0.1s", duration: "3.0s", drift: "-24px", color: "#138808" },
  { left: "83%", delay: "0.24s", duration: "2.9s", drift: "34px", color: "#ff9933" },
  { left: "92%", delay: "0.12s", duration: "3.3s", drift: "-26px", color: "#ffffff" },
];

export function InaugurationCurtains({ deadline }: { deadline: number }) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [deadline]);

  return expired ? null : <Ceremony />;
}

function Ceremony() {
  const [phase, setPhase] = useState<CurtainPhase>("closed");
  const timersRef = useRef<number[]>([]);

  function clearTimers() {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forceOpen = params.get("inaugurate") === "1";

    const id = window.setTimeout(() => {
      if (!forceOpen && sessionStorage.getItem(SESSION_STORAGE_KEY) === "1") {
        setPhase("done");
      }
    }, 0);

    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (phase !== "done") {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [phase]);

  useEffect(() => {
    return () => clearTimers();
  }, []);

  function startInauguration() {
    if (phase !== "closed") return;
    clearTimers();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, "1");
      setPhase("done");
      return;
    }

    setPhase("ribbon-cut");

    const openTimer = window.setTimeout(() => {
      setPhase("opening");
    }, 700);

    const doneTimer = window.setTimeout(() => {
      sessionStorage.setItem(SESSION_STORAGE_KEY, "1");
      setPhase("done");
    }, 2650);

    timersRef.current.push(openTimer, doneTimer);
  }

  function handleReplay() {
    clearTimers();
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setPhase("closed");
  }

  if (phase === "done") {
    return (
      <button
        type="button"
        onClick={handleReplay}
        className="no-print fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-sm border border-amber-400/80 bg-[#0f1f4b] px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-lg hover:bg-[#172554] transition-colors cursor-pointer"
        title="Replay the inauguration ceremony"
      >
        <ArrowCounterClockwise size={14} weight="bold" aria-hidden="true" />
        <span>Replay Inauguration</span>
      </button>
    );
  }

  const isRibbonCut = phase === "ribbon-cut" || phase === "opening";
  const isOpening = phase === "opening";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inauguration-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          startInauguration();
        }
      }}
      className={`no-print fixed inset-0 z-50 overflow-hidden select-none ${
        isOpening ? "pointer-events-none" : ""
      }`}
    >
      {/* Left Velvet Curtain */}
      <div
        className={`gov-curtain-velvet absolute inset-y-0 left-0 w-1/2 border-r-4 border-amber-500/85 shadow-[14px_0_45px_rgba(0,0,0,0.75)] transition-transform duration-[1850ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpening ? "-translate-x-full" : "translate-x-0"
        }`}
      />

      {/* Right Velvet Curtain */}
      <div
        className={`gov-curtain-velvet absolute inset-y-0 right-0 w-1/2 border-l-4 border-amber-500/85 shadow-[-14px_0_45px_rgba(0,0,0,0.75)] transition-transform duration-[1850ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpening ? "translate-x-full" : "translate-x-0"
        }`}
      />

      {/* Official Header Pelmet Strip */}
      <div
        className={`gov-curtain-valance absolute inset-x-0 top-0 z-20 border-b-2 border-amber-400 shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all duration-700 ease-out ${
          isOpening ? "delay-700 -translate-y-full opacity-0" : "translate-y-0 opacity-100"
        }`}
        aria-hidden="true"
      >
        <div className="h-1 w-full flex">
          <div className="flex-1 bg-[#ff9933]" />
          <div className="flex-1 bg-[#ffffff]" />
          <div className="flex-1 bg-[#138808]" />
        </div>
        <div className="max-w-[1400px] mx-auto px-4 py-2.5 flex items-center justify-between text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] text-amber-100">
          <span>
            <span lang="hi">झारखण्ड पुलिस</span> • सेवा ही लक्ष्य
          </span>
          <span className="hidden sm:inline text-slate-200">
            An Initiative of Ramgarh Police, Jharkhand
          </span>
        </div>
      </div>

      {/* Celebratory Petals Shower on Ribbon Cut */}
      {isRibbonCut ? (
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden="true">
          {PETALS.map((petal, idx) => (
            <span
              key={idx}
              className="gov-ceremony-petal absolute top-0 h-3.5 w-2.5 rounded-[1px] shadow-sm"
              style={
                {
                  left: petal.left,
                  backgroundColor: petal.color,
                  "--petal-delay": petal.delay,
                  "--petal-duration": petal.duration,
                  "--petal-drift": petal.drift,
                } as CSSProperties
              }
            />
          ))}
        </div>
      ) : null}

      {/* Official Dedication Plaque & Ribbon Cutting Stage */}
      <div className="relative z-20 flex h-full w-full flex-col items-center justify-center pt-14 pb-6">
        {/* Formal Ivory & Brass Foundation Plaque (Shilapatt Style) */}
        <div
          className={`w-full max-w-2xl px-4 transition-all duration-500 ease-out ${
            isOpening
              ? "-translate-y-6 scale-95 opacity-0 pointer-events-none"
              : isRibbonCut
                ? "-translate-y-1 opacity-90"
                : "translate-y-0 opacity-100"
          }`}
        >
          <div className="rounded-sm border-2 border-[#b45309] bg-[#fcfaf5] p-1.5 shadow-[0_24px_65px_rgba(0,0,0,0.75)]">
            <div className="border border-[#d97706]/60 px-6 py-6 sm:px-10 sm:py-8 text-center text-slate-900">
              <div className="mx-auto mb-3 w-20 sm:w-24">
                <GovEmblem className="h-auto w-full" />
              </div>

              <p lang="hi" className="text-xs sm:text-sm font-bold tracking-wide text-[#991b1b]">
                झारखण्ड पुलिस — सेवा ही लक्ष्य
              </p>

              <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#1e3a8a]">
                Ramgarh Police • Jharkhand
              </p>

              <div className="mx-auto my-3.5 h-px w-40 bg-amber-600/45" aria-hidden="true" />

              <h2
                id="inauguration-title"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f1f4b]"
              >
                e-MALKHANA
              </h2>

              <p className="mt-1.5 text-xs sm:text-sm font-semibold text-slate-700">
                Digital Evidence &amp; Property Management System
              </p>

              <p className="mt-3 text-xs sm:text-sm font-semibold text-[#991b1b]">
                &ldquo;From Physical Registers to Digital Accountability&rdquo;
              </p>

              <p lang="hi" className="mt-1 text-xs text-slate-700">
                &ldquo;मालखाना प्रबंधन में डिजिटल परिवर्तन, साक्ष्यों की सुरक्षित अभिरक्षा एवं पारदर्शी जवाबदेही।&rdquo;
              </p>

              <p className="mt-3 border-t border-slate-200 pt-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-600">
                An Initiative of Ramgarh Police
              </p>
            </div>
          </div>
        </div>

        {/* Horizontal Ceremonial Ribbon & Cut Trigger */}
        <div className="relative mt-7 sm:mt-9 w-full flex flex-col items-center">
          <div className="relative w-full h-12 flex items-center justify-center">
            <div
              aria-hidden="true"
              className={`gov-ribbon-band h-7 sm:h-8 flex-1 origin-left transition-all duration-700 ease-in ${
                isRibbonCut
                  ? "-translate-x-16 translate-y-4 -rotate-3 opacity-0"
                  : "translate-x-0 translate-y-0 rotate-0 opacity-100"
              }`}
            />
            <div
              aria-hidden="true"
              className={`gov-ribbon-band h-7 sm:h-8 flex-1 origin-right transition-all duration-700 ease-in ${
                isRibbonCut
                  ? "translate-x-16 translate-y-4 rotate-3 opacity-0"
                  : "translate-x-0 translate-y-0 rotate-0 opacity-100"
              }`}
            />

            {phase === "ribbon-cut" ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
              >
                <span className="gov-snip-burst absolute h-16 w-16 rounded-full bg-amber-300/75 blur-sm" />
                <div className="gov-scissors-snip relative inline-flex h-12 w-12 items-center justify-center rounded-sm border-2 border-amber-300 bg-[#0f1f4b] text-amber-200 shadow-2xl">
                  <Scissors size={26} weight="bold" />
                </div>
              </div>
            ) : null}

            <div
              className={`absolute inset-0 z-20 flex items-center justify-center transition-all duration-300 ${
                isRibbonCut ? "scale-90 opacity-0 pointer-events-none" : "scale-100 opacity-100"
              }`}
            >
              <button
                type="button"
                autoFocus
                onClick={startInauguration}
                className="inline-flex items-center justify-center gap-2.5 rounded-sm border-2 border-amber-300 bg-[#0f1f4b] px-7 py-3 text-sm sm:text-base font-bold uppercase tracking-wide text-amber-100 shadow-[0_10px_28px_rgba(0,0,0,0.65)] hover:bg-[#172554] hover:text-white active:scale-[0.98] transition-all cursor-pointer"
              >
                <Scissors size={18} weight="bold" className="text-amber-300" aria-hidden="true" />
                <span>Cut Ribbon &amp; Inaugurate</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
