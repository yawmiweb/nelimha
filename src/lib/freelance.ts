import { all, get, id, nowIso, run } from "./db";

/**
 * سوق الفريلانسر: المدرس بيطلب شغل بتخصص وميزانية (اختيارية)، والفريلانسر بيبعت
 * عرضه بسعره، ولما المدرس يقبل عرض بيتفتح «اتفاق» بحالات: متفق عليه → محجوز عند
 * المنصة → شغال → اتسلّم → معتمد → اتحرّر، أو نزاع.
 * الأرقام كلها من الطرفين: ميزانية المدرس أو سعر الفريلانسر. مفيش سعر من عندنا.
 */
export const REQUEST_STATUS: Record<string, string> = {
  open: "مفتوح للعروض",
  assigned: "اتسند لفريلانسر",
  closed: "اتقفل",
};

export const OFFER_STATUS: Record<string, string> = {
  pending: "مستني رد",
  accepted: "اتقبل",
  rejected: "مش مناسب",
};

export const DEAL_STATUS: Record<string, string> = {
  agreed: "متفق عليه",
  funded: "محجوز عند المنصة",
  in_progress: "شغال",
  delivered: "اتسلّم",
  approved: "معتمد",
  released: "اتحرّر للفريلانسر",
  disputed: "نزاع",
};

/** اللي جاي في الحالة، لكل دور. المدرس بيحجز وبيعتمد ويحرّر، والفريلانسر بينفّذ. */
export const DEAL_NEXT: Record<string, { teacher?: string[]; freelancer?: string[] }> = {
  agreed: { teacher: ["funded", "disputed"], freelancer: [] },
  funded: { teacher: ["disputed"], freelancer: ["in_progress"] },
  in_progress: { teacher: ["disputed"], freelancer: ["delivered"] },
  delivered: { teacher: ["approved", "disputed"], freelancer: [] },
  approved: { teacher: ["released"], freelancer: [] },
  released: {},
  disputed: {},
};

export const DEAL_ACTION: Record<string, string> = {
  funded: "سجّل تحويل المبلغ للمنصة",
  in_progress: "ابدأ الشغل",
  delivered: "سلّم الشغل",
  approved: "اعتمد التسليم",
  released: "حرّر المبلغ للفريلانسر",
  disputed: "افتح نزاع",
};

export interface FreeRequest {
  id: string; teacher_user_id: string; title: string; body: string | null; specialty_id: string | null;
  budget_cents: number | null; currency: string; deadline: string | null; status: string; created_at: string;
  specialty_name?: string | null; teacher_name?: string | null; offers?: number;
}

export function requestsOfTeacher(teacherUserId: string): FreeRequest[] {
  try {
    return all<FreeRequest>(
      `SELECT r.*, s.name_ar AS specialty_name,
              (SELECT COUNT(*) FROM freelance_offers o WHERE o.request_id = r.id) AS offers
         FROM freelance_requests r LEFT JOIN freelancer_specialties s ON s.id = r.specialty_id
        WHERE r.teacher_user_id = ? ORDER BY r.created_at DESC LIMIT 100`, teacherUserId
    );
  } catch { return []; }
}

/** الطلبات المفتوحة للفريلانسر: اللي بتخصصه الأول، وبعدها الباقي. */
export function openRequestsFor(specialtyIds: string[]): FreeRequest[] {
  try {
    const rows = all<FreeRequest>(
      `SELECT r.*, s.name_ar AS specialty_name, u.full_name AS teacher_name,
              (SELECT COUNT(*) FROM freelance_offers o WHERE o.request_id = r.id) AS offers
         FROM freelance_requests r
         LEFT JOIN freelancer_specialties s ON s.id = r.specialty_id
         LEFT JOIN users u ON u.id = r.teacher_user_id
        WHERE r.status = 'open' ORDER BY r.created_at DESC LIMIT 100`
    );
    const mine = new Set(specialtyIds);
    return rows.sort((a, b) => Number(mine.has(String(b.specialty_id))) - Number(mine.has(String(a.specialty_id))));
  } catch { return []; }
}

export function offersForRequest(requestId: string) {
  try {
    return all<any>(
      `SELECT o.*, u.full_name AS freelancer_name,
              (SELECT json_extract(specialties_json, '$') FROM freelancer_profiles p WHERE p.user_id = o.freelancer_user_id) AS specialties_json
         FROM freelance_offers o LEFT JOIN users u ON u.id = o.freelancer_user_id
        WHERE o.request_id = ? ORDER BY o.created_at ASC`, requestId
    );
  } catch { return []; }
}

export function myOffers(freelancerUserId: string) {
  try {
    return all<any>(
      `SELECT o.*, r.title AS request_title, r.status AS request_status, r.deadline
         FROM freelance_offers o JOIN freelance_requests r ON r.id = o.request_id
        WHERE o.freelancer_user_id = ? ORDER BY o.created_at DESC LIMIT 100`, freelancerUserId
    );
  } catch { return []; }
}

