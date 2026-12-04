import { useEffect, useState } from "react";
import { getBreakpoint, type Breakpoint } from "./bus";

// Hook viewport: breakpoint mengikuti lebar jendela aktual (mobile <=700,
// tablet <=1024, desktop selebihnya) — cerminan media query di index.css.
export function useViewport(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(() =>
    typeof window === "undefined" ? "desktop" : getBreakpoint(window.innerWidth),
  );
  useEffect(() => {
    const onResize = () => setBp(getBreakpoint(window.innerWidth));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return bp;
}
