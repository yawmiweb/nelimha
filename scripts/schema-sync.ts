/**
 * تحديث المخطط والترحيل — بيتشغّل بأمر المالك: npm run db:schema
 * مش جزء من التطبيق، ومابيتشغّلش لوحده في أي إقلاع.
 */
import { runSchemaSync } from "../src/lib/schema-sync.ts";

console.log("== تحديث المخطط ==");
runSchemaSync();
console.log("تمام: المخطط والترحيل خلصوا.");
