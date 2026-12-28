import { ar, latinDigits } from "@/lib/format";
import { AccountId } from "@/components/AccountId";
import { publicId } from "@/lib/account-id";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Send } from "@/components/icons";
import { PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { CourseCard } from "@/components/CourseCard";
import { Avatar } from "@/components/ui";
import { all, get } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { followersCount, isFollowing, ratingSummary, teacherGroups } from "@/lib/profile-extras";
import { Star, Users } from "@/components/icons";
import { VerifiedName } from "@/components/VerifiedName";
import { RatingChip } from "@/components/RatingChip";
import { toggleFollowTeacherAction } from "@/app/app/student/actions";
import { num } from "@/lib/format";
import { teacherCoverUrl } from "@/lib/teacher-cover";
import { ogImageForSubject } from "@/lib/og";
import { Icon } from "@/lib/icons";
import { subjectIconKey } from "@/lib/subject-icon";
import { toneForSubject } from "@/lib/cover-tone";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const teacher = get<any>(`SELECT * FROM teacher_profiles WHERE user_id = ?`, id);
  if (!teacher) return {};
  const name = String(teacher.display_name ?? teacher.full_name ?? "مدرس");
  const title = `${name} | نِلِمّها`;
  const description = String(teacher.bio ?? `كورسات ${name} على نِلِمّها`).replace(/\s+/g, " ").slice(0, 150);
  const image = ogImageForSubject(teacher.subject ?? teacher.specialty ?? null, name);
  return {
    title, description,
    openGraph: { type: "profile", title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function TeacherPublicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const teacher = get<any>(`SELECT tp.* FROM teacher_profiles tp WHERE tp.user_id = ?`, id);
  if (!teacher || teacher.status !== "approved") notFound();
  const courses = all<any>(
    `SELECT c.*, sub.name_ar AS subject_name, g.name_ar AS grade_name, s.name_ar AS system_name,
            tp.display_name AS teacher_display, tp.theme_key
     FROM courses c LEFT JOIN subjects sub ON sub.id = c.subject_id
     LEFT JOIN grade_levels g ON g.id = c.grade_level_id
     LEFT JOIN education_systems s ON s.id = c.education_system_id
     LEFT JOIN teacher_profiles tp ON tp.user_id = c.teacher_user_id
     WHERE c.teacher_user_id = ? AND c.status = 'published' ORDER BY c.published_at DESC`, id
  );
  // الجروبات ليها قسم لوحده تحت، بنستثنيها من قايمة وسائل الدعم العادية عشان متتكررش كنص خام.
  const channels = all<any>(
    `SELECT * FROM teacher_support_channels WHERE teacher_user_id = ? AND is_public = 1 AND kind NOT IN ('group_whatsapp','group_telegram')`,
    id
  );
  const me = await getSessionUser();
  const rating = ratingSummary(id);
  const followers = followersCount(id);
  const following = me ? isFollowing(me.id, id) : false;
  const groups = teacherGroups(id);
  const back = `/teachers/${id}`;
  const cover = teacherCoverUrl(id);
  return (
    <>
      <PublicHeader />
      <div className={`theme-${teacher.theme_key} teacher-public`} style={{ background: "var(--t-bg, var(--bg))", minHeight: "60vh" }}>
        <div className="tp-cover" style={cover ? { backgroundImage: `url(${cover})` } : undefined}>
          {cover ? null : (
            <>
              <span className="tp-cover-fallback" aria-hidden="true" style={{ background: `radial-gradient(120% 160% at 88% -20%, rgba(255,255,255,.34), rgba(255,255,255,0) 58%), linear-gradient(135deg, ${toneForSubject(teacher.specialty).from}, ${toneForSubject(teacher.specialty).to})` }} />
              <span className="tp-cover-mark" aria-hidden="true"><Icon k={subjectIconKey(teacher.specialty)} size={72} /></span>
            </>
          )}
        </div>
        <div className="container tp-identity">
          <div className="tp-avatar"><Avatar name={teacher.display_name} size="lg" /></div>
          <div className="tp-id-main">
            <h1 className="tp-name">
              <VerifiedName name={teacher.display_name} verified={!!teacher.is_verified} size={20} tone="onDark" />
            </h1>
            <p className="tp-headline">{teacher.headline}</p>
            <div className="tp-stats">
              <div><strong>{num(courses.length)}</strong><span>كورس منشور</span></div>
              <div><strong>{num(followers)}</strong><span>متابع</span></div>
              <div><strong>{num(rating.count ? rating.avg : 0)}</strong><span>{rating.count ? `تقييم من ${num(rating.count)}` : "تقييم"}</span></div>
              <div><strong>{num(teacher.years_experience)}</strong><span>سنة خبرة</span></div>
            </div>
            <div className="tp-idchip"><AccountId id={publicId(teacher.id, ["teacher"])} /></div>
          </div>
          <div className="tp-actions">
            {me && me.id !== teacher.user_id ? (
              <form action={toggleFollowTeacherAction}>
                <input type="hidden" name="teacherId" value={teacher.user_id} />
                <input type="hidden" name="back" value={back} />
                <button className={`btn btn-sm ${following ? "btn-outline" : "btn-primary"}`} type="submit">
                  {following ? "إلغاء المتابعة" : "متابعة"}
                </button>
              </form>
            ) : null}
          </div>
        </div>
        {channels.length > 0 || groups.length > 0 ? (
          <div className="container">
            <div className="tp-support-row">
              {channels.filter((c) => c.kind === "whatsapp" || c.kind === "telegram").map((c) => (
                <a key={c.id} href={c.value} target="_blank" rel="noreferrer" className="tp-chip">
                  {c.kind === "whatsapp" ? <MessageCircle size={14} /> : <Send size={14} />} {c.label || (c.kind === "whatsapp" ? "واتساب" : "تليجرام")}
                </a>
              ))}
              {channels.filter((c) => c.kind !== "whatsapp" && c.kind !== "telegram").map((c) => (
                <span key={c.id} className="tp-chip tp-chip-static"><span className="xs muted">{c.label}</span> {latinDigits(c.value)}</span>
              ))}
              {groups.map((g: any) => (
                <a key={g.id} href={g.value} target="_blank" rel="noreferrer" className="tp-chip">
                  {g.kind === "group_whatsapp" ? <MessageCircle size={14} /> : <Send size={14} />} {g.kind === "group_whatsapp" ? "جروب واتساب" : "جروب تليجرام"}
                </a>
              ))}
            </div>
          </div>
        ) : null}
        <main className="container" style={{ paddingBlock: 24, display: "grid", gap: 20, gridTemplateColumns: "repeat(auto-fit,minmax(min(300px,100%),1fr))" }}>
          <div className="stack gap-16">
            <section className="card card-pad">
              <div className="row between gap-8 wrap">
                <h3>عن المدرس</h3>
                {me && me.id !== teacher.user_id ? (
                  <form action={toggleFollowTeacherAction}>
                    <input type="hidden" name="teacherId" value={teacher.user_id} />
                    <input type="hidden" name="back" value={back} />
                    <button className={`btn btn-sm ${following ? "btn-outline" : "btn-primary"}`} type="submit">
                      {following ? "إلغاء المتابعة" : "متابعة"}
                    </button>
                  </form>
                ) : null}
              </div>
              <p className="small muted" style={{ marginTop: 8 }}>{latinDigits(teacher.bio)}</p>
              {teacher.qualification || teacher.qualification_year ? (
                <p className="small" style={{ marginTop: 8 }}>
                  <span className="muted">المؤهل: </span>
                  <strong>{teacher.qualification || "غير محدد"}</strong>
                  {teacher.qualification_year ? <span className="muted">· تخرج {num(teacher.qualification_year)}</span> : null}
                </p>
              ) : null}
              {teacher.youtube_channel ? (
                <p className="small" style={{ marginTop: 10 }}>
                  قناة يوتيوب: <a href={teacher.youtube_channel} target="_blank" rel="noreferrer" style={{ color: "var(--primary)", fontWeight: 700 }}>زيارة القناة</a>
                </p>
              ) : null}
            </section>
            <section>
              <h3 style={{ marginBottom: 10 }}>كورسات المدرس</h3>
              {courses.length === 0 ? <p className="muted small">لا توجد كورسات منشورة بعد.</p> : (
                <div className="grid-cards">{courses.map((c) => <CourseCard key={c.id} course={c} />)}</div>
              )}
            </section>
          </div>
          <aside className="stack gap-16">
            <section className="card card-pad">
              <h3 style={{ fontSize: "1rem" }}>محتاج مساعدة؟</h3>
              <p className="small muted" style={{ marginTop: 8 }}>مشاكل الحساب والدفع والتطبيق بيحلها فريق دعم نِلِمّها، ومشاكل الكورس بيسأل فيها المدرس من صفحة الدعم جوه حسابك.</p>
              <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
                <Link href="/help" className="btn btn-outline btn-sm">دعم نِلِمّها</Link>
                <Link href={`/courses?teacher=${teacher.user_id}`} className="btn btn-ghost btn-sm">كل كورسات المدرس</Link>
              </div>
            </section>
          </aside>
        </main>
      </div>
      <PublicFooter />
    </>
  );
}
