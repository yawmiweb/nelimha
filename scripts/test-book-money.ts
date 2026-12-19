/** اختبار حساب الطلب: مفيش رقم بيتخترع، وكل حالة ناقصة ليها سبب واضح. */
import { orderMoney } from "../src/lib/book-money.ts";

let bad = 0;
function check(name: string, got: unknown, want: unknown) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) { console.error(`  ✗ ${name}: ${g} ≠ ${w}`); bad++; }
}

const centre = orderMoney({ price_cents: 17500, mode: "centre", delivery_cents: null });
check("استلام من السنتر: التوصيل صفر", [centre.deliveryFree, centre.deliveryCents, centre.totalCents], [true, 0, 17500]);

const localNoPrice = orderMoney({ price_cents: 17500, mode: "local", delivery_cents: null });
check("توصيل من غير سعر: التوصيل مش متحدد", [localNoPrice.deliveryKnown, localNoPrice.totalCents, localNoPrice.totalReason], [false, null, "no_delivery"]);

const localPriced = orderMoney({ price_cents: 17500, mode: "local", delivery_cents: 12000 });
check("توصيل بسعر: الإجمالي مجموع", [localPriced.totalCents, localPriced.totalReason], [29500, "ok"]);

const noBookPrice = orderMoney({ price_cents: null, mode: "centre", delivery_cents: null });
check("كتاب من غير سعر: السبب سعر الكتاب", [noBookPrice.totalCents, noBookPrice.totalReason], [null, "no_book_price"]);

if (bad) { console.error(`حساب الطلب فيه ${bad} مشكلة.`); process.exit(1); }
console.log("تمام: حساب الطلب مظبوط (توصيل صفر في السنتر، وناقص = مش متحدد).");
