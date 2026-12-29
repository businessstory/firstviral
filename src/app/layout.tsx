import type { Metadata } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import MetaPixel from "@/components/MetaPixel";
import JsonLd from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "비즈니스 스토리 | 인스타그램·쓰레드 수익화 1:1 컨설팅", template: "%s | 비즈니스 스토리" },
  description: SITE.description,
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: SITE.name, locale: "ko_KR", url: SITE.url, description: SITE.description },
};

// 회사·사이트 정보 (모든 페이지 공통)
const organizationLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE.url}/#organization`,
      name: SITE.name,
      alternateName: [SITE.nameEn, "비토리"],
      url: SITE.url,
      description: SITE.description,
      email: SITE.email,
      founder: { "@type": "Person", name: SITE.founder, alternateName: "비토리", sameAs: [SITE.instagram, SITE.youtube] },
      address: { "@type": "PostalAddress", ...SITE.address },
      sameAs: [SITE.instagram, SITE.youtube, SITE.kakao],
      knowsAbout: ["인스타그램 마케팅", "인스타그램 수익화", "릴스", "쓰레드", "캐러셀", "SNS 마케팅", "AI 콘텐츠 자동화"],
    },
    { "@type": "WebSite", "@id": `${SITE.url}/#website`, url: SITE.url, name: SITE.name, inLanguage: "ko-KR", publisher: { "@id": `${SITE.url}/#organization` } },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        <link rel="stylesheet" as="style" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css" />
      </head>
      <body className="min-h-full flex flex-col font-pretendard">
        <JsonLd data={organizationLd} />
        {children}
        <Analytics />
        <MetaPixel />
        <Script id="microsoft-clarity" strategy="afterInteractive">
          {`
            (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
            })(window, document, "clarity", "script", "yf4a3plr78");
          `}
        </Script>
      </body>
    </html>
  );
}
