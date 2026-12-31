import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GovEmblem } from "@/components/GovEmblem";
import { GovFooter } from "@/components/GovFooter";
import { GovUtilityStrip } from "@/components/GovUtilityStrip";
import { LoginForm } from "@/components/LoginForm";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Official Login",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect("/dashboard");
  }
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/dashboard";

  return <LoginForm nextPath={nextPath} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <GovUtilityStrip />

      <header className="bg-white border-b-2 border-[#1e3a8a]">
        <div className="max-w-[1400px] mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3.5">
            <GovEmblem className="h-12 w-12 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1e3a8a]">
                Jharkhand Police • Digital Evidence Portal
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                e-Malkhana Jharkhand
              </h1>
            </div>
          </Link>

          <Link
            href="/"
            className="text-sm font-medium text-[#1e3a8a] hover:underline px-3 py-2 border border-slate-300 rounded bg-slate-50"
          >
            Portal Home
          </Link>
        </div>
      </header>

      <main id="main-content" className="flex-1 max-w-[1400px] w-full mx-auto px-4 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section className="lg:col-span-7 space-y-5">
            <div className="bg-white border border-[var(--gov-border)] rounded-md p-6">
              <span className="inline-block rounded bg-amber-50 border border-amber-300 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900">
                Restricted Official System
              </span>
              <h2 className="mt-3 text-2xl font-bold text-slate-900">
                Digital Malkhana &amp; Seized Property Management
              </h2>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed max-w-[65ch]">
                This portal maintains the official register of seized, recovered, <em>kurki</em>, and
                unclaimed properties across Police Stations in Jharkhand. Every intake, physical movement,
                officer handover, and court-ordered disposal is recorded with complete station accountability.
              </p>

              <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded p-3">
                  <dt className="font-semibold text-slate-900">Case &amp; Property Register</dt>
                  <dd className="mt-1 text-slate-600">
                    Track FIR seizures, kurki attachments, GD unclaimed items, and court disposal orders.
                  </dd>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded p-3">
                  <dt className="font-semibold text-slate-900">Station Roles</dt>
                  <dd className="mt-1 text-slate-600">
                    Dedicated portal access for Investigating Officers, Station House Officers (SHO), and Administrators.
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="order-first lg:order-none lg:col-span-5">
            <Suspense
              fallback={
                <div className="bg-white border border-slate-300 rounded-md p-8 text-sm text-slate-600">
                  Loading official login form...
                </div>
              }
            >
              <LoginContent searchParams={searchParams} />
            </Suspense>
          </section>
        </div>
      </main>

      <GovFooter />
    </div>
  );
}
