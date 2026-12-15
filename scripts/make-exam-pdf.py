import subprocess, pathlib, html
qs = [
 ("ما قيمة النهاية  lim(x→2) (x² − 4)/(x − 2) ؟", ["0", "2", "4", "غير موجودة"]),
 ("إذا كانت  f(x) = 3x² − 2x  فإن  f′(x) =", ["6x − 2", "3x − 2", "6x", "6x² − 2"]),
 ("مشتقة الدالة  sin x  بالنسبة إلى x هي", ["cos x", "−cos x", "sin x", "−sin x"]),
 ("قيمة التكامل غير المحدود  ∫ 2x dx  تساوي", ["x² + C", "2x² + C", "x + C", "2 + C"]),
 ("إذا كانت  f(x) = x³  فإن  f″(2) =", ["6", "12", "24", "3"]),
 ("ميل المماس لمنحنى  y = x²  عند  x = 3  يساوي", ["3", "6", "9", "12"]),
 ("قيمة النهاية  lim(x→0) (sin 3x)/x  تساوي", ["0", "1", "3", "1/3"]),
 ("الدالة  f(x) = |x|  عند  x = 0", ["متصلة وقابلة للاشتقاق", "متصلة وغير قابلة للاشتقاق", "غير متصلة", "غير معرفة"]),
 ("إذا كانت  y = ln x  فإن  dy/dx  يساوي", ["x", "1/x", "ln x", "e^x"]),
 ("المشتقة الثانية للدالة  f(x) = x⁴ − 2x²  هي", ["12x² − 4", "4x³ − 4x", "12x − 4", "24x"]),
]
letters = ["أ", "ب", "ج", "د"]
pages = []
for i, (stem, opts) in enumerate(qs, start=1):
    opts_html = "".join(
        f'<div class="opt"><span class="k">{letters[j]}</span><span>{html.escape(o)}</span></div>' for j, o in enumerate(opts)
    )
    pages.append(f"""
    <section class="page">
      <header><div class="brand">نِلِمّها · NELIMHA</div><div class="meta">الرياضيات — التفاضل والتكامل · الصف الثالث الثانوي</div></header>
      <div class="qhead"><span class="qno">السؤال {i}</span><span class="qpts">درجة واحدة</span></div>
      <div class="stem">{html.escape(stem)}</div>
      <div class="opts">{opts_html}</div>
      <footer>اختر إجابة واحدة فقط · واجب المحاضرة الأولى · صفحة {i} من 10</footer>
    </section>""")
doc = f"""<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<style>
@page {{ size: A4; margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin:0; font-family:"Noto Naskh Arabic","Noto Sans Arabic",serif; color:#221a35; }}
.page {{ width:210mm; height:297mm; padding:22mm 20mm; page-break-after:always; display:flex; flex-direction:column; background:#fff; }}
.page:last-child {{ page-break-after:auto; }}
header {{ display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #6b3fe0; padding-bottom:8px; margin-bottom:22px; }}
.brand {{ font-weight:700; color:#6b3fe0; font-size:15px; }}
.meta {{ font-size:11px; color:#6b6478; }}
.qhead {{ display:flex; justify-content:space-between; font-size:12px; color:#6b6478; margin-bottom:10px; }}
.qno {{ background:#f0e9ff; color:#4a2bb0; padding:3px 12px; border-radius:99px; font-weight:700; }}
.qpts {{ border:1px solid #ece4fa; padding:3px 10px; border-radius:99px; }}
.stem {{ font-size:20px; line-height:1.9; margin:14px 0 26px; direction:rtl; }}
.opts {{ display:flex; flex-direction:column; gap:10px; }}
.opt {{ display:flex; gap:12px; align-items:center; border:1px solid #ded5f2; border-radius:10px; padding:10px 14px; font-size:16px; }}
.k {{ width:26px; height:26px; display:grid; place-items:center; background:#f6f1ff; border-radius:7px; font-weight:700; font-size:13px; }}
footer {{ margin-top:auto; font-size:10px; color:#8d86a0; border-top:1px solid #ece4fa; padding-top:8px; }}
</style></head><body>{''.join(pages)}</body></html>"""
p = pathlib.Path("data/fixtures/exam-10-pages.html")
p.write_text(doc, encoding="utf-8")
out = pathlib.Path("data/fixtures/واجب-المحاضرة-الأولى-10-صفحات.pdf")
subprocess.run(["google-chrome","--headless","--no-sandbox","--disable-gpu","--no-pdf-header-footer",
                f"--print-to-pdf={out}", p.resolve().as_uri()], check=True, capture_output=True)
print("pdf:", out, out.stat().st_size)
