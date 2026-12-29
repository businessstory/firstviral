import ConsultingDetail from "@/components/ConsultingDetail";
import JsonLd from "@/components/JsonLd";
import { SITE, absUrl } from "@/lib/site";

export const metadata = {
  title: "1:1 인스타그램 수익화 컨설팅",
  description: "750회 이상 진행한 1:1 맞춤 인스타그램 수익화 컨설팅 (2시간, 오프라인/ZOOM)",
};

export default function ConsultingPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "1:1 인스타그램 수익화 컨설팅",
          serviceType: "인스타그램 마케팅 컨설팅",
          description:
            "계정을 직접 보고 수익화 방향을 잡아 주는 1:1 맞춤 인스타그램 컨설팅(2시간, 서울 서초 오프라인 또는 ZOOM). 인스타그램 성공공식·AI 프롬프트 자동화·캐러셀 100만 뷰 PDF 3종 포함.",
          provider: { "@id": `${SITE.url}/#organization` },
          areaServed: "KR",
          url: absUrl("/consulting"),
          offers: { "@type": "Offer", price: 29000, priceCurrency: "KRW", url: absUrl("/consulting"), availability: "https://schema.org/InStock" },
        }}
      />
      <ConsultingDetail />
    </>
  );
}
