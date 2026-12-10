import { NextRequest, NextResponse } from "next/server";

// 광고 방문(visit)과 신청 문의 클릭(contact)을 campaign_events 테이블에 저장한다.
// 개인정보는 받지 않는다: 이벤트 종류, 페이지 경로, UTM 꼬리표만 저장.

const EVENTS = new Set(["visit", "contact"]);

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 100);
  return trimmed.length > 0 ? trimmed : null;
}

export async function POST(req: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "not_configured" }, { status: 501 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const event = clean(payload.event);
  if (!event || !EVENTS.has(event)) {
    return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  }

  const res = await fetch(`${url}/rest/v1/campaign_events`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      event,
      path: clean(payload.path),
      utm_source: clean(payload.utm_source),
      utm_medium: clean(payload.utm_medium),
      utm_campaign: clean(payload.utm_campaign),
      utm_content: clean(payload.utm_content),
    }),
  });

  if (!res.ok) {
    return NextResponse.json({ error: "request_failed" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
