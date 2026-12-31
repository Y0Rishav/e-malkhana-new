"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowsLeftRight,
  BellRinging,
  Buildings,
  ChartBar,
  FolderPlus,
  House,
  List,
  MagnifyingGlass,
  Package,
  SignOut,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import type { UserRole } from "@/generated/prisma/client";

interface NavItem {
  href: string;
  label: string;
  matchPrefixes: string[];
  badgeCount?: number;
  icon: "home" | "add" | "search" | "props" | "transfer" | "alerts" | "reports" | "stations" | "users";
}

function renderIcon(icon: NavItem["icon"]) {
  const props = { size: 17, weight: "bold" as const, "aria-hidden": true as const };
  switch (icon) {
    case "home":
      return <House {...props} />;
    case "add":
      return <FolderPlus {...props} />;
    case "search":
      return <MagnifyingGlass {...props} />;
    case "props":
      return <Package {...props} />;
    case "transfer":
      return <ArrowsLeftRight {...props} />;
    case "alerts":
      return <BellRinging {...props} />;
    case "reports":
      return <ChartBar {...props} />;
    case "stations":
      return <Buildings {...props} />;
    case "users":
      return <UsersThree {...props} />;
  }
}

export function PortalNavClient({
  role,
  pendingTransfersCount,
  pendingAlertsCount,
}: {
  role: UserRole;
  pendingTransfersCount: number;
  pendingAlertsCount: number;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", matchPrefixes: ["/dashboard"], icon: "home" },
  ];

  if (role !== "ADMIN") {
    items.push({
      href: "/addcase",
      label: "New Entry",
      matchPrefixes: ["/addcase", "/cases/new", "/properties/new"],
      icon: "add",
    });
  }

  items.push(
    {
      href: "/cases/manage",
      label: "Cases & Search",
      matchPrefixes: ["/cases/manage", "/cases"],
      icon: "search",
    },
    {
      href: "/properties",
      label: "Properties",
      matchPrefixes: ["/properties"],
      icon: "props",
    }
  );

  if (role !== "ADMIN") {
    items.push({
      href: "/transferPropertyLog",
      label: "Transfers",
      matchPrefixes: ["/transferProperty", "/transferPropertyLog"],
      badgeCount: pendingTransfersCount,
      icon: "transfer",
    });
  }

  items.push(
    {
      href: "/alerts",
      label: "Alerts (>7d)",
      matchPrefixes: ["/alerts"],
      badgeCount: pendingAlertsCount,
      icon: "alerts",
    },
    {
      href: "/reports",
      label: "Reports",
      matchPrefixes: ["/reports"],
      icon: "reports",
    },
    {
      href: "/police-stations",
      label: "Stations",
      matchPrefixes: ["/police-stations"],
      icon: "stations",
    }
  );

  if (role === "ADMIN" || role === "SHO") {
    items.push({
      href: "/users",
      label: "Personnel",
      matchPrefixes: ["/users"],
      icon: "users",
    });
  }

  function isActive(item: NavItem) {
    if (item.href === "/cases/manage" && (pathname === "/cases/new" || pathname.startsWith("/cases/new"))) {
      return false;
    }
    if (item.href === "/properties" && pathname.startsWith("/properties/new")) {
      return false;
    }
    return item.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  }

  return (
    <nav aria-label="Primary" className="no-print bg-[#1e3a8a] text-white border-b border-[#0f1f4b]">
      <div className="max-w-[1400px] mx-auto px-4">
        <div className="flex items-center justify-between lg:hidden py-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-100">
            Portal Menu
          </span>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="primary-portal-nav"
            className="inline-flex items-center gap-1.5 rounded border border-blue-400/50 px-3 py-1.5 text-xs font-semibold hover:bg-[#172554]"
          >
            {mobileOpen ? <X size={16} aria-hidden="true" /> : <List size={16} aria-hidden="true" />}
            <span>{mobileOpen ? "Close Menu" : "Menu"}</span>
          </button>
        </div>

        <ul
          id="primary-portal-nav"
          className={`${
            mobileOpen ? "flex" : "hidden"
          } lg:flex flex-col lg:flex-row lg:flex-wrap lg:items-center gap-1 py-2 lg:py-0`}
        >
          {items.map((item) => {
            const active = isActive(item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 ${
                    active
                      ? "bg-[#0f1f4b] text-white border-[#ff9933] font-semibold"
                      : "text-blue-100 border-transparent hover:bg-[#172554] hover:text-white"
                  }`}
                >
                  {renderIcon(item.icon)}
                  <span>{item.label}</span>
                  {typeof item.badgeCount === "number" && item.badgeCount > 0 ? (
                    <span className="ml-0.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#ff9933] text-slate-950 text-[11px] font-bold">
                      {item.badgeCount > 99 ? "99+" : item.badgeCount}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Revalidate the session when browser Back restores an old document.
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok || !(await res.json())?.success) throw new Error("Logout failed");
      window.location.replace("/login");
    } catch {
      setFailed(true);
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        aria-busy={loading}
        className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-red-50 hover:text-red-800 hover:border-red-300 transition-colors cursor-pointer disabled:cursor-wait"
      >
        <SignOut size={15} weight="bold" aria-hidden="true" />
        <span>{loading ? "Signing Out..." : "Sign Out"}</span>
      </button>
      {failed && (
        <p role="alert" className="max-w-48 text-xs text-red-800">
          Sign-out unconfirmed. Check your connection and try again.
        </p>
      )}
    </div>
  );
}
