import { Alert, PageHead } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireTeacherArea } from "@/lib/access";
import { all } from "@/lib/db";
import { ar, countN } from "@/lib/format";
import { teacherPlan } from "@/lib/plans";
import { groupMembers, teacherGroups } from "@/lib/wa-outreach";
import { activeService, canUse, levelName } from "@/lib/wa-service";
import { deleteGroupFromPageAction, saveGroupAction } from "./actions";

/**
 * جروبات الطلاب: نفس مجموعات الرسايل (نفس الجداول ونفس الدوال)، بس من صفحة
 * مخصصة لعضو فريق تخصصه «نشر الستوري والجروبات» — من غير ما يحتاج يفتح الرسايل.
 * الحد من الباقة، ولو مفيش حد بنقول كده بدل ما نخترع رقم.
 */
export default async function GroupsPage({ searchParams }: {
  searchParams: Promise<{ saved?: string; error?: string; edit?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireTeacherArea("/app/teacher/groups", ["teacher", "teacher_team"]);
  const groups = teacherGroups(user.id);
  const { plan } = teacherPlan(user.id);
  const groupLimit = Number((plan as any)?.group_limit ?? 0);
  const live = activeService(user.id);
  const groupsOn = Boolean(live) && canUse(user.id, "groups");
  const editGroup = sp.edit ? groups.find((g) => g.id === sp.edit) ?? null : null;
  const editMembers = editGroup ? new Set(groupMembers(user.id, editGroup.id)) : null;
  const students = groupsOn
    ? all<any>(
        `SELECT DISTINCT u.id, u.full_name FROM enrollments e JOIN courses c ON c.id = e.course_id
           JOIN users u ON u.id = e.student_user_id
          WHERE c.teacher_user_id = ? AND e.status = 'active' ORDER BY u.full_name`, user.id)
    : [];
  const savedText = sp.saved === "deleted" ? "المجموعة اتحذفت." : sp.saved ? `المجموعة «${sp.saved}» اتحفظت.` : "";

  return (
    <div className="page">
      <PageHead
        title="جروبات الطلاب"
        sub="مجموعة أسماء بتحفظها مرة وتستخدمها في الرسايل — التعديل هنا بيمشي على نفس المجموعة اللي في الرسايل."
      />
      {savedText ? <div style={{ marginBottom: 14 }}><Alert tone="success">{savedText}</Alert></div> : null}
      {sp.error ? <div style={{ marginBottom: 14 }}><Alert tone="danger">{sp.error}</Alert></div> : null}
      {!groupsOn ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">
            الجروبات محتاجة مستوى خدمة رسايل مفعّل. {live ? `مستواك الحالي: ${levelName(user.id)}.` : "مفيش خدمة مفعّلة على حسابك."}
          </Alert>
        </div>
      ) : null}

      <div className="grid-2">
        <section className="card" id="groups">
          <div className="card-head">
            <h3>المجموعات</h3>
            <span className="xs muted">
              {groups.length ? countN(groups.length, "group") : "مفيش مجموعات"}
              {groupLimit > 0 ? ` · الحد ${ar(groupLimit)}` : ""}
            </span>
          </div>
          <div className="card-body stack gap-8">
            {groups.length === 0 ? (
              <p className="small muted">لسه مفيش مجموعات. اعمل أول مجموعة من الفورم اللي جنبك.</p>
            ) : groups.map((g) => (
              <div key={g.id} className="soft-panel row between wrap gap-8" style={{ padding: "10px 12px", alignItems: "center" }}>
                <span className="stack gap-2">
                  <span className="small strong">{g.name}</span>
                  <span className="xs muted">{countN(Number(g.members ?? 0), "student")}</span>
                </span>
                <span className="row gap-6 wrap">
                  <a className="btn btn-outline btn-sm" href={`/app/teacher/groups?edit=${g.id}`}>تعديل</a>
                  <form action={deleteGroupFromPageAction}>
                    <input type="hidden" name="groupId" value={g.id} />
                    <SubmitButton className="btn btn-danger-soft btn-sm" confirm="تحذف المجموعة؟ أعضاؤها مش هيتأثروا.">احذف المجموعة</SubmitButton>
                  </form>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card card-pad">
          <h3 style={{ fontSize: "1rem" }}>{editGroup ? "تعديل مجموعة" : "مجموعة جديدة"}</h3>
          <p className="xs muted" style={{ marginTop: 4 }}>
            {plan ? <>الباقة: <strong>{plan.name_ar}</strong>{groupLimit > 0 ? ` · الحد ${ar(groupLimit)} مجموعة` : " · مفيش حد مجموعات في الباقة"}</> : "مفيش باقة مفعّلة."}
          </p>
          {groupsOn ? (
            <form action={saveGroupAction} className="form-grid-1" style={{ marginTop: 10 }}>
              {editGroup ? <input type="hidden" name="groupId" value={editGroup.id} /> : null}
              <label className="field">
                <span className="label">اسم المجموعة</span>
                <input className="input" name="groupName" required defaultValue={editGroup?.name ?? ""} placeholder="مثال: دفعة السبت" />
              </label>
              <div className="field">
                <span className="label">الطلاب</span>
                <div className="soft-panel" style={{ padding: "10px 12px", maxHeight: 260, overflowY: "auto" }}>
                  <div className="stack gap-6">
                    {students.length === 0 ? <span className="xs muted">مفيش طلاب مشتركين في كورساتك لسه.</span> : students.map((st) => (
                      <label key={st.id} className="row gap-8" style={{ alignItems: "center", fontSize: 13 }}>
                        <input type="checkbox" name="students" value={st.id} defaultChecked={editMembers ? editMembers.has(String(st.id)) : false} />
                        <span>{st.full_name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="row gap-8 wrap">
                <SubmitButton className="btn btn-primary">{editGroup ? "احفظ التعديل" : "احفظ المجموعة"}</SubmitButton>
                {editGroup ? <a className="btn btn-ghost" href="/app/teacher/groups#groups">إلغاء التعديل</a> : null}
              </div>
            </form>
          ) : (
            <div className="stack gap-8" style={{ marginTop: 10 }}>
              <p className="small muted">لما الخدمة تتفعّل هتقدر تعمل مجموعات من هنا.</p>
              <a className="btn btn-outline btn-sm" href="/app/teacher/storage">المساحة والرسائل</a>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
