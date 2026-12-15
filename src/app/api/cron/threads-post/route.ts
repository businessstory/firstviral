import { NextRequest, NextResponse } from "next/server";
import { isAdminBasicAuth } from "@/lib/adminAuth";
import { SAJU_THREADS_QUEUE } from "@/data/threads-saju-queue";

// 사주 쓰레드 계정 자동 발행. vercel.json 크론이 하루 10번(slot=1~10) 이 라우트를 부른다.
// 상태 저장용 DB 없이 동작한다: 계정의 최근 글을 읽어서 대기열(SAJU_THREADS_QUEUE)의
// 어디까지 올라갔는지 찾고, 그다음 글 하나를 올린다. 그래서 같은 글이 두 번 올라가지 않는다.
//
// 필요한 Vercel 환경변수: THREADS_USER_ID, THREADS_ACCESS_TOKEN (없으면 아무것도 올리지 않음)
// 문제가 생기면(토큰 만료, 발행 실패, 글 소진 임박) ALERT_TO로 경고 메일을 보낸다.

export const maxDuration = 60;

const API = "https://graph.threads.net/v1.0";
const ALERT_TO = "tlawjdgur11@naver.com";
const LOW_QUEUE_WARNING = 20; // 남은 글이 이 개수 이하면 하루 첫 발행 때 알림

function normalize(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

async function sendAlert(subject: string, body: string) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "비즈니스 스토리 <noreply@businessstory.co.kr>",
      to: [ALERT_TO],
      subject: `[사주 쓰레드] ${subject}`,
      html: `<div style="font-family:-apple-system,sans-serif;font-size:14px;line-height:1.7;white-space:pre-line;">${body}</div>`,
    }),
  }).catch(() => {});
}

// 최근 글을 최신순으로 보고, 대기열에 있는 글 중 가장 최근에 올라간 것의 위치를 찾는다.
async function lastPostedIndex(userId: string, token: string): Promise<number> {
  const res = await fetch(`${API}/${userId}/threads?fields=text,timestamp&limit=50&access_token=${token}`);
  if (!res.ok) throw new Error(`list ${res.status}: ${await res.text()}`);
  const { data } = (await res.json()) as { data: { text?: string }[] };
  const indexByText = new Map(SAJU_THREADS_QUEUE.map((t, i) => [normalize(t), i]));
  for (const post of data) {
    const idx = post.text ? indexByText.get(normalize(post.text)) : undefined;
    if (idx !== undefined) return idx;
  }
  return -1; // 아직 대기열 글이 하나도 안 올라감
}

async function publish(userId: string, token: string, text: string): Promise<string> {
  const create = await fetch(`${API}/${userId}/threads`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ media_type: "TEXT", text, access_token: token }),
  });
  if (!create.ok) throw new Error(`create ${create.status}: ${await create.text()}`);
  const { id: creationId } = (await create.json()) as { id: string };

  const pub = await fetch(`${API}/${userId}/threads_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ creation_id: creationId, access_token: token }),
  });
  if (!pub.ok) throw new Error(`publish ${pub.status}: ${await pub.text()}`);
  const { id } = (await pub.json()) as { id: string };
  return id;
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const isCron = authHeader === `Bearer ${process.env.CRON_SECRET}`;
  if (!isCron && !isAdminBasicAuth(authHeader)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const userId = process.env.THREADS_USER_ID;
  const token = process.env.THREADS_ACCESS_TOKEN;
  if (!userId || !token) {
    // 아직 쓰레드 연결 전: 정상적인 대기 상태라 경고 메일은 보내지 않는다.
    return NextResponse.json({ status: "not_configured" }, { status: 501 });
  }

  const slot = Number(req.nextUrl.searchParams.get("slot") ?? "0");

  try {
    const last = await lastPostedIndex(userId, token);
    const next = last + 1;
    const remaining = SAJU_THREADS_QUEUE.length - next;

    if (remaining <= 0) {
      await sendAlert("올릴 글이 다 떨어졌어요", "준비해 둔 사주 글을 전부 올렸어요.\nClaude에게 \"사주 쓰레드 글 더 써줘\"라고 말하면 채워 드려요.\n그전까지는 자동 발행이 멈춰 있어요.");
      return NextResponse.json({ status: "queue_empty" });
    }

    const postId = await publish(userId, token, SAJU_THREADS_QUEUE[next]);

    if (slot === 1 && remaining - 1 <= LOW_QUEUE_WARNING) {
      await sendAlert(
        `남은 글 ${remaining - 1}개`,
        `준비해 둔 사주 글이 ${remaining - 1}개 남았어요 (하루 10개씩 올라가요).\nClaude에게 "사주 쓰레드 글 더 써줘"라고 말해 주세요.`
      );
    }

    return NextResponse.json({ status: "published", index: next, postId, remaining: remaining - 1 });
  } catch (e) {
    const message = String(e);
    const expired = /OAuthException|190|expired|Session has expired/i.test(message);
    await sendAlert(
      expired ? "토큰이 만료돼서 발행이 멈췄어요" : "글 발행에 실패했어요",
      expired
        ? "쓰레드 접속 토큰이 만료됐어요. 새 토큰을 발급해서 Vercel 환경변수 THREADS_ACCESS_TOKEN을 바꿔야 해요.\nClaude에게 \"쓰레드 토큰 만료됐대\"라고 말해 주세요."
        : `발행 중 오류가 났어요. Claude에게 이 메일 내용을 보여 주세요.\n\n${message.slice(0, 500)}`
    );
    return NextResponse.json({ status: "failed", error: message }, { status: 502 });
  }
}
