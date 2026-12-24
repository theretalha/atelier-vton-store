"use client";

import { LazyMotion, domAnimation } from "framer-motion";
import * as m from "framer-motion/m";

export default function MotionReveal({
  children,
  className,
  index,
}: {
  children: React.ReactNode;
  className?: string;
  index: number;
}) {
  return (
    <LazyMotion features={domAnimation} strict>
      <m.div
        className={className}
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: index * 0.09, ease: [0.2, 0.7, 0.1, 1] }}
      >
        {children}
      </m.div>
    </LazyMotion>
  );
}
