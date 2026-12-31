import { connection } from "next/server";
import { curtainDeadline } from "@/lib/launch-day";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowsLeftRight,
  Barcode,
  ClipboardText,
  FilePdf,
  Gavel,
  ShieldCheck,
  SignIn,
} from "@phosphor-icons/react/dist/ssr";
import { GovEmblem } from "@/components/GovEmblem";
import { GovFooter } from "@/components/GovFooter";
import { GovUtilityStrip } from "@/components/GovUtilityStrip";
import { InaugurationCurtains } from "@/components/InaugurationCurtains";
import { getSessionUser } from "@/lib/auth";

async function HeaderAuthAction() {
  const user = await getSessionUser();
  if (user) {
    return (
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-sm bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] transition-colors"
      >
        <span>Open Portal Dashboard</span>
      </Link>
    );
  }
  return (
    <Link
      href="/login"
      className="inline-flex items-center gap-2 rounded-sm bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#172554] transition-colors"
    >
      <SignIn size={18} weight="bold" aria-hidden="true" />
      <span>Officer Sign In</span>
    </Link>
  );
}

const PORTAL_CAPABILITIES = [
  {
    icon: ClipboardText,
    title: "FIR & Unclaimed Property Intake",
    desc: "Register case-linked seizures, kurki attachments, and General Diary (GD) unclaimed items with property photographs.",
  },
  {
    icon: ShieldCheck,
    title: "Chain of Custody Ledger",
    desc: "Record every physical movement between Malkhana storage, Court, and FSL with officer handover logs.",
  },
  {
    icon: ArrowsLeftRight,
    title: "Officer Handover & Transfers",
    desc: "Transfer property custody between investigating officers with explicit acceptance and handover records.",
  },
  {
    icon: Barcode,
    title: "QR Property Labels",
    desc: "Generate printable Malkhana rack labels linked to officer-protected QR verification views.",
  },
  {
    icon: Gavel,
    title: "Court Disposal & Case Closure",
    desc: "Record magistrate disposal orders including Jimmenama details, attach court order PDFs, and update case status.",
  },
  {
    icon: FilePdf,
    title: "Pending Alerts & Case Reports",
    desc: "Monitor long-pending cases, search records by FIR or GD number, and download printable case dossiers.",
  },
];

async function LaunchCeremony() {
  await connection();
  const deadline = await curtainDeadline();
  return deadline ? <InaugurationCurtains deadline={deadline} /> : null;
}

export default function HomePage() {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <Suspense fallback={null}>
        <LaunchCeremony />
      </Suspense>
      <GovUtilityStrip />

      <header className="bg-white border-b-2 border-[#1e3a8a]">
        <div className="max-w-[1400px] mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <GovEmblem className="h-14 w-14 shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#991b1b] tracking-wide">
                <span lang="hi">झारखण्ड पुलिस - सेवा ही लक्ष्य</span>
                <span className="mx-2 text-slate-400" aria-hidden="true">|</span>
                <span className="text-[#1e3a8a] uppercase">An Initiative of Ramgarh Police</span>
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                e-MALKHANA
              </h1>
              <p className="text-xs font-medium text-slate-600">
                Digital Evidence &amp; Property Management System
              </p>
            </div>
          </div>

          <Suspense
            fallback={
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-sm bg-[#1e3a8a] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Officer Sign In
              </Link>
            }
          >
            <HeaderAuthAction />
          </Suspense>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* Official Ramgarh Police e-Malkhana Banner & SP Portrait */}
        <section className="bg-[#102048] text-white border-b-4 border-[#ff9933]">
          <div className="max-w-[1400px] mx-auto px-4 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="border-l-4 border-[#ff9933] pl-3.5 space-y-0.5">
                <p lang="hi" className="text-xs sm:text-sm font-bold text-amber-300">
                  झारखण्ड पुलिस - सेवा ही लक्ष्य
                </p>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">
                  An Initiative of Ramgarh Police
                </p>
              </div>

              <div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  e-MALKHANA
                </h2>
                <p className="mt-1 text-lg sm:text-xl font-semibold text-blue-100">
                  Digital Evidence &amp; Property Management System
                </p>
              </div>

              <div className="space-y-2 border-t border-white/15 pt-3.5 max-w-[64ch]">
                <p className="text-base sm:text-lg font-semibold text-amber-300">
                  &ldquo;From Physical Registers to Digital Accountability&rdquo;
                </p>
                <p lang="hi" className="text-sm sm:text-base text-slate-100 leading-relaxed">
                  &ldquo;मालखाना प्रबंधन में डिजिटल परिवर्तन, साक्ष्यों की सुरक्षित अभिरक्षा एवं पारदर्शी जवाबदेही।&rdquo;
                </p>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-sm bg-[#ff9933] px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  <SignIn size={18} weight="bold" aria-hidden="true" />
                  <span>Proceed to Officer Login</span>
                </Link>
                <a
                  href="#capabilities"
                  className="inline-flex items-center rounded-sm border border-white/45 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  View Portal Modules
                </a>
              </div>
            </div>

            <aside className="lg:col-span-5 flex justify-center lg:justify-end">
              <figure className="w-full max-w-sm rounded-sm border-2 border-amber-500/80 bg-[#0b1739] p-3 shadow-lg">
                <div className="overflow-hidden border border-amber-300/35 bg-[#08112b]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/sp-ramgarh.jpg"
                    alt="Mukesh Kumar Lunayat, IPS, Superintendent of Police, Ramgarh, Jharkhand"
                    width={1280}
                    height={1273}
                    fetchPriority="high"
                    className="w-full aspect-[1280/1273] object-cover object-top"
                  />
                </div>
                <figcaption className="mt-3 pt-2.5 border-t border-amber-400/30 text-center space-y-0.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
                    SUPERINTENDENT OF POLICE
                  </p>
                  <p className="text-base sm:text-lg font-bold tracking-tight text-white">
                    Mukesh Kumar Lunayat, IPS
                  </p>
                  <p className="text-xs sm:text-sm font-medium text-blue-200">
                    Ramgarh, Jharkhand
                  </p>
                </figcaption>
              </figure>
            </aside>
          </div>
        </section>

        {/* Functional Modules Grid */}
        <section id="capabilities" className="max-w-[1400px] mx-auto px-4 py-10 sm:py-12">
          <div className="border-b-2 border-slate-300 pb-3 mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              Operational Portal Modules
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Designed for Investigating Officers, Station House Officers (SHOs), Malkhana Moharrirs, and Administrators.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {PORTAL_CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="bg-white border border-slate-300 border-t-[3px] border-t-[#1e3a8a] rounded-sm p-5 flex flex-col gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm bg-slate-100 text-[#1e3a8a] border border-slate-300 shrink-0">
                      <Icon size={18} weight="bold" aria-hidden="true" />
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <GovFooter />
    </div>
  );
}
