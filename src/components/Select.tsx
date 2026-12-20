"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Check } from "@/components/icons";

export type SelectOption = { value: string; label: string; group?: string };

type Props = {
  name: string;
  options: SelectOption[];
  defaultValue?: string;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  value?: string;
  onChange?: (value: string) => void;
};

/**
 * قائمة اختيار بهوية المنصة بدل عنصر المتصفح الافتراضي.
 * لوحة منسدلة، مجموعات، تمرير جوهري، ولوحة مفاتيح كاملة:
 * أسهم، Home/End، Enter، Esc، والكتابة للوصول السريع.
 */
export function Select({ name, options, defaultValue = "", placeholder = "اختار", id, disabled, value: valueProp, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp !== undefined ? valueProp : inner;
  // صف العنصر الفاضي مش خيار حقيقي: بنستبدله بنص placeholder، فمبيظهرش عليه علامة اختيار.
  const items = useMemo(() => options.filter((o) => o.value !== ""), [options]);
  const [active, setActive] = useState(() => Math.max(0, options.findIndex((o) => o.value === defaultValue)));
  const [typed, setTyped] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const selected = useMemo(() => items.find((o) => o.value === value), [items, value]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openPanel = () => {
    const el = btnRef.current;
    if (el) {
      el.scrollIntoView({ block: "nearest" });
      const r = el.getBoundingClientRect();
      const panelH = window.innerWidth <= 640 ? 240 : 280;
      const below = window.innerHeight - r.bottom;
      setUp(below < panelH + 16 && r.top > below);
    }
    setOpen(true);
  };

  const commit = (idx: number) => {
    const opt = items[idx];
    if (!opt) return;
    setInner(opt.value);
    onChange?.(opt.value);
    setOpen(false);
    btnRef.current?.focus();
  };

  const move = (dir: 1 | -1) => {
    setActive((i) => {
      let next = i + dir;
      if (next < 0) next = items.length - 1;
      if (next >= items.length) next = 0;
      return next;
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openPanel();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(items.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); commit(active); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === "Tab") { setOpen(false); }
    else if (e.key.length === 1) {
      const next = typed + e.key;
      setTyped(next);
      const idx = items.findIndex((o) => o.label.startsWith(next));
      if (idx >= 0) setActive(idx);
      window.setTimeout(() => setTyped(""), 600);
    }
  };

  let lastGroup: string | undefined;
  return (
    <div className="sel" ref={rootRef}>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        id={id}
        ref={btnRef}
        className={`sel-btn${open ? " is-open" : ""}${selected ? "" : " is-empty"}`}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={`${name}-listbox`}
        disabled={disabled}
        onClick={() => { if (disabled) return; if (open) setOpen(false); else openPanel(); }}
        onKeyDown={onKeyDown}
      >
        <span className="sel-value">{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} className="sel-chevron" aria-hidden />
      </button>
      {open ? (
        <ul className={`sel-panel${up ? " is-up" : ""}`} id={`${name}-listbox`} role="listbox" ref={listRef} tabIndex={-1} aria-label={placeholder}>
          {items.map((o, idx) => {
            const head = o.group && o.group !== lastGroup ? o.group : null;
            lastGroup = o.group;
            return (
              <li key={o.value} role="presentation">
                {head ? <div className="sel-group" role="presentation">{head}</div> : null}
                <div
                  role="option"
                  aria-selected={o.value === value}
                  data-idx={idx}
                  className={`sel-option${idx === active ? " is-active" : ""}${o.value === value ? " is-selected" : ""}`}
                  onMouseEnter={() => setActive(idx)}
                  onMouseDown={(e) => { e.preventDefault(); commit(idx); }}
                >
                  <span>{o.label}</span>
                  {o.value === value ? <Check size={15} aria-hidden /> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
