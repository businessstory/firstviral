// /llms.txt: AI 검색이 비즈니스 스토리를 빠르게 이해하도록 회사·서비스·주요 페이지를 요약한다 (llmstxt.org 형식).
import { PUBLIC_PAGES, SITE, absUrl } from "@/lib/site";
import { getNewsletterPosts } from "@/lib/supabase";

export const revalidate = 3600;

export async function GET() {
  const posts = (await getNewsletterPosts().catch(() => [])).slice(0, 30);
  const lines = [
    `# ${SITE.name} (${SITE.nameEn})`,
    "",
    `> ${SITE.description}`,
    "",
    "비즈니스 스토리는 인스타그램·쓰레드로 실제 수익을 만들고 싶은 개인, 자영업자, 1인 사업가를 위한 SNS 마케팅 교육·컨설팅 회사입니다.",
    `대표는 ${SITE.founder}(비토리)이며, 서울 서초구 오프라인 또는 ZOOM으로 1:1 컨설팅을 진행합니다.`,
    "",
    "## 핵심 서비스",
    "- 1:1 인스타그램 수익화 컨설팅 (2시간, 오프라인/ZOOM): 750회 이상 진행. 계정을 직접 보고 콘셉트·콘텐츠·수익화 방향을 잡아 줍니다.",
    "- 인스타그램 PDF 3종: 10만 팔로워를 위한 인스타그램 성공공식, 인스타그램 AI 프롬프트 자동화 + AI 5종, 캐러셀로 100만 뷰 A–Z.",
    "- 릴스 트렌드 랭킹: 카테고리별로 지금 인스타그램에서 조회수가 높은 릴스를 매일 자동 업데이트합니다.",
    "- 비토리 칼럼: 조회수 수십만~수천만 회 릴스·쇼츠의 구조와 후킹을 분석합니다.",
    "- 무료 자료: 클로드 프롬프트, 캐러셀 프롬프트, 인스타그램 자가진단 템플릿, 수익화 무료 강의.",
    "",
    "## 성과 사례 (수강생 계정 릴스 조회수 변화)",
    "- 289회 → 289.8만 회",
    "- 263회 → 105.9만 회",
    "- 243회 → 111.3만 회",
    "- 1,863회 → 36.2만 회",
    "",
    "## 주요 페이지",
    ...PUBLIC_PAGES.map((p) => `- [${p.title}](${absUrl(p.path)}): ${p.desc}`),
    "",
    ...(posts.length ? ["## 최근 칼럼", ...posts.map((p) => `- [${p.title}](${absUrl(`/48/${p.id}`)})`), ""] : []),
    "## 공식 채널",
    `- 인스타그램 (비토리): ${SITE.instagram}`,
    `- 유튜브 (비토리): ${SITE.youtube}`,
    "",
    "## 연락처",
    `- 웹사이트: ${SITE.url}`,
    `- 카카오톡 오픈채팅: ${SITE.kakao}`,
    `- 이메일: ${SITE.email}`,
    `- 주소: 서울 서초구 ${SITE.address.streetAddress}`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
