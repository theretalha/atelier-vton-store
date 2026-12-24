"use client";

import Image, { type ImageProps } from "next/image";
import { useDeviceTier } from "@/context/DeviceTierContext";

/** next/image at the device tier's quality. Pass `quality` for above-the-fold images. */
export function ProductImage({ alt, quality, ...props }: ImageProps) {
  const { capabilities } = useDeviceTier();
  return <Image alt={alt} quality={quality ?? capabilities.imageQuality} draggable={false} {...props} />;
}
