"use client";

// 광고(UTM)로 들어온 방문과 "신청 문의" 버튼 클릭을 우리 DB(campaign_events)에 기록한다.
// 매일 아침 캠페인별 클릭수·문의수 리포트(/api/cron/campaign-report)가 이 기록을 센다.

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>;

const STORAGE_KEY = "bs_utm";
const VISIT_SENT_KEY = "bs_utm_visit_sent";

function send(event: "visit" | "contact", utm: Utm) {
  const body = JSON.stringify({ event, path: window.location.pathname, ...utm });
  // 새 탭이 열리거나 페이지를 떠나도 전송이 끊기지 않도록 sendBeacon을 먼저 쓴다.
  if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
  fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}

function storedUtm(): Utm {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}") as Utm;
  } catch {
    return {};
  }
}

// 페이지에 들어올 때 호출: 주소에 UTM이 있으면 이번 방문(탭)에 기억하고, 캠페인당 한 번만 방문을 기록한다.
export function captureUtmVisit() {
  const params = new URLSearchParams(window.location.search);
  if (!params.get("utm_campaign")) return;

  const utm: Utm = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key);
    if (value) utm[key] = value.slice(0, 100);
  }
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(utm));

  // 새로고침할 때마다 클릭수가 늘지 않게, 같은 탭에서 같은 캠페인은 한 번만 센다.
  if (sessionStorage.getItem(VISIT_SENT_KEY) === utm.utm_campaign) return;
  sessionStorage.setItem(VISIT_SENT_KEY, utm.utm_campaign ?? "");
  send("visit", utm);
}

// "신청 문의" 버튼을 눌렀을 때 호출: 이 사람이 들어온 캠페인과 함께 문의를 기록한다.
export function recordContact() {
  send("contact", storedUtm());
}
