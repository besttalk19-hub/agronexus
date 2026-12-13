"use client";

import { useState } from "react";
import Image from "next/image";

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  sizes?: string;
  priority?: boolean;
}

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackTitle,
  sizes = "(max-width: 1024px) 100vw, 65vw",
  priority = false,
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#141E17] via-[#1B2B20] to-[#0E1510] text-[#CBD5CD] ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          className="w-24 h-24 opacity-30 mb-3"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M10 92 C 32 70, 56 68, 110 84"
            stroke="#74A886"
            strokeWidth="1.2"
          />
          <path
            d="M10 74 C 36 52, 64 50, 110 66"
            stroke="#74A886"
            strokeWidth="1.2"
          />
          <path
            d="M10 56 C 40 34, 72 34, 110 48"
            stroke="#C89B4B"
            strokeWidth="1.2"
          />
        </svg>
        <span className="text-xs font-medium tracking-wide text-[#9EB0A3] px-4 text-center">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
