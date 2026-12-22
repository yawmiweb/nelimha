"use client";
import { useSyncExternalStore } from "react";

/**
 * المسار اللي المستخدم داس عليه ولسه بيتحمّل. القايمة الجانبية والمسار العلوي
 * والهيكل كلهم بيقروا منه، فبيتبدلوا في نفس اللحظة بدل ما كل واحد يلحق لوحده.
 */
let pending: string | null = null;
const subs = new Set<() => void>();

export function setPendingPath(p: string | null) {
  if (pending === p) return;
  pending = p;
  subs.forEach((f) => f());
}
export function getPendingPath() { return pending; }
function subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
export function usePendingPath() {
  return useSyncExternalStore(subscribe, getPendingPath, () => null);
}
