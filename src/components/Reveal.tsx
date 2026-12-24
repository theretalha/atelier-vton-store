"use client";

import { Suspense, lazy } from "react";
import { useDeviceTier } from "@/context/DeviceTierContext";

// Framer Motion is only ever requested by devices whose tier allows motion.
const MotionReveal = lazy(() => import("./MotionReveal"));

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  /** Position in the stagger. */
  index?: number;
}

/** Staggered entrance on mid and high. A plain element on low. */
export function Reveal({ children, className = "", index = 0 }: RevealProps) {
  const { capabilities, ready } = useDeviceTier();
  const still = <div className={`reveal-pending ${className}`}>{children}</div>;
  if (!ready || !capabilities.enableMotion) return still;
  return (
    <Suspense fallback={still}>
      <MotionReveal className={className} index={index}>
        {children}
      </MotionReveal>
    </Suspense>
  );
}
