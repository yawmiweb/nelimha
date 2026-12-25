"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "@/components/icons";

/**
 * مجموعة كروت بتفتح وتقفل، واحد بس مفتوح في المرة.
 * المقفول بيبان فيه اللي بيتقري بسرعة (الاسم والحالة والمبلغ)،
 * والفتح بيكشف الفورم زي ما هو.
 */
export function CollapseGroup({
  items,
}: {
  items: { id: string; title: string; note?: ReactNode; badge?: { text: string; tone?: string }; value?: ReactNode; body: ReactNode }[];
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="collapse-list">
      {items.map((it) => {
        const isOpen = open === it.id;
        return (
          <div key={it.id} className={`soft-panel collapse-card${isOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="collapse-head"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : it.id)}
            >
              <span className="collapse-id">
                <span className="small strong">{it.title}</span>
                {it.badge ? <span className={`badge${it.badge.tone ? ` ${it.badge.tone}` : ""}`}>{it.badge.text}</span> : null}
              </span>
              <span className="collapse-sum">
                {it.value ? <span className="small strong">{it.value}</span> : null}
                <ChevronDown size={16} className="collapse-chev" />
              </span>
            </button>
            {it.note ? <div className="collapse-note xs muted">{it.note}</div> : null}
            <div className="collapse-body" hidden={!isOpen}>
              {it.body}
            </div>
          </div>
        );
      })}
    </div>
  );
}
