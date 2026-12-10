-- 무료 자료 신청(리드) 저장 테이블
CREATE TABLE leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  lead_magnet TEXT NOT NULL,            -- 어떤 자료를 신청했는지 (free_pdf_selfcheck / free_course / threads_pdf / template_selfcheck / template_vod)
  status TEXT NOT NULL DEFAULT 'pending', -- pending(대기중) / done(완료)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 이미 leads 테이블을 만든 상태라면(재실행 시 CREATE TABLE은 에러가 나므로) 아래 줄만 실행하세요.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

-- 누구나(사이트 방문자) 신청 폼을 통해 insert만 가능하도록 허용
CREATE POLICY "Anyone can insert" ON leads
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- ============================================================
-- 이메일 자동 발송 (DB 트리거)
-- leads 테이블에 새 행이 저장되는 순간, 관리자에게는 즉시,
-- 신청자에게는 1분 뒤 확인 메일을 Resend로 자동 발송합니다.
-- ============================================================

-- 1. 외부 HTTP 호출을 위한 확장 기능 활성화
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2. Resend API 키를 Vault(암호화 저장소)에 보관 (평문으로 테이블/함수에 남기지 않기 위함)
--    이미 등록했다면 이 줄은 에러가 나도 무시하고 넘어가면 됩니다.
--    아래 'YOUR_RESEND_API_KEY' 자리에 실제 발급받은 Resend API 키를 붙여넣고 실행하세요.
SELECT vault.create_secret('YOUR_RESEND_API_KEY', 'resend_api_key');

-- 3. 트리거 함수: leads에 행이 추가되면 실행됨
CREATE OR REPLACE FUNCTION public.handle_new_lead()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  resend_key TEXT;
  admin_email TEXT := 'tlawjdgur11@naver.com';
  magnet_label TEXT;
  resource_html TEXT;
BEGIN
  SELECT decrypted_secret INTO resend_key
  FROM vault.decrypted_secrets
  WHERE name = 'resend_api_key';

  magnet_label := CASE NEW.lead_magnet
    WHEN 'free_pdf_selfcheck' THEN '인스타그램 자가진단 템플릿 (무료 PDF)'
    WHEN 'free_course' THEN '인스타그램 수익화 무료 강의'
    WHEN 'threads_pdf' THEN '쓰레드 성장 무료 PDF'
    WHEN 'template_selfcheck' THEN '인스타그램 자가진단 템플릿 (노마드 템플릿)'
    WHEN 'template_vod' THEN '인스타그램 수익화 강의 VOD'
    ELSE NEW.lead_magnet
  END;

  -- 리드 자석별 실제 자료 링크 (버튼으로 노출)
  resource_html := CASE NEW.lead_magnet
    WHEN 'free_pdf_selfcheck' THEN
      '<a href="https://drive.google.com/file/d/1b5ogMvOt6gGLBqfRK1YKN1C7BOTz-pdQ/view?usp=sharing" target="_blank" style="display:inline-block;margin-top:16px;padding:12px 24px;background:#2f8f5b;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:bold;">자가진단 템플릿 받기</a>'
    WHEN 'free_course' THEN
      '<a href="https://www.youtube.com/watch?v=YtbnylHKvHI" target="_blank" style="display:inline-block;margin-top:16px;padding:12px 24px;background:#2f8f5b;color:#ffffff;text-decoration:none;border-radius:999px;font-weight:bold;">무료 강의 보러 가기</a>'
    WHEN 'threads_pdf' THEN
      '<p style="margin-top:16px;color:#666;">자료를 준비 중이에요. 완성되는 대로 이 이메일로 바로 보내드릴게요!</p>'
    ELSE ''
  END;

  -- 관리자 즉시 알림
  PERFORM net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || resend_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', '퍼스트 바이럴 <noreply@businessstory.co.kr>',
      'to', jsonb_build_array(admin_email),
      'subject', '새 신청 도착 - ' || magnet_label,
      'html', '<p>이름: ' || NEW.name || '</p><p>이메일: ' || NEW.email || '</p><p>연락처: ' || NEW.phone || '</p>'
    )
  );

  -- 신청자에게 1분 뒤 확인 메일
  PERFORM net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || resend_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', '퍼스트 바이럴 <noreply@businessstory.co.kr>',
      'to', jsonb_build_array(NEW.email),
      'subject', '[퍼스트 바이럴] 신청이 접수됐어요!',
      'html', '<p>안녕하세요 ' || NEW.name || '님,</p><p><strong>' || magnet_label || '</strong> 신청이 접수됐어요!</p>' || resource_html,
      'scheduledAt', 'in 1 min'
    )
  );

  RETURN NEW;
