"use server";
import { redirect } from "next/navigation";
import { get, nowIso, run, tx } from "@/lib/db";
import { requireRoles } from "@/lib/access";
import { MISSING_KEYS_MARK, MISSING_KEYS_PATH as P } from "./const";
import { questionsWithoutKey } from "./list";

export async function fixMissingKeysAction() {
  await requireRoles(["admin"], P);
  const done = get<any>(`SELECT value FROM app_settings WHERE key = ?`, MISSING_KEYS_MARK);
  if (done) redirect(`${P}?already=1`);
  const rows = questionsWithoutKey();
  if (!rows.length) redirect(`${P}?none=1`);
  tx(() => {
    for (const r of rows) run(`UPDATE assessment_questions SET correct_key = 'a' WHERE id = ? AND (correct_key IS NULL OR TRIM(correct_key) = '')`, r.id);
    run(`INSERT INTO app_settings (key, value) VALUES (?, ?)`, MISSING_KEYS_MARK, `${rows.length}|${nowIso()}`);
  });
  redirect(`${P}?done=${rows.length}`);
}
