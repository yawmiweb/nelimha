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
    <section className="story-strip" aria-label="ستوري المدرسين">
      {stories.map((s) => (
        <Link key={s.id} href={`/app/student/story/${s.id}`} className={`story-card${s.viewed ? " is-seen" : ""}`}>
          <StoryRing name={s.teacher_name} assetId={s.asset_id} seen={s.viewed} />
          <span className="story-name">{s.teacher_name}</span>
        </Link>
      ))}
    </section>
  );
}
