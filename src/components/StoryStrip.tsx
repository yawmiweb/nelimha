import Link from "next/link";
import { StoryRing } from "./StoryRing";
import type { StudentStory } from "@/lib/stories";

/**
 * شريط الستوري فوق رئيسية الطالب: دايرة لكل مدرس، النقطة الملوّنة معناها
 * ستوري لسه ماشافهوش. الضغط بيفتح الستوري نفسه.
 */
export function StoryStrip({ stories }: { stories: StudentStory[] }) {
  if (!stories.length) return null;
  return (
    <section className="story-block" aria-label="ستوري المدرسين">
      {/* عنوان واضح: الدواير دي ستوري المدرسين، مش حساب الطالب نفسه */}
      <div className="story-block-head">
        <span className="xs strong">ستوري المدرسين</span>
        <span className="xs muted">اضغط على أي دايرة تشوف الستوري</span>
      </div>
      <div className="story-strip">
      {stories.map((s) => (
        <Link key={s.id} href={`/app/student/story/${s.id}`} className={`story-card${s.viewed ? " is-seen" : ""}`}>
          <StoryRing name={s.teacher_name} assetId={s.asset_id} seen={s.viewed} />
          <span className="story-name">{s.teacher_name}</span>
        </Link>
      ))}
      </div>
    </section>
  );
}
