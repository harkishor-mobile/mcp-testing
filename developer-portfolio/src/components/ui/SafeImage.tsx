"use client";

import Image, { type ImageProps } from "next/image";
import { useState, type ReactNode } from "react";

export interface SafeImageProps extends Omit<ImageProps, "onError"> {
  fallback: ReactNode;
}

export function SafeImage({ fallback, alt, ...props }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return <>{fallback}</>;
  }

  return (
    <Image
      {...props}
      alt={alt}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}
