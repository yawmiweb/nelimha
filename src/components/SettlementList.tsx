"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "@/components/icons";

type SettleState = "due" | "owed" | "settled";

const LABEL: Record<SettleState, { text: string; tone: string }> = {
  due: { text: "مستحق للمدرس", tone: "badge-success" },
  owed: { text: "عليه للمنصة", tone: "badge-warn" },
  settled: { text: "مسوّى", tone: "" },
};

/**
 * كروت تسوية المدرسين: الكارت مقفول بيبان فيه الاسم والحالة والمبلغ،
 * وبيفتح واحد بس في المرة. الحقول والزرّين جوّه زي ما هي بالظبط.
 */
export function SettlementList({
  items,
}: {
  items: { id: string; name: string; state: SettleState; amount: string; body: ReactNode }[];
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="collapse-list">
      {items.map((it) => {
        const isOpen = open === it.id;
        const label = LABEL[it.state];
        return (
          <div key={it.id} className={`soft-panel collapse-card${isOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="collapse-head"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : it.id)}
            >
              <span className="collapse-id">
                <span className="small strong">{it.name}</span>
                <span className={`badge${label.tone ? ` ${label.tone}` : ""}`}>{label.text}</span>
              </span>
              <span className="collapse-sum">
                {it.state === "settled" ? null : <span className="small strong">{it.amount}</span>}
                <ChevronDown size={16} className="collapse-chev" />
              </span>
            </button>
            <div className="collapse-body" hidden={!isOpen}>
              {it.body}
            </div>
          </div>
        );
      })}
    </div>
  );
}
