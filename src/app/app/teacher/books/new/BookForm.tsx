"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ImagePlus } from "lucide-react";
import { plainGrade } from "@/lib/format";

type Opt = { id: string; name_ar: string; system_id?: string; system_name?: string };
type YearOpt = { id: string; label: string; system_id?: string };
type BranchOpt = { id: string; grade_level_id: string; name_ar: string };

/**
 * نموذج إضافة الكتاب: أربع مجموعات في صفحة واحدة، ومعاينة حيّة على الجنب
 * بتوريه الكتاب زي ما الطالب هيشوفه. الحفظ والنشر من الزرارين تحت.
 */
export default function BookForm({ action, teacherName, courses, subjects, grades, branches, years }: {
  action: (fd: FormData) => void | Promise<void>;
  teacherName: string;
  courses: { id: string; title: string }[];
  subjects: Opt[];
  grades: Opt[];
  branches: BranchOpt[];
  years: YearOpt[];
}) {
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [cover, setCover] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const KEY = "nelimha:booknew:draft";

  // النموذج بيتحفظ على الجهاز، فلو رفع الصورة فشل أو النت قطع البيانات مش بتضيع.
  useEffect(() => {
    const sync = () => setOffline(typeof navigator !== "undefined" && !navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Record<string, string>;
        const f = formRef.current;
        if (f) {
          for (const [k, v] of Object.entries(saved)) {
            const el = f.elements.namedItem(k) as HTMLInputElement | null;
            if (!el || el.type === "file") continue;
            el.value = v;
          }
        }
        setTitle(saved.title ?? "");
        setSubjectId(saved.subjectId ?? "");
        setGradeId(saved.gradeId ?? "");
        setBranchId(saved.branchId ?? "");
        setPrice(saved.price ?? "");
        setStock(saved.stock ?? "");
      }
    } catch {}
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, []);

  const persist = () => {
    const f = formRef.current;
    if (!f) return;
    const out: Record<string, string> = {};
    for (const el of Array.from(f.elements) as HTMLInputElement[]) {
      if (el.name && el.type !== "file") out[el.name] = el.value;
    }
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch {}
  };

  const subjectName = subjects.find((s) => s.id === subjectId)?.name_ar ?? "";
  const gradeLabel = plainGrade(grades.find((g) => g.id === gradeId)?.name_ar ?? "");
  const branchOptions = useMemo(() => branches.filter((b) => b.grade_level_id === gradeId), [branches, gradeId]);
  const available = stock.trim() === "" ? null : Math.max(0, Math.round(Number(stock)));
  const priceLabel = price.trim() === "" ? "السعر لسه مش متحدد" : `${Math.round(Number(price))} ج.م`;

  return (
    <form ref={formRef} action={action} encType="multipart/form-data" className="booknew" onInput={persist} onChange={persist}>
      {offline ? (
        <p className="booknew-offline" style={{ gridColumn: "1 / -1" }}>بياناتك محفوظة على الجهاز، انشر عند عودة الإنترنت.</p>
      ) : null}
      <div className="stack gap-16">
        <section className="card card-pad stack gap-12">
          <h3 className="booknew-h">صورة غلاف الكتاب</h3>
          <div className="booknew-cover-row">
            <label className="booknew-cover">
              <input type="file" name="cover" accept="image/png,image/jpeg,image/webp" className="booknew-file sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  setCover(f ? URL.createObjectURL(f) : null);
                }} />
              <span className="booknew-cover-box booknew-cover-34">
                {cover ? <img src={cover} alt="" className="booknew-cover-img" /> : (
                  <>
                    <ImagePlus size={22} />
                    <span className="booknew-cover-t">ارفع صورة غلاف الكتاب</span>
                  </>
                )}
              </span>
            </label>
            <div className="stack gap-6">
              <span className="strong">ارفع صورة غلاف الكتاب</span>
              <span className="xs muted">صورة بنسبة 3 عرض إلى 4 ارتفاع، وأقل من 5 ميجا، بصيغة JPG أو PNG أو WebP.</span>
              <span className="xs muted">الغلاف مطلوب قبل النشر، ومش مطلوب لو بتحفظ الكتاب كمسودة.</span>
            </div>
          </div>
        </section>
        <section className="card card-pad stack gap-14">
          <h3 className="booknew-h">بيانات الكتاب</h3>
          <label className="field">
            <span className="label">اسم الكتاب</span>
            <input className="input" name="title" required minLength={3} value={title}
              onChange={(e) => setTitle(e.target.value)} placeholder="ملزمة التفاضل والتكامل" autoFocus />
          </label>
          <div className="booknew-row">
            <label className="field">
              <span className="label">المادة</span>
              <select className="input" name="subjectId" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                <option value="">اختار المادة</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name_ar}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="label">الصف</span>
              <select className="input" name="gradeId" value={gradeId} onChange={(e) => { setGradeId(e.target.value); setBranchId(""); }}>
                <option value="">اختار الصف الدراسي</option>
                {Array.from(new Map(grades.map((g) => [g.system_id ?? "", g.system_name ?? ""])).entries()).map(([sid, label]) => (
                  <optgroup key={sid} label={label}>
                    {grades.filter((g) => (g.system_id ?? "") === sid).map((g) => <option key={g.id} value={g.id}>{plainGrade(g.name_ar)}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
          <div className="booknew-row">
            {branchOptions.length > 0 ? (
              <label className="field">
                <span className="label">الشعبة</span>
                <select className="input" name="branchId" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                  <option value="">اختار الشعبة</option>
                  {branchOptions.map((b) => <option key={b.id} value={b.id}>{b.name_ar}</option>)}
                </select>
              </label>
            ) : (
              <span className="field">
                <span className="label">الشعبة</span>
                <span className="small muted" style={{ paddingTop: 12 }}>{gradeId ? "الصف ده من غير شعب." : "اختار الصف الأول، والشعب بتظهر لو الصف ليها شعب."}</span>
              </span>
            )}
            <label className="field">
              <span className="label">الترم</span>
              <select className="input" name="term" defaultValue="">
                <option value="">اختار الترم</option>
                <option value="first">الترم الأول</option>
                <option value="second">الترم الثاني</option>
              </select>
            </label>
          </div>
          <div className="booknew-row">
            <label className="field">
              <span className="label">العام الدراسي</span>
              <select className="input" name="academicYearId" defaultValue="">
                <option value="">اختار العام الدراسي</option>
                {years.map((y) => <option key={y.id} value={y.id}>{"\u200e" + y.label}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="label">الكورس <span className="opt">اختياري</span></span>
              <select className="input" name="courseId" defaultValue="">
                <option value="">من غير كورس</option>
                {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </label>
          </div>
          <label className="field">
            <span className="label">وصف الكتاب <span className="opt">اختياري</span></span>
            <textarea className="textarea" name="description" rows={3} placeholder="اكتب نبذة بسيطة عن الكتاب" />
          </label>
          <p className="xs muted" style={{ margin: 0 }}>اسم المدرس بيظهر من حسابك: {teacherName}</p>
        </section>

        <section className="card card-pad stack gap-14">
          <h3 className="booknew-h">السعر والمخزون</h3>
          <div className="booknew-row">
            <label className="field">
              <span className="label">سعر النسخة بالجنيه</span>
              <input className="input" name="price" type="number" min={1} step={1} inputMode="numeric"
                value={price} onChange={(e) => setPrice(e.target.value)} placeholder="120" />
            </label>
            <label className="field">
              <span className="label">عدد النسخ المتاحة</span>
              <input className="input" name="stock" type="number" min={0} step={1} inputMode="numeric"
                value={stock} onChange={(e) => setStock(e.target.value)} placeholder="35" />
            </label>
          </div>
          <div className="booknew-row">
            <label className="field">
              <span className="label">تنبيه عند انخفاض المخزون <span className="opt">اختياري</span></span>
              <input className="input" name="lowStock" type="number" min={0} step={1} inputMode="numeric" placeholder="5" />
            </label>
          </div>
          <p className="xs muted" style={{ margin: 0 }}>النسخ صفر معناها الكتاب مش متاح للبيع، وبيظهر في كتبك على إنه نافد.</p>
        </section>

      </div>

      <aside className="stack gap-16">
        <section className="card card-pad stack gap-10">
          <h3 className="booknew-h">معاينة الكتاب</h3>
          <div className="bookpreview">
            <div className="bookpreview-cover">
              {cover ? <img src={cover} alt="" /> : <BookOpen size={26} />}
            </div>
            <div className="stack" style={{ gap: 4 }}>
              <span className="strong">{title.trim() || "اسم الكتاب"}</span>
              <span className="xs muted">{teacherName}</span>
              <span className="xs muted">{[subjectName, gradeLabel].filter(Boolean).join(" · ") || "المادة والصف"}</span>
              <span className="small strong">{priceLabel}</span>
              <span className="xs muted">{available == null ? "النسخ لسه مش متحددة" : available === 0 ? "نفدت النسخ" : `${available} نسخة متاحة`}</span>
            </div>
          </div>
        </section>

        <section className="card card-pad stack gap-10 booknew-actions">
          <button type="submit" name="intent" value="publish" className="btn btn-primary btn-lg">حفظ ونشر الكتاب</button>
          <button type="submit" name="intent" value="draft" className="btn btn-outline btn-lg">حفظ كمسودة</button>
          <p className="xs muted" style={{ margin: 0 }}>المسودة مش بتظهر للطلاب. النشر بيحتاج صورة غلاف وسعر وعدد نسخ.</p>
        </section>
      </aside>
    </form>
  );
}
