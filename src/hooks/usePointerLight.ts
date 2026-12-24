import { useCallback, useRef } from "react";
import { useDeviceTier } from "@/context/DeviceTierContext";

/**
 * Writes pointer position to CSS variables: --mx/--my (percent, for .spotlight) and
 * --tx/--ty (-1..1, for .tilt). No-ops below the high tier and for touch.
 */
export function usePointerLight() {
  const { tier, capabilities } = useDeviceTier();
  const active = tier === "high" && capabilities.enableMotion;
  const frame = useRef(0);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!active || e.pointerType === "touch") return;
      const el = e.currentTarget;
      const { clientX, clientY } = e;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect();
        const x = (clientX - box.left) / box.width;
        const y = (clientY - box.top) / box.height;
        el.style.setProperty("--mx", `${x * 100}%`);
        el.style.setProperty("--my", `${y * 100}%`);
        el.style.setProperty("--tx", `${x * 2 - 1}`);
        el.style.setProperty("--ty", `${y * 2 - 1}`);
      });
    },
    [active],
  );

  const onPointerLeave = useCallback((e: React.PointerEvent<HTMLElement>) => {
    cancelAnimationFrame(frame.current);
    e.currentTarget.style.setProperty("--tx", "0");
    e.currentTarget.style.setProperty("--ty", "0");
  }, []);

  return { active, handlers: active ? { onPointerMove, onPointerLeave } : {} };
}
