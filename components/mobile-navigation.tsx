"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export function MobileNavigation() {
  const pathname = usePathname();
  const details = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (details.current) details.current.open = false;
  }, [pathname]);

  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (details.current && !details.current.contains(event.target as Node)) details.current.open = false;
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && details.current?.open) {
        details.current.open = false;
        details.current.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div className="flex items-center gap-2 md:hidden">
      <Link href="/shop" className="focus-ring inline-flex h-9 items-center rounded-full border border-white/14 px-3 text-sm font-semibold hover:bg-white/10">Shop</Link>
      <details ref={details} className="relative">
        <summary aria-label="Open navigation menu" className="focus-ring grid h-9 w-9 cursor-pointer list-none place-items-center rounded-full border border-white/14 bg-white/8 [&::-webkit-details-marker]:hidden"><Menu className="h-4 w-4" /></summary>
        <nav aria-label="Mobile navigation" className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-white/15 bg-ink p-2 shadow-2xl">
          {[
            ["/products/google-review-card", "Google review cards"],
            ["/products/google-review-stand", "Google review stands"],
            ["/tools", "NFC & QR tools"],
            ["/support", "Setup & support"],
            ["/login", "Log in"],
            ["/dashboard", "Your account"]
          ].map(([href, label]) => <Link key={href} href={href} onClick={() => { if (details.current) details.current.open = false; }} className="focus-ring block rounded-xl px-4 py-3 text-sm font-medium hover:bg-white/10">{label}</Link>)}
        </nav>
      </details>
    </div>
  );
}
