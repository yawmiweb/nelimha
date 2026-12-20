"use client";
import { Children, isValidElement, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, Check } from "@/components/icons";

type Opt = { value: string; label: string; disabled?: boolean; group?: string };

/**
 * بديل عنصر <select> الأصلي في أي مكان في المنصة.
 * نفس عنصر <select> بيفضل موجود (مخفي بصريًا) عشان الفورم والكيبورد وقارئ الشاشة،
 * والشكل الظاهر هو حقل المنصة ولوحتها. الاستخدام: بدّل <select> بـ <StyledSelect>
 * وسيب الـ <option> زي ما هي.
 */
export function StyledSelect({
  children,
  className,
  style,
  name,
  id,
  required,
  disabled,
  defaultValue,
  value: valueProp,
  onChange,
  "aria-label": ariaLabel,
}: {
  children?: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  defaultValue?: string | number;
  value?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  "aria-label"?: string;
}) {
  const selectRef = useRef<HTMLSelectElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [current, setCurrent] = useState<string>(() => String(valueProp ?? defaultValue ?? ""));
  const [active, setActive] = useState(0);

  const options = useMemo<Opt[]>(() => {
    const out: Opt[] = [];
    let group: string | undefined;
    const walk = (nodes: ReactNode) => {
      Children.forEach(nodes, (node) => {
        if (!isValidElement(node)) return;
        const el = node as any;
        if (el.type === "option") {
          out.push({
            value: String(el.props.value ?? ""),
            label: String(el.props.children ?? ""),
            disabled: el.props.disabled,
            group,
          });
        } else if (el.type === "optgroup") {
          const g = String(el.props.label ?? "");
          const prev = group;
          group = g;
          walk(el.props.children);
          group = prev;
        } else if (el.props?.children) {
          walk(el.props.children);
        }
      });
    };
    walk(children);
    return out;
  }, [children]);

  // القيمة الحقيقية بتتقرأ من عنصر الـ select نفسه بعد أي تغيير خارجي.
  useEffect(() => {
    const el = selectRef.current;
    if (!el) return;
    const sync = () => setCurrent(el.value);
    sync();
    el.addEventListener("change", sync);
    return () => el.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (valueProp !== undefined) setCurrent(String(valueProp));
  }, [valueProp]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const selected = options.find((o) => o.value === current && !o.disabled);

  const openPanel = () => {
    const el = btnRef.current;
    if (el) {
      el.scrollIntoView({ block: "nearest" });
      const r = el.getBoundingClientRect();
      const panelH = window.innerWidth <= 640 ? 240 : 280;
      setUp(window.innerHeight - r.bottom < panelH + 16 && r.top > window.innerHeight - r.bottom);
    }
    const idx = options.findIndex((o) => o.value === current);
    setActive(idx >= 0 ? idx : options.findIndex((o) => !o.disabled));
    setOpen(true);
  };

  const commit = (opt: Opt) => {
    if (opt.disabled) return;
    const el = selectRef.current;
    if (el) {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      setter?.call(el, opt.value);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setCurrent(opt.value);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openPanel(); }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, options.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); commit(options[active]); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };

  let lastGroup: string | undefined;

  return (
    <div className="sel styled-select" ref={rootRef} style={style}>
      <select
        ref={selectRef}
        name={name}
        id={id}
        required={required}
        disabled={disabled}
        defaultValue={defaultValue as any}
        value={valueProp as any}
        onChange={onChange}
        aria-hidden="true"
        tabIndex={-1}
        className="styled-select-native"
      >
        {children}
      </select>
      <button
        type="button"
        ref={btnRef}
        className={`sel-btn${className ? ` ${className}` : ""}${open ? " is-open" : ""}${selected ? "" : " is-empty"}`}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openPanel())}
        onKeyDown={onKeyDown}
      >
        <span className="sel-value">{selected ? selected.label : options.find((o) => !o.disabled)?.label ?? ""}</span>
        <ChevronDown size={15} className="sel-chevron" aria-hidden />
      </button>
      {open ? (
        <ul className={`sel-panel${up ? " is-up" : ""}`} role="listbox" tabIndex={-1} aria-label={ariaLabel}>
          {options.map((o, idx) => {
            const head = o.group && o.group !== lastGroup ? o.group : null;
            lastGroup = o.group;
            return (
              <li key={`${o.value}-${idx}`} role="presentation">
                {head ? <div className="sel-group" role="presentation">{head}</div> : null}
                <div
                  role="option"
                  aria-selected={o.value === current}
                  data-idx={idx}
                  className={`sel-option${idx === active ? " is-active" : ""}${o.value === current ? " is-selected" : ""}${o.disabled ? " is-disabled" : ""}`}
                  onMouseEnter={() => setActive(idx)}
                  onMouseDown={(e) => { e.preventDefault(); commit(o); }}
                >
                  <span>{o.label}</span>
                  {o.value === current ? <Check size={14} aria-hidden /> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
