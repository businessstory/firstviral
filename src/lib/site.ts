// 사이트 공통 정보. 검색엔진·AI 검색(robots, sitemap, llms.txt, 구조화 데이터)이 같이 쓴다.
export const SITE = {
  url: "https://www.businessstory.co.kr",
  name: "비즈니스 스토리",
  nameEn: "Business Story",
  description:
    "인스타그램·쓰레드 수익화 1:1 컨설팅. 750회 이상 컨설팅, 수강생 계정 조회수 수백 회 → 수십만~289만 회 사례. 릴스 트렌드 분석, 무료 자료, AI 프롬프트 제공.",
  founder: "심정혁",
  email: "tlawjdgur11@naver.com",
  address: {
    streetAddress: "서초대로 243 서현빌딩 4층",
    addressLocality: "서초구",
    addressRegion: "서울특별시",
    addressCountry: "KR",
  },
  businessNumber: "781-40-01405",
  kakao: "https://open.kakao.com/o/guYU4YMi",
  instagram: "https://www.instagram.com/_business.story/",
  youtube: "https://www.youtube.com/@Betory100",
} as const;

// 검색에 내보낼 공개 페이지 (관리자·로그인·API는 제외)
export const PUBLIC_PAGES = [
  { path: "/", title: "비즈니스 스토리 홈", desc: "인스타그램 수익화 컨설팅과 수강생 조회수 변화 사례", priority: 1 },
  { path: "/consulting", title: "1:1 인스타그램 수익화 컨설팅", desc: "PDF 3종 + 1:1 맞춤 컨설팅(2시간, 오프라인 서초 / ZOOM)", priority: 0.9 },
  { path: "/361", title: "클래스 & 컨설팅", desc: "인스타 PDF 3종 + 1:1 컨설팅, AI로 월 100만 원 무료강의", priority: 0.8 },
  { path: "/48", title: "비토리 칼럼", desc: "조회수 수십만~수천만 릴스·쇼츠를 분석한 칼럼", priority: 0.8 },
  { path: "/trends", title: "릴스 트렌드 랭킹", desc: "카테고리별로 지금 인스타그램에서 터지는 릴스 (매일 자동 업데이트)", priority: 0.8 },
  { path: "/261", title: "무료 자료실", desc: "클로드 프롬프트, 캐러셀 프롬프트, 인스타그램 자가진단 템플릿, 수익화 무료 강의", priority: 0.7 },
  { path: "/363", title: "인스타그램 수익화 전용 자료", desc: "자가진단 템플릿, 수익화 강의 VOD", priority: 0.6 },
  { path: "/261/million-views", title: "인스타그램 100만 뷰 공식 5가지 PDF", desc: "100만 뷰 릴스의 공통 공식 5가지를 정리한 무료 PDF", priority: 0.6 },
  { path: "/39", title: "수강생 후기", desc: "비즈니스 스토리 수강생 인터뷰와 후기", priority: 0.7 },
] as const;

export const absUrl = (path: string) => new URL(path, SITE.url).toString();
