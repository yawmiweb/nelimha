import { Alert, Empty, PageHead } from "@/components/ui";
import { Camera } from "@/components/icons";
import { SubmitButton } from "@/components/SubmitButton";
import { FilePick } from "@/components/FilePick";
import { requireTeacherArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ar, fmtDateTime } from "@/lib/format";
import { teacherPlan } from "@/lib/plans";
import { publishStoryAction, deleteStoryAction } from "./actions";

/**
 * ستوري المدرس: صورة/نص بيظهر للطلاب 24 ساعة. الحد اليومي بيتقرا من الباقة،
 * ولو الباقة مالهاش حد بيقول كده صريح بدل ما يخترع رقم.
 */
export default async function StoryPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/story", ["teacher", "teacher_team"]);
  const { plan } = teacherPlan(user.id);
  const limit = Number((plan as any)?.story_per_day ?? 0);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const usedToday = get<{ c: number }>(
    `SELECT COUNT(*) c FROM teacher_stories WHERE teacher_user_id = ? AND created_at >= ?`, user.id, start.toISOString()
  )?.c ?? 0;
  const stories = all<any>(
    `SELECT s.*, (SELECT COUNT(*) FROM teacher_story_views v WHERE v.story_id = s.id) AS views
       FROM teacher_stories s WHERE s.teacher_user_id = ? ORDER BY s.created_at DESC LIMIT 30`, user.id
  );
  const savedText = sp.saved === "published" ? "الستوري اتنشر وظهر للطلاب."
    : sp.saved === "deleted" ? "الستوري اتحذف."
    : sp.saved ? "تم الحفظ." : "";

  return (
    <div className="page">
      <PageHead
        title="الستوري"
        sub="نص أو صورة بسيطة بتظهر لطلابك 24 ساعة، وبعدها بتتشال لوحدها."
      />
      {savedText ? <div style={{ marginBottom: 14 }}><Alert tone="success">{savedText}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}

      <div className="grid-2">
        <section id="compose" className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>ستوري جديد</h3>
          <p className="xs muted" style={{ marginTop: 4 }}>
            {plan ? <>الباقة الحالية: <strong>{plan.name_ar}</strong> · الحد اليومي {limit > 0 ? `${ar(limit)} ستوري` : "مش متاح في الباقة"}</> : "مفيش باقة مفعّلة على حسابك."}
          </p>
          <form action={publishStoryAction} className="form-grid-1" style={{ marginTop: 10 }}>
            <label className="field">
              <span className="label">نص الستوري</span>
              <textarea className="input" name="body" rows={3} maxLength={300} required placeholder="مثال: مراجعة الليلة 9 بالليل، الباب مفتوح لأسئلتكم." />
            </label>
            <label className="field">
              <span className="label">صورة (اختياري)</span>
              <FilePick name="image" accept="image/png,image/jpeg,image/webp" label="اختار صورة" hint="من غير صورة كمان ينفع" maxMb={5} />
            </label>
            <SubmitButton className="btn btn-primary">انشر الستوري</SubmitButton>
          </form>
          <p className="xs muted" style={{ marginTop: 10 }}>
            {limit > 0 ? `استخدمت النهاردة ${ar(usedToday)} من ${ar(limit)}.` : "الستوري مش متاح في باقتك الحالية، شوف صفحة الخطط."}
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>الستوري المنشور</h3>
            <span className="xs muted">{stories.length ? `${ar(stories.length)} ستوري` : "مفيش"}</span>
          </div>
          <div className="card-body stack gap-8">
            {stories.length === 0 ? (
              <Empty
                title="لسه مفيش ستوري"
                hint="أول ستوري تنشره هيظهر هنا ومعاه عدد اللي شافوه."
                icon={<Camera size={18} />}
                action={<a href="#compose" className="btn btn-primary btn-sm">انشر ستوري</a>}
              />
            ) : stories.map((s) => {
              const live = s.expires_at > new Date().toISOString();
              return (
                <div key={s.id} className="soft-panel stack gap-6">
                  <div className="row between wrap gap-8">
                    <span className="small strong">{s.body}</span>
                    <span className={`badge ${live ? "badge-success" : ""}`}>{live ? "ظاهر للطلاب" : "خلص وقته"}</span>
                  </div>
                  <div className="xs muted">{fmtDateTime(s.created_at)} · {ar(Number(s.views ?? 0))} شاهدوه</div>
                  {s.asset_id ? <img src={`/api/files/${s.asset_id}`} alt="صورة الستوري" style={{ maxWidth: 240, borderRadius: 10 }} /> : null}
                  <form action={deleteStoryAction}>
                    <input type="hidden" name="storyId" value={s.id} />
                    <SubmitButton className="btn btn-danger-soft btn-sm" confirm="تحذف الستوري ده؟ بيختفي من عند الطلاب فورًا.">احذف الستوري</SubmitButton>
                  </form>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