END;
$$;

-- 4. 트리거 등록
DROP TRIGGER IF EXISTS on_lead_created ON leads;
CREATE TRIGGER on_lead_created
  AFTER INSERT ON leads
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_lead();

-- ============================================================
-- 인기 콘텐츠 랭킹 (/trends)
-- Vercel Cron이 매일 Apify로 카테고리별 인스타그램 인기 게시물을 수집해
-- 이 테이블에 저장하고, /trends 페이지가 이 테이블을 읽어 보여줍니다.
-- ============================================================

CREATE TABLE trending_reels (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category TEXT NOT NULL,              -- beauty / food / fitness / influencer / selfdev
  post_url TEXT NOT NULL UNIQUE,        -- 중복 저장 방지 (매일 갱신 시 upsert 기준)
  account_handle TEXT,
  thumbnail_url TEXT,
  caption TEXT,
  like_count BIGINT,
  view_count BIGINT,
  comment_count BIGINT,
  posted_at TIMESTAMP WITH TIME ZONE,
  scraped_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE trending_reels ENABLE ROW LEVEL SECURITY;

-- 누구나(사이트 방문자) 조회만 가능 (쓰기는 service_role 키로 서버에서만)
CREATE POLICY "Anyone can read trending reels" ON trending_reels
  FOR SELECT
  TO anon
  USING (true);

-- ============================================================
-- 추적 계정 목록 (팔로워 1만+ 실계정, 카테고리별로 큐레이션)
-- /api/cron/discover-accounts 가 Apify로 실제 팔로워 수를 확인해서 채워넣고,
-- /api/cron/sync-trends 가 이 계정들의 최근 게시물을 긁어서 trending_reels에 저장하는 데 씁니다.
-- 관리자 페이지(/admin-952988)에서 목록을 확인할 수 있어요.
-- ============================================================

CREATE TABLE tracked_accounts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category TEXT NOT NULL,
  username TEXT NOT NULL,
  follower_count BIGINT,
  full_name TEXT,
  profile_pic_url TEXT,
  discovered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (category, username)
);

ALTER TABLE tracked_accounts ENABLE ROW LEVEL SECURITY;
-- 관리자 페이지만 service_role 키로 읽음. 공개 조회 정책은 두지 않습니다.

-- ============================================================
-- Apify 실행 추적 (비동기 수집용)
-- /api/cron/sync-trends 가 Apify 수집을 "시작"만 하고 여기 기록해두면,
-- /api/cron/collect-trends 가 나중에 와서 완료된 결과를 가져갑니다.
-- (Vercel 함수 실행시간 제한 때문에 결과를 기다리지 않고 비동기로 처리)
-- ============================================================

CREATE TABLE apify_runs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category TEXT NOT NULL,
  run_id TEXT NOT NULL,
  dataset_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',  -- pending / done / failed
  purpose TEXT NOT NULL DEFAULT 'trends',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE apify_runs ENABLE ROW LEVEL SECURITY;
-- service_role 키로만 접근. 공개 조회 정책은 두지 않습니다.

-- ============================================================
-- 뉴스레터 (/48)
-- 관리자 페이지(/admin-952988/newsletter)에서 작성하면 여기 저장되고,
-- 공개 페이지(/48)에서 누구나 볼 수 있습니다.
-- ※ 이미 card_news 테이블을 만드셨다면 아래 대신 이 3줄만 실행하세요:
--   ALTER TABLE card_news RENAME TO newsletter_posts;
--   ALTER TABLE newsletter_posts RENAME COLUMN cover_image_url TO thumbnail_url;
--   ALTER POLICY "Anyone can read card news" ON newsletter_posts RENAME TO "Anyone can read newsletter posts";
-- ============================================================

CREATE TABLE newsletter_posts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  thumbnail_url TEXT,
  published_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE newsletter_posts ENABLE ROW LEVEL SECURITY;

