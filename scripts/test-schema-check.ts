/**
 * اختبار وحدة لفحص المخطط: بيتأكد إن العمود أو الجدول الناقص بيترمي بالاسم
 * الصح، وإن القاعدة المكتملة بتعدّي من غير خطأ. مش بيمس أي قاعدة.
 */
import { diffSchema, SchemaOutOfSyncError, verifySchema } from "../src/lib/db.ts";

let failed = 0;
const ok = (name: string, cond: boolean) => {
  console.log(`${cond ? "✓" : "✗"} ${name}`);
  if (!cond) failed += 1;
};

const reqTables = ["users", "content_nodes"];
const reqCols: [string, string][] = [["users", "is_demo"], ["content_nodes", "lock_ref"]];

// 1) كامل
ok("قاعدة مكتملة: مفيش ناقص", diffSchema(["users", "content_nodes"], [{ t: "users", c: "is_demo" }, { t: "content_nodes", c: "lock_ref" }], reqTables, reqCols).length === 0);

// 2) عمود ناقص
const m1 = diffSchema(["users", "content_nodes"], [{ t: "users", c: "is_demo" }], reqTables, reqCols);
ok("عمود ناقص بيترمي باسمه", m1.length === 1 && m1[0] === "content_nodes.lock_ref");

// 3) جدول ناقص
const m2 = diffSchema(["users"], [{ t: "users", c: "is_demo" }, { t: "content_nodes", c: "lock_ref" }], reqTables, reqCols);
ok("جدول ناقص بيترمي باسمه", m2.includes("جدول content_nodes"));

// 4) الأسماء بحروف كبيرة بتتطابق (ACTION مقابل action)
ok("اسم عمود بحروف كبيرة بيتطابق", diffSchema(["USERS", "CONTENT_NODES"], [{ t: "Users", c: "IS_DEMO" }, { t: "CONTENT_NODES", c: "LOCK_REF" }], reqTables, reqCols).length === 0);

// 5) الخطأ نفسه شايل الأسماء
const err = new SchemaOutOfSyncError(["content_nodes.lock_ref"]);
ok("رسالة الخطأ فيها اسم الناقص", err.message.includes("content_nodes.lock_ref") && err.missing.length === 1);

// 6) الفحص الحقيقي على قاعدة متصلة (لو موجودة) لازم يعدّي
if (process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN) {
  try {
    verifySchema();
    ok("الفحص الحقيقي على القاعدة الحالية عدّى", true);
  } catch (e) {
    ok(`الفحص الحقيقي عدّى (فشل: ${(e as Error).message})`, false);
  }
} else {
  console.log("• الفحص الحقيقي: متخطّى (مفيش قاعدة في البيئة دي)");
}

if (failed) { console.log(`\nفشل ${failed} اختبار`); process.exit(1); }
console.log("\nتمام: فحص المخطط بيرفض الناقص بالاسم وبيقبل المكتمل.");
