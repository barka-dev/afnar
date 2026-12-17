"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { track } from "@/lib/meta-pixel";

/**
 * Sends a Meta Pixel PageView on every page change inside the site.
 * The first page's PageView is sent by the loader (PIXEL_LOADER, in the root layout).
 */
export default function MetaPixel() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    track("PageView");
  }, [pathname]);

  return null;
}
