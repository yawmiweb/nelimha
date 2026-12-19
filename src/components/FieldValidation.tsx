"use client";
import { useEffect } from "react";
import { fieldError } from "@/lib/validate";

/**
 * تحقق الحقول عند الخروج من الحقل وعند الإرسال، برسالة عربية تحت الحقل
 * وحدّ أحمر بلون اللوحة، مع aria-invalid و aria-describedby، ونقل التركيز
 * لأول حقل فيه خطأ. رسائل السيرفر بترجع بنفس الشكل وبتتحط على نفس الحقول.
 */
export function FieldValidation({ initialErrors = {}, clearFlash = false }: { initialErrors?: Record<string, string>; clearFlash?: boolean }) {
  // رسالة الخطأ بتتقري من كوكي، وبنمسحها بعد أول عرض عشان متفضلش تظهر مع كل تحديث.
  useEffect(() => {
    if (clearFlash) document.cookie = "nelimha_auth_flash=; path=/; max-age=0";
  }, [clearFlash]);
  useEffect(() => {
    const form = document.querySelector("form[data-validate]") as HTMLFormElement | null;
    if (!form) return;
    const touched = new Set<string>();
    const errors: Record<string, string> = {};

    const values = () => {
      const out: Record<string, string> = {};
      form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name],textarea[name]").forEach((el) => {
        if (el.type === "file" || el.type === "hidden") return;
        out[el.name] = el.value;
      });
      return out;
    };

    const box = (el: Element) =>
      (el.closest(".field") as HTMLElement | null) ?? (el.parentElement as HTMLElement | null);

    const paint = (el: HTMLInputElement | HTMLTextAreaElement, message: string | null) => {
      const holder = box(el);
      if (!holder) return;
      let node = holder.querySelector<HTMLElement>(`:scope > .field-err[data-for="${el.name}"]`);
      if (message) {
        if (!node) {
          node = document.createElement("span");
          node.className = "field-err";
          node.setAttribute("data-for", el.name);
          node.id = `err-${el.name}`;
          node.setAttribute("role", "alert");
          // الرسالة بتتحط قبل سطر التوضيح عشان مفيش تداخل معاه في أي عرض.
          const hint = holder.querySelector(":scope > .field-hint");
          if (hint) holder.insertBefore(node, hint);
          else holder.appendChild(node);
        }
        node.textContent = message;
        el.classList.add("is-invalid");
        el.setAttribute("aria-invalid", "true");
        el.setAttribute("aria-describedby", `err-${el.name}`);
        errors[el.name] = message;
      } else {
        node?.remove();
        el.classList.remove("is-invalid");
        el.removeAttribute("aria-invalid");
        el.removeAttribute("aria-describedby");
        delete errors[el.name];
      }
    };

    const check = (el: HTMLInputElement | HTMLTextAreaElement) => {
      const message = fieldError(el.name, el.value, values());
      paint(el, message);
      return !message;
    };

    const all = () =>
      Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[name],textarea[name]")).filter(
        (el) => el.type !== "file" && el.type !== "hidden"
      );

    const onBlur = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLTextAreaElement;
      if (!el?.name) return;
      touched.add(el.name);
      check(el);
    };

    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLTextAreaElement;
      if (!el?.name) return;
      if (touched.has(el.name) || errors[el.name]) check(el);
    };

    const onSubmit = (e: Event) => {
      let first: HTMLInputElement | HTMLTextAreaElement | null = null;
      all().forEach((el) => {
        touched.add(el.name);
        const ok = check(el);
        if (!ok && !first) first = el;
      });
      if (first) {
        e.preventDefault();
        (first as HTMLInputElement).focus();
        (first as HTMLInputElement).scrollIntoView({ block: "center" });
      }
    };

    form.noValidate = true;
    form.addEventListener("blur", onBlur, true);
    form.addEventListener("input", onInput, true);
    form.addEventListener("submit", onSubmit, true);

    // أخطاء السيرفر بتترسم على نفس الحقول عند الوصول للصفحة.
    Object.entries(initialErrors).forEach(([name, message]) => {
      const el = form.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);
      if (!el) return;
      touched.add(name);
      if (el.type === "hidden") {
        const holder = box(el);
        if (!holder) return;
        const node = document.createElement("span");
        node.className = "field-err";
        node.id = `err-${name}`;
        node.setAttribute("role", "alert");
        node.textContent = message;
        holder.appendChild(node);
        return;
      }
      paint(el, message);
    });

    return () => {
      form.removeEventListener("blur", onBlur, true);
      form.removeEventListener("input", onInput, true);
      form.removeEventListener("submit", onSubmit, true);
    };
  }, [initialErrors]);

  return null;
}
