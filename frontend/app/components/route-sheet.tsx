"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

export function RouteSheet({ title, children, onClose }: { title: string; children: ReactNode; onClose?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Parallel route sheets can be reused by Next between intercepted visits.
    // A previous close animation must never carry over to a newly active path.
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setClosing(false);
  }, [pathname]);

  useEffect(() => {
    if (!mounted) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
    };
    const handleNavigation = () => {
      // The header stays available above the sheet. If someone reopens or
      // switches pages during the exit animation, cancel the delayed history
      // back so it cannot close the newly opened route.
      if (closeTimer.current) clearTimeout(closeTimer.current);
      closeTimer.current = null;
      setClosing(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mindsupport:navigation", handleNavigation);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mindsupport:navigation", handleNavigation);
      if (closeTimer.current) clearTimeout(closeTimer.current);
      if (previousFocus.current?.isConnected) previousFocus.current.focus();
    };
    // The open sheet installs one keyboard and focus boundary for its lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  function close() {
    if (closing) return;
    setClosing(true);
    closeTimer.current = setTimeout(() => onClose ? onClose() : router.back(), 320);
  }

  if (!mounted) return null;

  return createPortal(<>
    <button className={`route-sheet-dim${closing ? " is-closing" : ""}`} type="button" tabIndex={-1} aria-label="Close sheet" onClick={close}/>
    <section className={`route-sheet${closing ? " is-closing" : ""}`} role="dialog" aria-modal="false" aria-labelledby="route-sheet-title">
      <header className="route-sheet-head"><h2 className="route-sheet-title" id="route-sheet-title">{title}</h2><button className="route-sheet-close" type="button" aria-label="Close" ref={closeRef} onClick={close}>×</button></header>
      <div className="route-sheet-scroll"><div className="route-sheet-content">{children}</div></div>
    </section>
  </>, document.body);
}
