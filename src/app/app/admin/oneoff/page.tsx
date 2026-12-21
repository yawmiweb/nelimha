import { notFound } from "next/navigation";
import { PageHead, SectionCard, Alert } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { requireAdminArea } from "@/lib/access";
import { all, get } from "@/lib/db";
import { ar, plainGrade } from "@/lib/format";
import { resetUnlockGatesAction, fixCatalogAction, seedDemoConversationAction, removeTestSubjectAction, deleteDemoConversationsAction, fixStagesAction, fixGradeMapAction, addStudentProfileColumnsAction, addTeacherProfileExtrasAction } from "./actions";
import { catalogFixPreview, REQUIRED_SUBJECTS } from "@/lib/catalog-fix";

export const metadata = { title: "تعديل بيانات لمرة واحدة | نِلِمّها" };
export const dynamic = "force-dynamic";

const P = "/app/admin/oneoff";

const LEGACY_KIND: Record<string, string> = { image: "صورة", video: "فيديو", audio: "صوت", file: "ملف", document: "مستند", pdf: "PDF" };
const COURSE_STATE: Record<string, string> = { published: "منشور", draft: "مسودة", archived: "مؤرشف", pending: "قيد المراجعة" };

export default async function OneOff({ searchParams }: { searchParams: Promise<{ done?: string; changed?: string; total?: string; gates?: string; assess?: string; media?: string; catalog?: string; added?: string; merged?: string; removed?: string; specs?: string; demo?: string; catalogErr?: string; test?: string; n?: string; backup?: string; demo_del?: string; msgs?: string; stages?: string; grades?: string; grade_multi?: string; cols_added?: string; cols_skipped?: string; cols?: string; ng?: string; ns?: string; g3?: string; ys?: string; tpe?: string; tables_added?: string; tables_skipped?: string }> }) {
  // أدوات صيانة بتعدّل وتمسح بيانات: ممنوعة في أي بيلد إنتاجي، وبتتفتح بمتغير بيئة صريح بس.
  if (process.env.MAINTENANCE_TOOLS !== "1") notFound();
  await requireAdminArea(P, ["admin"]);
  const sp = await searchParams;

  const total = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes`)?.c ?? 0);
  const gating = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes WHERE unlocks_next = 1`)?.c ?? 0);
  const assess = Number(get<any>(`SELECT COUNT(*) c FROM lecture_nodes WHERE unlocks_next = 1 AND type IN ('homework','exam')`)?.c ?? 0);
  const media = gating - assess;
  const cat = catalogFixPreview();
  const lastBackup = get<any>(`SELECT key, value FROM app_settings WHERE key LIKE 'backup_unlock_gates_%' ORDER BY key DESC LIMIT 1`);

  // تشخيص للقراءة بس: الأصول اللي اترفعت قبل التخزين الدائم (من غير storage_key)
  const assetsTotal = Number(get<any>(`SELECT COUNT(*) c FROM media_assets`)?.c ?? 0);
  const assetsKeyed = Number(get<any>(`SELECT COUNT(*) c FROM media_assets WHERE storage_key IS NOT NULL`)?.c ?? 0);
  // تشخيص قراءة بس: الصفوف والكورسات والحسابات اللي اسمها يوسف
  const gradeRows = all<any>(
    `SELECT g.id, g.name_ar, g.sort, s.name_ar AS system_name,
            (SELECT COUNT(*) FROM courses c WHERE c.grade_level_id = g.id) AS courses,
            (SELECT COUNT(*) FROM student_profiles p WHERE p.grade_level_id = g.id) AS students
       FROM grade_levels g JOIN education_systems s ON s.id = g.system_id
      ORDER BY s.sort, g.sort`
  );
  const courseRows = all<any>(
    `SELECT c.id, c.title, c.status, g.name_ar AS grade_name,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS enrolled
       FROM courses c LEFT JOIN grade_levels g ON g.id = c.grade_level_id
      ORDER BY c.created_at DESC LIMIT 60`
  );
  const youssefRows = all<any>(
    `SELECT u.id, u.full_name, u.phone,
            (SELECT group_concat(r.role, '/') FROM user_roles r WHERE r.user_id = u.id) AS roles,
            g.name_ar AS grade_name, p.status AS pstatus, b.name_ar AS branch_name
       FROM users u
       LEFT JOIN student_profiles p ON p.user_id = u.id
       LEFT JOIN grade_levels g ON g.id = p.grade_level_id
       LEFT JOIN branches b ON b.id = p.branch_id
      WHERE u.full_name LIKE ? OR u.phone = ?`,
    "%يوسف%", "01000000001"
  );

  const legacy = all<any>(
    `SELECT a.id, a.kind, a.original_name, a.byte_size, a.created_at, u.phone,
            (SELECT ci.title FROM content_items ci WHERE ci.media_asset_id = a.id LIMIT 1) AS item_title,
            (SELECT COUNT(*) FROM wallet_topups t WHERE t.proof_asset_id = a.id) AS in_topup
       FROM media_assets a LEFT JOIN users u ON u.id = a.owner_user_id
      WHERE a.storage_key IS NULL ORDER BY a.created_at`);

  return (
    <div className="page">
      <PageHead title="تعديل بيانات لمرة واحدة" sub="صفحة مؤقتة، بتتشال بعد ما تتأكد من النتيجة." />

      {sp.done ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">
            اتغيّر {ar(Number(sp.changed ?? 0))} صف. قبل التعديل: {ar(Number(sp.gates ?? 0))} مفعّل ({ar(Number(sp.assess ?? 0))} واجب/امتحان، {ar(Number(sp.media ?? 0))} فيديو/ملف) من إجمالي {ar(Number(sp.total ?? 0))} عقدة. والنسخة الاحتياطية اتحفظت في إعدادات التطبيق.
          </Alert>
        </div>
      ) : null}

      {sp.tpe ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">إضافات بروفايل المدرس: اتضاف {ar(Number(sp.cols_added ?? 0))} عمود، و{ar(Number(sp.tables_added ?? 0))} جدول جديد، و{ar(Number(sp.tables_skipped ?? 0))} جدول كان موجود أصلًا. مفيش أي تعديل على حقل موجود.</Alert>
        </div>
      ) : null}

      {sp.cols_added && !sp.tpe ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">اتضاف {ar(Number(sp.cols_added))} عمود ({(sp.cols ?? "").split(",").filter(Boolean).join("، ")})، و{ar(Number(sp.cols_skipped ?? 0))} كان موجود أصلًا.</Alert>
        </div>
      ) : null}

      {sp.grades ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">اتغيّر {ar(Number(sp.grades))} صف في خريطة الصفوف، والنسخة الاحتياطية محفوظة في إعدادات التطبيق. (تشخيص: صفوف {ar(Number(sp.ng ?? 0))} · أنظمة {ar(Number(sp.ns ?? 0))} · تالتة {sp.g3 === "1" ? "تمام" : "مش موجودة"} · يوسف {ar(Number(sp.ys ?? 0))})</Alert>
        </div>
      ) : null}

      {sp.grade_multi ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="warn">فيه {ar(Number(sp.grade_multi))} حساب باسم يوسف. مفيش تغيير على أي حساب، حدّد أنهي واحد.</Alert>
        </div>
      ) : null}

      {sp.stages ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">اتغيّر {ar(Number(sp.stages))} اسم مرحلة/صف، والنسخة الاحتياطية محفوظة في إعدادات التطبيق.</Alert>
        </div>
      ) : null}

      {sp.demo_del ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone={sp.demo_del === "blocked" ? "warn" : "success"}>
            {sp.demo_del === "none" ? "مفيش محادثات تجريبية." :
             sp.demo_del === "blocked" ? `فيه ${ar(Number(sp.n ?? 0))} محادثة لصاحبها حساب حقيقي، مفيش حذف.` :
             `اتمسحت ${ar(Number(sp.demo_del))} محادثة و${ar(Number(sp.msgs ?? 0))} رسالة، والنسخة الاحتياطية في إعدادات التطبيق.`}
          </Alert>
        </div>
      ) : null}

      {sp.test ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone={sp.test === "removed" ? "success" : "warn"}>
            {sp.test === "removed" ? `المادة التجريبية اتشالت، والنسخة الاحتياطية محفوظة في إعدادات التطبيق باسم ${sp.backup ?? ""}.` :
             sp.test === "gone" ? "المادة التجريبية مش موجودة، يمكن اتشالت قبل كده." :
             sp.test === "multi" ? `فيه ${ar(Number(sp.n ?? 0))} صف بنفس الاسم. مش هحذف غير بعد ما تحدد أنهي واحد.` :
             sp.test === "used" ? `المادة مربوطة بـ${ar(Number(sp.n ?? 0))} كورس، فمش هتتشال.` : "حصل خطأ."}
          </Alert>
        </div>
      ) : null}

      {sp.catalogErr ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="danger">الإصلاح وقف في النص: {sp.catalogErr}. الضغطة التانية بتكمّل من غير ما تكرر اللي اتعمل.</Alert>
        </div>
      ) : null}

      {sp.catalog ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">
            اتضاف {ar(Number(sp.added ?? 0))} مادة، واتدمج {ar(Number(sp.merged ?? 0))} مادة مكررة، واتشال {ar(Number(sp.removed ?? 0))} مادة تجريبية، واتدمج {ar(Number(sp.specs ?? 0))} تخصص مكرر.
          </Alert>
        </div>
      ) : null}

      <SectionCard title="كتالوج المواد وتخصصات المدرس">
        <div className="stack gap-10">
          <div className="row between"><span className="small muted">الأنظمة التعليمية</span><strong>{ar(cat.systems.length)}</strong></div>
          <div className="row between"><span className="small muted">المواد الناقصة (من {ar(REQUIRED_SUBJECTS.length)} مادة أساسية)</span><strong>{ar(cat.missing.length)}</strong></div>
          <div className="row between"><span className="small muted">مواد مكررة (بحتة/تطبيقية)</span><strong>{ar(cat.dups.length)}</strong></div>
          <div className="row between"><span className="small muted">مواد تجريبية للتنضيف</span><strong>{ar(cat.tests.length)}</strong></div>
          <div className="row between"><span className="small muted">تخصصات مكررة عند المدرسين</span><strong>{ar(cat.specDups.length)}</strong></div>
          {cat.missing.length ? (
            <details className="adv-box">
              <summary>المواد الناقصة بالتفصيل</summary>
              <div className="stack gap-4" style={{ marginTop: 8 }}>
                {cat.missing.slice(0, 40).map((m, i) => (
                  <span key={i} className="xs muted">{m.system}, {m.name}</span>
                ))}
              </div>
            </details>
          ) : null}
          <p className="small muted">
            الضغطة دي بتضيف المواد الناقصة لكل نظام، بتدمج «الرياضيات البحتة» و«التطبيقات» في «الرياضيات» (والمقررات المرتبطة بتتحول للمادة الأم)،
            وبتشيل المادة التجريبية لو مش مربوطة بكورس، وبتوحّد تخصص المدرس لمادة واحدة وترتبه أبجديًا. مفيش كتابة وانت بتفتح الصفحة،
            والنسخة الاحتياطية بتتحفظ قبل أي حذف. الإجراء آمن لو اتكرر.
          </p>
          <form action={deleteDemoConversationsAction}>
            <SubmitButton className="btn btn-outline btn-sm" confirm="هيتم حذف محادثات الدعم التجريبية ورسائلها، مع نسخة احتياطية كاملة.">
              امسح محادثات الدعم التجريبية
            </SubmitButton>
          </form>
          <form action={removeTestSubjectAction}>
            <SubmitButton className="btn btn-outline btn-sm" confirm="هيتم حذف مادة «اختبار البقاء 10» مع نسخة احتياطية، وتحويل أي طالب مختارها.">
              امسح مادة «اختبار البقاء 10»
            </SubmitButton>
          </form>
          <form action={fixCatalogAction}>
            <SubmitButton className="btn btn-primary" confirm="متأكد؟ هيتم إصلاح كتالوج المواد والتخصصات مع حفظ نسخة احتياطية.">
              صلّح كتالوج المواد والتخصصات
            </SubmitButton>
          </form>
        </div>
      </SectionCard>

      <SectionCard title="بوابات القفل على التقييمات القديمة">
        <div className="stack gap-10">
          <div className="row between"><span className="small muted">إجمالي العُقد في المحاضرات</span><strong>{ar(total)}</strong></div>
          <div className="row between"><span className="small muted">عُقد مفعّل عليها القفل دلوقتي</span><strong>{ar(gating)}</strong></div>
          <div className="row between"><span className="small muted">منها واجب/امتحان (اللي القاعدة بتخصها)</span><strong>{ar(assess)}</strong></div>
          <div className="row between"><span className="small muted">منها فيديو/ملف/قسم (المفروض متقفلش)</span><strong>{ar(media)}</strong></div>
          <p className="small muted">
            الضغطة دي بتقفل القفل عن كل العُقد، وبتنسخ القيم القديمة في إعدادات التطبيق قبل أي تعديل.
            مفيش أي كتابة بتحصل وانت بتفتح الصفحة، الكتابة بضغطتك بس.
          </p>
          {lastBackup ? <p className="xs muted">آخر نسخة محفوظة: {lastBackup.key}</p> : null}
          <form action={resetUnlockGatesAction}>
            <SubmitButton className="btn btn-primary" confirm="متأكد؟ هيتم قفل البوابات على كل العُقد بعد حفظ نسخة من القيم القديمة.">
              اقفل بوابات التقييمات القديمة (مع نسخة احتياطية)
            </SubmitButton>
          </form>
        </div>
      </SectionCard>

      {sp.demo ? (
        <div style={{ marginBottom: 14 }}>
          <Alert tone={sp.demo === "done" ? "success" : "warn"}>
            {sp.demo === "done" ? "المحادثة التجريبية اتعملت، بتظهر في الدعم المركزي." : sp.demo === "exists" ? "المحادثة التجريبية موجودة بالفعل." : "مش لاقي حساب الطالب التجريبي."}
          </Alert>
        </div>
      ) : null}

      <SectionCard title="أعمدة ملف الطالب (النوع / الديانة / اللغة التانية)">
        <div className="stack gap-10">
          <p className="small muted">بتضيف 3 أعمدة نصية لملف الطالب لو مش موجودة. إضافة بس، مفيش تعديل ولا حذف لأي بيانات. التسجيل بيكتب فيهم بعد كده، ولو الأعمدة لسه مش موجودة التسجيل مش بيتأثر.</p>
          <form action={addStudentProfileColumnsAction}>
            <SubmitButton className="btn btn-outline btn-sm" confirm="هيتضافوا 3 أعمدة لملف الطالب. متأكد؟">أضف أعمدة ملف الطالب</SubmitButton>
          </form>
        </div>
      </SectionCard>

      <SectionCard title="إضافات بروفايل المدرس (المؤهل / التقييمات / المتابعة)">
        <div className="stack gap-10">
          <p className="small muted">بتضيف للمدرس مؤهله وسنة المؤهل، وجدولين جديدين: تقييمات المدرس (تقييم واحد لكل طالب لكل كورس، مش بيتعدل) ومتابعة المدرس. إضافة بس، مفيش تعديل ولا حذف لأي حقل أو صف موجود.</p>
          <form action={addTeacherProfileExtrasAction}>
            <SubmitButton className="btn btn-outline btn-sm" confirm="هيتضافوا عمودين وجدولين جداد. متأكد؟">أضف إضافات بروفايل المدرس</SubmitButton>
          </form>
        </div>
      </SectionCard>

      <SectionCard title="خريطة الصفوف (الأسماء + الطالب التجريبي + الكورس التجريبي)">
        <div className="stack gap-10">
          <p className="small muted">بترجّع اسم الصف الثالث في كل نظام زي أصله (و«الثانوية العامة» على العام بس)، وبتحرّك حساب الطالب التجريبي يوسف على الثالث الثانوي بشعبة علمي رياضة، وبتنقل الكورس التجريبي على نفس الصف. مع نسخة احتياطية كاملة، ومفيش حذف.</p>
          <form action={fixGradeMapAction}>
            <SubmitButton className="btn btn-outline btn-sm" confirm="هيتم تصحيح خريطة الصفوف مع نسخة احتياطية. متأكد؟">صلّح خريطة الصفوف</SubmitButton>
          </form>
        </div>
      </SectionCard>

      <SectionCard title="مراحل وصفوف الدراسة">
        <div className="stack gap-10">
          <p className="small muted">«الثانوية العامة» مرحلة تالتة ثانوي بس. الضغطة دي بتسمّي النظام باسم المرحلة، وبتسمّي الصف الثالث «الثالث الثانوي (الثانوية العامة)»، وبتظبط ترتيب الصفوف، مع نسخة احتياطية كاملة. مفيش حذف لأي حساب أو كورس.</p>
          <form action={fixStagesAction}>
            <SubmitButton className="btn btn-outline btn-sm" confirm="هيتم تصحيح أسماء المراحل والصفوف مع نسخة احتياطية. متأكد؟">صلّح مراحل وصفوف الدراسة</SubmitButton>
          </form>
        </div>
      </SectionCard>

      <SectionCard title="محادثة دعم تجريبية">
        <div className="stack gap-10">
          <p className="small muted">محادثة جاهزة بين الطالب التجريبي وفريق الدعم، عشان الشكل يبان من غير بيانات حد حقيقي. بتتشال مع قايمة التنضيف.</p>
          <form action={seedDemoConversationAction}>
            <SubmitButton className="btn btn-outline btn-sm">اعمل المحادثة التجريبية</SubmitButton>
          </form>
        </div>
      </SectionCard>

      <SectionCard title="الأصول من غير تخزين دائم (تشخيص قراءة بس)">
        <div className="stack gap-10">
          <div className="row between"><span className="small muted">إجمالي الأصول</span><strong>{ar(assetsTotal)}</strong></div>
          <div className="row between"><span className="small muted">عليها storage_key (مرفوعة على B2)</span><strong>{ar(assetsKeyed)}</strong></div>
          <div className="row between"><span className="small muted">من غير storage_key</span><strong>{ar(legacy.length)}</strong></div>
          {legacy.length ? (
            <div className="scroll-box"><div className="table-wrap"><table className="table">
              <thead><tr><th>الأصل</th><th>النوع</th><th>الاسم</th><th>الحجم</th><th>صاحبه</th><th>مستخدم في</th><th>تاريخ</th></tr></thead>
              <tbody>
                {legacy.map((a) => (
                  <tr key={a.id}>
                    <td className="xs">{a.id}</td>
                    <td>{LEGACY_KIND[a.kind] ?? "ملف"}</td>
                    <td>{a.original_name ?? "غير محدد"}</td>
                    <td>{ar(Number(a.byte_size ?? 0))}</td>
                    <td>{a.phone ?? "غير محدد"}</td>
                    <td>{a.item_title ?? (Number(a.in_topup ?? 0) > 0 ? "إثبات تحويل" : "غير محدد")}</td>
                    <td className="xs">{(a.created_at ?? "").slice(0, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div></div>
          ) : <p className="small muted">كل الأصول ليها نسخة في التخزين الدائم.</p>}
        </div>
      </SectionCard>

      <SectionCard title="الصفوف في الداتا (تشخيص قراءة بس)">
        <div className="table-wrap"><table className="table">
          <thead><tr><th>الصف</th><th>النظام</th><th>الترتيب</th><th>كورسات</th><th>طلبة</th><th>المعرّف</th></tr></thead>
          <tbody>
            {gradeRows.map((g) => (
              <tr key={g.id}>
                <td>{g.name_ar}</td>
                <td>{g.system_name}</td>
                <td>{ar(Number(g.sort ?? 0))}</td>
                <td>{ar(Number(g.courses ?? 0))}</td>
                <td>{ar(Number(g.students ?? 0))}</td>
                <td className="xs">{g.id}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </SectionCard>

      <SectionCard title="الكورسات وصفّها (تشخيص قراءة بس)">
        <div className="table-wrap"><table className="table">
          <thead><tr><th>الكورس</th><th>الحالة</th><th>الصف المسجّل</th><th>مشتركين</th><th>المعرّف</th></tr></thead>
          <tbody>
            {courseRows.map((c) => (
              <tr key={c.id}>
                <td>{c.title}</td>
                <td>{COURSE_STATE[c.status] ?? "غير محدّد"}</td>
                <td>{plainGrade(c.grade_name) || "غير محدد"}</td>
                <td>{ar(Number(c.enrolled ?? 0))}</td>
                <td className="xs">{c.id}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </SectionCard>

      <SectionCard title="حسابات اسمها يوسف (تشخيص قراءة بس)">
        <div className="table-wrap"><table className="table">
          <thead><tr><th>الاسم</th><th>الموبايل</th><th>الأدوار</th><th>الصف</th><th>الشعبة</th><th>حالة الملف</th><th>المعرّف</th></tr></thead>
          <tbody>
            {youssefRows.map((u) => (
              <tr key={u.id}>
                <td>{u.full_name}</td>
                <td>{u.phone}</td>
                <td>{u.roles ?? "غير محدد"}</td>
                <td>{plainGrade(u.grade_name) || "غير محدد"}</td>
                <td>{u.branch_name ?? "غير محدد"}</td>
                <td>{u.pstatus ?? "غير محدد"}</td>
                <td className="xs">{u.id}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </SectionCard>
    </div>
  );
}