-- 누구나(사이트 방문자) 조회만 가능 (쓰기는 service_role 키로 서버에서만)
CREATE POLICY "Anyone can read newsletter posts" ON newsletter_posts
  FOR SELECT
  TO anon
  USING (true);

-- ============================================================
-- 이미지 업로드용 Storage 버킷 (뉴스레터 썸네일 등)
-- ============================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('newsletter-images', 'newsletter-images', true)
ON CONFLICT (id) DO NOTHING;

-- ============================================================
-- leads 테이블에 개인정보 수집/광고성 정보 수신 동의 여부 추가
-- ============================================================

ALTER TABLE leads ADD COLUMN IF NOT EXISTS agree_privacy BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS agree_marketing BOOLEAN NOT NULL DEFAULT false;

-- ============================================================
-- "인스타그램 100만 뷰 공식 3가지 PDF" 전용 신청 폼 (/261/million-views)
-- 이름/연락처/신청 이유만 받고, 책자는 연락처로 수동 발송합니다.
-- ============================================================

CREATE TABLE pdf_applications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  reason TEXT NOT NULL,
  agree_privacy BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE pdf_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert pdf applications" ON pdf_applications
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- 신청 들어오면 관리자에게 즉시 이메일 알림 (책자를 수동으로 보내야 하니까)
CREATE OR REPLACE FUNCTION public.handle_new_pdf_application()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  resend_key TEXT;
  admin_email TEXT := 'tlawjdgur11@naver.com';
BEGIN
  SELECT decrypted_secret INTO resend_key
  FROM vault.decrypted_secrets
  WHERE name = 'resend_api_key';

  PERFORM net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || resend_key,
      'Content-Type', 'application/json'
    ),
    body := jsonb_build_object(
      'from', '퍼스트 바이럴 <noreply@businessstory.co.kr>',
      'to', jsonb_build_array(admin_email),
      'subject', '새 PDF 신청 도착 - ' || NEW.name,
      'html', '<p>이름: ' || NEW.name || '</p><p>연락처: ' || NEW.phone || '</p><p>신청 이유: ' || NEW.reason || '</p>'
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_pdf_application_created ON pdf_applications;
CREATE TRIGGER on_pdf_application_created
  AFTER INSERT ON pdf_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_pdf_application();

-- ============================================================
-- 추적 계정 중복 방지 강화: 같은 계정이 카테고리를 바꿔서 또 등록되는 것도 막기
-- (기존엔 카테고리+계정 조합만 막아서, 같은 계정이 다른 카테고리로 중복 등록될 수 있었음)
-- ============================================================

ALTER TABLE tracked_accounts DROP CONSTRAINT IF EXISTS tracked_accounts_category_username_key;
ALTER TABLE tracked_accounts ADD CONSTRAINT tracked_accounts_username_key UNIQUE (username);

-- ============================================================
-- instagrapi 기반 대량 계정 스크래퍼용 (scraper/ 폴더, 별도 무료 서버에서 실행)
-- Apify와 별개로 동작하며, 같은 tracked_accounts / trending_reels 테이블을 공유합니다.
-- last_synced_at: 어떤 계정을 먼저 동기화할지(오래된 순) 정렬하는 데 사용
-- scraper_state: 해시태그 탐색 커서 등 스크래퍼 진행 상태 저장
-- ============================================================

ALTER TABLE tracked_accounts ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMP WITH TIME ZONE;

CREATE TABLE IF NOT EXISTS scraper_state (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE scraper_state ENABLE ROW LEVEL SECURITY;
-- service_role 키로만 접근 (스크래퍼 서버 전용). 공개 정책 없음.

-- 광고 캠페인 추적 (2026-12): UTM으로 들어온 방문(visit)과 "신청 문의" 버튼 클릭(contact)
-- 매일 아침 10시 /api/cron/campaign-report 가 캠페인별로 세어 이메일로 보낸다.
-- 서버(API 라우트)만 service role 키로 읽고 쓰므로 anon 정책은 만들지 않는다.
CREATE TABLE IF NOT EXISTS campaign_events (
  id BIGSERIAL PRIMARY KEY,
  event TEXT NOT NULL CHECK (event IN ('visit', 'contact')),
  path TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
ALTER TABLE campaign_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS campaign_events_created_at_idx ON campaign_events (created_at);
