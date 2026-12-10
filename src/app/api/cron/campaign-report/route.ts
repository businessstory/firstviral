import { NextRequest, NextResponse } from "next/server";
import { isAdminBasicAuth } from "@/lib/adminAuth";

// 매일 아침 10시(KST) 캠페인별 클릭수·문의수를 관리자 이메일로 보낸다. (vercel.json 크론: 0 1 * * * UTC)
// 클릭수 = 광고 링크(UTM)로 사이트에 실제 도착한 방문 수, 문의수 = "신청 문의" 버튼 클릭 수.

export const maxDuration = 60;

// utm_campaign 값 → 리포트에 보일 이름. 여기에 없는 캠페인은 값 그대로 표시한다.
const CAMPAIGN_LABELS: Record<string, string> = {
  diag29000: "판매 캠페인",
  diag29000_traffic: "트래픽 캠페인",
};
const MAIN_CAMPAIGNS = Object.keys(CAMPAIGN_LABELS);
const NO_CAMPAIGN = "(광고 외)";

// 리포트를 받을 이메일
const REPORT_TO = "tlawjdgur11@naver.com";

type Row = { event: "visit" | "contact"; utm_campaign: string | null; created_at: string };
type Counts = { visits: number; contacts: number };

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// 한국 시간 기준 "어제 0시 ~ 오늘 0시"를 UTC 시각으로 돌려준다.
function yesterdayRangeKst(now: Date) {
  const kstMidnightToday = Math.floor((now.getTime() + KST_OFFSET_MS) / DAY_MS) * DAY_MS - KST_OFFSET_MS;
  const start = new Date(kstMidnightToday - DAY_MS);
  const end = new Date(kstMidnightToday);
  const label = new Date(start.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
  return { start, end, label };
}

async function fetchRows(supabaseUrl: string, serviceKey: string): Promise<Row[]> {
  const rows: Row[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/campaign_events?select=event,utm_campaign,created_at&order=id.asc`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          Range: `${offset}-${offset + pageSize - 1}`,
        },
      }
    );
    if (!res.ok) throw new Error(`supabase ${res.status}`);
    const page = (await res.json()) as Row[];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

function tally(rows: Row[]): Map<string, Counts> {
  const map = new Map<string, Counts>();
  for (const campaign of MAIN_CAMPAIGNS) map.set(campaign, { visits: 0, contacts: 0 });
  for (const row of rows) {
    const key = row.utm_campaign ?? NO_CAMPAIGN;
    const counts = map.get(key) ?? { visits: 0, contacts: 0 };
    if (row.event === "visit") counts.visits += 1;
    else counts.contacts += 1;
    map.set(key, counts);
  }
  return map;
}

function rate(c: Counts) {
  return c.visits > 0 ? `${((c.contacts / c.visits) * 100).toFixed(1)}%` : "-";
}

function tableHtml(title: string, map: Map<string, Counts>) {
  const keys = [...MAIN_CAMPAIGNS, ...[...map.keys()].filter((k) => !MAIN_CAMPAIGNS.includes(k)).sort()];
  const cell = "padding:8px 12px;border-bottom:1px solid #e5e5e5;";
  const rowsHtml = keys
    .map((key) => {
      const c = map.get(key)!;
      const name = CAMPAIGN_LABELS[key] ?? key;
      const visits = key === NO_CAMPAIGN ? "-" : String(c.visits);
      const conv = key === NO_CAMPAIGN ? "-" : rate(c);
      return `<tr><td style="${cell}">${name}</td><td style="${cell}text-align:right;">${visits}</td><td style="${cell}text-align:right;">${c.contacts}</td><td style="${cell}text-align:right;">${conv}</td></tr>`;
    })
    .join("");
  return `
    <h3 style="margin:24px 0 8px;font-size:16px;">${title}</h3>
    <table style="border-collapse:collapse;width:100%;font-size:14px;">
      <tr style="background:#f5f5f7;"><th style="${cell}text-align:left;">캠페인</th><th style="${cell}text-align:right;">클릭수</th><th style="${cell}text-align:right;">문의수</th><th style="${cell}text-align:right;">문의율</th></tr>
      ${rowsHtml}
    </table>`;
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const isCron = authHeader === `Bearer ${process.env.CRON_SECRET}`;
  if (!isCron && !isAdminBasicAuth(authHeader)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!supabaseUrl || !serviceKey || !resendKey) {
    return NextResponse.json({ error: "not_configured" }, { status: 501 });
  }

  let rows: Row[];
  try {
    rows = await fetchRows(supabaseUrl, serviceKey);
  } catch (e) {
    return NextResponse.json({ error: "fetch_failed", detail: String(e) }, { status: 502 });
  }

  const { start, end, label } = yesterdayRangeKst(new Date());
  const yesterdayRows = rows.filter((r) => {
    const t = new Date(r.created_at).getTime();
    return t >= start.getTime() && t < end.getTime();
  });
  const daily = tally(yesterdayRows);
  const total = tally(rows);

  const html = `
    <div style="font-family:-apple-system,'Apple SD Gothic Neo',sans-serif;color:#1d1d1f;max-width:560px;">
      <h2 style="margin:0 0 4px;font-size:20px;">광고 캠페인 리포트</h2>
      <p style="margin:0;color:#6e6e73;font-size:13px;">${label} (어제 하루, 한국 시간)</p>
      ${tableHtml("어제 하루", daily)}
      ${tableHtml("광고 시작 이후 누적", total)}
      <p style="margin:24px 0 0;color:#6e6e73;font-size:12px;line-height:1.6;">
        클릭수: 광고 링크로 사이트(businessstory.co.kr)에 실제 도착한 수. 메타 광고 관리자의 "링크 클릭"보다 조금 적게 나오는 게 정상이에요.<br>
        문의수: "인스타 컨설팅 신청 문의하기" 버튼을 누른 수. (광고 외) = 광고가 아닌 경로(인스타 프로필 링크 등)로 와서 문의한 수.
      </p>
    </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "비즈니스 스토리 <noreply@businessstory.co.kr>",
      to: [REPORT_TO],
      subject: `[광고 리포트] ${label} 판매·트래픽 캠페인 클릭수·문의수`,
      html,
    }),
  });

  if (!res.ok) {
    return NextResponse.json({ error: "email_failed", detail: await res.text() }, { status: 502 });
  }
  return NextResponse.json({ ok: true, date: label, rows: rows.length });
}
