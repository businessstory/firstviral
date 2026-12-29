// 구조화 데이터(schema.org). 검색엔진과 AI가 회사·서비스·글 정보를 정확히 읽게 한다.
// "<"를 이스케이프해서 데이터 안의 문자열이 </script>로 태그를 닫지 못하게 한다.
export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
