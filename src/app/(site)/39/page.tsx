import YouTubeEmbed from "@/components/YouTubeEmbed";
import ReviewsList from "@/components/ReviewsList";
import PageTitle from "@/components/PageTitle";

export const metadata = {
  title: "수강생 후기",
  description: "비즈니스 스토리 수강생들이 직접 말하는 인스타그램 계정 변화와 컨설팅 후기.",
};

// 실제 편집 완료된 후기 영상
const featured = {
  youtubeId: "FQKgCmWbMz0",
  overline: "수강생 후기",
  title: "비즈니스 스토리와 함께한 이야기",
};

// TODO: 영상 편집이 끝나는 대로 이름 옆에 유튜브 ID를 추가해서 실제 영상으로 교체하세요.
const studentNames = [
  "박태준 대표님",
  "기정혁님",
  "염인선 대표님",
  "김태린님",
  "김은경 대표님",
  "김예린님",
  "박미경님",
  "한송이님",
  "박금동 대표님",
  "강현민 대표님",
];

export default function ReviewsPage() {
  return (
    <>
      <PageTitle eyebrow="REVIEW" title="수강생 후기" desc="달라진 이야기를 직접 들어보세요." />
      <section className="bg-brand-50">
        <div className="mx-auto max-w-6xl px-5 pb-20">
          <div className="grid gap-6 rounded-[18px] bg-white p-4 md:p-6 lg:grid-cols-[1.4fr_1fr]">
            <YouTubeEmbed youtubeId={featured.youtubeId} title={featured.title} overline={featured.overline} />
            <ReviewsList names={studentNames} />
          </div>
        </div>
      </section>
    </>
  );
}
