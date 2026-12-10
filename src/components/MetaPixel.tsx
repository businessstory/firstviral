"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { captureUtmVisit } from "@/lib/campaignTracking";

// 메타(페이스북·인스타그램) 광고 픽셀. 픽셀 ID는 페이지 소스에 공개되는 값이라 비밀이 아니다.
const PIXEL_ID = "2198749713926321";

// 관리자 페이지 방문은 광고 데이터에 섞이지 않게 추적하지 않는다.
const EXCLUDED_PREFIXES = ["/admin-952988"];

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

// 메타 공식 기본 코드와 같은 동작: fbq 대기열을 만들고 fbevents.js를 한 번만 불러온 뒤 픽셀을 초기화한다.
function ensurePixel() {
  if (window.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;

  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);

  fbq("init", PIXEL_ID);
}

function isExcluded(pathname: string) {
  return EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

// 버튼 클릭 같은 행동을 메타에 알린다 (예: trackPixel("Contact")).
export function trackPixel(event: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined" || isExcluded(window.location.pathname)) return;
  ensurePixel();
  window.fbq?.("track", event, params);
}

// 페이지를 옮길 때마다 PageView를 보낸다 (Next.js는 페이지 이동 시 새로고침이 없어서 직접 보내야 함).
export default function MetaPixel() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || isExcluded(pathname)) return;
    captureUtmVisit();
    ensurePixel();
    window.fbq?.("track", "PageView");
  }, [pathname]);

  return null;
}
