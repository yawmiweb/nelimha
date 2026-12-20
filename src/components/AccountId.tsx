"use client";
import { useState } from "react";
import { Check, Copy } from "@/components/icons";

/** شارة الـID القصير مع زر نسخ. بتبان في أي مكان فيه شخص. */
export function AccountId({ id, size = "sm" }: { id: string; size?: "sm" | "md" }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return (
    <span className={`acct-id${size === "md" ? " acct-id-md" : ""}`} dir="ltr">
      <span className="acct-id-text">{id}</span>
      <button type="button" className="acct-id-copy" onClick={copy} aria-label={`نسخ ${id}`} title="نسخ">
        {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
      </button>
    </span>
  );
}