export function offerOf(requestId: string, freelancerUserId: string) {
  return get<any>(`SELECT * FROM freelance_offers WHERE request_id = ? AND freelancer_user_id = ?`, requestId, freelancerUserId);
}

export function createRequest(teacherUserId: string, data: {
  title: string; body: string | null; specialtyId: string | null; budgetCents: number | null; deadline: string | null;
}) {
  const rid = id("frq");
  run(
    `INSERT INTO freelance_requests (id, teacher_user_id, title, body, specialty_id, budget_cents, currency, deadline, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'EGP', ?, 'open', ?)`,
    rid, teacherUserId, data.title, data.body, data.specialtyId, data.budgetCents, data.deadline, nowIso()
  );
  return rid;
}

export function createOffer(requestId: string, freelancerUserId: string, data: { priceCents: number; days: number | null; note: string | null }) {
  const oid = id("fof");
  run(
    `INSERT INTO freelance_offers (id, request_id, freelancer_user_id, price_cents, days, note, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
    oid, requestId, freelancerUserId, data.priceCents, data.days, data.note, nowIso()
  );
  return oid;
}

export function requestById(requestId: string) {
  return get<FreeRequest>(`SELECT * FROM freelance_requests WHERE id = ?`, requestId);
}

export function offerById(offerId: string) {
  return get<any>(`SELECT * FROM freelance_offers WHERE id = ?`, offerId);
}

/** قبول عرض: الطلب يتسند، العرض يتقبل والباقي يترفض، ويتفتح اتفاق بحالة «متفق عليه». */
export function acceptOffer(teacherUserId: string, offerId: string) {
  const offer = offerById(offerId);
  if (!offer) return null;
  const req = requestById(offer.request_id);
  if (!req || req.teacher_user_id !== teacherUserId || req.status !== "open") return null;
  const dealId = id("fdl");
  const ts = nowIso();
  run(`UPDATE freelance_offers SET status = 'accepted' WHERE id = ?`, offerId);
  run(`UPDATE freelance_offers SET status = 'rejected' WHERE request_id = ? AND id <> ?`, offer.request_id, offerId);
  run(`UPDATE freelance_requests SET status = 'assigned' WHERE id = ?`, offer.request_id);
  run(
    `INSERT INTO freelance_deals (id, request_id, offer_id, teacher_user_id, freelancer_user_id, price_cents, currency, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'EGP', 'agreed', ?, ?)`,
    dealId, offer.request_id, offerId, teacherUserId, offer.freelancer_user_id, offer.price_cents, ts, ts
  );
  return dealId;
}

export function dealsFor(column: "teacher_user_id" | "freelancer_user_id", userId: string) {
  try {
    return all<any>(
      `SELECT d.*, r.title AS request_title, t.full_name AS teacher_name, f.full_name AS freelancer_name
         FROM freelance_deals d JOIN freelance_requests r ON r.id = d.request_id
         LEFT JOIN users t ON t.id = d.teacher_user_id LEFT JOIN users f ON f.id = d.freelancer_user_id
        WHERE d.${column} = ? ORDER BY d.created_at DESC LIMIT 100`, userId
    );
  } catch { return []; }
}

export function dealById(dealId: string) {
  return get<any>(`SELECT * FROM freelance_deals WHERE id = ?`, dealId);
}

export function setDealStatus(dealId: string, status: string) {
  run(`UPDATE freelance_deals SET status = ?, updated_at = ? WHERE id = ?`, status, nowIso(), dealId);
}

export function freelancerProfile(userId: string) {
  return get<any>(`SELECT * FROM freelancer_profiles WHERE user_id = ?`, userId);
}

export function saveFreelancerProfile(userId: string, data: { bio: string | null; portfolioUrl: string | null }) {
  const existing = freelancerProfile(userId);
  if (existing) run(`UPDATE freelancer_profiles SET bio = ?, portfolio_url = ? WHERE user_id = ?`, data.bio, data.portfolioUrl, userId);
  else run(`INSERT INTO freelancer_profiles (user_id, bio, portfolio_url, status, submitted_at) VALUES (?, ?, ?, 'pending', ?)`, userId, data.bio, data.portfolioUrl, nowIso());
}

export function specialtyNames(ids: string[]): string[] {
  if (!ids.length) return [];
  try {
    const rows = all<any>(`SELECT name_ar FROM freelancer_specialties WHERE id IN (${ids.map(() => "?").join(",")})`, ...ids);
    return rows.map((r) => String(r.name_ar));
  } catch { return []; }
}

export function allSpecialties() {
  try { return all<any>(`SELECT id, name_ar, group_ar FROM freelancer_specialties ORDER BY sort ASC`); } catch { return []; }
}
