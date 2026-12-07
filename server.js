// server.ts
import "dotenv/config";
import crypto5 from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createClient as createClient4 } from "@supabase/supabase-js";

// src/server/actingStaffAuth.ts
import crypto from "node:crypto";
var ACTING_STAFF_IDLE_SECONDS = 20 * 60;
var MAX_PIN_ATTEMPTS = 5;
var LOCKOUT_SECONDS = 15 * 60;
var lockoutMap = /* @__PURE__ */ new Map();
var EPHEMERAL_ACTING_KEY = crypto.randomBytes(32).toString("hex");
function getActingStaffSecret() {
  const configured = process.env.ACTING_STAFF_SECRET?.trim() || process.env.AUTOID_SIGNING_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_ACTING_KEY;
}
function getLockKey(businessId, terminalId) {
  return `${businessId}::${terminalId || "default_terminal"}`;
}
function getPinLockStatus(businessId, terminalId, nowMs = Date.now()) {
  const key = getLockKey(businessId, terminalId);
  const rec = lockoutMap.get(key);
  if (!rec) {
    return { locked: false, failedAttempts: 0, remainingAttempts: MAX_PIN_ATTEMPTS, retryAfterSeconds: 0 };
  }
  if (rec.lockedUntilMs && rec.lockedUntilMs > nowMs) {
    return {
      locked: true,
      failedAttempts: rec.failedAttempts,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil((rec.lockedUntilMs - nowMs) / 1e3)
    };
  }
  if (rec.lockedUntilMs && rec.lockedUntilMs <= nowMs) {
    lockoutMap.delete(key);
    return { locked: false, failedAttempts: 0, remainingAttempts: MAX_PIN_ATTEMPTS, retryAfterSeconds: 0 };
  }
  return {
    locked: false,
    failedAttempts: rec.failedAttempts,
    remainingAttempts: Math.max(0, MAX_PIN_ATTEMPTS - rec.failedAttempts),
    retryAfterSeconds: 0
  };
}
function recordFailedPinAttempt(businessId, terminalId, nowMs = Date.now()) {
  const key = getLockKey(businessId, terminalId);
  const current = lockoutMap.get(key) || { failedAttempts: 0, lockedUntilMs: null, lastFailedAtMs: null };
  const nextFailures = current.failedAttempts + 1;
  const lockedUntilMs = nextFailures >= MAX_PIN_ATTEMPTS ? nowMs + LOCKOUT_SECONDS * 1e3 : null;
  lockoutMap.set(key, {
    failedAttempts: nextFailures,
    lockedUntilMs,
    lastFailedAtMs: nowMs
  });
  return getPinLockStatus(businessId, terminalId, nowMs);
}
function clearPinLockout(businessId, terminalId) {
  lockoutMap.delete(getLockKey(businessId, terminalId));
}
function issueActingStaffToken(params) {
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1e3);
  const ttl = Math.max(60, Math.min(params.ttlSeconds ?? ACTING_STAFF_IDLE_SECONDS, 3600));
  const claims = {
    v: 1,
    staffId: params.staffId,
    staffName: params.staffName,
    role: params.role,
    roleRank: params.roleRank,
    businessId: params.businessId,
    branchId: params.branchId,
    iat: nowSec,
    exp: nowSec + ttl
  };
  const body = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getActingStaffSecret()).update(body).digest("base64url").slice(0, 24);
  return {
    token: `AST1.${body}.${sig}`,
    claims
  };
}
function verifyActingStaffToken(token, nowMs = Date.now()) {
  const clean = (token || "").trim();
  const parts = clean.split(".");
  if (parts.length !== 3 || parts[0] !== "AST1") {
    return { valid: false, expired: false, claims: null, reason: "MALFORMED_TOKEN" };
  }
  const [, body, sig] = parts;
  const expected = crypto.createHmac("sha256", getActingStaffSecret()).update(body).digest("base64url").slice(0, 24);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, expired: false, claims: null, reason: "INVALID_SIGNATURE" };
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed || parsed.v !== 1 || !parsed.staffId || !parsed.businessId) {
      return { valid: false, expired: false, claims: null, reason: "INVALID_CLAIMS" };
    }
    const nowSec = Math.floor(nowMs / 1e3);
    if (parsed.exp < nowSec) {
      return { valid: false, expired: true, claims: parsed, reason: "EXPIRED" };
    }
    return { valid: true, expired: false, claims: parsed };
  } catch {
    return { valid: false, expired: false, claims: null, reason: "DECODE_ERROR" };
  }
}

// src/server/workerDispatch.ts
import crypto2 from "node:crypto";
import * as webpush from "web-push";

// src/utils/algerianWilayas.ts
var ALGERIA_58_WILAYAS = [
  { code: 1, nameFr: "Adrar", nameAr: "\u0623\u062F\u0631\u0627\u0631", zone: "Zone5_Sud", communes: ["Adrar", "Reggane", "Timimoun", "Aoulef"] },
  { code: 2, nameFr: "Chlef", nameAr: "\u0627\u0644\u0634\u0644\u0641", zone: "Zone3_Nord", communes: ["Chlef", "T\xE9n\xE8s", "El Karimia", "Boukadir"] },
  { code: 3, nameFr: "Laghouat", nameAr: "\u0627\u0644\u0623\u063A\u0648\u0627\u0637", zone: "Zone5_Sud", communes: ["Laghouat", "Aflou", "Ksar El Hirane"] },
  { code: 4, nameFr: "Oum El Bouaghi", nameAr: "\u0623\u0645 \u0627\u0644\u0628\u0648\u0627\u0642\u064A", zone: "Zone4_Plateaux", communes: ["Oum El Bouaghi", "A\xEFn Be\xEFda", "A\xEFn M'lila"] },
  { code: 5, nameFr: "Batna", nameAr: "\u0628\u0627\u062A\u0646\u0629", zone: "Zone4_Plateaux", communes: ["Batna", "Barika", "A\xEFn Touta", "Merouana"] },
  { code: 6, nameFr: "B\xE9ja\xEFa", nameAr: "\u0628\u062C\u0627\u064A\u0629", zone: "Zone3_Nord", communes: ["B\xE9ja\xEFa", "Akbou", "Amizour", "El Kseur"] },
  { code: 7, nameFr: "Biskra", nameAr: "\u0628\u0633\u0643\u0631\u0629", zone: "Zone5_Sud", communes: ["Biskra", "Tolga", "Ouled Djellal", "Sidi Okba"] },
  { code: 8, nameFr: "B\xE9char", nameAr: "\u0628\u0634\u0627\u0631", zone: "Zone5_Sud", communes: ["B\xE9char", "B\xE9ni Abb\xE8s", "Kenadsa", "Taghit"] },
  { code: 9, nameFr: "Blida", nameAr: "\u0627\u0644\u0628\u0644\u064A\u062F\u0629", zone: "Zone2_Proche", communes: ["Blida", "Boufarik", "Ouled Ya\xEFch", "Mouza\xEFa", "El Affroun"] },
  { code: 10, nameFr: "Bouira", nameAr: "\u0627\u0644\u0628\u0648\u064A\u0631\u0629", zone: "Zone3_Nord", communes: ["Bouira", "Lakhdaria", "Sour El Ghozlane", "A\xEFn Bessem"] },
  { code: 11, nameFr: "Tamanrasset", nameAr: "\u062A\u0645\u0646\u0631\u0627\u0633\u062A", zone: "Zone6_GrandSud", communes: ["Tamanrasset", "In Salah", "Abalessa"] },
  { code: 12, nameFr: "T\xE9bessa", nameAr: "\u062A\u0628\u0633\u0629", zone: "Zone4_Plateaux", communes: ["T\xE9bessa", "Chr\xE9a", "Bir El Ater", "El Aouinet"] },
  { code: 13, nameFr: "Tlemcen", nameAr: "\u062A\u0644\u0645\u0633\u0627\u0646", zone: "Zone3_Nord", communes: ["Tlemcen", "Mansourah", "Maghnia", "Ghazaouet", "Chetouane"] },
  { code: 14, nameFr: "Tiaret", nameAr: "\u062A\u064A\u0627\u0631\u062A", zone: "Zone4_Plateaux", communes: ["Tiaret", "Sougueur", "Frenda", "Ksar Chellala"] },
  { code: 15, nameFr: "Tizi Ouzou", nameAr: "\u062A\u064A\u0632\u064A \u0648\u0632\u0648", zone: "Zone3_Nord", communes: ["Tizi Ouzou", "Dra\xE2 Ben Khedda", "Azazga", "Boghni", "Larba\xE2 Nath Irathen"] },
  { code: 16, nameFr: "Alger", nameAr: "\u0627\u0644\u062C\u0632\u0627\u0626\u0631", zone: "Zone1_Local", communes: ["Kouba", "Bab Ezzouar", "Hydra", "Ch\xE9raga", "Hussein Dey", "Sidi M'Hamed", "El Biar", "Dely Ibrahim", "Z\xE9ralda", "Birtouta", "Rou\xEFba", "Bordj El Kiffan", "El Harrach"] },
  { code: 17, nameFr: "Djelfa", nameAr: "\u0627\u0644\u062C\u0644\u0641\u0629", zone: "Zone4_Plateaux", communes: ["Djelfa", "A\xEFn Oussera", "Messa\xE2d", "Hassi Bahbah"] },
  { code: 18, nameFr: "Jijel", nameAr: "\u062C\u064A\u062C\u0644", zone: "Zone3_Nord", communes: ["Jijel", "Taher", "El Milia", "El Aouana"] },
  { code: 19, nameFr: "S\xE9tif", nameAr: "\u0633\u0637\u064A\u0641", zone: "Zone3_Nord", communes: ["S\xE9tif", "El Eulma", "A\xEFn Oulmene", "A\xEFn Arnat", "Bougaa"] },
  { code: 20, nameFr: "Sa\xEFda", nameAr: "\u0633\u0639\u064A\u062F\u0629", zone: "Zone4_Plateaux", communes: ["Sa\xEFda", "A\xEFn El Hadjar", "Youb"] },
  { code: 21, nameFr: "Skikda", nameAr: "\u0633\u0643\u064A\u0643\u062F\u0629", zone: "Zone3_Nord", communes: ["Skikda", "El Harrouch", "Azzaba", "Collo"] },
  { code: 22, nameFr: "Sidi Bel Abb\xE8s", nameAr: "\u0633\u064A\u062F\u064A \u0628\u0644\u0639\u0628\u0627\u0633", zone: "Zone3_Nord", communes: ["Sidi Bel Abb\xE8s", "Telagh", "Sfisef", "Ben Badis"] },
  { code: 23, nameFr: "Annaba", nameAr: "\u0639\u0646\u0627\u0628\u0629", zone: "Zone3_Nord", communes: ["Annaba", "El Bouni", "El Hadjar", "Berrahal", "Sera\xEFdi"] },
  { code: 24, nameFr: "Guelma", nameAr: "\u0642\u0627\u0644\u0645\u0629", zone: "Zone3_Nord", communes: ["Guelma", "Oued Zenati", "Bouchegouf", "H\xE9liopolis"] },
  { code: 25, nameFr: "Constantine", nameAr: "\u0642\u0633\u0646\u0637\u064A\u0646\u0629", zone: "Zone3_Nord", communes: ["Constantine", "El Khroub", "Ali Mendjeli", "Hamma Bouziane", "Didouche Mourad"] },
  { code: 26, nameFr: "M\xE9d\xE9a", nameAr: "\u0627\u0644\u0645\u062F\u064A\u0629", zone: "Zone3_Nord", communes: ["M\xE9d\xE9a", "Berrouaghia", "Ksar El Boukhari", "Beni Slimane"] },
  { code: 27, nameFr: "Mostaganem", nameAr: "\u0645\u0633\u062A\u063A\u0627\u0646\u0645", zone: "Zone3_Nord", communes: ["Mostaganem", "A\xEFn Tedeles", "Hassi Mameche", "Sidi Ali"] },
  { code: 28, nameFr: "M'Sila", nameAr: "\u0627\u0644\u0645\u0633\u064A\u0644\u0629", zone: "Zone4_Plateaux", communes: ["M'Sila", "Boussa\xE2da", "Sidi A\xEFssa", "Magra"] },
  { code: 29, nameFr: "Mascara", nameAr: "\u0645\u0639\u0633\u0643\u0631", zone: "Zone3_Nord", communes: ["Mascara", "Sig", "Tighennif", "Mohammadia"] },
  { code: 30, nameFr: "Ouargla", nameAr: "\u0648\u0631\u0642\u0644\u0629", zone: "Zone5_Sud", communes: ["Ouargla", "Hassi Messaoud", "Touggourt", "Rouissat"] },
  { code: 31, nameFr: "Oran", nameAr: "\u0648\u0647\u0631\u0627\u0646", zone: "Zone3_Nord", communes: ["Oran", "Bir El Djir", "Es Senia", "Arzew", "A\xEFn El Turk", "Bethioua"] },
  { code: 32, nameFr: "El Bayadh", nameAr: "\u0627\u0644\u0628\u064A\u0636", zone: "Zone5_Sud", communes: ["El Bayadh", "Rogassa", "Brezina"] },
  { code: 33, nameFr: "Illizi", nameAr: "\u0625\u064A\u0644\u064A\u0632\u064A", zone: "Zone6_GrandSud", communes: ["Illizi", "Djanet", "In Amenas"] },
  { code: 34, nameFr: "Bordj Bou Arr\xE9ridj", nameAr: "\u0628\u0631\u062C \u0628\u0648\u0639\u0631\u064A\u0631\u064A\u062C", zone: "Zone3_Nord", communes: ["Bordj Bou Arr\xE9ridj", "Ras El Oued", "Mansoura"] },
  { code: 35, nameFr: "Boumerd\xE8s", nameAr: "\u0628\u0648\u0645\u0631\u062F\u0627\u0633", zone: "Zone2_Proche", communes: ["Boumerd\xE8s", "Zemmouri", "Dellys", "Khemis El Khechna", "Boudouaou"] },
  { code: 36, nameFr: "El Tarf", nameAr: "\u0627\u0644\u0637\u0627\u0631\u0641", zone: "Zone3_Nord", communes: ["El Tarf", "Ben M'Hidi", "Besbes", "El Kala"] },
  { code: 37, nameFr: "Tindouf", nameAr: "\u062A\u0646\u062F\u0648\u0641", zone: "Zone6_GrandSud", communes: ["Tindouf", "Oum El Assel"] },
  { code: 38, nameFr: "Tissemsilt", nameAr: "\u062A\u064A\u0633\u0645\u0633\u064A\u0644\u062A", zone: "Zone4_Plateaux", communes: ["Tissemsilt", "Theniet El Had", "Khemisti"] },
  { code: 39, nameFr: "El Oued", nameAr: "\u0627\u0644\u0648\u0627\u062F\u064A", zone: "Zone5_Sud", communes: ["El Oued", "Djamaa", "Guemar", "Robbah"] },
  { code: 40, nameFr: "Khenchela", nameAr: "\u062E\u0646\u0634\u0644\u0629", zone: "Zone4_Plateaux", communes: ["Khenchela", "Ka\xEFs", "Chechar"] },
  { code: 41, nameFr: "Souk Ahras", nameAr: "\u0633\u0648\u0642 \u0623\u0647\u0631\u0627\u0633", zone: "Zone3_Nord", communes: ["Souk Ahras", "Seddrata", "Taoura"] },
  { code: 42, nameFr: "Tipaza", nameAr: "\u062A\u064A\u0628\u0627\u0632\u0629", zone: "Zone2_Proche", communes: ["Tipaza", "Kol\xE9a", "Cherchell", "Bou Isma\xEFl", "Hadout"] },
  { code: 43, nameFr: "Mila", nameAr: "\u0645\u064A\u0644\u0629", zone: "Zone4_Plateaux", communes: ["Mila", "Chelghoum La\xEFd", "Tadjenanet", "Ferdjioua"] },
  { code: 44, nameFr: "A\xEFn Defla", nameAr: "\u0639\u064A\u0646 \u0627\u0644\u062F\u0641\u0644\u0649", zone: "Zone3_Nord", communes: ["A\xEFn Defla", "Khemis Miliana", "El Attaf"] },
  { code: 45, nameFr: "Na\xE2ma", nameAr: "\u0627\u0644\u0646\u0639\u0627\u0645\u0629", zone: "Zone5_Sud", communes: ["Na\xE2ma", "M\xE9cheria", "A\xEFn Sefra"] },
  { code: 46, nameFr: "A\xEFn T\xE9mouchent", nameAr: "\u0639\u064A\u0646 \u062A\u0645\u0648\u0634\u0646\u062A", zone: "Zone3_Nord", communes: ["A\xEFn T\xE9mouchent", "B\xE9ni Saf", "Hammam Bou Hadjar"] },
  { code: 47, nameFr: "Gharda\xEFa", nameAr: "\u063A\u0631\u062F\u0627\u064A\u0629", zone: "Zone5_Sud", communes: ["Gharda\xEFa", "El Guerrara", "Metlili", "B\xE9ni Isguen"] },
  { code: 48, nameFr: "Relizane", nameAr: "\u063A\u0644\u064A\u0632\u0627\u0646", zone: "Zone3_Nord", communes: ["Relizane", "Oued Rhiou", "Mazouna"] },
  { code: 49, nameFr: "Timimoun", nameAr: "\u062A\u064A\u0645\u064A\u0645\u0648\u0646", zone: "Zone5_Sud", communes: ["Timimoun", "Aougrout", "Tinerkouk"] },
  { code: 50, nameFr: "Bordj Badji Mokhtar", nameAr: "\u0628\u0631\u062C \u0628\u0627\u062C\u064A \u0645\u062E\u062A\u0627\u0631", zone: "Zone6_GrandSud", communes: ["Bordj Badji Mokhtar", "Timiaouine"] },
  { code: 51, nameFr: "Ouled Djellal", nameAr: "\u0623\u0648\u0644\u0627\u062F \u062C\u0644\u0627\u0644", zone: "Zone5_Sud", communes: ["Ouled Djellal", "Sidi Khaled", "Ras El Miaad"] },
  { code: 52, nameFr: "B\xE9ni Abb\xE8s", nameAr: "\u0628\u0646\u064A \u0639\u0628\u0627\u0633", zone: "Zone5_Sud", communes: ["B\xE9ni Abb\xE8s", "Kerzaz", "Tabelbala"] },
  { code: 53, nameFr: "In Salah", nameAr: "\u0639\u064A\u0646 \u0635\u0627\u0644\u062D", zone: "Zone6_GrandSud", communes: ["In Salah", "Foggaret Ezzaouia", "In Ghar"] },
  { code: 54, nameFr: "In Guezzam", nameAr: "\u0639\u064A\u0646 \u0642\u0632\u0627\u0645", zone: "Zone6_GrandSud", communes: ["In Guezzam", "Tin Zaouatine"] },
  { code: 55, nameFr: "Touggourt", nameAr: "\u062A\u0642\u0631\u062A", zone: "Zone5_Sud", communes: ["Touggourt", "Taibet", "Temacine"] },
  { code: 56, nameFr: "Djanet", nameAr: "\u062C\u0627\u0646\u062A", zone: "Zone6_GrandSud", communes: ["Djanet", "Bordj El Haouas"] },
  { code: 57, nameFr: "El M'Ghair", nameAr: "\u0627\u0644\u0645\u063A\u064A\u0631", zone: "Zone5_Sud", communes: ["El M'Ghair", "Djamaa"] },
  { code: 58, nameFr: "El Meniaa", nameAr: "\u0627\u0644\u0645\u0646\u064A\u0639\u0629", zone: "Zone5_Sud", communes: ["El Meniaa", "Hassi Gara"] }
];
var ALGERIAN_WILAYAS = ALGERIA_58_WILAYAS;
function getWilayaByCode(code) {
  return ALGERIA_58_WILAYAS.find((w) => w.code === code);
}

// src/utils/roleCatalog.ts
function normalizeCategoryKey(category) {
  const c = (category || "").toString().trim();
  switch (c) {
    case "legal_firm":
    case "legal_notary":
      return "legal_accounting";
    case "logistics_courier":
      return "logistics_delivery";
    case "contractor_construction":
      return "construction_contractor";
    case "pos_retail":
      return "pos_inventory";
    case "agriculture_livestock":
      return "agriculture_farming";
    case "membership_session":
    case "appointment_service":
    case "pos_inventory":
    case "project_milestone":
    case "rental_booking":
    case "education_cohort":
    case "freelance_solo":
    case "trading_commercial":
    case "medical_clinic":
    case "auto_garage":
    case "real_estate":
    case "manufacturing_production":
    case "legal_accounting":
    case "logistics_delivery":
    case "construction_contractor":
    case "agriculture_farming":
      return c;
    default:
      return "pos_inventory";
  }
}
var UNIVERSAL_OWNER_TAIL = [
  "history",
  "staff",
  "settings",
  "preferences",
  "bi_reports",
  "tasks",
  "website"
];
var MEMBERSHIP_ROLES = [
  {
    key: "owner",
    category: "membership_session",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "owner",
    staffRoleValue: "Owner",
    allowedScreens: ["home", "dashboard", "members", "shop", "scheduler", "finance", "analytics", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Club Owner", fr: "Propri\xE9taire / G\xE9rant", ar: "\u0645\u0627\u0644\u0643 \u0627\u0644\u0646\u0627\u062F\u064A" },
    description: { en: "Full access to club operations, payroll, analytics & RBAC", fr: "Acc\xE8s complet au club, paie, BI, param\xE8tres et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0646\u0627\u062F\u064A \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628 \u0648\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A" },
    aliases: ["gerant", "directeur_general", "admin"]
  },
  {
    key: "front_desk",
    category: "membership_session",
    tier: "small",
    rank: 2,
    websiteMode: "inbox",
    switcherRole: "front_desk",
    staffRoleValue: "front_desk",
    allowedScreens: ["home", "dashboard", "members", "scheduler", "shop", "tasks", "website", "preferences"],
    label: { en: "Front Desk & Check-In", fr: "Accueil & Tourniquet", ar: "\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0648\u0627\u0644\u062F\u062E\u0648\u0644" },
    description: { en: "Check-in kiosk, member lookup, class booking & shop counter", fr: "Borne accueil, adh\xE9rents, planning et boutique comptoir", ar: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u0623\u0639\u0636\u0627\u0621\u060C \u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062D\u0636\u0648\u0631 \u0648\u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0627\u0644\u0628\u0633\u064A\u0637\u0629" },
    aliases: ["reception", "receptionist"]
  },
  {
    key: "coach",
    category: "membership_session",
    tier: "small",
    rank: 2,
    switcherRole: "coach",
    staffRoleValue: "coach",
    allowedScreens: ["home", "scheduler", "members", "tasks", "preferences"],
    label: { en: "Coach / Trainer", fr: "Coach / Entra\xEEneur", ar: "\u0645\u062F\u0631\u0628" },
    description: { en: "Class & court schedule, roster read-only, daily tasks", fr: "Planning des s\xE9ances, liste des participants et t\xE2ches", ar: "\u062C\u062F\u0648\u0644 \u0627\u0644\u062D\u0635\u0635 \u0648\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0648\u0627\u0644\u0645\u0647\u0627\u0645" },
    aliases: ["trainer"]
  },
  {
    key: "club_manager",
    category: "membership_session",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "club_manager",
    staffRoleValue: "club_manager",
    allowedScreens: ["home", "dashboard", "members", "scheduler", "shop", "analytics", "staff", "tasks", "website", "preferences"],
    label: { en: "Club Manager", fr: "Responsable de Club", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0646\u0627\u062F\u064A" },
    description: { en: "Operations, team scheduling (payroll redacted) & analytics", fr: "Gestion quotidienne, planning \xE9quipe (hors paie) et suivi", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A \u0648\u062C\u062F\u0648\u0644\u0629 \u0627\u0644\u0641\u0631\u064A\u0642 \u062F\u0648\u0646 \u0643\u0634\u0641 \u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["manager"]
  },
  {
    key: "cashier_shop",
    category: "membership_session",
    tier: "mid",
    rank: 2,
    switcherRole: "cashier_shop",
    staffRoleValue: "cashier_shop",
    allowedScreens: ["home", "dashboard", "members", "shop", "finance", "tasks", "preferences"],
    label: { en: "Cashier & Pro Shop", fr: "Caissier & Boutique", ar: "\u0623\u0645\u064A\u0646 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0648\u0627\u0644\u0645\u062A\u062C\u0631" },
    description: { en: "POS checkouts, subscriptions & register close", fr: "Encaissements, boutique et cl\xF4ture de caisse", ar: "\u0646\u0642\u0637\u0629 \u0627\u0644\u0628\u064A\u0639 \u0648\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0648\u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0635\u0646\u062F\u0648\u0642" },
    aliases: ["cashier"]
  },
  {
    key: "branch_manager",
    category: "membership_session",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_manager",
    staffRoleValue: "branch_manager",
    allowedScreens: ["home", "dashboard", "members", "scheduler", "shop", "analytics", "finance", "history", "staff", "bi_reports", "tasks", "website", "preferences"],
    label: { en: "Branch Manager", fr: "Directeur d\u2019Agence / Site", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0641\u0631\u0639" },
    description: { en: "Full club & local financial operations scoped to assigned branch", fr: "Gestion compl\xE8te et finances locales limit\xE9es \xE0 son agence", ar: "\u0625\u062F\u0627\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u0645\u0627\u0644\u064A\u0629 \u0645\u062D\u0644\u064A\u0629 \u0645\u062D\u0635\u0648\u0631\u0629 \u0628\u0627\u0644\u0641\u0631\u0639" },
    aliases: ["branch_director"]
  },
  {
    key: "hq_auditor",
    category: "membership_session",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "hq_auditor",
    staffRoleValue: "hq_auditor",
    allowedScreens: ["home", "dashboard", "analytics", "bi_reports", "finance", "history", "preferences"],
    label: { en: "HQ Auditor (Read-Only)", fr: "Auditeur Si\xE8ge (Lecture)", ar: "\u0645\u062F\u0642\u0642 \u0627\u0644\u0645\u0642\u0631 (\u0644\u0644\u0642\u0631\u0627\u0621\u0629)" },
    description: { en: "Cross-club BI reports, financial ledger & audit logs (read/export)", fr: "Rapports BI, journal financier et historique en lecture/export", ar: "\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0630\u0643\u0627\u0621 \u0648\u0627\u0644\u062F\u0641\u0627\u062A\u0631 \u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u0633\u062C\u0644 \u0627\u0644\u062A\u062F\u0642\u064A\u0642 \u0644\u0644\u0642\u0631\u0627\u0621\u0629" }
  }
];
var APPOINTMENT_ROLES = [
  {
    key: "owner",
    category: "appointment_service",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "owner",
    staffRoleValue: "Owner",
    // Keep appointment_service free of duplicate 'analytics' screen (BI lives on bi_reports)
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "finance", "registrations", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Salon Owner", fr: "Propri\xE9taire / G\xE9rant", ar: "\u0645\u0627\u0644\u0643 \u0627\u0644\u0635\u0627\u0644\u0648\u0646" },
    description: { en: "Full salon access including commissions, payroll & RBAC", fr: "Acc\xE8s total : prestations, commissions, paie et param\xE8tres", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0635\u0627\u0644\u0648\u0646 \u0648\u0627\u0644\u0639\u0645\u0648\u0644\u0627\u062A \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["gerant", "directeur_general", "admin"]
  },
  {
    key: "stylist",
    category: "appointment_service",
    tier: "small",
    rank: 2,
    switcherRole: "stylist",
    staffRoleValue: "Stylist",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "tasks", "preferences"],
    label: { en: "Stylist / Practitioner", fr: "Coiffeur / Praticien", ar: "\u0645\u0635\u0641\u0641 / \u0623\u062E\u0635\u0627\u0626\u064A" },
    description: { en: "Quick chair kiosk, personal agenda & client protocols", fr: "Kiosque fauteuil, agenda et fiches clientes/protocoles", ar: "\u062C\u062F\u0648\u0644 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F \u0648\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0632\u0628\u0627\u0626\u0646" },
    aliases: ["staff", "coiffeur", "esthetician", "barber"]
  },
  {
    key: "reception_caisse",
    category: "appointment_service",
    tier: "mid",
    rank: 2,
    websiteMode: "inbox",
    switcherRole: "reception_caisse",
    staffRoleValue: "reception_caisse",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "finance", "tasks", "website", "preferences"],
    label: { en: "Reception & Caisse", fr: "R\xE9ception & Caisse", ar: "\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0648\u0627\u0644\u0635\u0646\u062F\u0648\u0642" },
    description: { en: "Booking calendar, checkout, gift cards & web inbox", fr: "Prise de RDV, encaissement boutique et bo\xEEte web", ar: "\u062D\u062C\u0632 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F\u060C \u0627\u0644\u062A\u062D\u0635\u064A\u0644 \u0648\u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u0648\u0627\u0631\u062F\u0629" },
    aliases: ["reception", "cashier", "caisse"]
  },
  {
    key: "salon_manager",
    category: "appointment_service",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "salon_manager",
    staffRoleValue: "salon_manager",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "staff", "tasks", "website", "preferences"],
    label: { en: "Salon Manager", fr: "Manager de Salon", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0635\u0627\u0644\u0648\u0646" },
    description: { en: "Team roster & schedules (payroll redacted), stock & bookings", fr: "Planning \xE9quipe (hors salaires), catalogue et rendez-vous", ar: "\u062C\u062F\u0648\u0644\u0629 \u0627\u0644\u0641\u0631\u064A\u0642 \u062F\u0648\u0646 \u0627\u0644\u0631\u0648\u0627\u062A\u0628 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F" },
    aliases: ["manager"]
  },
  {
    key: "branch_director",
    category: "appointment_service",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_director",
    staffRoleValue: "branch_director",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "registrations", "finance", "history", "staff", "bi_reports", "tasks", "website", "preferences"],
    label: { en: "Branch Director", fr: "Directeur de Succursale", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0641\u0631\u0639" },
    description: { en: "Full salon operations and branch finance scoped to location", fr: "Exploitation et caisse compl\xE8tes limit\xE9es \xE0 sa succursale", ar: "\u0625\u062F\u0627\u0631\u0629 \u0648\u0645\u0627\u0644\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 \u0645\u062D\u0635\u0648\u0631\u0629 \u0628\u0627\u0644\u0641\u0631\u0639" },
    aliases: ["branch_manager"]
  },
  {
    key: "stock_buyer",
    category: "appointment_service",
    tier: "large",
    rank: 3,
    switcherRole: "stock_buyer",
    staffRoleValue: "stock_buyer",
    allowedScreens: ["home", "shop", "tasks", "preferences"],
    label: { en: "Product & Cabin Buyer", fr: "Acheteur Cabine & Stock", ar: "\u0645\u0634\u062A\u0631\u064A \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0648\u0627\u0644\u0645\u062E\u0632\u0648\u0646" },
    description: { en: "Service catalog, cabin consumables & retail inventory", fr: "Catalogue prestations, consommables cabine et stock retail", ar: "\u0625\u062F\u0627\u0631\u0629 \u0645\u062E\u0632\u0648\u0646 \u0627\u0644\u0635\u0627\u0644\u0648\u0646 \u0648\u0645\u0633\u062A\u0644\u0632\u0645\u0627\u062A \u0627\u0644\u063A\u0631\u0641" }
  }
];
var POS_ROLES = [
  {
    key: "owner",
    category: "pos_inventory",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "owner",
    staffRoleValue: "Owner",
    allowedScreens: ["home", "dashboard", "shop", "scheduler", "registrations", "members", "clients", "finance", "analytics", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Owner / Merchant", fr: "Propri\xE9taire / G\xE9rant", ar: "\u0645\u0627\u0644\u0643 \u0627\u0644\u0645\u062A\u062C\u0631" },
    description: { en: "Complete POS, stock, Z-closures, payroll & settings", fr: "Acc\xE8s total : caisse, stock, cl\xF4tures Z, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0646\u0642\u0637\u0629 \u0627\u0644\u0628\u064A\u0639 \u0648\u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["gerant", "directeur_general", "admin"]
  },
  {
    key: "cashier",
    category: "pos_inventory",
    tier: "small",
    rank: 2,
    switcherRole: "cashier",
    posSubRole: "cashier",
    staffRoleValue: "Cashier",
    allowedScreens: ["home", "dashboard", "shop", "registrations", "members", "clients", "finance", "tasks", "preferences"],
    label: { en: "Cashier", fr: "Caissier", ar: "\u0623\u0645\u064A\u0646 \u0627\u0644\u0635\u0646\u062F\u0648\u0642" },
    description: { en: "Register sales, orders, customer lookup & X/Z shift close", fr: "Encaissements comptoir, commandes, clients et cl\xF4ture X/Z", ar: "\u0625\u062C\u0631\u0627\u0621 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0648\u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0648\u0631\u062F\u064A\u0629" },
    aliases: ["caisse"]
  },
  {
    key: "waiter",
    category: "pos_inventory",
    tier: "small",
    rank: 2,
    switcherRole: "waiter",
    posSubRole: "waiter",
    staffRoleValue: "Waiter",
    allowedScreens: ["home", "dashboard", "shop", "registrations", "tasks", "preferences"],
    label: { en: "Waiter / Floor Staff", fr: "Serveur / Salle", ar: "\u0646\u0627\u062F\u0644" },
    description: { en: "Table ordering mode only (cash checkout blocked)", fr: "Prise de commande \xE0 table uniquement (encaissement bloqu\xE9)", ar: "\u062A\u0633\u062C\u064A\u0644 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0637\u0627\u0648\u0644\u0627\u062A \u062F\u0648\u0646 \u062A\u062D\u0635\u064A\u0644 \u0646\u0642\u062F\u064A" },
    aliases: ["serveur"]
  },
  {
    key: "kitchen",
    category: "pos_inventory",
    tier: "small",
    rank: 1,
    switcherRole: "kitchen",
    posSubRole: "kitchen",
    staffRoleValue: "kitchen",
    allowedScreens: ["home", "dashboard", "registrations", "preferences"],
    label: { en: "Kitchen / KDS Prep", fr: "Cuisine / KDS", ar: "\u0627\u0644\u0645\u0637\u0628\u062E" },
    description: { en: "Kitchen display queue and preparation status advance", fr: "\xC9cran cuisine KDS et suivi de pr\xE9paration des commandes", ar: "\u0634\u0627\u0634\u0629 \u062A\u062D\u0636\u064A\u0631 \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0641\u064A \u0627\u0644\u0645\u0637\u0628\u062E" },
    aliases: ["cuisinier", "chef"]
  },
  {
    key: "shift_supervisor",
    category: "pos_inventory",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "shift_supervisor",
    staffRoleValue: "shift_supervisor",
    allowedScreens: ["home", "dashboard", "shop", "scheduler", "registrations", "members", "clients", "finance", "staff", "tasks", "website", "preferences"],
    label: { en: "Shift Supervisor", fr: "Chef d\u2019\xC9quipe / Shift", ar: "\u0645\u0634\u0631\u0641 \u0627\u0644\u0648\u0631\u062F\u064A\u0629" },
    description: { en: "Floor supervision, shift logs, refunds/voids (with PIN)", fr: "Supervision caisse/stock, \xE9quipe (hors salaires) et annulations", ar: "\u0625\u0634\u0631\u0627\u0641 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u0637\u0627\u0642\u0645 \u0648\u0627\u0644\u0639\u0645\u0644\u064A\u0627\u062A \u0627\u0644\u064A\u0648\u0645\u064A\u0629" },
    aliases: ["manager", "supervisor"]
  },
  {
    key: "stock_manager",
    category: "pos_inventory",
    tier: "mid",
    rank: 3,
    switcherRole: "stock_manager",
    staffRoleValue: "stock_manager",
    allowedScreens: ["home", "scheduler", "shop", "tasks", "preferences"],
    label: { en: "Stock & BOM Manager", fr: "Gestionnaire Stock", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u0645\u062E\u0632\u0648\u0646" },
    description: { en: "Inventory levels, recipes/BOM, stock movements & waste", fr: "Inventaires, fiches techniques/recettes et mouvements de stock", ar: "\u062C\u0631\u062F \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0648\u0627\u0644\u062A\u0631\u0643\u064A\u0628\u0627\u062A \u0648\u062D\u0631\u0643\u0627\u062A \u0627\u0644\u0633\u0644\u0639" },
    aliases: ["magasinier", "inventory"]
  },
  {
    key: "optician",
    category: "pos_inventory",
    tier: "mid",
    rank: 3,
    switcherRole: "optician",
    staffRoleValue: "optician",
    allowedScreens: ["home", "clients", "registrations", "shop", "preferences"],
    label: { en: "Optician / Rx Specialist", fr: "Opticien / Sp\xE9cialiste Rx", ar: "\u0623\u062E\u0635\u0627\u0626\u064A \u0628\u0635\u0631\u064A\u0627\u062A" },
    description: { en: "Prescription validation, Rx orders & specialized checkout", fr: "Ordonnances optiques, commandes Rx et d\xE9livrance comptoir", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0648\u0635\u0641\u0627\u062A \u0627\u0644\u0628\u0635\u0631\u064A\u0629 \u0648\u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0637\u0628\u064A\u0629" }
  },
  {
    key: "branch_manager",
    category: "pos_inventory",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_manager",
    staffRoleValue: "branch_manager",
    allowedScreens: ["home", "dashboard", "shop", "scheduler", "registrations", "members", "clients", "finance", "history", "staff", "bi_reports", "tasks", "website", "preferences"],
    label: { en: "Branch Manager", fr: "Directeur de Magasin", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u062A\u062C\u0631" },
    description: { en: "Full store POS, finance & team operations for assigned branch", fr: "Pilotage complet caisse, finance et \xE9quipe de son point de vente", ar: "\u0625\u062F\u0627\u0631\u0629 \u0634\u0627\u0645\u0644\u0629 \u0644\u0646\u0642\u0637\u0629 \u0627\u0644\u0628\u064A\u0639 \u0648\u0645\u0627\u0644\u064A\u0629 \u0627\u0644\u0641\u0631\u0639" },
    aliases: ["branch_director"]
  },
  {
    key: "central_buyer",
    category: "pos_inventory",
    tier: "large",
    rank: 4,
    biReportsDefault: true,
    switcherRole: "central_buyer",
    staffRoleValue: "central_buyer",
    allowedScreens: ["home", "scheduler", "bi_reports", "tasks", "preferences"],
    label: { en: "Central Buyer", fr: "Acheteur Central", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u0645\u0634\u062A\u0631\u064A\u0627\u062A \u0627\u0644\u0645\u0631\u0643\u0632\u064A" },
    description: { en: "Multi-branch stock valuation & central replenishment", fr: "Valorisation multi-d\xE9p\xF4ts et r\xE9approvisionnement centralis\xE9", ar: "\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0641\u0631\u0648\u0639 \u0648\u0627\u0644\u062A\u0645\u0648\u064A\u0646 \u0627\u0644\u0645\u0631\u0643\u0632\u064A" }
  },
  {
    key: "hq_controller",
    category: "pos_inventory",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "hq_controller",
    staffRoleValue: "hq_controller",
    allowedScreens: ["home", "dashboard", "analytics", "bi_reports", "finance", "history", "preferences"],
    label: { en: "HQ Financial Controller", fr: "Contr\xF4leur Si\xE8ge", ar: "\u0645\u0631\u0627\u0642\u0628 \u0645\u0627\u0644\u064A \u0645\u0631\u0643\u0632\u064A" },
    description: { en: "Read/export audit of branch sales, cash closures & BI", fr: "Audit lecture/export des ventes, cl\xF4tures Z et rapports BI", ar: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0648\u062A\u0635\u062F\u064A\u0631 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0645\u0627\u0644\u064A\u0629" }
  }
];
var PM_ROLES = [
  {
    key: "direction",
    category: "project_milestone",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "direction",
    staffRoleValue: "direction",
    allowedScreens: [
      "home",
      "dashboard",
      "scheduler",
      "registrations",
      "analytics",
      "members",
      "clients",
      "finance",
      "shop",
      "pm_dir_dashboard",
      "pm_dir_new_project",
      "pm_dir_projects",
      "pm_dir_approvals",
      "pm_dir_reports",
      "pm_cp_projects",
      "pm_cp_catalog",
      "pm_cp_orders",
      "pm_cp_files",
      "pm_cp_deliverables",
      "pm_cp_expenses",
      "pm_crea_kanban",
      "pm_crea_production",
      "pm_crea_upload",
      "pm_crea_briefs",
      "pm_sup_missions",
      "pm_sup_attendance",
      "pm_sup_staffing",
      "pm_sup_expenses",
      "pm_rh_talents",
      "pm_rh_dossier",
      "pm_rh_walkin",
      "pm_compta_payroll",
      "pm_compta_ccp",
      "pm_compta_expenses",
      "pm_compta_stock",
      ...UNIVERSAL_OWNER_TAIL
    ],
    label: { en: "Direction / Agency Owner", fr: "Direction G\xE9n\xE9rale", ar: "\u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0639\u0627\u0645\u0629" },
    description: { en: "All 26 agency views, approvals, payroll, BI & settings", fr: "Toutes les vues agence, validations, paie, BI et RBAC", ar: "\u0643\u0627\u0641\u0629 \u0634\u0627\u0634\u0627\u062A \u0627\u0644\u0648\u0643\u0627\u0644\u0629 \u0648\u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0627\u062A \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "gerant", "admin", "directeur_general", "agency_director", "agencydirector"]
  },
  {
    key: "chef_projet",
    category: "project_milestone",
    tier: "small",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    switcherRole: "chef_projet",
    staffRoleValue: "ProjectManager",
    allowedScreens: ["home", "pm_cp_projects", "pm_cp_catalog", "pm_cp_orders", "pm_cp_files", "pm_cp_deliverables", "pm_cp_expenses", "clients", "scheduler", "staff", "tasks", "preferences"],
    label: { en: "Project Manager", fr: "Chef de Projet", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0634\u0627\u0631\u064A\u0639" },
    description: { en: "Projects, client orders, deliverables, expenses & team assign", fr: "Projets, bons de commande, livrables, notes de frais et staff", ar: "\u0627\u0644\u0645\u0634\u0627\u0631\u064A\u0639 \u0648\u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0648\u0627\u0644\u062A\u0633\u0644\u064A\u0645\u0627\u062A \u0648\u0641\u0631\u064A\u0642 \u0627\u0644\u062A\u0646\u0641\u064A\u0630" },
    aliases: ["projectmanager", "project_manager"]
  },
  {
    key: "crea",
    category: "project_milestone",
    tier: "small",
    rank: 2,
    switcherRole: "crea",
    staffRoleValue: "Creative",
    allowedScreens: ["home", "pm_crea_kanban", "pm_crea_production", "pm_crea_upload", "pm_crea_briefs", "registrations", "tasks", "preferences"],
    label: { en: "Creative / Designer", fr: "Studio Cr\xE9a / Design", ar: "\u0641\u0631\u064A\u0642 \u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0648\u0627\u0644\u0625\u0628\u062F\u0627\u0639" },
    description: { en: "Creative Kanban, production queue, uploads & client briefs", fr: "Kanban cr\xE9atif, suivi production, livrables BAT et briefs", ar: "\u0644\u0648\u062D\u0629 \u0627\u0644\u0645\u0647\u0627\u0645 \u0627\u0644\u0625\u0628\u062F\u0627\u0639\u064A\u0629 \u0648\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0625\u0646\u062A\u0627\u062C" },
    aliases: ["creative", "designer"]
  },
  {
    key: "superviseur",
    category: "project_milestone",
    tier: "mid",
    rank: 3,
    tasksManageAutomations: true,
    switcherRole: "superviseur",
    staffRoleValue: "superviseur",
    allowedScreens: ["home", "pm_sup_missions", "pm_sup_attendance", "pm_sup_staffing", "pm_sup_expenses", "analytics", "tasks", "preferences"],
    label: { en: "Field Supervisor", fr: "Superviseur Terrain", ar: "\u0645\u0634\u0631\u0641 \u0645\u064A\u062F\u0627\u0646\u064A" },
    description: { en: "Missions, attendance tracking, field staffing & expenses", fr: "Missions terrain, pointage, affectations et notes de frais", ar: "\u0627\u0644\u0645\u0647\u0627\u0645 \u0627\u0644\u0645\u064A\u062F\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u062D\u0636\u0648\u0631 \u0648\u062A\u0648\u0632\u064A\u0639 \u0627\u0644\u0641\u0631\u0642" },
    aliases: ["supervisor"]
  },
  {
    key: "rh",
    category: "project_milestone",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    switcherRole: "rh",
    staffRoleValue: "rh",
    allowedScreens: ["home", "pm_rh_talents", "pm_rh_dossier", "pm_rh_walkin", "members", "staff", "tasks", "website", "preferences"],
    label: { en: "HR & Talent Pool", fr: "RH & Vivier Talents", ar: "\u0627\u0644\u0645\u0648\u0627\u0631\u062F \u0627\u0644\u0628\u0634\u0631\u064A\u0629 \u0648\u0627\u0644\u0645\u0648\u0627\u0647\u0628" },
    description: { en: "Talent dossiers, walk-in candidates & roster (payroll redacted)", fr: "Vivier talents, dossiers candidats et \xE9quipe (hors paie)", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0648\u0627\u0647\u0628 \u0648\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u062A\u0648\u0638\u064A\u0641" }
  },
  {
    key: "compta",
    category: "project_milestone",
    tier: "mid",
    rank: 4,
    switcherRole: "compta",
    staffRoleValue: "compta",
    allowedScreens: ["home", "pm_compta_payroll", "pm_compta_ccp", "pm_compta_expenses", "pm_compta_stock", "clients", "finance", "shop", "tasks", "preferences"],
    label: { en: "Agency Accounting", fr: "Comptabilit\xE9 & Paie", ar: "\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u0645\u0627\u0644\u064A\u0629" },
    description: { en: "CCP disbursements, expenses, stock & invoicing", fr: "Virements CCP, notes de frais, stock et facturation", ar: "\u0627\u0644\u0645\u062F\u0641\u0648\u0639\u0627\u062A \u0627\u0644\u0628\u0631\u064A\u062F\u064A\u0629 \u0648\u0627\u0644\u0645\u0635\u0627\u0631\u064A\u0641 \u0648\u0627\u0644\u0641\u0648\u062A\u0631\u0629" },
    aliases: ["comptable"]
  },
  {
    key: "account_director",
    category: "project_milestone",
    tier: "large",
    rank: 6,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "account_director",
    staffRoleValue: "account_director",
    allowedScreens: ["home", "pm_dir_dashboard", "pm_dir_new_project", "pm_dir_projects", "pm_dir_reports", "pm_cp_projects", "pm_cp_catalog", "pm_cp_orders", "pm_cp_files", "pm_cp_deliverables", "pm_cp_expenses", "clients", "bi_reports", "tasks", "preferences"],
    label: { en: "Account Director", fr: "Directeur Client\xE8le", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0648\u0627\u0644\u0639\u0645\u0644\u0627\u0621" },
    description: { en: "Portfolio KPIs, project creation, CP oversight & BI reports", fr: "Pilotage portefeuille clients, cr\xE9ation projets et rapports BI", ar: "\u0625\u0634\u0631\u0627\u0641 \u0627\u0644\u0645\u062D\u0641\u0638\u0629 \u0627\u0644\u062A\u062C\u0627\u0631\u064A\u0629 \u0648\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0623\u062F\u0627\u0621" }
  },
  {
    key: "cfo_auditor",
    category: "project_milestone",
    tier: "large",
    rank: 5,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "cfo_auditor",
    staffRoleValue: "cfo_auditor",
    allowedScreens: ["home", "pm_dir_approvals", "pm_dir_reports", "pm_compta_payroll", "pm_compta_ccp", "pm_compta_expenses", "pm_compta_stock", "finance", "history", "bi_reports", "preferences"],
    label: { en: "CFO / Financial Auditor", fr: "DAF / Auditeur Financier", ar: "\u0627\u0644\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0627\u0644\u064A / \u0627\u0644\u0645\u062F\u0642\u0642" },
    description: { en: "Approvals, margins, payroll disbursements, audit & BI", fr: "Validations financi\xE8res, marges, paie CCP, audit et BI", ar: "\u0627\u0644\u0645\u0635\u0627\u062F\u0642\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u062A\u0643\u0627\u0644\u064A\u0641 \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631" }
  }
];
var RENTAL_ROLES = [
  {
    key: "owner",
    category: "rental_booking",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "owner",
    staffRoleValue: "Owner",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "shop", "finance", "analytics", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Rental Owner", fr: "Propri\xE9taire / G\xE9rant", ar: "\u0645\u0627\u0644\u0643 \u0627\u0644\u062A\u0623\u062C\u064A\u0631" },
    description: { en: "Full fleet/venue utilization, deposits, payroll & RBAC", fr: "Acc\xE8s complet : unit\xE9s, cautions, finances, paie et RBAC", ar: "\u0625\u062F\u0627\u0631\u0629 \u0634\u0627\u0645\u0644\u0629 \u0644\u0644\u0648\u062D\u062F\u0627\u062A \u0648\u0627\u0644\u0636\u0645\u0627\u0646\u0627\u062A \u0648\u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["gerant", "directeur_general", "admin"]
  },
  {
    key: "booking_agent",
    category: "rental_booking",
    tier: "small",
    rank: 2,
    websiteMode: "inbox",
    switcherRole: "booking_agent",
    staffRoleValue: "booking_agent",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "shop", "tasks", "website", "preferences"],
    label: { en: "Booking Agent", fr: "Agent de R\xE9servation", ar: "\u0645\u0648\u0638\u0641 \u0627\u0644\u062D\u062C\u0648\u0632\u0627\u062A" },
    description: { en: "Calendar timeline, bookings, renter directory & unit availability", fr: "Calendrier des r\xE9servations, locataires, unit\xE9s et bo\xEEte web", ar: "\u062C\u062F\u0648\u0644 \u0627\u0644\u062D\u062C\u0648\u0632\u0627\u062A \u0648\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0645\u0633\u062A\u0623\u062C\u0631\u064A\u0646 \u0648\u062A\u0648\u0641\u0631 \u0627\u0644\u0648\u062D\u062F\u0627\u062A" },
    aliases: ["reception", "receptionist", "staff", "agent"]
  },
  {
    key: "booking_manager",
    category: "rental_booking",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "booking_manager",
    staffRoleValue: "booking_manager",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "shop", "analytics", "staff", "finance", "tasks", "website", "preferences"],
    label: { en: "Booking & Site Manager", fr: "R\xE9gisseur / Manager", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u062D\u062C\u0648\u0632\u0627\u062A \u0648\u0627\u0644\u0645\u0648\u0642\u0639" },
    description: { en: "Site oversight, analytics, team shifts & deposit intake", fr: "Supervision du site, \xE9quipe (hors salaires) et cautions", ar: "\u0625\u0634\u0631\u0627\u0641 \u0627\u0644\u0645\u0648\u0642\u0639 \u0648\u0627\u0644\u0637\u0627\u0642\u0645 \u0648\u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0636\u0645\u0627\u0646\u0627\u062A" },
    aliases: ["manager", "regisseur_general", "coordinateur_site"]
  },
  {
    key: "logistics_tech",
    category: "rental_booking",
    tier: "mid",
    rank: 2,
    switcherRole: "logistics_tech",
    staffRoleValue: "logistics_tech",
    allowedScreens: ["home", "scheduler", "shop", "tasks", "preferences"],
    label: { en: "Turnaround Technician", fr: "Technicien Pr\xE9paration", ar: "\u062A\u0642\u0646\u064A \u0627\u0644\u062A\u062C\u0647\u064A\u0632 \u0648\u0627\u0644\u0635\u064A\u0627\u0646\u0629" },
    description: { en: "Turnaround prep, unit inspections & damage logs", fr: "Remise en \xE9tat, inspections de parc et \xE9tats des lieux", ar: "\u062A\u062C\u0647\u064A\u0632 \u0627\u0644\u0648\u062D\u062F\u0627\u062A \u0648\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0623\u0636\u0631\u0627\u0631" },
    aliases: ["technician"]
  },
  {
    key: "caisse_compta",
    category: "rental_booking",
    tier: "mid",
    rank: 3,
    switcherRole: "caisse_compta",
    staffRoleValue: "caisse_compta",
    allowedScreens: ["home", "dashboard", "finance", "registrations", "members", "preferences"],
    label: { en: "Deposits & Billing Cashier", fr: "Caisse & Cautions", ar: "\u0623\u0645\u064A\u0646 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0648\u0627\u0644\u0636\u0645\u0627\u0646\u0627\u062A" },
    description: { en: "Security deposits, overtime fees & rental settlements", fr: "Cautions, p\xE9nalit\xE9s de retard et r\xE8glements locatifs", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0636\u0645\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u0627\u0644\u062A\u0633\u0648\u064A\u0627\u062A" },
    aliases: ["cashier", "caisse", "comptable"]
  },
  {
    key: "branch_manager",
    category: "rental_booking",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_manager",
    staffRoleValue: "branch_manager",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "shop", "analytics", "finance", "history", "staff", "bi_reports", "tasks", "website", "preferences"],
    label: { en: "Branch Manager", fr: "Directeur d\u2019Agence", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0641\u0631\u0639" },
    description: { en: "Branch-scoped rentals, finance, history & local staff", fr: "Exploitation, caisse, historique et \xE9quipe de son agence", ar: "\u0625\u062F\u0627\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0644\u062A\u0623\u062C\u064A\u0631 \u0627\u0644\u0641\u0631\u0639 \u0648\u0645\u0627\u0644\u064A\u062A\u0647" },
    aliases: ["branch_director"]
  },
  {
    key: "fleet_auditor",
    category: "rental_booking",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "fleet_auditor",
    staffRoleValue: "fleet_auditor",
    allowedScreens: ["home", "dashboard", "shop", "bi_reports", "history", "preferences"],
    label: { en: "Fleet & Yield Auditor", fr: "Auditeur Parc & Rendement", ar: "\u0645\u062F\u0642\u0642 \u0627\u0644\u0623\u0633\u0637\u0648\u0644 \u0648\u0627\u0644\u0645\u0631\u062F\u0648\u062F\u064A\u0629" },
    description: { en: "Fleet/venue utilization analytics, BI reports & audit logs", fr: "Taux d\u2019occupation, rapports BI et historique en lecture seule", ar: "\u0645\u0631\u0627\u0642\u0628\u0629 \u0646\u0633\u0628 \u0627\u0644\u0627\u0633\u062A\u063A\u0644\u0627\u0644 \u0648\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0630\u0643\u0627\u0621" }
  }
];
var EDUCATION_ROLES = [
  {
    key: "owner",
    category: "education_cohort",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "owner",
    staffRoleValue: "Owner",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "analytics", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Academy Director / Owner", fr: "Directeur d\u2019\xC9tablissement", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0624\u0633\u0633\u0629 \u0627\u0644\u062A\u0631\u0628\u0648\u064A\u0629" },
    description: { en: "Full academy control: cohorts, tuition, payroll & RBAC", fr: "Acc\xE8s total : cohortes, scolarit\xE9, paie enseignants et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0623\u0641\u0648\u0627\u062C \u0648\u0627\u0644\u0631\u0633\u0648\u0645 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["gerant", "directeur_general", "admin"]
  },
  {
    key: "instructor",
    category: "education_cohort",
    tier: "small",
    rank: 2,
    switcherRole: "instructor",
    staffRoleValue: "instructor",
    allowedScreens: ["home", "dashboard", "analytics", "scheduler", "members", "shop", "tasks", "preferences"],
    label: { en: "Instructor / Teacher", fr: "Enseignant / Formateur", ar: "\u0623\u0633\u062A\u0627\u0630 / \u0645\u0643\u0648\u0646" },
    description: { en: "Roll-call attendance kiosk, timetable, grades (tuition hidden)", fr: "Feuille de pr\xE9sence, emploi du temps et notes (sans scolarit\xE9)", ar: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u062D\u0636\u0648\u0631 \u0648\u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u0632\u0645\u0646\u064A \u0648\u0627\u0644\u0646\u0642\u0627\u0637" },
    aliases: ["staff", "teacher", "coach", "trainer"]
  },
  {
    key: "pedagogical_coordinator",
    category: "education_cohort",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "pedagogical_coordinator",
    staffRoleValue: "pedagogical_coordinator",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "analytics", "staff", "tasks", "website", "preferences"],
    label: { en: "Pedagogical Coordinator", fr: "Coordinateur P\xE9dagogique", ar: "\u0645\u0646\u0633\u0642 \u0628\u064A\u062F\u0627\u063A\u0648\u062C\u064A" },
    description: { en: "Cohorts, timetable, teacher roster (payroll redacted) & inbox", fr: "Cohortes, emplois du temps, enseignants (hors paie) et web", ar: "\u062A\u0646\u0638\u064A\u0645 \u0627\u0644\u0623\u0641\u0648\u0627\u062C \u0648\u0627\u0644\u0623\u0633\u0627\u062A\u0630\u0629 \u0648\u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u062F\u0631\u0627\u0633\u064A" },
    aliases: ["manager", "coordinator"]
  },
  {
    key: "scolarite_caisse",
    category: "education_cohort",
    tier: "mid",
    rank: 3,
    websiteMode: "inbox",
    switcherRole: "scolarite_caisse",
    staffRoleValue: "scolarite_caisse",
    allowedScreens: ["home", "members", "scheduler", "finance", "tasks", "website", "preferences"],
    label: { en: "Admissions & Tuition Desk", fr: "Scolarit\xE9 & Caisse", ar: "\u0627\u0644\u062A\u0633\u062C\u064A\u0644\u0627\u062A \u0648\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0627\u0644\u0637\u0644\u0627\u0628\u064A\u0629" },
    description: { en: "Admissions, certificates, tuition installments & inquiries", fr: "Inscriptions, attestations, tranches de scolarit\xE9 et demandes", ar: "\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0637\u0644\u0628\u0629 \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0623\u0642\u0633\u0627\u0637 \u0648\u0627\u0644\u0634\u0647\u0627\u062F\u0627\u062A" },
    aliases: ["cashier", "reception", "scolarite"]
  },
  {
    key: "campus_director",
    category: "education_cohort",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "campus_director",
    staffRoleValue: "campus_director",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "shop", "analytics", "finance", "history", "staff", "bi_reports", "preferences"],
    label: { en: "Campus Director", fr: "Directeur de Campus", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A" },
    description: { en: "Campus-scoped academic, tuition, staff & BI reporting", fr: "Pilotage complet p\xE9dagogie, finances et \xE9quipe du campus", ar: "\u0625\u062F\u0627\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0644\u0634\u0624\u0648\u0646 \u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0623\u0643\u0627\u062F\u064A\u0645\u064A \u0648\u0627\u0644\u0645\u0627\u0644\u064A" },
    aliases: ["branch_director", "branch_manager"]
  },
  {
    key: "hq_registrar_finance",
    category: "education_cohort",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "hq_registrar_finance",
    staffRoleValue: "hq_registrar_finance",
    allowedScreens: ["home", "dashboard", "members", "finance", "bi_reports", "history", "preferences"],
    label: { en: "HQ Registrar & Tuition Audit", fr: "Auditeur Scolarit\xE9 Si\xE8ge", ar: "\u0645\u0631\u0627\u0642\u0628 \u0627\u0644\u0623\u0642\u0633\u0627\u0637 \u0648\u0627\u0644\u062A\u0633\u062C\u064A\u0644\u0627\u062A" },
    description: { en: "Cross-campus arrears, tuition recovery & BI dashboards", fr: "Suivi multi-campus des impay\xE9s, recouvrement et BI", ar: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u0645\u0633\u062A\u062D\u0642\u0627\u062A \u0648\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0630\u0643\u0627\u0621 \u0639\u0628\u0631 \u0627\u0644\u0641\u0631\u0648\u0639" }
  }
];
var FREELANCE_ROLES = [
  {
    key: "owner",
    category: "freelance_solo",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "owner",
    staffRoleValue: "Owner",
    allowedScreens: ["home", "dashboard", "analytics", "members", "registrations", "scheduler", "shop", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Independent / Founder", fr: "Ind\xE9pendant / Fondateur", ar: "\u0627\u0644\u0645\u0633\u062A\u0642\u0644 / \u0627\u0644\u0645\u0624\u0633\u0633" },
    description: { en: "Full solo practice control: proposals, invoices, IFU & RBAC", fr: "Acc\xE8s total : devis, facturation, suivi fiscal et param\xE8tres", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0639\u0631\u0648\u0636 \u0648\u0627\u0644\u0641\u0648\u0627\u062A\u064A\u0631 \u0648\u0627\u0644\u0645\u0627\u0644\u064A\u0629" },
    aliases: ["gerant", "directeur_general", "admin"]
  },
  {
    key: "subcontractor",
    category: "freelance_solo",
    tier: "small",
    rank: 2,
    switcherRole: "subcontractor",
    staffRoleValue: "subcontractor",
    allowedScreens: ["home", "scheduler", "analytics", "tasks", "preferences"],
    label: { en: "Subcontractor / Assistant", fr: "Sous-traitant / Assistant", ar: "\u0645\u062A\u0639\u0627\u0648\u0646 / \u0645\u0633\u0627\u0639\u062F" },
    description: { en: "Deliverables & time tracker (proposals & finance hidden)", fr: "Livrables et suivi du temps (devis et finances masqu\xE9s)", ar: "\u0627\u0644\u062A\u0633\u0644\u064A\u0645\u0627\u062A \u0648\u062A\u062A\u0628\u0639 \u0627\u0644\u0648\u0642\u062A \u0645\u0639 \u0625\u062E\u0641\u0627\u0621 \u0627\u0644\u0645\u0627\u0644\u064A\u0629" },
    aliases: ["assistant", "freelancer", "collaborator", "staff"]
  },
  {
    key: "external_accountant",
    category: "freelance_solo",
    tier: "mid",
    rank: 3,
    isReadOnlyAuditor: true,
    switcherRole: "external_accountant",
    staffRoleValue: "external_accountant",
    allowedScreens: ["home", "shop", "finance", "history", "preferences"],
    label: { en: "External Accountant", fr: "Comptable Externe", ar: "\u0645\u062D\u0627\u0633\u0628 \u062E\u0627\u0631\u062C\u064A" },
    description: { en: "Read/export access to invoices, cashflow & tax ledger", fr: "Acc\xE8s lecture/export aux factures, recettes et historique", ar: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0648\u062A\u0635\u062F\u064A\u0631 \u0627\u0644\u0641\u0648\u0627\u062A\u064A\u0631 \u0648\u0627\u0644\u0633\u062C\u0644 \u0627\u0644\u0645\u0627\u0644\u064A" },
    aliases: ["comptable", "accountant"]
  },
  {
    key: "lead_consultant",
    category: "freelance_solo",
    tier: "large",
    rank: 4,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "lead_consultant",
    staffRoleValue: "lead_consultant",
    allowedScreens: ["home", "dashboard", "members", "scheduler", "registrations", "analytics", "tasks", "website", "preferences"],
    label: { en: "Lead Consultant", fr: "Consultant Associ\xE9", ar: "\u0645\u0633\u062A\u0634\u0627\u0631 \u0631\u0626\u064A\u0633\u064A" },
    description: { en: "Client delivery, proposals & time tracking without payroll", fr: "Pilotage clients, propositions et temps sans acc\xE8s paie", ar: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u0639\u0645\u0644\u0627\u0621 \u0648\u0627\u0644\u0645\u0642\u062A\u0631\u062D\u0627\u062A \u0648\u0633\u0627\u0639\u0627\u062A \u0627\u0644\u0639\u0645\u0644" },
    aliases: ["consultant", "manager"]
  }
];
var TRADING_ROLES = [
  {
    key: "gerant",
    category: "trading_commercial",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "gerant",
    staffRoleValue: "gerant",
    allowedScreens: [
      "home",
      "dashboard",
      "trading_dashboard",
      "trading_sales",
      "registrations",
      "trading_purchases",
      "scheduler",
      "trading_inventory",
      "shop",
      "trading_directory",
      "members",
      "trading_catalog",
      "trading_finance",
      "finance",
      "analytics",
      ...UNIVERSAL_OWNER_TAIL
    ],
    label: { en: "Wholesale Director / G\xE9rant", fr: "G\xE9rant / Direction N\xE9goce", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0648\u0627\u0644\u062C\u0645\u0644\u0629" },
    description: { en: "Full wholesale control: margins, credit limits, payroll & RBAC", fr: "Acc\xE8s total : marges, encours clients, achats, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u062A\u062C\u0627\u0631\u0629 \u0648\u0627\u0644\u0647\u0648\u0627\u0645\u0634 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "directeur_general", "admin"]
  },
  {
    key: "commercial",
    category: "trading_commercial",
    tier: "small",
    rank: 2,
    switcherRole: "commercial",
    staffRoleValue: "commercial",
    allowedScreens: ["home", "trading_dashboard", "trading_sales", "trading_directory", "trading_catalog", "trading_inventory", "tasks", "preferences"],
    label: { en: "Sales Representative", fr: "Commercial / Vendeur", ar: "\u0645\u0646\u062F\u0648\u0628 \u0645\u0628\u064A\u0639\u0627\u062A" },
    description: { en: "Quotes, wholesale BL/orders, client lookup & stock check", fr: "Devis, commandes/BL, r\xE9pertoire clients et consultation stock", ar: "\u0639\u0631\u0648\u0636 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0648\u0627\u0644\u0637\u0644\u0628\u064A\u0627\u062A \u0648\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0632\u0628\u0627\u0626\u0646" },
    aliases: ["sales", "cashier", "staff", "vendeur"]
  },
  {
    key: "magasinier",
    category: "trading_commercial",
    tier: "small",
    rank: 2,
    switcherRole: "magasinier",
    staffRoleValue: "magasinier",
    allowedScreens: ["home", "trading_inventory", "trading_purchases", "trading_sales", "tasks", "preferences"],
    label: { en: "Depot Storekeeper", fr: "Magasinier D\xE9p\xF4t", ar: "\u0623\u0645\u064A\u0646 \u0627\u0644\u0645\u062E\u0632\u0646" },
    description: { en: "Stock movements, receiving BR & order picking/BL", fr: "Mouvements de stock, r\xE9ceptions fournisseurs et pr\xE9parations BL", ar: "\u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u0628\u0636\u0627\u0626\u0639 \u0648\u062A\u062D\u0636\u064A\u0631 \u0623\u0648\u0627\u0645\u0631 \u0627\u0644\u062A\u0633\u0644\u064A\u0645" },
    aliases: ["warehouse", "depot"]
  },
  {
    key: "directeur_commercial",
    category: "trading_commercial",
    tier: "mid",
    rank: 5,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    tasksManageAutomations: true,
    switcherRole: "directeur_commercial",
    staffRoleValue: "directeur_commercial",
    allowedScreens: ["home", "trading_dashboard", "trading_sales", "trading_directory", "trading_catalog", "trading_inventory", "analytics", "staff", "tasks", "website", "preferences"],
    label: { en: "Sales Director", fr: "Directeur Commercial", ar: "\u0627\u0644\u0645\u062F\u064A\u0631 \u0627\u0644\u062A\u062C\u0627\u0631\u064A" },
    description: { en: "Sales team oversight, margins & wholesale pipeline", fr: "Pilotage \xE9quipe commerciale (hors salaires), tarifs et web", ar: "\u0625\u0634\u0631\u0627\u0641 \u0641\u0631\u064A\u0642 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u0623\u0647\u062F\u0627\u0641 \u0627\u0644\u062A\u062C\u0627\u0631\u064A\u0629" },
    aliases: ["chef_ventes", "manager"]
  },
  {
    key: "responsable_depot",
    category: "trading_commercial",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    tasksManageAutomations: true,
    switcherRole: "responsable_depot",
    staffRoleValue: "responsable_depot",
    allowedScreens: ["home", "trading_inventory", "trading_purchases", "trading_sales", "staff", "tasks", "preferences"],
    label: { en: "Warehouse Manager", fr: "Responsable D\xE9p\xF4t WMS", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u0645\u0633\u062A\u0648\u062F\u0639\u0627\u062A" },
    description: { en: "Multi-lot WMS, transfers, receiving, picking & crew view", fr: "Gestion lots/DLC WMS, transferts, r\xE9ceptions et \xE9quipe d\xE9p\xF4t", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0648\u0627\u0644\u062A\u062D\u0648\u064A\u0644\u0627\u062A \u0648\u0637\u0627\u0642\u0645 \u0627\u0644\u0645\u0633\u062A\u0648\u062F\u0639" },
    aliases: ["warehouse_lead"]
  },
  {
    key: "comptable_daf",
    category: "trading_commercial",
    tier: "mid",
    rank: 4,
    biReportsDefault: true,
    switcherRole: "comptable_daf",
    staffRoleValue: "comptable_daf",
    allowedScreens: ["home", "trading_dashboard", "trading_finance", "trading_sales", "trading_purchases", "trading_directory", "history", "bi_reports", "preferences"],
    label: { en: "Wholesale Accountant / DAF", fr: "Comptable / DAF N\xE9goce", ar: "\u0645\u062D\u0627\u0633\u0628 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 / \u0627\u0644\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0627\u0644\u064A" },
    description: { en: "Receivables, payables, credit limits, DGI invoices & BI", fr: "Tr\xE9sorerie, cr\xE9ances, encours clients, historique et BI", ar: "\u0627\u0644\u0645\u0633\u062A\u062D\u0642\u0627\u062A \u0648\u0627\u0644\u062F\u064A\u0648\u0646 \u0648\u0627\u0644\u0631\u0642\u0627\u0628\u0629 \u0627\u0644\u0645\u0627\u0644\u064A\u0629" },
    aliases: ["comptable", "daf"]
  },
  {
    key: "branch_depot_manager",
    category: "trading_commercial",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_depot_manager",
    staffRoleValue: "branch_depot_manager",
    allowedScreens: ["home", "trading_dashboard", "trading_sales", "trading_purchases", "trading_inventory", "trading_directory", "trading_catalog", "trading_finance", "staff", "bi_reports", "history", "preferences"],
    label: { en: "Branch Depot Director", fr: "Directeur D\xE9p\xF4t R\xE9gional", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u0648\u062F\u0639 \u0627\u0644\u062C\u0647\u0648\u064A" },
    description: { en: "Regional depot sales, purchases, finance & local crew", fr: "Gestion compl\xE8te ventes, achats et finance de son d\xE9p\xF4t", ar: "\u0625\u062F\u0627\u0631\u0629 \u0634\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0633\u062A\u0648\u062F\u0639 \u0627\u0644\u0625\u0642\u0644\u064A\u0645\u064A \u0648\u0645\u0627\u0644\u064A\u062A\u0647" },
    aliases: ["branch_manager"]
  },
  {
    key: "purchasing_import_director",
    category: "trading_commercial",
    tier: "large",
    rank: 5,
    biReportsDefault: true,
    switcherRole: "purchasing_import_director",
    staffRoleValue: "purchasing_import_director",
    allowedScreens: ["home", "trading_purchases", "trading_inventory", "trading_directory", "trading_finance", "bi_reports", "preferences"],
    label: { en: "Purchasing & Import Director", fr: "Directeur Achats & Import", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0634\u062A\u0631\u064A\u0627\u062A \u0648\u0627\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F" },
    description: { en: "Supplier sourcing, import replenishment & payables oversight", fr: "Approvisionnement fournisseurs, stock et dettes fournisseurs", ar: "\u0627\u0644\u062A\u0648\u0631\u064A\u062F \u0627\u0644\u062E\u0627\u0631\u062C\u064A \u0648\u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646 \u0648\u0627\u0644\u062A\u0633\u0648\u064A\u0627\u062A" }
  },
  {
    key: "credit_controller",
    category: "trading_commercial",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "credit_controller",
    staffRoleValue: "credit_controller",
    allowedScreens: ["home", "trading_directory", "trading_finance", "trading_sales", "history", "bi_reports", "preferences"],
    label: { en: "Credit Controller (Audit)", fr: "Contr\xF4leur Cr\xE9dit Clients", ar: "\u0645\u0631\u0627\u0642\u0628 \u0627\u0644\u0627\u0626\u062A\u0645\u0627\u0646 \u0627\u0644\u062A\u062C\u0627\u0631\u064A" },
    description: { en: "Credit limit enforcement, blocked orders & recovery audit", fr: "Contr\xF4le des plafonds d\u2019encours, commandes bloqu\xE9es et audit", ar: "\u0645\u0631\u0627\u0642\u0628\u0629 \u0633\u0642\u0648\u0641 \u0627\u0644\u0627\u0626\u062A\u0645\u0627\u0646 \u0648\u0627\u0644\u062F\u064A\u0648\u0646 \u0627\u0644\u0645\u062A\u0623\u062E\u0631\u0629" }
  }
];
var MEDICAL_ROLES = [
  {
    key: "medecin_chef",
    category: "medical_clinic",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "medecin_chef",
    staffRoleValue: "medecin_chef",
    allowedScreens: ["home", "dashboard", "scheduler", "agenda", "members", "shop", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Medical Director / Owner", fr: "M\xE9decin-Chef / G\xE9rant", ar: "\u0627\u0644\u0637\u0628\u064A\u0628 \u0627\u0644\u0631\u0626\u064A\u0633\u064A / \u0627\u0644\u0645\u0627\u0644\u0643" },
    description: { en: "Full clinical, Chifa/CNAS billing, Law 18-07 & payroll", fr: "Acc\xE8s complet : dossiers patients, CNAS, Loi 18-07 et paie", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0637\u0628\u064A\u0629 \u0648\u0625\u062F\u0627\u0631\u064A\u0629 \u0643\u0627\u0645\u0644\u0629 \u0648\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0645\u0639\u0637\u064A\u0627\u062A" },
    aliases: ["owner", "gerant", "directeur_general", "admin", "medecinchef"]
  },
  {
    key: "secretaire_medicale",
    category: "medical_clinic",
    tier: "small",
    rank: 2,
    websiteMode: "inbox",
    switcherRole: "secretaire_medicale",
    staffRoleValue: "secretaire_medicale",
    allowedScreens: ["home", "dashboard", "scheduler", "agenda", "members", "finance", "tasks", "website", "preferences"],
    label: { en: "Medical Secretary", fr: "Secr\xE9taire M\xE9dicale", ar: "\u0627\u0644\u0633\u0643\u0631\u062A\u0627\u0631\u064A\u0629 \u0627\u0644\u0637\u0628\u064A\u0629" },
    description: { en: "Waiting room queue, CNAS intake & checkout (notes masked)", fr: "Salle d\u2019attente, accueil CNAS et caisse (notes masqu\xE9es)", ar: "\u062A\u0646\u0638\u064A\u0645 \u0642\u0627\u0639\u0629 \u0627\u0644\u0627\u0646\u062A\u0638\u0627\u0631 \u0648\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u062F\u0648\u0646 \u0627\u0644\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0627\u0644\u0633\u0631\u064A\u0631\u064A\u0629" },
    aliases: ["reception", "secretary", "staff"]
  },
  {
    key: "infirmier",
    category: "medical_clinic",
    tier: "small",
    rank: 2,
    switcherRole: "infirmier",
    staffRoleValue: "Infirmier",
    allowedScreens: ["home", "scheduler", "agenda", "members", "tasks", "preferences"],
    label: { en: "Nurse / Triage Care", fr: "Infirmier / Soins", ar: "\u0645\u0645\u0631\u0636 / \u0631\u0639\u0627\u064A\u0629" },
    description: { en: "Queue triage, vitals & nursing care (no delete, no billing)", fr: "Triage, constantes et soins (sans suppression ni facturation)", ar: "\u0627\u0644\u0641\u0631\u0632 \u0648\u0627\u0644\u0645\u0624\u0634\u0631\u0627\u062A \u0627\u0644\u062D\u064A\u0648\u064A\u0629 \u0648\u0627\u0644\u0631\u0639\u0627\u064A\u0629 \u0627\u0644\u062A\u0645\u0631\u064A\u0636\u064A\u0629" },
    aliases: ["nurse"]
  },
  {
    key: "doctor",
    category: "medical_clinic",
    tier: "mid",
    rank: 5,
    canAccessStaff: true,
    canCreateStaff: true,
    switcherRole: "doctor",
    staffRoleValue: "Doctor",
    allowedScreens: ["home", "dashboard", "scheduler", "agenda", "members", "shop", "registrations", "finance", "tasks", "preferences"],
    label: { en: "Practitioner / Doctor", fr: "M\xE9decin / Praticien", ar: "\u0637\u0628\u064A\u0628 \u0645\u0645\u0627\u0631\u0633" },
    description: { en: "Full patient dossiers, prescriptions & certificates (no delete)", fr: "Dossiers patients complets, ordonnances et certificats", ar: "\u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0637\u0628\u064A\u0629 \u0648\u0627\u0644\u0648\u0635\u0641\u0627\u062A \u0648\u0627\u0644\u0634\u0647\u0627\u062F\u0627\u062A \u062F\u0648\u0646 \u062D\u0630\u0641" },
    aliases: ["medecin", "praticien"]
  },
  {
    key: "cadre_sante",
    category: "medical_clinic",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    tasksManageAutomations: true,
    switcherRole: "cadre_sante",
    staffRoleValue: "cadre_sante",
    allowedScreens: ["home", "dashboard", "scheduler", "agenda", "staff", "tasks", "preferences"],
    label: { en: "Nursing & Clinic Lead", fr: "Cadre de Sant\xE9", ar: "\u0645\u0634\u0631\u0641 \u0627\u0644\u062A\u0645\u0631\u064A\u0636 \u0648\u0627\u0644\u0639\u064A\u0627\u062F\u0629" },
    description: { en: "Clinical shifts & care coordination (payroll & notes redacted)", fr: "Plannings \xE9quipe de soins (hors paie et notes confidentielles)", ar: "\u062A\u0646\u0638\u064A\u0645 \u0645\u0646\u0627\u0648\u0628\u0627\u062A \u0627\u0644\u0641\u0631\u064A\u0642 \u0627\u0644\u0637\u0628\u064A \u062F\u0648\u0646 \u0643\u0634\u0641 \u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["surveillant_general", "manager"]
  },
  {
    key: "caisse_facturation",
    category: "medical_clinic",
    tier: "mid",
    rank: 3,
    switcherRole: "caisse_facturation",
    staffRoleValue: "caisse_facturation",
    allowedScreens: ["home", "scheduler", "agenda", "members", "finance", "preferences"],
    label: { en: "Clinic Billing & Chifa", fr: "Caisse & Facturation Chifa", ar: "\u0645\u062D\u0627\u0633\u0628 \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0648\u0627\u0644\u062A\u0623\u0645\u064A\u0646" },
    description: { en: "Patient administrative billing & CNAS/Chifa settlements", fr: "Facturation des actes m\xE9dicaux, CNAS/Chifa et encaissement", ar: "\u0641\u0648\u062A\u0631\u0629 \u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0627\u0644\u0637\u0628\u064A\u0629 \u0648\u062A\u0633\u0648\u064A\u0627\u062A \u0627\u0644\u0636\u0645\u0627\u0646" },
    aliases: ["cashier", "caisse"]
  },
  {
    key: "branch_medical_director",
    category: "medical_clinic",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_medical_director",
    staffRoleValue: "branch_medical_director",
    allowedScreens: ["home", "dashboard", "scheduler", "agenda", "members", "shop", "registrations", "finance", "staff", "bi_reports", "history", "preferences"],
    label: { en: "Polyclinic Branch Director", fr: "Directeur de Polyclinique", ar: "\u0645\u062F\u064A\u0631 \u0641\u0631\u0639 \u0627\u0644\u0639\u064A\u0627\u062F\u0629" },
    description: { en: "Campus-scoped clinical, billing, audit & staff oversight", fr: "Direction clinique, facturation et personnel de son site", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0637\u0628\u064A \u0648\u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u0627\u0644\u0637\u0627\u0642\u0645" },
    aliases: ["branch_director", "branch_manager"]
  },
  {
    key: "dpo_compliance_officer",
    category: "medical_clinic",
    tier: "large",
    rank: 4,
    biReportsDefault: true,
    settingsScope: "law_18_07",
    switcherRole: "dpo_compliance_officer",
    staffRoleValue: "dpo_compliance_officer",
    allowedScreens: ["home", "history", "settings", "bi_reports", "preferences"],
    label: { en: "DPO / Law 18-07 Officer", fr: "DPO / Conformit\xE9 Loi 18-07", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u0627\u0645\u062A\u062B\u0627\u0644 \u0627\u0644\u0642\u0627\u0646\u0648\u0646 18-07" },
    description: { en: "Law 18-07 consent registry, DSR exports & read-access audits", fr: "Registre consentements Loi 18-07, exports DSR et audits d\u2019acc\xE8s", ar: "\u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0645\u0648\u0627\u0641\u0642\u0629 \u0627\u0644\u0642\u0627\u0646\u0648\u0646\u064A\u0629 \u0648\u062A\u062F\u0642\u064A\u0642 \u0627\u0644\u0627\u0637\u0644\u0627\u0639" }
  }
];
var GARAGE_ROLES = [
  {
    key: "gerant",
    category: "auto_garage",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "gerant",
    staffRoleValue: "gerant",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "clients", "shop", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Garage Director / G\xE9rant", fr: "G\xE9rant / Chef d\u2019Atelier G\xE9n\xE9ral", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0631\u0622\u0628" },
    description: { en: "Full workshop, bays, DGI billing, payroll & RBAC", fr: "Acc\xE8s complet : OR, ponts, facturation DGI, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0631\u0622\u0628 \u0648\u0627\u0644\u0641\u0648\u062A\u0631\u0629 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "directeur_general", "admin"]
  },
  {
    key: "mecanicien",
    category: "auto_garage",
    tier: "small",
    rank: 2,
    switcherRole: "mecanicien",
    staffRoleValue: "mecanicien",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "shop", "tasks", "preferences"],
    label: { en: "Mechanic / Technician", fr: "M\xE9canicien / Technicien", ar: "\u0645\u064A\u0643\u0627\u0646\u064A\u0643\u064A" },
    description: { en: "Bay Kanban, repair orders, vehicles & spare parts lookup", fr: "Kanban ponts, fiches OR, v\xE9hicules et demande de pi\xE8ces", ar: "\u0645\u0647\u0627\u0645 \u0627\u0644\u0625\u0635\u0644\u0627\u062D \u0648\u0627\u0644\u0645\u0631\u0643\u0628\u0627\u062A \u0648\u0637\u0644\u0628 \u0642\u0637\u0639 \u0627\u0644\u063A\u064A\u0627\u0631" },
    aliases: ["technician", "staff"]
  },
  {
    key: "reception_caisse",
    category: "auto_garage",
    tier: "small",
    rank: 2,
    websiteMode: "inbox",
    switcherRole: "reception_caisse",
    staffRoleValue: "reception_caisse",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "clients", "shop", "finance", "tasks", "website", "preferences"],
    label: { en: "Reception & Checkout", fr: "R\xE9ception & Caisse", ar: "\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0648\u0627\u0644\u0635\u0646\u062F\u0648\u0642" },
    description: { en: "Vehicle intake, quotes, DGI invoice checkout & web inbox", fr: "Accueil v\xE9hicule, devis, facturation comptoir et bo\xEEte web", ar: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u0645\u0631\u0643\u0628\u0627\u062A \u0648\u0639\u0631\u0648\u0636 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0648\u0627\u0644\u062A\u062D\u0635\u064A\u0644" }
  },
  {
    key: "chef_atelier",
    category: "auto_garage",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    switcherRole: "chef_atelier",
    staffRoleValue: "chef_atelier",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "clients", "shop", "staff", "tasks", "preferences"],
    label: { en: "Workshop Foreman", fr: "Chef d\u2019Atelier", ar: "\u0631\u0626\u064A\u0633 \u0627\u0644\u0648\u0631\u0634\u0629" },
    description: { en: "Bay assignment, QC sign-off & mechanics roster (payroll redacted)", fr: "Affectation des ponts, contr\xF4le et \xE9quipe (hors paie)", ar: "\u062A\u0648\u0632\u064A\u0639 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0648\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u0648\u0631\u0634\u0629 \u0648\u0627\u0644\u0637\u0627\u0642\u0645" },
    aliases: ["responsable_service", "manager"]
  },
  {
    key: "reception",
    category: "auto_garage",
    tier: "mid",
    rank: 3,
    websiteMode: "inbox",
    switcherRole: "reception",
    staffRoleValue: "reception",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "clients", "shop", "finance", "tasks", "website", "preferences"],
    label: { en: "Service Advisor", fr: "Conseiller Service / R\xE9ception", ar: "\u0645\u0633\u062A\u0634\u0627\u0631 \u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644" },
    description: { en: "Walkaround damage log, client quotes & gate pass", fr: "R\xE9ception client, tour du v\xE9hicule, devis et suivi OR", ar: "\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0645\u0631\u0643\u0628\u0629 \u0648\u0625\u0639\u062F\u0627\u062F \u0639\u0631\u0648\u0636 \u0627\u0644\u0625\u0635\u0644\u0627\u062D" }
  },
  {
    key: "magasinier",
    category: "auto_garage",
    tier: "mid",
    rank: 2,
    switcherRole: "magasinier",
    staffRoleValue: "magasinier",
    allowedScreens: ["home", "dashboard", "shop", "scheduler", "registrations", "tasks", "preferences"],
    label: { en: "Parts Storekeeper", fr: "Magasinier Pi\xE8ces PR", ar: "\u0623\u0645\u064A\u0646 \u0645\u062E\u0632\u0646 \u0642\u0637\u0639 \u0627\u0644\u063A\u064A\u0627\u0631" },
    description: { en: "Parts bins, workshop requisitions & BL stock (billing locked)", fr: "Stock PR, bons de sortie atelier et r\xE9ceptions (hors caisse)", ar: "\u0645\u062E\u0632\u0648\u0646 \u0642\u0637\u0639 \u0627\u0644\u063A\u064A\u0627\u0631 \u0648\u062A\u0633\u0644\u064A\u0645\u0647\u0627 \u0644\u0644\u0648\u0631\u0634\u0629" }
  },
  {
    key: "caisse",
    category: "auto_garage",
    tier: "mid",
    rank: 2,
    switcherRole: "caisse",
    staffRoleValue: "caisse",
    allowedScreens: ["home", "dashboard", "finance", "members", "clients", "scheduler", "preferences"],
    label: { en: "Cashier & Fleet Billing", fr: "Caisse & Facturation Flotte", ar: "\u0623\u0645\u064A\u0646 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0648\u0641\u0648\u062A\u0631\u0629 \u0627\u0644\u0623\u0633\u0627\u0637\u064A\u0644" },
    description: { en: "DGI 19% invoices, fleet statements & Z shift close", fr: "Facturation DGI 19% + timbre, relev\xE9s flottes et cl\xF4ture Z", ar: "\u0625\u0635\u062F\u0627\u0631 \u0627\u0644\u0641\u0648\u0627\u062A\u064A\u0631 \u0648\u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u064A\u0648\u0645\u064A" },
    aliases: ["cashier"]
  },
  {
    key: "branch_manager",
    category: "auto_garage",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_manager",
    staffRoleValue: "branch_manager",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "members", "clients", "shop", "finance", "history", "staff", "bi_reports", "preferences"],
    label: { en: "Branch Center Manager", fr: "Directeur de Centre Auto", ar: "\u0645\u062F\u064A\u0631 \u0645\u0631\u0643\u0632 \u0627\u0644\u0635\u064A\u0627\u0646\u0629" },
    description: { en: "Branch-scoped workshop, finance, audit & staff", fr: "Pilotage complet atelier, finance et \xE9quipe de son centre", ar: "\u0625\u062F\u0627\u0631\u0629 \u0634\u0627\u0645\u0644\u0629 \u0644\u0641\u0631\u0639 \u0627\u0644\u0635\u064A\u0627\u0646\u0629 \u0648\u0645\u0627\u0644\u064A\u062A\u0647" },
    aliases: ["branch_director"]
  },
  {
    key: "fleet_account_manager",
    category: "auto_garage",
    tier: "large",
    rank: 4,
    biReportsDefault: true,
    switcherRole: "fleet_account_manager",
    staffRoleValue: "fleet_account_manager",
    allowedScreens: ["home", "clients", "members", "scheduler", "finance", "bi_reports", "preferences"],
    label: { en: "B2B Fleet Account Manager", fr: "Responsable Comptes Flottes B2B", ar: "\u0645\u062F\u064A\u0631 \u062D\u0633\u0627\u0628\u0627\u062A \u0623\u0633\u0627\u0637\u064A\u0644 \u0627\u0644\u0634\u0631\u0643\u0627\u062A" },
    description: { en: "Corporate fleet contracts, periodic statements & BI KPIs", fr: "Contrats flottes B2B, facturation p\xE9riodique et rapports BI", ar: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0639\u0642\u0648\u062F \u0623\u0633\u0627\u0637\u064A\u0644 \u0627\u0644\u0634\u0631\u0643\u0627\u062A \u0648\u062A\u0642\u0627\u0631\u064A\u0631\u0647\u0627" }
  }
];
var REAL_ESTATE_ROLES = [
  {
    key: "direction",
    category: "real_estate",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "direction",
    staffRoleValue: "direction",
    allowedScreens: ["home", "dashboard", "realestate_mandates", "shop", "members", "clients", "scheduler", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Agency Director", fr: "Direction & G\xE9rant", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0648\u0643\u0627\u0644\u0629 \u0627\u0644\u0639\u0642\u0627\u0631\u064A\u0629" },
    description: { en: "Full mandates, leases, escrows, payroll & settings", fr: "Acc\xE8s complet : mandats 09-18, baux, s\xE9questres, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0639\u0642\u0648\u062F \u0648\u0627\u0644\u0625\u064A\u062C\u0627\u0631\u0627\u062A \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "gerant", "directeur_general", "admin", "directeur_agence"]
  },
  {
    key: "negociateur",
    category: "real_estate",
    tier: "small",
    rank: 3,
    websiteMode: "inbox",
    switcherRole: "negociateur",
    staffRoleValue: "negociateur",
    allowedScreens: ["home", "dashboard", "realestate_mandates", "shop", "members", "clients", "scheduler", "registrations", "tasks", "website", "preferences"],
    label: { en: "Sales Negotiator", fr: "N\xE9gociateur Commercial", ar: "\u0648\u0633\u064A\u0637 \u0645\u0628\u064A\u0639\u0627\u062A \u0639\u0642\u0627\u0631\u064A\u0629" },
    description: { en: "Mandates 09-18, property titles, visits & inspections", fr: "Mandats, fiches biens, visites GPS, \xE9tats des lieux et web", ar: "\u0627\u0644\u0627\u0646\u062A\u062F\u0627\u0628\u0627\u062A \u0627\u0644\u0639\u0642\u0627\u0631\u064A\u0629 \u0648\u0627\u0644\u0632\u064A\u0627\u0631\u0627\u062A \u0648\u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629" }
  },
  {
    key: "gestionnaire_locatif",
    category: "real_estate",
    tier: "small",
    rank: 3,
    switcherRole: "gestionnaire_locatif",
    staffRoleValue: "gestionnaire_locatif",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "tasks", "preferences"],
    label: { en: "Lease Manager", fr: "Gestionnaire Locatif", ar: "\u0645\u0633\u064A\u0631 \u0627\u0644\u0625\u064A\u062C\u0627\u0631\u0627\u062A" },
    description: { en: "Leases, rent receipts Art. 317 & move-in/out inspections", fr: "Baux locatifs, quittances Art. 317 et \xE9tats des lieux", ar: "\u0639\u0642\u0648\u062F \u0627\u0644\u0625\u064A\u062C\u0627\u0631 \u0648\u0627\u0644\u0648\u0635\u0648\u0644\u0627\u062A \u0648\u0645\u0639\u0627\u064A\u0646\u0627\u062A \u0627\u0644\u062A\u0633\u0644\u064A\u0645" }
  },
  {
    key: "notaire_compta",
    category: "real_estate",
    tier: "mid",
    rank: 4,
    switcherRole: "notaire_compta",
    staffRoleValue: "notaire_compta",
    allowedScreens: ["home", "dashboard", "clients", "finance", "scheduler", "realestate_mandates", "shop", "preferences"],
    label: { en: "Notary & Escrow Accounting", fr: "Notaire & Caisse S\xE9questre", ar: "\u0627\u0644\u062A\u0648\u062B\u064A\u0642 \u0648\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0627\u0644\u0639\u0642\u0627\u0631\u064A\u0629" },
    description: { en: "Escrow settlements, owner payouts & D\xE9cret 08-243 registry", fr: "S\xE9questres notari\xE9s, r\xE8glements propri\xE9taires et actes", ar: "\u062A\u0633\u0648\u064A\u0627\u062A \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0645\u0644\u0627\u0643" }
  },
  {
    key: "syndic_manager",
    category: "real_estate",
    tier: "mid",
    rank: 4,
    switcherRole: "syndic_manager",
    staffRoleValue: "syndic_manager",
    allowedScreens: ["home", "dashboard", "members", "clients", "finance", "tasks", "preferences"],
    label: { en: "Syndic / Building Manager", fr: "Gestionnaire Syndic", ar: "\u0645\u0633\u064A\u0631 \u0627\u0644\u0645\u0644\u0643\u064A\u0629 \u0627\u0644\u0645\u0634\u062A\u0631\u0643\u0629" },
    description: { en: "Co-owned buildings, lots & syndic maintenance charges", fr: "Immeubles, lots de copropri\xE9t\xE9 et appels de charges syndic", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0627\u062A \u0648\u0627\u0644\u0623\u0639\u0628\u0627\u0621 \u0627\u0644\u0645\u0634\u062A\u0631\u0643\u0629" }
  },
  {
    key: "commercial_director",
    category: "real_estate",
    tier: "mid",
    rank: 5,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "commercial_director",
    staffRoleValue: "commercial_director",
    allowedScreens: ["home", "dashboard", "realestate_mandates", "members", "clients", "scheduler", "staff", "bi_reports", "preferences"],
    label: { en: "Commercial Director", fr: "Directeur Commercial", ar: "\u0627\u0644\u0645\u062F\u064A\u0631 \u0627\u0644\u062A\u062C\u0627\u0631\u064A \u0627\u0644\u0639\u0642\u0627\u0631\u064A" },
    description: { en: "Brokerage pipeline, negotiators roster & sales BI", fr: "Animation \xE9quipe commerciale (hors paie), mandats et BI", ar: "\u0625\u0634\u0631\u0627\u0641 \u0627\u0644\u0648\u0633\u0637\u0627\u0621 \u0648\u0623\u0647\u062F\u0627\u0641 \u0627\u0644\u0628\u064A\u0639 \u0648\u062A\u0642\u0627\u0631\u064A\u0631\u0647\u0627" },
    aliases: ["directeur_commercial", "manager"]
  },
  {
    key: "branch_director",
    category: "real_estate",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "branch_director",
    staffRoleValue: "branch_director",
    allowedScreens: ["home", "dashboard", "realestate_mandates", "shop", "members", "clients", "scheduler", "registrations", "finance", "history", "staff", "bi_reports", "website", "preferences"],
    label: { en: "Branch Director", fr: "Directeur d\u2019Agence Locale", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0641\u0631\u0639 \u0627\u0644\u0639\u0642\u0627\u0631\u064A" },
    description: { en: "Branch-scoped mandates, leases, finance & local team", fr: "Mandats, baux, tr\xE9sorerie et personnel limit\xE9s \xE0 son agence", ar: "\u0625\u062F\u0627\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0641\u0631\u0639 \u0627\u0644\u0639\u0642\u0627\u0631\u064A \u0648\u0645\u0627\u0644\u064A\u062A\u0647" },
    aliases: ["branch_manager"]
  },
  {
    key: "compliance_notary_auditor",
    category: "real_estate",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "compliance_notary_auditor",
    staffRoleValue: "compliance_notary_auditor",
    allowedScreens: ["home", "realestate_mandates", "finance", "history", "bi_reports", "preferences"],
    label: { en: "Compliance & Escrow Auditor", fr: "Auditeur Conformit\xE9 & S\xE9questre", ar: "\u0645\u062F\u0642\u0642 \u0627\u0644\u0627\u0645\u062A\u062B\u0627\u0644 \u0648\u0627\u0644\u0636\u0645\u0627\u0646\u0627\u062A" },
    description: { en: "Read/export review of mandates, escrows & audit history", fr: "Audit lecture/export des mandats, s\xE9questres et journaux", ar: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0639\u0642\u0648\u062F \u0648\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u0636\u0645\u0627\u0646 \u0644\u0644\u0642\u0631\u0627\u0621\u0629 \u0641\u0642\u0637" }
  }
];
var MANUFACTURING_ROLES = [
  {
    key: "gerant",
    category: "manufacturing_production",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "gerant",
    staffRoleValue: "gerant",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "shop", "members", "clients", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Plant Owner / G\xE9rant", fr: "G\xE9rant / Direction Usine", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0645\u0635\u0646\u0639 / \u0627\u0644\u0645\u0627\u0644\u0643" },
    description: { en: "Full factory access: BOM, OF runs, QC, DGI billing & payroll", fr: "Acc\xE8s total : BOM, OF, contr\xF4le qualit\xE9, DGI, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0635\u0646\u0639 \u0648\u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "directeur_general", "admin"]
  },
  {
    key: "operateur",
    category: "manufacturing_production",
    tier: "small",
    rank: 1,
    switcherRole: "operateur",
    staffRoleValue: "operateur",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "tasks", "preferences"],
    label: { en: "Machine Operator", fr: "Op\xE9rateur Machine", ar: "\u0639\u0627\u0645\u0644 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0622\u0644\u0627\u062A" },
    description: { en: "Workstation terminal, run timer, output & scrap declaration", fr: "Tablette poste, chrono OF, d\xE9claration pi\xE8ces et rebuts", ar: "\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u0648\u0631\u0634\u0629 \u0648\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0648\u0627\u0644\u062A\u0644\u0641" },
    aliases: ["staff", "worker"]
  },
  {
    key: "chef_atelier",
    category: "manufacturing_production",
    tier: "small",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    switcherRole: "chef_atelier",
    staffRoleValue: "chef_atelier",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "shop", "members", "clients", "finance", "staff", "tasks", "preferences"],
    label: { en: "Production Manager", fr: "Chef d\u2019Atelier / M\xE9thodes", ar: "\u0631\u0626\u064A\u0633 \u0648\u0631\u0634\u0629 \u0627\u0644\u0625\u0646\u062A\u0627\u062C" },
    description: { en: "Work orders OF, BOMs, QC costing & operators roster", fr: "Ordres de fabrication, BOM, co\xFBts QC et \xE9quipe (hors paie)", ar: "\u0623\u0648\u0627\u0645\u0631 \u0627\u0644\u062A\u0635\u0646\u064A\u0639 \u0648\u0627\u0644\u0645\u0648\u0627\u062F \u0648\u0627\u0644\u0637\u0627\u0642\u0645 \u062F\u0648\u0646 \u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["responsable_production", "productionmanager", "chefproduction", "manager"]
  },
  {
    key: "magasinier",
    category: "manufacturing_production",
    tier: "mid",
    rank: 2,
    switcherRole: "magasinier",
    staffRoleValue: "magasinier",
    allowedScreens: ["home", "dashboard", "shop", "members", "clients", "finance", "tasks", "preferences"],
    label: { en: "Raw Materials Storekeeper", fr: "Magasinier Mati\xE8res Premi\xE8res", ar: "\u0623\u0645\u064A\u0646 \u0645\u062E\u0632\u0646 \u0627\u0644\u0645\u0648\u0627\u062F \u0627\u0644\u0623\u0648\u0644\u064A\u0629" },
    description: { en: "Raw materials, BR receipts & BSM issue notes (D\xE9cret 05-468)", fr: "Stock MP, r\xE9ceptions BR, bons de sortie BSM et r\xE9ceptions", ar: "\u0645\u062E\u0632\u0648\u0646 \u0627\u0644\u0645\u0648\u0627\u062F \u0627\u0644\u0623\u0648\u0644\u064A\u0629 \u0648\u0633\u0646\u062F\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 \u0648\u0627\u0644\u0635\u0631\u0641" }
  },
  {
    key: "qualite",
    category: "manufacturing_production",
    tier: "mid",
    rank: 3,
    switcherRole: "qualite",
    staffRoleValue: "qualite",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "finance", "tasks", "preferences"],
    label: { en: "Quality & Metrology Control", fr: "Qualit\xE9 & M\xE9trologie ONML", ar: "\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0648\u0627\u0644\u0642\u064A\u0627\u0633" },
    description: { en: "QC sheets, quarantine batches, scrap validation & ONML", fr: "Fiches QC, lots en quarantaine, rebuts et conformit\xE9 ONML", ar: "\u0641\u062D\u0648\u0635\u0627\u062A \u0627\u0644\u062C\u0648\u062F\u0629 \u0648\u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0635\u062D\u064A \u0644\u0644\u0645\u0646\u062A\u062C\u0627\u062A" },
    aliases: ["controleur"]
  },
  {
    key: "commercial_devis",
    category: "manufacturing_production",
    tier: "mid",
    rank: 3,
    websiteMode: "inbox",
    switcherRole: "commercial_devis",
    staffRoleValue: "commercial_devis",
    allowedScreens: ["home", "clients", "scheduler", "shop", "tasks", "website", "preferences"],
    label: { en: "B2B Quotes & Client Orders", fr: "Commercial Devis & OF", ar: "\u0645\u0628\u064A\u0639\u0627\u062A \u0627\u0644\u0639\u0642\u0648\u062F \u0648\u0639\u0631\u0648\u0636 \u0627\u0644\u062A\u0635\u0646\u064A\u0639" },
    description: { en: "Client accounts, custom OF tracking & BOM cost view", fr: "Clients B2B, suivi commandes OF, co\xFBt BOM et bo\xEEte web", ar: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0632\u0628\u0627\u0626\u0646 \u0648\u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u062A\u0635\u0646\u064A\u0639" }
  },
  {
    key: "plant_director",
    category: "manufacturing_production",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "plant_director",
    staffRoleValue: "plant_director",
    allowedScreens: ["home", "dashboard", "scheduler", "registrations", "shop", "members", "clients", "finance", "history", "staff", "bi_reports", "preferences"],
    label: { en: "Plant Director", fr: "Directeur d\u2019Usine / Site", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0648\u062D\u062F\u0629 \u0627\u0644\u0625\u0646\u062A\u0627\u062C\u064A\u0629" },
    description: { en: "Full production, costing, history & crew scoped to plant", fr: "Direction compl\xE8te production, co\xFBts et personnel de son usine", ar: "\u0625\u062F\u0627\u0631\u0629 \u0634\u0627\u0645\u0644\u0629 \u0644\u0648\u062D\u062F\u0629 \u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0648\u0645\u0627\u0644\u064A\u062A\u0647\u0627" },
    aliases: ["branch_director", "branch_manager"]
  },
  {
    key: "cost_controller",
    category: "manufacturing_production",
    tier: "large",
    rank: 4,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "cost_controller",
    staffRoleValue: "cost_controller",
    allowedScreens: ["home", "dashboard", "shop", "finance", "history", "bi_reports", "preferences"],
    label: { en: "Industrial Cost Controller", fr: "Contr\xF4leur de Gestion Usine", ar: "\u0645\u0631\u0627\u0642\u0628 \u0627\u0644\u062A\u0643\u0627\u0644\u064A\u0641 \u0627\u0644\u0635\u0646\u0627\u0639\u064A\u0629" },
    description: { en: "BOM variance, scrap rate financial impact & BI exports", fr: "Analyse \xE9carts BOM, co\xFBts rebuts, historique et BI", ar: "\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0646\u062D\u0631\u0627\u0641\u0627\u062A \u0627\u0644\u062A\u0643\u0644\u0641\u0629 \u0648\u062A\u0642\u0627\u0631\u064A\u0631 \u0627\u0644\u0623\u062F\u0627\u0621" }
  },
  {
    key: "supply_chain_lead",
    category: "manufacturing_production",
    tier: "large",
    rank: 4,
    biReportsDefault: true,
    switcherRole: "supply_chain_lead",
    staffRoleValue: "supply_chain_lead",
    allowedScreens: ["home", "members", "scheduler", "bi_reports", "tasks", "preferences"],
    label: { en: "Supply Chain Lead", fr: "Responsable Supply Chain", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u062A\u0645\u0648\u064A\u0646 \u0648\u0627\u0644\u0644\u0648\u062C\u0633\u062A\u064A\u0643" },
    description: { en: "Multi-plant materials MRP, scheduling & BI forecasting", fr: "Approvisionnement MP multi-sites, planification et BI", ar: "\u0625\u062F\u0627\u0631\u0629 \u0633\u0644\u0627\u0633\u0644 \u0627\u0644\u0625\u0645\u062F\u0627\u062F \u0648\u0627\u0644\u0645\u0648\u0627\u062F \u0639\u0628\u0631 \u0627\u0644\u0645\u0635\u0627\u0646\u0639" }
  }
];
var LEGAL_ROLES = [
  {
    key: "avocat_associe",
    category: "legal_accounting",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "avocat_associe",
    staffRoleValue: "avocat_associe",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Senior Partner (Avocat)", fr: "Avocat Associ\xE9", ar: "\u0645\u062D\u0627\u0645\u064D \u0634\u0631\u064A\u0643" },
    description: { en: "Full cabinet access: litigation, sealed vault, CARPA & RBAC", fr: "Acc\xE8s total cabinet : contentieux, coffre, CARPA, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0643\u062A\u0628 \u0648\u0627\u0644\u0642\u0636\u0627\u064A\u0627 \u0648\u0627\u0644\u062E\u0632\u064A\u0646\u0629" },
    aliases: ["owner", "gerant", "directeur_general", "admin", "partner"]
  },
  {
    key: "notaire_titulaire",
    category: "legal_accounting",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "notaire_titulaire",
    staffRoleValue: "notaire_titulaire",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Notary Titulaire", fr: "Notaire Titulaire", ar: "\u0645\u0648\u062B\u0642 \u0631\u0626\u064A\u0633\u064A" },
    description: { en: "Full notary study: deeds registry, escrow, cadastre & RBAC", fr: "Acc\xE8s total \xE9tude : r\xE9pertoire actes, s\xE9questre, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0645\u0643\u062A\u0628 \u0627\u0644\u062A\u0648\u062B\u064A\u0642 \u0648\u0627\u0644\u0623\u0631\u0634\u064A\u0641" }
  },
  {
    key: "expert_comptable",
    category: "legal_accounting",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "expert_comptable",
    staffRoleValue: "expert_comptable",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Chartered Accountant (CAC)", fr: "Expert-Comptable / CAC", ar: "\u062E\u0628\u064A\u0631 \u0645\u062D\u0627\u0633\u0628 / \u0645\u062D\u0627\u0641\u0638 \u062D\u0633\u0627\u0628\u0627\u062A" },
    description: { en: "Full firm access: SCF ledger, G50 filings, audits & RBAC", fr: "Acc\xE8s total cabinet : grand livre SCF, G50, audit, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0645\u0643\u062A\u0628 \u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u062A\u062F\u0642\u064A\u0642" }
  },
  {
    key: "secretaire_caisse",
    category: "legal_accounting",
    tier: "small",
    rank: 2,
    settingsScope: "preferences",
    switcherRole: "secretaire_caisse",
    staffRoleValue: "secretaire_caisse",
    // Sealed legal vault ('registrations') intentionally restricted by default
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "finance", "settings", "preferences"],
    label: { en: "Cabinet Secretary & Desk", fr: "Secr\xE9taire G\xE9n\xE9rale & Caisse", ar: "\u0627\u0644\u0623\u0645\u0627\u0646\u0629 \u0648\u0627\u0644\u0635\u0646\u062F\u0648\u0642" },
    description: { en: "Front desk, hearings calendar & fees (sealed vault restricted)", fr: "Accueil, calendrier audiences et caisse (coffre scell\xE9 bloqu\xE9)", ar: "\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0648\u062C\u062F\u0648\u0644 \u0627\u0644\u062C\u0644\u0633\u0627\u062A \u0648\u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u062F\u0648\u0646 \u0627\u0644\u0623\u0631\u0634\u064A\u0641 \u0627\u0644\u0633\u0631\u064A" },
    aliases: ["secretary", "reception", "cashier"]
  },
  {
    key: "avocat_collaborateur",
    category: "legal_accounting",
    tier: "mid",
    rank: 4,
    switcherRole: "avocat_collaborateur",
    staffRoleValue: "avocat_collaborateur",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "history", "tasks", "preferences"],
    label: { en: "Associate Lawyer", fr: "Avocat Collaborateur", ar: "\u0645\u062D\u0627\u0645\u064D \u0645\u062A\u0639\u0627\u0648\u0646" },
    description: { en: "Client matters, sealed vault (no delete), hearings & fee notes", fr: "Dossiers, coffre s\xE9curis\xE9 (sans suppression), audiences et frais", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0648\u0627\u0644\u062C\u0644\u0633\u0627\u062A \u0648\u0627\u0644\u0623\u062A\u0639\u0627\u0628 \u062F\u0648\u0646 \u0627\u0644\u062D\u0630\u0641" },
    aliases: ["associate"]
  },
  {
    key: "clerc_notaire",
    category: "legal_accounting",
    tier: "mid",
    rank: 4,
    switcherRole: "clerc_notaire",
    staffRoleValue: "clerc_notaire",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "history", "tasks", "preferences"],
    label: { en: "Notary Clerk", fr: "Clerc de Notaire", ar: "\u0643\u0627\u062A\u0628 \u062A\u0648\u062B\u064A\u0642" },
    description: { en: "Deeds drafting, vault archive (no delete), deadlines & fees", fr: "R\xE9daction actes, coffre (sans suppression), formalit\xE9s et frais", ar: "\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0639\u0642\u0648\u062F \u0648\u0627\u0644\u0623\u0631\u0634\u064A\u0641 \u062F\u0648\u0646 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u062D\u0630\u0641" }
  },
  {
    key: "auditeur_comptable",
    category: "legal_accounting",
    tier: "mid",
    rank: 4,
    switcherRole: "auditeur_comptable",
    staffRoleValue: "auditeur_comptable",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "history", "tasks", "preferences"],
    label: { en: "Accounting Auditor", fr: "Auditeur / Chef de Mission", ar: "\u0645\u062F\u0642\u0642 \u062D\u0633\u0627\u0628\u0627\u062A" },
    description: { en: "Client missions, SCF workpapers, G50 deadlines & fee billing", fr: "Missions audit, dossiers SCF, \xE9ch\xE9ances G50 et honoraires", ar: "\u0645\u0647\u0627\u0645 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0645\u062D\u0627\u0633\u0628\u064A\u0629 \u0648\u0627\u0644\u062A\u0635\u0631\u064A\u062D\u0627\u062A \u0627\u0644\u062C\u0628\u0627\u0626\u064A\u0629" }
  },
  {
    key: "premier_clerc",
    category: "legal_accounting",
    tier: "mid",
    rank: 5,
    canAccessStaff: true,
    tasksManageAutomations: true,
    switcherRole: "premier_clerc",
    staffRoleValue: "premier_clerc",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "history", "staff", "tasks", "preferences"],
    label: { en: "Senior Clerk / Practice Lead", fr: "Premier Clerc / Directeur Dossiers", ar: "\u0631\u0626\u064A\u0633 \u0643\u062A\u0627\u0628 \u0627\u0644\u062A\u0648\u062B\u064A\u0642" },
    description: { en: "Full matter oversight, filing approvals & team schedule", fr: "Supervision dossiers, validation d\xE9p\xF4ts et \xE9quipe (hors paie)", ar: "\u0625\u0634\u0631\u0627\u0641 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0648\u0627\u0644\u0645\u0635\u0627\u062F\u0642\u0627\u062A \u0648\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0641\u0631\u064A\u0642" }
  },
  {
    key: "managing_partner",
    category: "legal_accounting",
    tier: "large",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "managing_partner",
    staffRoleValue: "managing_partner",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Managing Partner", fr: "Associ\xE9 G\xE9rant", ar: "\u0627\u0644\u0634\u0631\u064A\u0643 \u0627\u0644\u0645\u062F\u064A\u0631" },
    description: { en: "Full executive partner authority across multi-branch offices", fr: "Direction associ\xE9e compl\xE8te multi-bureaux et gouvernance RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0627\u0644\u0634\u0631\u064A\u0643 \u0627\u0644\u062A\u0646\u0641\u064A\u0630\u064A \u0627\u0644\u0643\u0627\u0645\u0644\u0629 \u0639\u0628\u0631 \u0627\u0644\u0641\u0631\u0648\u0639" }
  },
  {
    key: "compliance_dpo",
    category: "legal_accounting",
    tier: "large",
    rank: 4,
    biReportsDefault: true,
    settingsScope: "law_18_07",
    switcherRole: "compliance_dpo",
    staffRoleValue: "compliance_dpo",
    allowedScreens: ["home", "history", "settings", "bi_reports", "preferences"],
    label: { en: "Compliance & DPO Officer", fr: "DPO / Conformit\xE9 Loi 18-07", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u0627\u0645\u062A\u062B\u0627\u0644 \u0648\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u0645\u0639\u0637\u064A\u0627\u062A" },
    description: { en: "Sensitive vault read audits, Law 18-07 DSR & BI compliance", fr: "Audits de lecture sensible, Loi 18-07 DSR et rapports BI", ar: "\u062A\u062F\u0642\u064A\u0642 \u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0633\u0631\u064A \u0648\u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0642\u0627\u0646\u0648\u0646 18-07" }
  }
];
var LOGISTICS_ROLES = [
  {
    key: "gerant",
    category: "logistics_delivery",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "gerant",
    staffRoleValue: "gerant",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Logistics Director / G\xE9rant", fr: "G\xE9rant / Direction Transport", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0644\u0648\u062C\u0633\u062A\u064A\u0643 \u0648\u0627\u0644\u062A\u0648\u0635\u064A\u0644" },
    description: { en: "Full network access: wilaya tariffs, COD CCP, payroll & RBAC", fr: "Acc\xE8s total : tarifs wilayas, bilans COD CCP, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0634\u0628\u0643\u0629 \u0648\u0627\u0644\u062A\u062D\u0635\u064A\u0644 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "directeur_general", "admin"]
  },
  {
    key: "dispatcher_desk",
    category: "logistics_delivery",
    tier: "small",
    rank: 3,
    canAccessStaff: true,
    canCreateStaff: true,
    websiteMode: "inbox",
    switcherRole: "dispatcher_desk",
    staffRoleValue: "dispatcher_desk",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "tasks", "website", "preferences"],
    label: { en: "Dispatcher & Counter Desk", fr: "R\xE9gulateur & Guichet", ar: "\u0627\u0644\u0645\u0646\u0633\u0642 \u0648\u0634\u0628\u0627\u0643 \u0627\u0644\u0637\u0631\u0648\u062F" },
    description: { en: "Combined route dispatch, parcel scanner & stop-desk COD", fr: "Tourn\xE9es chauffeurs, scan colis, guichet COD et bo\xEEte web", ar: "\u062A\u0648\u0632\u064A\u0639 \u0627\u0644\u0645\u0633\u0627\u0631\u0627\u062A \u0648\u0645\u0633\u062D \u0627\u0644\u0637\u0631\u0648\u062F \u0648\u0627\u0633\u062A\u0644\u0627\u0645 \u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645" }
  },
  {
    key: "livreur",
    category: "logistics_delivery",
    tier: "small",
    rank: 1,
    switcherRole: "livreur",
    staffRoleValue: "livreur",
    allowedScreens: ["home", "scheduler", "registrations", "members", "tasks", "preferences"],
    label: { en: "Courier / Driver", fr: "Livreur / Chauffeur", ar: "\u0633\u0627\u0626\u0642 \u0627\u0644\u062A\u0648\u0635\u064A\u0644" },
    description: { en: "Assigned route manifest, POD/OTP scanner & own parcels", fr: "Tourn\xE9e assign\xE9e, scanner POD/OTP et colis de sa tourn\xE9e", ar: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0627\u0644\u062E\u0627\u0635\u0629 \u0628\u0647 \u0648\u0645\u0633\u062D \u0631\u0645\u0648\u0632 \u0627\u0644\u062A\u0633\u0644\u064A\u0645" },
    aliases: ["chauffeur", "driver", "courier", "staff"]
  },
  {
    key: "dispatcher",
    category: "logistics_delivery",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    settingsScope: "preferences",
    switcherRole: "dispatcher",
    staffRoleValue: "dispatcher",
    allowedScreens: ["home", "dashboard", "scheduler", "members", "clients", "registrations", "staff", "settings", "tasks", "preferences"],
    label: { en: "Traffic Dispatcher", fr: "R\xE9gulateur / Dispatcher", ar: "\u0645\u0646\u0633\u0642 \u0627\u0644\u0631\u062D\u0644\u0627\u062A" },
    description: { en: "Driver manifests, failed delivery triage & fleet roster", fr: "Manifestes LVR, arbitrage \xE9checs et \xE9quipe chauffeurs (hors paie)", ar: "\u062C\u062F\u0648\u0644\u0629 \u0627\u0644\u0633\u0627\u0626\u0642\u064A\u0646 \u0648\u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0625\u0631\u062C\u0627\u0639\u0627\u062A" },
    aliases: ["fleetmanager", "responsable_flotte", "chef_quai"]
  },
  {
    key: "hub_sorter",
    category: "logistics_delivery",
    tier: "mid",
    rank: 2,
    switcherRole: "hub_sorter",
    staffRoleValue: "hub_sorter",
    allowedScreens: ["home", "dashboard", "registrations", "members", "scheduler", "preferences"],
    label: { en: "Hub Sorter", fr: "Agent de Tri Hub", ar: "\u0639\u0648\u0646 \u0627\u0644\u0641\u0631\u0632 \u0627\u0644\u0645\u0631\u0643\u0632\u064A" },
    description: { en: "High-speed hub scanner & sealed bags (COD finance blocked)", fr: "Scanner haute cadence et sacs-navette (hors caisse COD)", ar: "\u0627\u0644\u0641\u0631\u0632 \u0627\u0644\u0633\u0631\u064A\u0639 \u0648\u0627\u0644\u0623\u0643\u064A\u0627\u0633 \u0627\u0644\u0645\u062E\u062A\u0648\u0645\u0629 \u062F\u0648\u0646 \u0627\u0644\u0648\u0635\u0648\u0644 \u0644\u0644\u0645\u0627\u0644\u064A\u0629" }
  },
  {
    key: "stop_desk_agent",
    category: "logistics_delivery",
    tier: "mid",
    rank: 2,
    switcherRole: "stop_desk_agent",
    staffRoleValue: "stop_desk_agent",
    allowedScreens: ["home", "dashboard", "registrations", "members", "clients", "scheduler", "finance", "preferences"],
    label: { en: "Stop-Desk Counter Agent", fr: "Agent Guichet Stop-Desk", ar: "\u0639\u0648\u0646 \u0634\u0628\u0627\u0643 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645" },
    description: { en: "Shelf pickup, OTP/CNI verification & counter COD register", fr: "Rayonnage, retrait OTP/CNI et caisse COD journali\xE8re", ar: "\u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0637\u0631\u0648\u062F \u0628\u0627\u0644\u0631\u0645\u0632 \u0627\u0644\u0633\u0631\u064A \u0648\u062A\u062D\u0635\u064A\u0644 \u0627\u0644\u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u064A\u0648\u0645\u064A" }
  },
  {
    key: "comptable_cod",
    category: "logistics_delivery",
    tier: "mid",
    rank: 4,
    biReportsDefault: true,
    switcherRole: "comptable_cod",
    staffRoleValue: "comptable_cod",
    allowedScreens: ["home", "dashboard", "clients", "finance", "history", "bi_reports", "preferences"],
    label: { en: "COD Reconciliation Accountant", fr: "Comptable Rapprochement COD", ar: "\u0645\u062D\u0627\u0633\u0628 \u062A\u0633\u0648\u064A\u0629 \u0627\u0644\u062A\u062D\u0635\u064A\u0644" },
    description: { en: "COD reconciliation, merchant CCP payouts, audit & BI", fr: "Rapprochement COD, virements CCP e-commer\xE7ants, audit et BI", ar: "\u0645\u0637\u0627\u0628\u0642\u0629 \u0627\u0644\u0645\u0628\u0627\u0644\u063A \u0627\u0644\u0645\u062D\u0635\u0644\u0629 \u0648\u062A\u062D\u0648\u064A\u0644\u0627\u062A \u0627\u0644\u062A\u062C\u0627\u0631" },
    aliases: ["comptable"]
  },
  {
    key: "wilaya_hub_manager",
    category: "logistics_delivery",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "wilaya_hub_manager",
    staffRoleValue: "wilaya_hub_manager",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "registrations", "finance", "staff", "history", "bi_reports", "preferences"],
    label: { en: "Wilaya Hub Director", fr: "Directeur Hub Wilaya", ar: "\u0645\u062F\u064A\u0631 \u0645\u0631\u0643\u0632 \u0627\u0644\u0648\u0644\u0627\u064A\u0629" },
    description: { en: "Regional hub operations, COD cash & crew scoped to wilaya", fr: "Exploitation, caisse COD et personnel de son hub wilaya", ar: "\u0625\u062F\u0627\u0631\u0629 \u0643\u0627\u0645\u0644\u0629 \u0644\u0645\u0631\u0643\u0632 \u0627\u0644\u0648\u0644\u0627\u064A\u0629 \u0648\u0645\u0627\u0644\u064A\u062A\u0647" },
    aliases: ["branch_manager", "branch_director"]
  },
  {
    key: "fleet_manager",
    category: "logistics_delivery",
    tier: "large",
    rank: 4,
    canAccessStaff: true,
    biReportsDefault: true,
    switcherRole: "fleet_manager",
    staffRoleValue: "fleet_manager",
    allowedScreens: ["home", "scheduler", "staff", "bi_reports", "tasks", "preferences"],
    label: { en: "National Fleet Manager", fr: "Gestionnaire Flotte Nationale", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0623\u0633\u0637\u0648\u0644 \u0627\u0644\u0648\u0637\u0646\u064A" },
    description: { en: "Inter-wilaya linehauls, driver compliance & SLA analytics", fr: "Navettes inter-wilayas, parc v\xE9hicules, chauffeurs et SLA BI", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0623\u0633\u0637\u0648\u0644 \u0648\u0627\u0644\u0633\u0627\u0626\u0642\u064A\u0646 \u0648\u0645\u0624\u0634\u0631\u0627\u062A \u0627\u0644\u0623\u062F\u0627\u0621" }
  },
  {
    key: "hq_cod_treasurer",
    category: "logistics_delivery",
    tier: "large",
    rank: 5,
    biReportsDefault: true,
    switcherRole: "hq_cod_treasurer",
    staffRoleValue: "hq_cod_treasurer",
    allowedScreens: ["home", "clients", "finance", "history", "bi_reports", "preferences"],
    label: { en: "HQ COD Treasurer", fr: "Tr\xE9sorier COD Si\xE8ge", ar: "\u0623\u0645\u064A\u0646 \u0627\u0644\u062E\u0632\u064A\u0646\u0629 \u0627\u0644\u0645\u0631\u0643\u0632\u064A\u0629" },
    description: { en: "Cross-wilaya COD treasury, CCP remittance approvals & BI", fr: "Tr\xE9sorerie COD r\xE9seau, validation virements CCP et BI", ar: "\u0627\u0644\u0645\u0635\u0627\u062F\u0642\u0629 \u0639\u0644\u0649 \u0627\u0644\u062A\u062D\u0648\u064A\u0644\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A" }
  }
];
var CONTRACTOR_ROLES = [
  {
    key: "gerant",
    category: "construction_contractor",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "gerant",
    staffRoleValue: "gerant",
    allowedScreens: ["home", "dashboard", "members", "clients", "registrations", "shop", "scheduler", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "BTP Contractor Owner", fr: "G\xE9rant / Entrepreneur BTP", ar: "\u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0642\u0627\u0648\u0644\u0629 / \u0627\u0644\u0645\u062F\u064A\u0631" },
    description: { en: "Full sites, DQE/BOQ, progress billing, payroll & RBAC", fr: "Acc\xE8s total : chantiers, DQE, situations, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0634\u0627\u0631\u064A\u0639 \u0648\u0627\u0644\u0645\u062D\u0627\u0633\u0628\u0629 \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "directeur_general", "admin"]
  },
  {
    key: "chef_chantier",
    category: "construction_contractor",
    tier: "small",
    rank: 3,
    canAccessStaff: true,
    switcherRole: "chef_chantier",
    staffRoleValue: "chef_chantier",
    // Financial billing/situations margins intentionally excluded for chef_chantier
    allowedScreens: ["home", "dashboard", "scheduler", "members", "registrations", "shop", "staff", "tasks", "preferences"],
    label: { en: "Site Foreman", fr: "Chef de Chantier", ar: "\u0631\u0626\u064A\u0633 \u0627\u0644\u0648\u0631\u0634\u0629" },
    description: { en: "Daily site logs, HSE, quantities & site crew attendance (no billing)", fr: "Journaux de chantier, HSE, pointage ouvriers (sans situations)", ar: "\u0627\u0644\u064A\u0648\u0645\u064A\u0627\u062A \u0627\u0644\u0645\u064A\u062F\u0627\u0646\u064A\u0629 \u0648\u062D\u0636\u0648\u0631 \u0627\u0644\u0639\u0645\u0627\u0644 \u062F\u0648\u0646 \u0627\u0644\u0641\u0648\u062A\u0631\u0629 \u0627\u0644\u0645\u0627\u0644\u064A\u0629" },
    aliases: ["chefchantier"]
  },
  {
    key: "conducteur",
    category: "construction_contractor",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    switcherRole: "conducteur",
    staffRoleValue: "conducteur_travaux",
    allowedScreens: ["home", "dashboard", "members", "clients", "registrations", "shop", "scheduler", "finance", "staff", "tasks", "preferences"],
    label: { en: "Works Superintendent", fr: "Conducteur de Travaux", ar: "\u0645\u0647\u0646\u062F\u0633 \u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u0623\u0634\u063A\u0627\u0644" },
    description: { en: "Multi-site schedule, technical situations review & crew staffing", fr: "Suivi travaux multi-chantiers, attachements et \xE9quipes", ar: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0639\u062F\u0629 \u0648\u0631\u0634\u0627\u062A \u0648\u0627\u0639\u062A\u0645\u0627\u062F \u0627\u0644\u0643\u0645\u064A\u0627\u062A \u0648\u0627\u0644\u0637\u0627\u0642\u0645" },
    aliases: ["conducteur_travaux", "conducteurtravaux", "manager"]
  },
  {
    key: "metreur",
    category: "construction_contractor",
    tier: "mid",
    rank: 3,
    settingsScope: "preferences",
    switcherRole: "metreur",
    staffRoleValue: "daf_metreur",
    allowedScreens: ["home", "dashboard", "shop", "scheduler", "finance", "members", "clients", "registrations", "settings", "preferences"],
    label: { en: "Quantity Surveyor (M\xE9treur)", fr: "M\xE9treur / V\xE9rificateur DQE", ar: "\u0645\u0642\u064A\u0633 \u0648\u0645\u062B\u0645\u0646 \u0627\u0644\u0643\u0645\u064A\u0627\u062A" },
    description: { en: "DQE/BOQ pricing, situations & retention guarantee", fr: "Chiffrage DQE/BPU, situations mensuelles et retenue de garantie", ar: "\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u062C\u062F\u0627\u0648\u0644 \u0627\u0644\u0643\u0645\u064A\u0629 \u0648\u0627\u0644\u0648\u0636\u0639\u064A\u0627\u062A \u0627\u0644\u0645\u0627\u0644\u064A\u0629" },
    aliases: ["daf_metreur"]
  },
  {
    key: "comptable",
    category: "construction_contractor",
    tier: "mid",
    rank: 4,
    switcherRole: "comptable",
    staffRoleValue: "comptable",
    allowedScreens: ["home", "dashboard", "finance", "scheduler", "shop", "members", "clients", "history", "preferences"],
    label: { en: "BTP Accountant", fr: "Comptable BTP", ar: "\u0645\u062D\u0627\u0633\u0628 \u0627\u0644\u0645\u0642\u0627\u0648\u0644\u0629" },
    description: { en: "Progress invoices, retention releases, supplier bills & audit", fr: "Facturation situations, mainlev\xE9es, fournisseurs et historique", ar: "\u0645\u062D\u0627\u0633\u0628\u0629 \u0627\u0644\u0648\u0636\u0639\u064A\u0627\u062A \u0648\u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646 \u0648\u0627\u0644\u0633\u062C\u0644 \u0627\u0644\u0645\u0627\u0644\u064A" }
  },
  {
    key: "directeur_travaux",
    category: "construction_contractor",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "directeur_travaux",
    staffRoleValue: "directeur_travaux",
    allowedScreens: ["home", "dashboard", "members", "clients", "registrations", "shop", "scheduler", "finance", "staff", "history", "bi_reports", "preferences"],
    label: { en: "Operations Director (BTP)", fr: "Directeur des Travaux", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0623\u0634\u063A\u0627\u0644" },
    description: { en: "Multi-site operational & financial oversight with BI reporting", fr: "Supervision multi-chantiers, situations, \xE9quipes et BI", ar: "\u0625\u0634\u0631\u0627\u0641 \u0639\u0627\u0645 \u0639\u0644\u0649 \u062C\u0645\u064A\u0639 \u0627\u0644\u0648\u0631\u0634\u0627\u062A \u0648\u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631" },
    aliases: ["branch_director", "branch_manager"]
  },
  {
    key: "hse_qualite",
    category: "construction_contractor",
    tier: "large",
    rank: 3,
    switcherRole: "hse_qualite",
    staffRoleValue: "hse_qualite",
    allowedScreens: ["home", "members", "scheduler", "tasks", "preferences"],
    label: { en: "HSE & Quality Officer", fr: "Responsable HSE & Qualit\xE9", ar: "\u0645\u0633\u0624\u0648\u0644 \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0648\u0627\u0644\u062C\u0648\u062F\u0629" },
    description: { en: "Safety audits, daily HSE logs & concrete/site compliance", fr: "Contr\xF4les s\xE9curit\xE9 HSE, journaux de conformit\xE9 et essais", ar: "\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0627\u0644\u0645\u0647\u0646\u064A\u0629 \u0648\u062C\u0648\u062F\u0629 \u0627\u0644\u062A\u0646\u0641\u064A\u0630" }
  },
  {
    key: "magasinier_chantier",
    category: "construction_contractor",
    tier: "large",
    rank: 2,
    switcherRole: "magasinier_chantier",
    staffRoleValue: "magasinier_chantier",
    allowedScreens: ["home", "shop", "members", "tasks", "preferences"],
    label: { en: "Site Logistics & Equipment", fr: "Magasinier Mat\xE9riel Chantier", ar: "\u0623\u0645\u064A\u0646 \u0645\u062E\u0632\u0646 \u0648\u0639\u062A\u0627\u062F \u0627\u0644\u0648\u0631\u0634\u0629" },
    description: { en: "Materials dispatch, heavy equipment & inter-site transfers", fr: "Sorties mat\xE9riaux, parc engins et transferts entre chantiers", ar: "\u0625\u062F\u0627\u0631\u0629 \u0645\u0648\u0627\u062F \u0627\u0644\u0628\u0646\u0627\u0621 \u0648\u0627\u0644\u0645\u0639\u062F\u0627\u062A \u0628\u064A\u0646 \u0627\u0644\u0648\u0631\u0634\u0627\u062A" }
  }
];
var AGRI_ROLES = [
  {
    key: "gerant",
    category: "agriculture_farming",
    tier: "solo",
    rank: 8,
    isExecutive: true,
    canAccessStaff: true,
    canCreateStaff: true,
    canViewPayroll: true,
    websiteMode: "full",
    biReportsDefault: true,
    tasksManageAutomations: true,
    settingsScope: "full",
    switcherRole: "gerant",
    staffRoleValue: "gerant",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "shop", "registrations", "finance", ...UNIVERSAL_OWNER_TAIL],
    label: { en: "Farm Owner / G\xE9rant", fr: "G\xE9rant / Exploitant Agricole", ar: "\u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0633\u062A\u062B\u0645\u0631\u0629 \u0627\u0644\u0641\u0644\u0627\u062D\u064A\u0629" },
    description: { en: "Full farm access: parcels, ONIL, ANRH quotas, payroll & RBAC", fr: "Acc\xE8s total : parcelles, \xE9levage ONIL, ANRH, paie et RBAC", ar: "\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0643\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0633\u062A\u062B\u0645\u0631\u0629 \u0648\u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0648\u0627\u0644\u0631\u0648\u0627\u062A\u0628" },
    aliases: ["owner", "directeur_general", "admin"]
  },
  {
    key: "chef_exploitation",
    category: "agriculture_farming",
    tier: "small",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    switcherRole: "chef_exploitation",
    staffRoleValue: "chef_exploitation",
    allowedScreens: ["home", "dashboard", "members", "scheduler", "shop", "registrations", "tasks", "preferences"],
    label: { en: "Farm Lead", fr: "Chef d\u2019Exploitation", ar: "\u0631\u0626\u064A\u0633 \u0627\u0644\u0645\u0633\u062A\u062B\u0645\u0631\u0629" },
    description: { en: "Parcels, crop cycles, harvests & livestock (wholesale P&L blocked)", fr: "Parcelles, cycles, r\xE9coltes et \xE9levage (hors bilan financier)", ar: "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u062D\u0642\u0648\u0644 \u0648\u0627\u0644\u0645\u062D\u0627\u0635\u064A\u0644 \u0648\u0627\u0644\u0645\u0648\u0627\u0634\u064A \u062F\u0648\u0646 \u0627\u0644\u0623\u0631\u0628\u0627\u062D \u0627\u0644\u0645\u0627\u0644\u064A\u0629" }
  },
  {
    key: "chef_culture",
    category: "agriculture_farming",
    tier: "mid",
    rank: 4,
    canAccessStaff: true,
    canCreateStaff: true,
    tasksManageAutomations: true,
    switcherRole: "chef_culture",
    staffRoleValue: "chef_culture",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "shop", "staff", "tasks", "preferences"],
    label: { en: "Agronomy & Crop Lead", fr: "Chef de Culture / Agronome", ar: "\u0631\u0626\u064A\u0633 \u0627\u0644\u0632\u0631\u0627\u0639\u0629 \u0648\u0627\u0644\u0645\u0647\u0646\u062F\u0633 \u0627\u0644\u0641\u0644\u0627\u062D\u064A" },
    description: { en: "Parcels, irrigation, phytosanitary cycles & field crew", fr: "Parcelles, irrigation, cycles phyto, r\xE9coltes et \xE9quipe champs", ar: "\u0627\u0644\u0631\u064A \u0627\u0644\u062F\u0642\u064A\u0642 \u0648\u0627\u0644\u062F\u0648\u0631\u0627\u062A \u0627\u0644\u0632\u0631\u0627\u0639\u064A\u0629 \u0648\u0637\u0627\u0642\u0645 \u0627\u0644\u062D\u0642\u0648\u0644" },
    aliases: ["chefculture"]
  },
  {
    key: "zootechnicien",
    category: "agriculture_farming",
    tier: "mid",
    rank: 3,
    switcherRole: "zootechnicien",
    staffRoleValue: "zootechnicien",
    allowedScreens: ["home", "dashboard", "registrations", "tasks", "preferences"],
    label: { en: "Zootechnician / Herd Lead", fr: "Zootechnicien / \xC9levage", ar: "\u062A\u0642\u0646\u064A \u062A\u0631\u0628\u064A\u0629 \u0627\u0644\u0645\u0648\u0627\u0634\u064A" },
    description: { en: "Herd health KPIs, vaccination & daily ONIL milk collection", fr: "Suivi cheptel, prophylaxie, v\xEAlages et collecte lait ONIL", ar: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u0642\u0637\u064A\u0639 \u0648\u0627\u0644\u062A\u0644\u0642\u064A\u062D \u0648\u062C\u0645\u0639 \u0627\u0644\u062D\u0644\u064A\u0628 \u0627\u0644\u064A\u0648\u0645\u064A" }
  },
  {
    key: "magasinier",
    category: "agriculture_farming",
    tier: "mid",
    rank: 2,
    switcherRole: "magasinier",
    staffRoleValue: "magasinier",
    // Wholesale financial ledger separated from warehouse stock role
    allowedScreens: ["home", "shop", "clients", "tasks", "preferences"],
    label: { en: "Agro Inputs & Cold Storage", fr: "Magasinier Intrants & Chambre Froide", ar: "\u0623\u0645\u064A\u0646 \u0645\u062E\u0632\u0646 \u0627\u0644\u0645\u062F\u062E\u0644\u0627\u062A \u0648\u0627\u0644\u062A\u0628\u0631\u064A\u062F" },
    description: { en: "Fertilizer/feed lots, cold storage & BL pickups (ledger locked)", fr: "Intrants, aliments, chambres froides et enl\xE8vements BL", ar: "\u0627\u0644\u0623\u0633\u0645\u062F\u0629 \u0648\u0627\u0644\u0623\u0639\u0644\u0627\u0641 \u0648\u0645\u062E\u0627\u0632\u0646 \u0627\u0644\u062A\u0628\u0631\u064A\u062F \u062F\u0648\u0646 \u0627\u0644\u0633\u062C\u0644 \u0627\u0644\u0645\u0627\u0644\u064A" }
  },
  {
    key: "commercial_gros",
    category: "agriculture_farming",
    tier: "mid",
    rank: 3,
    websiteMode: "inbox",
    switcherRole: "commercial_gros",
    staffRoleValue: "commercial_gros",
    allowedScreens: ["home", "clients", "finance", "shop", "tasks", "website", "preferences"],
    label: { en: "Wholesale & ONIL Sales", fr: "Commercial Gros & Mandataires", ar: "\u0645\u0628\u064A\u0639\u0627\u062A \u0627\u0644\u062C\u0645\u0644\u0629 \u0648\u0627\u0644\u062A\u0633\u0648\u064A\u0642 \u0627\u0644\u0641\u0644\u0627\u062D\u064A" },
    description: { en: "Wholesale clients, ONIL & mandataires settlements, stock read", fr: "Clients gros, r\xE8glements mandataires/ONIL et disponibilit\xE9s", ar: "\u0639\u0645\u0644\u0627\u0621 \u0627\u0644\u062C\u0645\u0644\u0629 \u0648\u062A\u0635\u0631\u064A\u0641 \u0627\u0644\u0645\u062D\u0627\u0635\u064A\u0644" }
  },
  {
    key: "comptable_agricole",
    category: "agriculture_farming",
    tier: "mid",
    rank: 4,
    biReportsDefault: true,
    switcherRole: "comptable_agricole",
    staffRoleValue: "comptable_agricole",
    allowedScreens: ["home", "dashboard", "finance", "history", "shop", "members", "clients", "scheduler", "bi_reports", "preferences"],
    label: { en: "Agricultural Accountant", fr: "Comptable Agricole", ar: "\u0627\u0644\u0645\u062D\u0627\u0633\u0628 \u0627\u0644\u0641\u0644\u0627\u062D\u064A" },
    description: { en: "Campaign P&L, CNMA/subsidies ledger, history & BI yields", fr: "Comptabilit\xE9 campagne, primes ONIL/CNMA, audit et BI", ar: "\u0645\u062D\u0627\u0633\u0628\u0629 \u0627\u0644\u0645\u0648\u0627\u0633\u0645 \u0648\u0627\u0644\u062F\u0639\u0645 \u0627\u0644\u0641\u0644\u0627\u062D\u064A \u0648\u0627\u0644\u062A\u0642\u0627\u0631\u064A\u0631" },
    aliases: ["comptable"]
  },
  {
    key: "regisseur_domaine",
    category: "agriculture_farming",
    tier: "large",
    rank: 6,
    isBranchScoped: true,
    canAccessStaff: true,
    canCreateStaff: true,
    biReportsDefault: true,
    tasksManageAutomations: true,
    switcherRole: "regisseur_domaine",
    staffRoleValue: "regisseur_domaine",
    allowedScreens: ["home", "dashboard", "members", "clients", "scheduler", "shop", "registrations", "finance", "staff", "history", "bi_reports", "preferences"],
    label: { en: "Estate Director (Domaine)", fr: "R\xE9gisseur G\xE9n\xE9ral de Domaine", ar: "\u0645\u062F\u064A\u0631 \u0627\u0644\u0636\u064A\u0639\u0629 \u0627\u0644\u0641\u0644\u0627\u062D\u064A\u0629" },
    description: { en: "Farm-scoped parcels, livestock, finance, staff & BI KPIs", fr: "Gestion compl\xE8te parcelles, cheptel, finance et \xE9quipe du site", ar: "\u0625\u062F\u0627\u0631\u0629 \u0634\u0627\u0645\u0644\u0629 \u0644\u0644\u0645\u0632\u0631\u0639\u0629 \u0648\u0645\u0627\u0644\u064A\u062A\u0647\u0627 \u0648\u0637\u0627\u0642\u0645\u0647\u0627" },
    aliases: ["regisseur", "branch_director", "branch_manager"]
  },
  {
    key: "hq_agro_finance",
    category: "agriculture_farming",
    tier: "large",
    rank: 5,
    isReadOnlyAuditor: true,
    biReportsDefault: true,
    switcherRole: "hq_agro_finance",
    staffRoleValue: "hq_agro_finance",
    allowedScreens: ["home", "dashboard", "finance", "history", "bi_reports", "preferences"],
    label: { en: "HQ Agro Finance & Quota Audit", fr: "Audit Financier & Quotas Si\xE8ge", ar: "\u0645\u0631\u0627\u0642\u0628 \u0627\u0644\u0645\u0627\u0644\u064A\u0629 \u0648\u062D\u0635\u0635 \u0627\u0644\u0645\u064A\u0627\u0647" },
    description: { en: "Multi-farm yields, subsidies & ANRH water quota oversight", fr: "Rendements multi-domaines, subventions et quotas ANRH en BI", ar: "\u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u0645\u0631\u062F\u0648\u062F\u064A\u0629 \u0648\u062D\u0635\u0635 \u0627\u0644\u0645\u064A\u0627\u0647 \u0639\u0628\u0631 \u0627\u0644\u0636\u064A\u0639\u0627\u062A" }
  }
];
var ROLE_DEFINITIONS_BY_CATEGORY = {
  membership_session: MEMBERSHIP_ROLES,
  appointment_service: APPOINTMENT_ROLES,
  pos_inventory: POS_ROLES,
  project_milestone: PM_ROLES,
  rental_booking: RENTAL_ROLES,
  education_cohort: EDUCATION_ROLES,
  freelance_solo: FREELANCE_ROLES,
  trading_commercial: TRADING_ROLES,
  medical_clinic: MEDICAL_ROLES,
  auto_garage: GARAGE_ROLES,
  real_estate: REAL_ESTATE_ROLES,
  manufacturing_production: MANUFACTURING_ROLES,
  legal_accounting: LEGAL_ROLES,
  logistics_delivery: LOGISTICS_ROLES,
  construction_contractor: CONTRACTOR_ROLES,
  agriculture_farming: AGRI_ROLES
};
var CATALOG_ROLES_BY_CATEGORY = Object.fromEntries(
  Object.keys(ROLE_DEFINITIONS_BY_CATEGORY).map((cat) => [
    cat,
    ROLE_DEFINITIONS_BY_CATEGORY[cat].map((r) => r.key)
  ])
);

// src/utils/staffRules.ts
function normalizeBusinessCategory(category) {
  return normalizeCategoryKey(category);
}

// src/lib/supabase/client.ts
import { createClient } from "@supabase/supabase-js";
var metaEnv = typeof import.meta !== "undefined" ? import.meta.env : void 0;
var supabaseUrl = metaEnv?.VITE_SUPABASE_URL || "";
var supabaseAnonKey = metaEnv?.VITE_SUPABASE_ANON_KEY || "";
var isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl && supabaseAnonKey && supabaseUrl.startsWith("http") && supabaseAnonKey.length > 10
  );
};
var cachedClient = null;
var getSupabaseClient = () => {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!cachedClient) {
    try {
      cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        },
        realtime: {
          params: {
            eventsPerSecond: 10
          }
        }
      });
    } catch (err) {
      console.warn("[Atrium Supabase] Failed to initialize client:", err);
      return null;
    }
  }
  return cachedClient;
};
var supabase = getSupabaseClient();

// src/lib/supabase/tabLeader.ts
var TAB_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

// src/utils/categoryContextRegistry.ts
function shouldRedactExternalNotificationText(category) {
  const cat = normalizeBusinessCategory(category);
  return cat === "medical_clinic" || cat === "legal_accounting";
}
function formatNotificationForExternalChannel(params) {
  if (params.channel === "in_app" || !shouldRedactExternalNotificationText(params.category)) {
    return { title: params.title, body: params.body, isSensitiveRedacted: false };
  }
  const cat = normalizeBusinessCategory(params.category);
  const title = params.lang === "ar" ? "\u062A\u0646\u0628\u064A\u0647 \u062C\u062F\u064A\u062F \u0641\u064A Atrium" : params.lang === "fr" ? "Nouvelle alerte Atrium" : "New Atrium alert";
  const body = cat === "medical_clinic" ? params.lang === "ar" ? "\u0644\u062F\u064A\u0643\u0645 \u062A\u062D\u062F\u064A\u062B \u0641\u064A \u0627\u0644\u0645\u0647\u0627\u0645 \u0623\u0648 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F. \u0627\u0641\u062A\u062D\u0648\u0627 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0644\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0622\u0645\u0646\u0629." : params.lang === "fr" ? "Vous avez une mise \xE0 jour de t\xE2che ou de demande. Ouvrez Atrium pour consulter en s\xE9curit\xE9." : "You have an updated task or booking request. Open Atrium to view securely." : params.lang === "ar" ? "\u0644\u062F\u064A\u0643\u0645 \u062A\u062D\u062F\u064A\u062B \u062C\u062F\u064A\u062F \u0641\u064A \u0627\u0644\u0645\u0647\u0627\u0645 \u0623\u0648 \u0627\u0644\u0637\u0644\u0628\u0627\u062A. \u064A\u0631\u062C\u0649 \u0641\u062A\u062D \u0627\u0644\u0645\u0643\u062A\u0628 \u0641\u064A Atrium." : params.lang === "fr" ? "Vous avez une mise \xE0 jour de dossier ou demande. Ouvrez Atrium pour consulter." : "You have an updated matter task or client request. Open Atrium to review.";
  return { title, body, isSensitiveRedacted: true };
}
var CATEGORY_WEBSITE_TEMPLATES = {
  membership_session: {
    category: "membership_session",
    templateKey: "club_fitness_showcase",
    layoutVariant: "athletic_split",
    heroStyle: "split_feature",
    fontPairing: "condensed_sans",
    surfaceTone: "warm_paper",
    kickerFr: "Club \xB7 Abonnements & Coaching",
    kickerAr: "\u0646\u0627\u062F\u064A \xB7 \u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0648\u062A\u0623\u0637\u064A\u0631",
    catalogHeadingFr: "Formules & Pass d\u2019acc\xE8s",
    catalogHeadingAr: "\u0635\u064A\u063A \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0648\u0627\u0644\u062D\u0635\u0635",
    highlightsHeadingFr: "Rythme hebdomadaire & Acc\xE8s",
    highlightsHeadingAr: "\u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u0623\u0633\u0628\u0648\u0639\u064A \u0648\u0627\u0644\u0645\u0631\u0627\u0641\u0642",
    highlights: [
      { titleFr: "Plateau & Cours collectifs", titleAr: "\u0642\u0627\u0639\u0627\u062A \u0627\u0644\u062A\u0645\u0631\u064A\u0646 \u0648\u0627\u0644\u062D\u0635\u0635 \u0627\u0644\u062C\u0645\u0627\u0639\u064A\u0629", metaFr: "Acc\xE8s 7j/7 selon formule", metaAr: "\u0648\u0644\u0648\u062C \u064A\u0648\u0645\u064A \u062D\u0633\u0628 \u0627\u0644\u0635\u064A\u063A\u0629" },
      { titleFr: "S\xE9ance d\u2019essai guid\xE9e", titleAr: "\u062D\u0635\u0629 \u062A\u062C\u0631\u064A\u0628\u064A\u0629 \u0645\u0624\u0637\u0631\u0629", metaFr: "Accueil sur inscription en ligne", metaAr: "\u062D\u062C\u0632 \u0645\u0633\u0628\u0642 \u0639\u0628\u0631 \u0627\u0644\u0645\u0648\u0642\u0639" },
      { titleFr: "Suivi progression & badges", titleAr: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0627\u0644\u062A\u0642\u062F\u0645 \u0648\u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u0639\u0636\u0648\u064A\u0629", metaFr: "Activation imm\xE9diate au club", metaAr: "\u062A\u0641\u0639\u064A\u0644 \u0641\u0648\u0631\u064A \u0641\u064A \u0627\u0644\u0646\u0627\u062F\u064A" }
    ],
    accentHex: "#C25930",
    submissionKind: "membership_lead",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Rejoignez notre club et atteignez vos objectifs",
    heroTitleAr: "\u0627\u0646\u0636\u0645\u0648\u0627 \u0625\u0644\u0649 \u0646\u0627\u062F\u064A\u0646\u0627 \u0648\u062D\u0642\u0642\u0648\u0627 \u0623\u0647\u062F\u0627\u0641\u0643\u0645 \u0627\u0644\u0631\u064A\u0627\u0636\u064A\u0629",
    heroSubtitleFr: "Abonnements mensuels, s\xE9ances collectives et encadrement certifi\xE9.",
    heroSubtitleAr: "\u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A \u0634\u0647\u0631\u064A\u0629\u060C \u062D\u0635\u0635 \u062C\u0645\u0627\u0639\u064A\u0629 \u0648\u062A\u0623\u0637\u064A\u0631 \u0631\u064A\u0627\u0636\u064A \u0645\u0639\u062A\u0645\u062F.",
    aboutFr: "D\xE9couvrez nos formules d\u2019abonnement, nos horaires de cours et r\xE9servez votre visite d\u2019essai.",
    aboutAr: "\u0627\u0643\u062A\u0634\u0641\u0648\u0627 \u0635\u064A\u063A \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643\u060C \u062C\u062F\u0648\u0644 \u0627\u0644\u062D\u0635\u0635 \u0648\u0627\u062D\u062C\u0632\u0648\u0627 \u062D\u0635\u0629 \u062A\u062C\u0631\u064A\u0628\u064A\u0629.",
    ctaLabelFr: "Demander une inscription",
    ctaLabelAr: "\u0637\u0644\u0628 \u0627\u0634\u062A\u0631\u0627\u0643",
    sections: ["hero", "plans", "schedule", "hours", "lead_form"]
  },
  appointment_service: {
    category: "appointment_service",
    templateKey: "atelier_beauty_booking",
    layoutVariant: "editorial_salon",
    heroStyle: "editorial_center",
    fontPairing: "editorial_serif",
    surfaceTone: "warm_paper",
    kickerFr: "Atelier \xB7 Soins & Rendez-vous",
    kickerAr: "\u0645\u0631\u0643\u0632 \u0639\u0646\u0627\u064A\u0629 \xB7 \u062D\u062C\u0648\u0632\u0627\u062A \u0648\u0645\u0648\u0627\u0639\u064A\u062F",
    catalogHeadingFr: "Carte des prestations",
    catalogHeadingAr: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631",
    highlightsHeadingFr: "Accueil & Prise en charge",
    highlightsHeadingAr: "\u0627\u0644\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0648\u062C\u0648\u062F\u0629 \u0627\u0644\u062E\u062F\u0645\u0629",
    highlights: [
      { titleFr: "Dur\xE9e & tarif affich\xE9s", titleAr: "\u0645\u062F\u0629 \u0627\u0644\u062E\u062F\u0645\u0629 \u0648\u0627\u0644\u0633\u0639\u0631 \u0628\u0648\u0636\u0648\u062D", metaFr: "Confirmation rapide par SMS/appel", metaAr: "\u062A\u0623\u0643\u064A\u062F \u0633\u0631\u064A\u0639 \u0644\u0644\u0645\u0648\u0639\u062F" },
      { titleFr: "Praticiens sp\xE9cialis\xE9s", titleAr: "\u0641\u0631\u064A\u0642 \u0645\u062E\u062A\u0635 \u0648\u0645\u0624\u0647\u0644", metaFr: "Soin personnalis\xE9 selon cr\xE9neau", metaAr: "\u0639\u0646\u0627\u064A\u0629 \u0645\u062E\u0635\u0635\u0629 \u062D\u0633\u0628 \u0627\u0644\u0645\u0648\u0639\u062F" },
      { titleFr: "Hygi\xE8ne & pr\xE9paration", titleAr: "\u062A\u0639\u0642\u064A\u0645 \u0648\u062A\u062C\u0647\u064A\u0632 \u0645\u0633\u0628\u0642", metaFr: "Poste pr\xE9par\xE9 avant votre arriv\xE9e", metaAr: "\u062A\u062C\u0647\u064A\u0632 \u0642\u0628\u0644 \u0648\u0635\u0648\u0644\u0643\u0645" }
    ],
    accentHex: "#A64D6B",
    submissionKind: "booking",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Prestations sur mesure & prise de rendez-vous",
    heroTitleAr: "\u062E\u062F\u0645\u0627\u062A \u0631\u0627\u0642\u064A\u0629 \u0648\u062D\u062C\u0632 \u0645\u0648\u0627\u0639\u064A\u062F \u0628\u0643\u0644 \u0633\u0647\u0648\u0644\u0629",
    heroSubtitleFr: "Choisissez votre soin, votre cr\xE9neau et confirmez en quelques secondes.",
    heroSubtitleAr: "\u0627\u062E\u062A\u0627\u0631\u0648\u0627 \u0627\u0644\u062E\u062F\u0645\u0629 \u0648\u0627\u0644\u0648\u0642\u062A \u0627\u0644\u0645\u0646\u0627\u0633\u0628\u064A\u0646 \u0648\u0623\u0643\u062F\u0648\u0627 \u0645\u0648\u0639\u062F\u0643\u0645 \u0641\u0648\u0631\u0627\u064B.",
    aboutFr: "Des soins attentifs assur\xE9s par notre \xE9quipe qualifi\xE9e sur rendez-vous.",
    aboutAr: "\u0639\u0646\u0627\u064A\u0629 \u0645\u062A\u0643\u0627\u0645\u0644\u0629 \u0628\u0625\u0634\u0631\u0627\u0641 \u0641\u0631\u064A\u0642 \u0645\u0624\u0647\u0644 \u0648\u062D\u062C\u0632 \u0645\u0633\u0628\u0642.",
    ctaLabelFr: "R\xE9server un cr\xE9neau",
    ctaLabelAr: "\u062D\u062C\u0632 \u0645\u0648\u0639\u062F",
    sections: ["hero", "services", "showcase", "hours", "booking_form"]
  },
  pos_inventory: {
    category: "pos_inventory",
    templateKey: "storefront_cod_catalog",
    layoutVariant: "storefront_grid",
    heroStyle: "compact_storefront",
    fontPairing: "geometric_sans",
    surfaceTone: "crisp_white",
    kickerFr: "Boutique \xB7 Stock en direct",
    kickerAr: "\u0645\u062A\u062C\u0631 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \xB7 \u062A\u0648\u0641\u0631 \u0645\u0628\u0627\u0634\u0631",
    catalogHeadingFr: "Catalogue & Disponibilit\xE9s",
    catalogHeadingAr: "\u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629 \u0644\u0644\u0637\u0644\u0628",
    highlightsHeadingFr: "Livraison & Paiement",
    highlightsHeadingAr: "\u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0648\u0637\u0631\u0642 \u0627\u0644\u062F\u0641\u0639",
    highlights: [
      { titleFr: "Paiement \xE0 la livraison", titleAr: "\u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645", metaFr: "Esp\xE8ces ou retrait au comptoir", metaAr: "\u0646\u0642\u062F\u0627\u064B \u0623\u0648 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 \u0645\u0646 \u0627\u0644\u0645\u062D\u0644" },
      { titleFr: "Exp\xE9dition multi-wilayas", titleAr: "\u062A\u0648\u0635\u064A\u0644 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A", metaFr: "Tarif calcul\xE9 avant validation", metaAr: "\u0627\u062D\u062A\u0633\u0627\u0628 \u0631\u0633\u0648\u0645 \u0627\u0644\u0634\u062D\u0646 \u0645\u0633\u0628\u0642\u0627\u064B" },
      { titleFr: "Prix synchronis\xE9s en direct", titleAr: "\u0623\u0633\u0639\u0627\u0631 \u0648\u062A\u0648\u0641\u0631 \u0645\u062D\u062F\u062B\u0629 \u0641\u0648\u0631\u064A\u0627\u064B", metaFr: "Mise \xE0 jour depuis la caisse", metaAr: "\u062A\u062D\u062F\u064A\u062B \u0645\u0628\u0627\u0634\u0631 \u0645\u0646 \u0627\u0644\u0646\u0638\u0627\u0645" }
    ],
    accentHex: "#B85A34",
    submissionKind: "order",
    isRegulatedLight: false,
    supportsDirectOrder: true,
    supportsVariantSwitch: true,
    defaultVariant: "retail_shop",
    heroTitleFr: "Catalogue en ligne & commande rapide",
    heroTitleAr: "\u0627\u0644\u0643\u062A\u0627\u0644\u0648\u062C \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0648\u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0633\u0631\u064A\u0639",
    heroSubtitleFr: "Prix et disponibilit\xE9s synchronis\xE9s en direct, livraison par wilaya ou retrait en boutique.",
    heroSubtitleAr: "\u0623\u0633\u0639\u0627\u0631 \u0648\u062A\u0648\u0641\u0631 \u0645\u062D\u062F\u062B\u0629 \u0645\u0628\u0627\u0634\u0631\u0629\u060C \u062A\u0648\u0635\u064A\u0644 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A \u0623\u0648 \u0627\u0633\u062A\u0644\u0627\u0645 \u0645\u0646 \u0627\u0644\u0645\u062D\u0644.",
    aboutFr: "Commandez nos produits disponibles avec paiement \xE0 la livraison ou au comptoir.",
    aboutAr: "\u0627\u0637\u0644\u0628\u0648\u0627 \u0645\u0646\u062A\u062C\u0627\u062A\u0646\u0627 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629 \u0645\u0639 \u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645 \u0623\u0648 \u0641\u064A \u0627\u0644\u0645\u062D\u0644.",
    ctaLabelFr: "Commander (Paiement \xE0 la livraison)",
    ctaLabelAr: "\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0637\u0644\u0628 (\u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645)",
    sections: ["hero", "catalog_cart", "showcase", "delivery_wilaya", "hours"]
  },
  project_milestone: {
    category: "project_milestone",
    templateKey: "creative_studio_portfolio",
    layoutVariant: "portfolio_bento",
    heroStyle: "editorial_center",
    fontPairing: "editorial_serif",
    surfaceTone: "warm_paper",
    kickerFr: "Studio \xB7 Direction & Livrables",
    kickerAr: "\u0627\u0633\u062A\u0648\u062F\u064A\u0648 \xB7 \u0625\u0646\u062A\u0627\u062C \u0648\u0625\u0628\u062F\u0627\u0639",
    catalogHeadingFr: "Prestations & Formats",
    catalogHeadingAr: "\u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0648\u0627\u0644\u0628\u0627\u0642\u0627\u062A",
    highlightsHeadingFr: "M\xE9thode de production",
    highlightsHeadingAr: "\u0645\u0646\u0647\u062C\u064A\u0629 \u0627\u0644\u0639\u0645\u0644 \u0648\u0627\u0644\u062A\u0633\u0644\u064A\u0645",
    highlights: [
      { titleFr: "01. Cadrage & Brief", titleAr: "01. \u062F\u0631\u0627\u0633\u0629 \u0627\u0644\u0645\u062A\u0637\u0644\u0628\u0627\u062A", metaFr: "D\xE9finition des objectifs et livrables", metaAr: "\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0623\u0647\u062F\u0627\u0641 \u0648\u0627\u0644\u0645\u062E\u0631\u062C\u0627\u062A" },
      { titleFr: "02. Production it\xE9rative", titleAr: "02. \u0627\u0644\u062A\u0646\u0641\u064A\u0630 \u0648\u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629", metaFr: "Jalons valid\xE9s \xE9tape par \xE9tape", metaAr: "\u0645\u0631\u0627\u062D\u0644 \u0648\u0627\u0636\u062D\u0629 \u0648\u0645\u0636\u0628\u0648\u0637\u0629" },
      { titleFr: "03. Livraison & Fichiers sources", titleAr: "03. \u0627\u0644\u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0646\u0647\u0627\u0626\u064A", metaFr: "Exports haute d\xE9finition pr\xEAts \xE0 diffuser", metaAr: "\u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0645\u0644\u0641\u0627\u062A \u0627\u0644\u062C\u0627\u0647\u0632\u0629 \u0644\u0644\u0646\u0634\u0631" }
    ],
    accentHex: "#475569",
    submissionKind: "quote",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Studio cr\xE9atif, production & livrables sur brief",
    heroTitleAr: "\u0627\u0633\u062A\u0648\u062F\u064A\u0648 \u0625\u0628\u062F\u0627\u0639\u064A \u0648\u0625\u0646\u062A\u0627\u062C \u0627\u062D\u062A\u0631\u0627\u0641\u064A \u062D\u0633\u0628 \u0627\u0644\u0637\u0644\u0628",
    heroSubtitleFr: "Parcourez nos r\xE9alisations et soumettez votre brief de projet.",
    heroSubtitleAr: "\u062A\u0635\u0641\u062D\u0648\u0627 \u0623\u0639\u0645\u0627\u0644\u0646\u0627 \u0648\u0623\u0631\u0633\u0644\u0648\u0627 \u062A\u0641\u0627\u0635\u064A\u0644 \u0645\u0634\u0631\u0648\u0639\u0643\u0645 \u0644\u0637\u0644\u0628 \u0639\u0631\u0636 \u0633\u0639\u0631.",
    aboutFr: "De la conception au BAT final, nous accompagnons vos campagnes et projets.",
    aboutAr: "\u0645\u0646 \u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0625\u0644\u0649 \u0627\u0644\u062A\u0633\u0644\u064A\u0645 \u0627\u0644\u0646\u0647\u0627\u0626\u064A\u060C \u0646\u0631\u0627\u0641\u0642\u0643\u0645 \u0641\u064A \u0645\u0634\u0627\u0631\u064A\u0639\u0643\u0645 \u0648\u0625\u0646\u062A\u0627\u062C\u0643\u0645.",
    ctaLabelFr: "Envoyer un brief / devis",
    ctaLabelAr: "\u0625\u0631\u0633\u0627\u0644 \u0637\u0644\u0628 \u0645\u0634\u0631\u0648\u0639",
    sections: ["hero", "showcase", "packages", "brief_form"]
  },
  rental_booking: {
    category: "rental_booking",
    templateKey: "venue_equipment_availability",
    layoutVariant: "rental_grid",
    heroStyle: "split_feature",
    fontPairing: "geometric_sans",
    surfaceTone: "calm_mineral",
    kickerFr: "Location \xB7 Espaces & Mat\xE9riel",
    kickerAr: "\u0643\u0631\u0627\u0621 \xB7 \u0642\u0627\u0639\u0627\u062A \u0648\u062A\u062C\u0647\u064A\u0632\u0627\u062A",
    catalogHeadingFr: "Espaces & Unit\xE9s \xE0 louer",
    catalogHeadingAr: "\u0627\u0644\u0642\u0627\u0639\u0627\u062A \u0648\u0627\u0644\u0645\u0639\u062F\u0627\u062A \u0627\u0644\u0645\u062A\u0627\u062D\u0629",
    highlightsHeadingFr: "Conditions de r\xE9servation",
    highlightsHeadingAr: "\u0634\u0631\u0648\u0637 \u0627\u0644\u0643\u0631\u0627\u0621 \u0648\u0627\u0644\u062A\u062C\u0647\u064A\u0632",
    highlights: [
      { titleFr: "Tarifs journaliers clairs", titleAr: "\u062A\u0633\u0639\u064A\u0631\u0629 \u064A\u0648\u0645\u064A\u0629 \u0634\u0641\u0627\u0641\u0629", metaFr: "Base jour ou forfait multi-jours", metaAr: "\u062D\u062C\u0632 \u064A\u0648\u0645\u064A \u0623\u0648 \u0644\u0639\u062F\u0629 \u0623\u064A\u0627\u0645" },
      { titleFr: "Mat\xE9riel v\xE9rifi\xE9 avant remise", titleAr: "\u0641\u062D\u0635 \u0627\u0644\u062A\u062C\u0647\u064A\u0632\u0627\u062A \u0642\u0628\u0644 \u0627\u0644\u062A\u0633\u0644\u064A\u0645", metaFr: "Contr\xF4le technique syst\xE9matique", metaAr: "\u0645\u0631\u0627\u062C\u0639\u0629 \u062A\u0642\u0646\u064A\u0629 \u0642\u0628\u0644 \u0643\u0644 \u0643\u0631\u0627\u0621" },
      { titleFr: "Option retrait ou installation", titleAr: "\u0627\u0633\u062A\u0644\u0627\u0645 \u0623\u0648 \u062A\u0631\u0643\u064A\u0628 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639", metaFr: "Selon disponibilit\xE9 planning", metaAr: "\u062D\u0633\u0628 \u0627\u0644\u062C\u062F\u0648\u0644 \u0627\u0644\u0632\u0645\u0646\u064A \u0627\u0644\u0645\u062A\u0627\u062D" }
    ],
    accentHex: "#0F766E",
    submissionKind: "booking",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Location d\u2019espaces et d\u2019\xE9quipements professionnels",
    heroTitleAr: "\u0643\u0631\u0627\u0621 \u0627\u0644\u0642\u0627\u0639\u0627\u062A \u0648\u0627\u0644\u062A\u062C\u0647\u064A\u0632\u0627\u062A \u0627\u0644\u0645\u0647\u0646\u064A\u0629",
    heroSubtitleFr: "Consultez nos tarifs journaliers et demandez une r\xE9servation dat\xE9e.",
    heroSubtitleAr: "\u0627\u0637\u0644\u0639\u0648\u0627 \u0639\u0644\u0649 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0648\u0627\u0637\u0644\u0628\u0648\u0627 \u0627\u0644\u062D\u062C\u0632 \u0644\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u0637\u0644\u0648\u0628.",
    aboutFr: "Salles \xE9quip\xE9es, espaces \xE9v\xE9nementiels et mat\xE9riel entretenu pr\xEAts \xE0 r\xE9server.",
    aboutAr: "\u0642\u0627\u0639\u0627\u062A \u0645\u062C\u0647\u0632\u0629 \u0648\u0645\u0639\u062F\u0627\u062A \u062C\u0627\u0647\u0632\u0629 \u0644\u0644\u062D\u062C\u0632 \u062D\u0633\u0628 \u0627\u0644\u0645\u062F\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629.",
    ctaLabelFr: "V\xE9rifier la disponibilit\xE9",
    ctaLabelAr: "\u0637\u0644\u0628 \u062D\u062C\u0632 \u0648\u062A\u0648\u0627\u0641\u0631",
    sections: ["hero", "assets", "showcase", "hours", "date_request"]
  },
  education_cohort: {
    category: "education_cohort",
    templateKey: "academy_cohort_admissions",
    layoutVariant: "academy_syllabus",
    heroStyle: "split_feature",
    fontPairing: "geometric_sans",
    surfaceTone: "crisp_white",
    kickerFr: "Acad\xE9mie \xB7 Formations & Cohortes",
    kickerAr: "\u0623\u0643\u0627\u062F\u064A\u0645\u064A\u0629 \xB7 \u062F\u0648\u0631\u0627\u062A \u0648\u0623\u0641\u0648\u0627\u062C \u062A\u0643\u0648\u064A\u0646\u064A\u0629",
    catalogHeadingFr: "Programmes & Cursus ouverts",
    catalogHeadingAr: "\u0627\u0644\u0628\u0631\u0627\u0645\u062C \u0648\u0627\u0644\u062F\u0648\u0631\u0627\u062A \u0627\u0644\u0645\u0641\u062A\u0648\u062D\u0629",
    highlightsHeadingFr: "Parcours d\u2019admission",
    highlightsHeadingAr: "\u0645\u0631\u0627\u062D\u0644 \u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0648\u0627\u0644\u062F\u0631\u0627\u0633\u0629",
    highlights: [
      { titleFr: "Groupes \xE0 effectif ma\xEEtris\xE9", titleAr: "\u0623\u0641\u0648\u0627\u062C \u0628\u0639\u062F\u062F \u0645\u062D\u062F\u0648\u062F", metaFr: "Suivi pratique par formateur", metaAr: "\u0645\u0631\u0627\u0641\u0642\u0629 \u062A\u0637\u0628\u064A\u0642\u064A\u0629 \u0645\u0639 \u0627\u0644\u0645\u0624\u0637\u0631\u064A\u0646" },
      { titleFr: "Sessions pr\xE9sentiel ou hybride", titleAr: "\u062A\u0643\u0648\u064A\u0646 \u062D\u0636\u0648\u0631\u064A \u0623\u0648 \u0639\u0646 \u0628\u0639\u062F", metaFr: "Calendrier adapt\xE9 par cohorte", metaAr: "\u0645\u0648\u0627\u0639\u064A\u062F \u0645\u0631\u0646\u0629 \u062D\u0633\u0628 \u0627\u0644\u0641\u0648\u062C" },
      { titleFr: "Attestation de parcours", titleAr: "\u0634\u0647\u0627\u062F\u0629 \u0645\u062A\u0627\u0628\u0639\u0629 \u0648\u062A\u0643\u0648\u064A\u0646", metaFr: "Remise en fin de cohorte", metaAr: "\u062A\u0633\u0644\u0645 \u0641\u064A \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u062F\u0648\u0631\u0629" }
    ],
    accentHex: "#1D4ED8",
    submissionKind: "membership_lead",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Formations certifiantes & inscriptions par cohorte",
    heroTitleAr: "\u062F\u0648\u0631\u0627\u062A \u062A\u0643\u0648\u064A\u0646\u064A\u0629 \u0648\u062A\u0633\u062C\u064A\u0644\u0627\u062A \u062D\u0633\u0628 \u0627\u0644\u0623\u0641\u0648\u0627\u062C",
    heroSubtitleFr: "Programmes d\xE9taill\xE9s, prochains d\xE9marrages et pr\xE9-inscription en ligne.",
    heroSubtitleAr: "\u0628\u0631\u0627\u0645\u062C \u0645\u0641\u0635\u0644\u0629\u060C \u0645\u0648\u0627\u0639\u064A\u062F \u0627\u0644\u0627\u0646\u0637\u0644\u0627\u0642 \u0648\u0627\u0644\u062A\u0633\u062C\u064A\u0644 \u0627\u0644\u0623\u0648\u0644\u064A \u0639\u0628\u0631 \u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A.",
    aboutFr: "Encadrement p\xE9dagogique structur\xE9 et suivi personnalis\xE9 pour chaque apprenant.",
    aboutAr: "\u062A\u0623\u0637\u064A\u0631 \u0628\u064A\u062F\u0627\u063A\u0648\u062C\u064A \u0645\u0646\u0638\u0645 \u0648\u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0633\u062A\u0645\u0631\u0629 \u0644\u0643\u0644 \u0645\u062A\u0631\u0628\u0635.",
    ctaLabelFr: "Se pr\xE9-inscrire",
    ctaLabelAr: "\u062A\u0633\u062C\u064A\u0644 \u0623\u0648\u0644\u064A",
    sections: ["hero", "programs", "hours", "admission_form"]
  },
  freelance_solo: {
    category: "freelance_solo",
    templateKey: "independent_pro_showcase",
    layoutVariant: "freelance_packages",
    heroStyle: "editorial_center",
    fontPairing: "geometric_sans",
    surfaceTone: "crisp_white",
    kickerFr: "Consultant \xB7 Prestations directes",
    kickerAr: "\u0645\u0633\u062A\u0634\u0627\u0631 \u0645\u0633\u062A\u0642\u0644 \xB7 \u062E\u062F\u0645\u0627\u062A \u0645\u062E\u0635\u0635\u0629",
    catalogHeadingFr: "Services & Forfaits",
    catalogHeadingAr: "\u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0648\u0627\u0644\u0628\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u062A\u0627\u062D\u0629",
    highlightsHeadingFr: "Engagements de mission",
    highlightsHeadingAr: "\u0627\u0644\u062A\u0632\u0627\u0645\u0627\u062A \u0627\u0644\u0639\u0645\u0644",
    highlights: [
      { titleFr: "Interlocuteur unique", titleAr: "\u062A\u0648\u0627\u0635\u0644 \u0645\u0628\u0627\u0634\u0631 \u062F\u0648\u0646 \u0648\u0633\u0637\u0627\u0621", metaFr: "R\xE9ponse claire sous 24h ouvr\xE9es", metaAr: "\u0631\u062F \u0648\u0627\u0636\u062D \u062E\u0644\u0627\u0644 24 \u0633\u0627\u0639\u0629" },
      { titleFr: "P\xE9rim\xE8tre & devis d\xE9taill\xE9", titleAr: "\u0639\u0631\u0636 \u0633\u0639\u0631 \u0645\u062D\u062F\u062F \u0627\u0644\u0645\u0631\u0627\u062D\u0644", metaFr: "D\xE9lais convenus avant d\xE9marrage", metaAr: "\u0627\u062A\u0641\u0627\u0642 \u0645\u0633\u0628\u0642 \u0639\u0644\u0649 \u0627\u0644\u0622\u062C\u0627\u0644" },
      { titleFr: "Accompagnement \xE0 distance ou sur site", titleAr: "\u0639\u0645\u0644 \u0639\u0646 \u0628\u0639\u062F \u0623\u0648 \u0645\u064A\u062F\u0627\u0646\u064A\u0627\u064B", metaFr: "Intervention partout en Alg\xE9rie", metaAr: "\u062E\u062F\u0645\u0627\u062A \u0639\u0628\u0631 \u0643\u0627\u0645\u0644 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A" }
    ],
    accentHex: "#7C3AED",
    submissionKind: "quote",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Expertise ind\xE9pendante & prestations sur devis",
    heroTitleAr: "\u062E\u062F\u0645\u0627\u062A \u0645\u0647\u0646\u064A\u0629 \u0645\u0633\u062A\u0642\u0644\u0629 \u0648\u0639\u0631\u0648\u0636 \u0623\u0633\u0639\u0627\u0631 \u0645\u062E\u0635\u0635\u0629",
    heroSubtitleFr: "Prestations claires, exemples de r\xE9alisations et prise de contact directe.",
    heroSubtitleAr: "\u062E\u062F\u0645\u0627\u062A \u0648\u0627\u0636\u062D\u0629\u060C \u0646\u0645\u0627\u0630\u062C \u0623\u0639\u0645\u0627\u0644 \u0648\u062A\u0648\u0627\u0635\u0644 \u0645\u0628\u0627\u0634\u0631 \u0644\u0637\u0644\u0628 \u0639\u0631\u0636 \u0633\u0639\u0631.",
    aboutFr: "Accompagnement r\xE9actif pour entreprises et particuliers partout en Alg\xE9rie.",
    aboutAr: "\u0645\u0631\u0627\u0641\u0642\u0629 \u0633\u0631\u064A\u0639\u0629 \u0648\u0627\u062D\u062A\u0631\u0627\u0641\u064A\u0629 \u0644\u0644\u0645\u0624\u0633\u0633\u0627\u062A \u0648\u0627\u0644\u0623\u0641\u0631\u0627\u062F \u0639\u0628\u0631 \u0643\u0627\u0645\u0644 \u0627\u0644\u062A\u0631\u0627\u0628 \u0627\u0644\u0648\u0637\u0646\u064A.",
    ctaLabelFr: "Demander un devis",
    ctaLabelAr: "\u0637\u0644\u0628 \u0639\u0631\u0636 \u0633\u0639\u0631",
    sections: ["hero", "services", "showcase", "quote_form"]
  },
  trading_commercial: {
    category: "trading_commercial",
    templateKey: "b2b_wholesale_proforma",
    layoutVariant: "wholesale_matrix",
    heroStyle: "compact_storefront",
    fontPairing: "industrial_mono",
    surfaceTone: "slate_technical",
    kickerFr: "Distribution B2B \xB7 Gros & Proforma",
    kickerAr: "\u062A\u0648\u0632\u064A\u0639 \u0627\u0644\u062C\u0645\u0644\u0629 \xB7 \u0641\u0648\u0627\u062A\u064A\u0631 \u0623\u0648\u0644\u064A\u0629",
    catalogHeadingFr: "R\xE9f\xE9rences & Tarifs Gros",
    catalogHeadingAr: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u0648\u0627\u062F \u0648\u0627\u0644\u062A\u0645\u0648\u064A\u0646 \u0628\u0627\u0644\u062C\u0645\u0644\u0629",
    highlightsHeadingFr: "Conditions commerciales B2B",
    highlightsHeadingAr: "\u0634\u0631\u0648\u0637 \u0627\u0644\u062A\u0645\u0648\u064A\u0646 \u0648\u0627\u0644\u062A\u0633\u0644\u064A\u0645",
    highlights: [
      { titleFr: "Facture proforma rapide", titleAr: "\u0625\u0635\u062F\u0627\u0631 \u0641\u0627\u062A\u0648\u0631\u0629 \u0623\u0648\u0644\u064A\u0629 \u0633\u0631\u064A\u0639\u0629", metaFr: "Chiffrage selon quantit\xE9s demand\xE9es", metaAr: "\u062A\u0633\u0639\u064A\u0631 \u062D\u0633\u0628 \u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629" },
      { titleFr: "Stock entrep\xF4t actualis\xE9", titleAr: "\u0645\u062E\u0632\u0648\u0646 \u0645\u0633\u062A\u0648\u062F\u0639 \u0645\u062D\u062F\u062B", metaFr: "Disponibilit\xE9 lot v\xE9rifi\xE9e en direct", metaAr: "\u062A\u062D\u0642\u0642 \u0641\u0648\u0631\u064A \u0645\u0646 \u062A\u0648\u0641\u0631 \u0627\u0644\u0643\u0645\u064A\u0627\u062A" },
      { titleFr: "Exp\xE9dition transporteurs", titleAr: "\u0634\u062D\u0646 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A", metaFr: "Enl\xE8vement d\xE9p\xF4t ou livraison pro", metaAr: "\u0627\u0633\u062A\u0644\u0627\u0645 \u0645\u0646 \u0627\u0644\u0645\u0633\u062A\u0648\u062F\u0639 \u0623\u0648 \u062A\u0648\u0635\u064A\u0644" }
    ],
    accentHex: "#B45309",
    submissionKind: "quote",
    isRegulatedLight: false,
    supportsDirectOrder: true,
    supportsVariantSwitch: true,
    defaultVariant: "visible_prices",
    heroTitleFr: "Distribution B2B, catalogue gros & proforma",
    heroTitleAr: "\u062A\u0648\u0632\u064A\u0639 \u0627\u0644\u062C\u0645\u0644\u0629 \u0648\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0641\u0648\u0627\u062A\u064A\u0631 \u0627\u0644\u0623\u0648\u0644\u064A\u0629",
    heroSubtitleFr: "Demandes de proforma et commandes professionnelles avec livraison par wilaya.",
    heroSubtitleAr: "\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0641\u0627\u062A\u0648\u0631\u0629 \u0627\u0644\u0623\u0648\u0644\u064A\u0629 \u0648\u0627\u0644\u062A\u0645\u0648\u064A\u0646 \u0627\u0644\u062A\u062C\u0627\u0631\u064A \u0645\u0639 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A.",
    aboutFr: "Tarifs professionnels actualis\xE9s ou sur demande selon vos quantit\xE9s.",
    aboutAr: "\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u062C\u0645\u0644\u0629 \u0645\u062D\u062F\u062B\u0629 \u0623\u0648 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628 \u062D\u0633\u0628 \u0627\u0644\u0643\u0645\u064A\u0629.",
    ctaLabelFr: "Demander une proforma",
    ctaLabelAr: "\u0637\u0644\u0628 \u0641\u0627\u062A\u0648\u0631\u0629 \u0623\u0648\u0644\u064A\u0629",
    sections: ["hero", "b2b_catalog", "proforma_form", "hours"]
  },
  medical_clinic: {
    category: "medical_clinic",
    templateKey: "clinic_light_directory",
    layoutVariant: "clinic_directory",
    heroStyle: "calm_directory",
    fontPairing: "geometric_sans",
    surfaceTone: "calm_mineral",
    kickerFr: "Cabinet m\xE9dical \xB7 Accueil & Rendez-vous",
    kickerAr: "\u0639\u064A\u0627\u062F\u0629 \u0637\u0628\u064A\u0629 \xB7 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0648\u062D\u062C\u0632 \u0627\u0644\u0645\u0648\u0627\u0639\u064A\u062F",
    catalogHeadingFr: "Sp\xE9cialit\xE9s & Consultations",
    catalogHeadingAr: "\u0627\u0644\u062A\u062E\u0635\u0635\u0627\u062A \u0648\u0627\u0644\u0627\u0633\u062A\u0634\u0627\u0631\u0627\u062A",
    highlightsHeadingFr: "Informations pratiques patients",
    highlightsHeadingAr: "\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u0645\u0631\u0636\u0649",
    highlights: [
      { titleFr: "Prise de rendez-vous sobre", titleAr: "\u0637\u0644\u0628 \u0645\u0648\u0639\u062F \u0645\u0628\u0633\u0637 \u0648\u0622\u0645\u0646", metaFr: "Nom, t\xE9l\xE9phone et cr\xE9neau souhait\xE9 uniquement", metaAr: "\u0627\u0644\u0627\u0633\u0645\u060C \u0627\u0644\u0647\u0627\u062A\u0641 \u0648\u0627\u0644\u062A\u0648\u0642\u064A\u062A \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u0641\u0642\u0637" },
      { titleFr: "Confidentialit\xE9 respect\xE9e", titleAr: "\u0627\u062D\u062A\u0631\u0627\u0645 \u062E\u0635\u0648\u0635\u064A\u0629 \u0627\u0644\u0645\u0631\u064A\u0636", metaFr: "Aucune donn\xE9e m\xE9dicale collect\xE9e en ligne", metaAr: "\u0644\u0627 \u062A\u064F\u0637\u0644\u0628 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0637\u0628\u064A\u0629 \u0639\u0628\u0631 \u0627\u0644\u0625\u0646\u062A\u0631\u0646\u062A" },
      { titleFr: "Confirmation par le secr\xE9tariat", titleAr: "\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u0645\u0648\u0639\u062F \u0645\u0646 \u0627\u0644\u0623\u0645\u0627\u0646\u0629 \u0627\u0644\u0637\u0628\u064A\u0629", metaFr: "Horaires mis \xE0 jour par le cabinet", metaAr: "\u062A\u0623\u0643\u064A\u062F \u0627\u0644\u062A\u0648\u0642\u064A\u062A \u0648\u0641\u0642 \u0628\u0631\u0646\u0627\u0645\u062C \u0627\u0644\u0639\u064A\u0627\u062F\u0629" }
    ],
    accentHex: "#0D9488",
    submissionKind: "booking",
    isRegulatedLight: true,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Informations du cabinet & demande de rendez-vous",
    heroTitleAr: "\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0639\u064A\u0627\u062F\u0629 \u0648\u0637\u0644\u0628 \u0645\u0648\u0639\u062F",
    heroSubtitleFr: "Praticiens, horaires d\u2019ouverture et cr\xE9neau souhait\xE9 uniquement.",
    heroSubtitleAr: "\u0627\u0644\u0623\u0637\u0628\u0627\u0621\u060C \u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0639\u0645\u0644 \u0648\u0637\u0644\u0628 \u0627\u0644\u0645\u0648\u0639\u062F \u0641\u0642\u0637.",
    aboutFr: "Pour toute demande de consultation, renseignez uniquement vos coordonn\xE9es et l\u2019horaire souhait\xE9.",
    aboutAr: "\u0644\u062D\u062C\u0632 \u0645\u0648\u0639\u062F\u060C \u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0648\u0627\u0644\u062A\u0648\u0642\u064A\u062A \u0627\u0644\u0645\u0631\u063A\u0648\u0628 \u0641\u0642\u0637 \u062F\u0648\u0646 \u062A\u0641\u0627\u0635\u064A\u0644 \u0637\u0628\u064A\u0629.",
    ctaLabelFr: "Demander un rendez-vous",
    ctaLabelAr: "\u0637\u0644\u0628 \u0645\u0648\u0639\u062F",
    sections: ["hero", "practitioners", "hours", "light_appointment_form"]
  },
  auto_garage: {
    category: "auto_garage",
    templateKey: "workshop_forfait_booking",
    layoutVariant: "garage_workshop",
    heroStyle: "split_feature",
    fontPairing: "condensed_sans",
    surfaceTone: "slate_technical",
    kickerFr: "Atelier auto \xB7 Entretien & Diagnostic",
    kickerAr: "\u0648\u0631\u0634\u0629 \u0633\u064A\u0627\u0631\u0627\u062A \xB7 \u0635\u064A\u0627\u0646\u0629 \u0648\u062A\u0634\u062E\u064A\u0635",
    catalogHeadingFr: "Forfaits & Interventions",
    catalogHeadingAr: "\u0628\u0627\u0642\u0627\u062A \u0627\u0644\u0635\u064A\u0627\u0646\u0629 \u0648\u0627\u0644\u062E\u062F\u0645\u0627\u062A",
    highlightsHeadingFr: "Prise en charge v\xE9hicule",
    highlightsHeadingAr: "\u0627\u0633\u062A\u0642\u0628\u0627\u0644 \u0627\u0644\u0645\u0631\u0643\u0628\u0627\u062A \u0641\u064A \u0627\u0644\u0648\u0631\u0634\u0629",
    highlights: [
      { titleFr: "Diagnostic \xE9lectronique", titleAr: "\u062A\u0634\u062E\u064A\u0635 \u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0634\u0627\u0645\u0644", metaFr: "Lecture d\xE9fauts et contr\xF4le points cl\xE9s", metaAr: "\u0641\u062D\u0635 \u0627\u0644\u0623\u0639\u0637\u0627\u0644 \u0648\u0627\u0644\u0646\u0642\u0627\u0637 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629" },
      { titleFr: "Forfaits annonc\xE9s", titleAr: "\u062A\u0633\u0639\u064A\u0631\u0627\u062A \u0635\u064A\u0627\u0646\u0629 \u0648\u0627\u0636\u062D\u0629", metaFr: "Accord pr\xE9alable avant travaux suppl\xE9mentaires", metaAr: "\u0645\u0648\u0627\u0641\u0642\u0629 \u0645\u0633\u0628\u0642\u0629 \u0642\u0628\u0644 \u0623\u064A \u0623\u0634\u063A\u0627\u0644 \u0625\u0636\u0627\u0641\u064A\u0629" },
      { titleFr: "Cr\xE9neau atelier d\xE9di\xE9", titleAr: "\u0645\u0648\u0639\u062F \u0645\u062D\u062C\u0648\u0632 \u0641\u064A \u0627\u0644\u0648\u0631\u0634\u0629", metaFr: "Pr\xE9cisez mod\xE8le et ann\xE9e dans la demande", metaAr: "\u0627\u0630\u0643\u0631 \u0637\u0631\u0627\u0632 \u0627\u0644\u0645\u0631\u0643\u0628\u0629 \u0641\u064A \u0627\u0644\u0637\u0644\u0628" }
    ],
    accentHex: "#EA580C",
    submissionKind: "booking",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Entretien, diagnostic & r\xE9paration automobile",
    heroTitleAr: "\u0635\u064A\u0627\u0646\u0629 \u0648\u062A\u0634\u062E\u064A\u0635 \u0648\u0625\u0635\u0644\u0627\u062D \u0627\u0644\u0633\u064A\u0627\u0631\u0627\u062A",
    heroSubtitleFr: "Forfaits transparents et demande de cr\xE9neau atelier avec plaque/mod\xE8le.",
    heroSubtitleAr: "\u062E\u062F\u0645\u0627\u062A \u0648\u0627\u0636\u062D\u0629 \u0648\u062D\u062C\u0632 \u0645\u0648\u0639\u062F \u0641\u064A \u0627\u0644\u0648\u0631\u0634\u0629 \u062D\u0633\u0628 \u0637\u0631\u0627\u0632 \u0627\u0644\u0645\u0631\u0643\u0628\u0629.",
    aboutFr: "Atelier \xE9quip\xE9 pour l\u2019entretien courant, le diagnostic \xE9lectronique et la m\xE9canique.",
    aboutAr: "\u0648\u0631\u0634\u0629 \u0645\u062C\u0647\u0632\u0629 \u0644\u0644\u0635\u064A\u0627\u0646\u0629 \u0627\u0644\u062F\u0648\u0631\u064A\u0629 \u0648\u0627\u0644\u062A\u0634\u062E\u064A\u0635 \u0648\u0627\u0644\u0645\u064A\u0643\u0627\u0646\u064A\u0643.",
    ctaLabelFr: "R\xE9server en atelier",
    ctaLabelAr: "\u062D\u062C\u0632 \u0645\u0648\u0639\u062F \u0628\u0627\u0644\u0648\u0631\u0634\u0629",
    sections: ["hero", "forfaits", "showcase", "hours", "garage_form"]
  },
  real_estate: {
    category: "real_estate",
    templateKey: "property_listings_agency",
    layoutVariant: "real_estate_listings",
    heroStyle: "split_feature",
    fontPairing: "editorial_serif",
    surfaceTone: "warm_paper",
    kickerFr: "Immobilier \xB7 Vente, Location & Visites",
    kickerAr: "\u0639\u0642\u0627\u0631\u0627\u062A \xB7 \u0628\u064A\u0639\u060C \u0643\u0631\u0627\u0621 \u0648\u0645\u0639\u0627\u064A\u0646\u0629",
    catalogHeadingFr: "Biens & Mandats s\xE9lectionn\xE9s",
    catalogHeadingAr: "\u0627\u0644\u0639\u0642\u0627\u0631\u0627\u062A \u0648\u0627\u0644\u0639\u0631\u0648\u0636 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629",
    highlightsHeadingFr: "Accompagnement agence",
    highlightsHeadingAr: "\u0645\u0631\u0627\u0641\u0642\u0629 \u0627\u0644\u0648\u0643\u0627\u0644\u0629 \u0627\u0644\u0639\u0642\u0627\u0631\u064A\u0629",
    highlights: [
      { titleFr: "Annonces v\xE9rifi\xE9es", titleAr: "\u0639\u0631\u0648\u0636 \u0645\u0648\u062B\u0642\u0629 \u0648\u0645\u062D\u062F\u062B\u0629", metaFr: "Dossier et disponibilit\xE9 contr\xF4l\xE9s", metaAr: "\u0645\u0631\u0627\u062C\u0639\u0629 \u0627\u0644\u0648\u062B\u0627\u0626\u0642 \u0648\u0627\u0644\u062A\u0648\u0641\u0631" },
      { titleFr: "Visite accompagn\xE9e", titleAr: "\u0645\u0639\u0627\u064A\u0646\u0629 \u0645\u064A\u062F\u0627\u0646\u064A\u0629 \u0645\u0628\u0631\u0645\u062C\u0629", metaFr: "Planification selon vos disponibilit\xE9s", metaAr: "\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0648\u0639\u062F \u062D\u0633\u0628 \u0648\u0642\u062A\u0643\u0645" },
      { titleFr: "Suivi transaction & bail", titleAr: "\u0645\u062A\u0627\u0628\u0639\u0629 \u0625\u062F\u0627\u0631\u064A\u0629 \u0648\u0642\u0627\u0646\u0648\u0646\u064A\u0629", metaFr: "Accompagnement jusqu\u2019\xE0 la signature", metaAr: "\u0645\u0631\u0627\u0641\u0642\u0629 \u0625\u0644\u0649 \u063A\u0627\u064A\u0629 \u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0639\u0642\u062F" }
    ],
    accentHex: "#0369A1",
    submissionKind: "booking",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Biens disponibles \xE0 la vente et \xE0 la location",
    heroTitleAr: "\u0639\u0642\u0627\u0631\u0627\u062A \u0645\u062A\u0627\u062D\u0629 \u0644\u0644\u0628\u064A\u0639 \u0648\u0627\u0644\u0643\u0631\u0627\u0621",
    heroSubtitleFr: "Annonces v\xE9rifi\xE9es et demande de visite accompagn\xE9e.",
    heroSubtitleAr: "\u0639\u0631\u0648\u0636 \u0639\u0642\u0627\u0631\u064A\u0629 \u0645\u0648\u062B\u0642\u0629 \u0648\u0637\u0644\u0628 \u0645\u0639\u0627\u064A\u0646\u0629 \u0645\u064A\u062F\u0627\u0646\u064A\u0629.",
    aboutFr: "Votre agence immobili\xE8re pour vos projets d\u2019achat, vente et gestion locative.",
    aboutAr: "\u0648\u0643\u0627\u0644\u062A\u0643\u0645 \u0627\u0644\u0639\u0642\u0627\u0631\u064A\u0629 \u0644\u0645\u0631\u0627\u0641\u0642\u0629 \u0645\u0634\u0627\u0631\u064A\u0639 \u0627\u0644\u0634\u0631\u0627\u0621 \u0648\u0627\u0644\u0628\u064A\u0639 \u0648\u0627\u0644\u062A\u0633\u064A\u064A\u0631 \u0627\u0644\u0625\u064A\u062C\u0627\u0631\u064A.",
    ctaLabelFr: "Planifier une visite",
    ctaLabelAr: "\u0637\u0644\u0628 \u0645\u0639\u0627\u064A\u0646\u0629 \u0639\u0642\u0627\u0631",
    sections: ["hero", "properties", "showcase", "visit_form"]
  },
  manufacturing_production: {
    category: "manufacturing_production",
    templateKey: "factory_custom_production",
    layoutVariant: "industrial_specs",
    heroStyle: "compact_storefront",
    fontPairing: "industrial_mono",
    surfaceTone: "slate_technical",
    kickerFr: "Industrie \xB7 Fabrication & S\xE9ries",
    kickerAr: "\u062A\u0635\u0646\u064A\u0639 \xB7 \u062E\u0637\u0648\u0637 \u0625\u0646\u062A\u0627\u062C \u0648\u0637\u0644\u0628\u0627\u062A \u062E\u0627\u0635\u0629",
    catalogHeadingFr: "Gammes & Fiches techniques",
    catalogHeadingAr: "\u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0648\u0627\u0644\u0645\u0648\u0627\u0635\u0641\u0627\u062A \u0627\u0644\u062A\u0642\u0646\u064A\u0629",
    highlightsHeadingFr: "Capacit\xE9s & Contr\xF4le qualit\xE9",
    highlightsHeadingAr: "\u0642\u062F\u0631\u0627\u062A \u0627\u0644\u062A\u0635\u0646\u064A\u0639 \u0648\u0636\u0628\u0637 \u0627\u0644\u062C\u0648\u062F\u0629",
    highlights: [
      { titleFr: "S\xE9ries sur cahier des charges", titleAr: "\u0625\u0646\u062A\u0627\u062C \u062D\u0633\u0628 \u0627\u0644\u0645\u0648\u0627\u0635\u0641\u0627\u062A", metaFr: "Adaptation dimensions & conditionnement", metaAr: "\u062A\u0643\u064A\u064A\u0641 \u0627\u0644\u0623\u0628\u0639\u0627\u062F \u0648\u0627\u0644\u062A\u063A\u0644\u064A\u0641" },
      { titleFr: "Contr\xF4le qualit\xE9 atelier", titleAr: "\u0641\u062D\u0635 \u0627\u0644\u062C\u0648\u062F\u0629 \u0641\u064A \u0643\u0644 \u0645\u0631\u062D\u0644\u0629", metaFr: "Tra\xE7abilit\xE9 des lots fabriqu\xE9s", metaAr: "\u062A\u062A\u0628\u0639 \u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0625\u0646\u062A\u0627\u062C" },
      { titleFr: "D\xE9lais industriels planifi\xE9s", titleAr: "\u0622\u062C\u0627\u0644 \u062A\u0633\u0644\u064A\u0645 \u0645\u0636\u0628\u0648\u0637\u0629", metaFr: "Devis usine selon volume", metaAr: "\u062A\u0633\u0639\u064A\u0631 \u0645\u0635\u0646\u0639 \u062D\u0633\u0628 \u0627\u0644\u0643\u0645\u064A\u0629" }
    ],
    accentHex: "#334155",
    submissionKind: "quote",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Capacit\xE9s de production & fabrication sur mesure",
    heroTitleAr: "\u0642\u062F\u0631\u0627\u062A \u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0648\u0627\u0644\u062A\u0635\u0646\u064A\u0639 \u062D\u0633\u0628 \u0627\u0644\u0645\u0648\u0627\u0635\u0641\u0627\u062A",
    heroSubtitleFr: "Fiches produits, d\xE9lais indicatifs et demande de devis industriel.",
    heroSubtitleAr: "\u0628\u0637\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A\u060C \u0627\u0644\u0622\u062C\u0627\u0644 \u0627\u0644\u062A\u0642\u0631\u064A\u0628\u064A\u0629 \u0648\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u062A\u0633\u0639\u064A\u0631.",
    aboutFr: "Production structur\xE9e avec contr\xF4le qualit\xE9 \xE0 chaque \xE9tape.",
    aboutAr: "\u062A\u0635\u0646\u064A\u0639 \u0645\u0646\u0638\u0645 \u0645\u0639 \u0645\u0631\u0627\u0642\u0628\u0629 \u0627\u0644\u062C\u0648\u062F\u0629 \u0641\u064A \u0643\u0644 \u0645\u0631\u062D\u0644\u0629.",
    ctaLabelFr: "Demander un devis usine",
    ctaLabelAr: "\u0637\u0644\u0628 \u062A\u0633\u0639\u064A\u0631 \u062A\u0635\u0646\u064A\u0639",
    sections: ["hero", "products", "showcase", "rfq_form"]
  },
  legal_accounting: {
    category: "legal_accounting",
    templateKey: "practice_light_counsel",
    layoutVariant: "legal_counsel",
    heroStyle: "calm_directory",
    fontPairing: "editorial_serif",
    surfaceTone: "calm_mineral",
    kickerFr: "Cabinet \xB7 Conseil & Expertise",
    kickerAr: "\u0645\u0643\u062A\u0628 \xB7 \u0627\u0633\u062A\u0634\u0627\u0631\u0629 \u0648\u062E\u0628\u0631\u0629 \u0645\u0647\u0646\u064A\u0629",
    catalogHeadingFr: "Domaines d\u2019intervention",
    catalogHeadingAr: "\u0645\u062C\u0627\u0644\u0627\u062A \u0627\u0644\u0627\u062E\u062A\u0635\u0627\u0635 \u0648\u0627\u0644\u0645\u0631\u0627\u0641\u0642\u0629",
    highlightsHeadingFr: "Cadre de premier contact",
    highlightsHeadingAr: "\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0627\u0644\u0623\u0648\u0644\u064A",
    highlights: [
      { titleFr: "Premier entretien confidentiel", titleAr: "\u0645\u0648\u0639\u062F \u0623\u0648\u0644\u064A \u0628\u0633\u0631\u064A\u0629 \u062A\u0627\u0645\u0629", metaFr: "Prise de contact sans d\xE9p\xF4t de pi\xE8ces", metaAr: "\u062D\u062C\u0632 \u0645\u0648\u0639\u062F \u062F\u0648\u0646 \u0625\u0631\u0633\u0627\u0644 \u0645\u0644\u0641\u0627\u062A" },
      { titleFr: "Rappel sous d\xE9lai ouvr\xE9", titleAr: "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0641\u064A \u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0639\u0645\u0644", metaFr: "Coordination directe avec le secr\xE9tariat", metaAr: "\u062A\u0646\u0633\u064A\u0642 \u0645\u0628\u0627\u0634\u0631 \u0645\u0639 \u0623\u0645\u0627\u0646\u0629 \u0627\u0644\u0645\u0643\u062A\u0628" },
      { titleFr: "Honoraires communiqu\xE9s en entretien", titleAr: "\u062A\u0648\u0636\u064A\u062D \u0627\u0644\u0623\u062A\u0639\u0627\u0628 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0634\u0627\u0631\u0629", metaFr: "Selon nature et complexit\xE9 du dossier", metaAr: "\u062D\u0633\u0628 \u0637\u0628\u064A\u0639\u0629 \u0627\u0644\u0645\u0644\u0641 \u0648\u0645\u062C\u0627\u0644 \u0627\u0644\u062A\u062F\u062E\u0644" }
    ],
    accentHex: "#1E293B",
    submissionKind: "callback",
    isRegulatedLight: true,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Domaines d\u2019intervention & demande de premier entretien",
    heroTitleAr: "\u0645\u062C\u0627\u0644\u0627\u062A \u0627\u0644\u0627\u062E\u062A\u0635\u0627\u0635 \u0648\u0637\u0644\u0628 \u0645\u0648\u0639\u062F \u0623\u0648\u0644\u064A",
    heroSubtitleFr: "Pr\xE9sentation sobre du cabinet, \xE9quipe et coordonn\xE9es de contact.",
    heroSubtitleAr: "\u062A\u0642\u062F\u064A\u0645 \u0627\u0644\u0645\u0643\u062A\u0628\u060C \u0645\u062C\u0627\u0644\u0627\u062A \u0627\u0644\u0639\u0645\u0644 \u0648\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u062A\u0648\u0627\u0635\u0644.",
    aboutFr: "Veuillez laisser uniquement votre nom et t\xE9l\xE9phone pour convenir d\u2019un entretien, sans informations confidentielles.",
    aboutAr: "\u064A\u0631\u062C\u0649 \u062A\u0631\u0643 \u0627\u0644\u0627\u0633\u0645 \u0648\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 \u0644\u062A\u062D\u062F\u064A\u062F \u0645\u0648\u0639\u062F \u0623\u0648\u0644\u064A \u062F\u0648\u0646 \u0625\u0631\u0633\u0627\u0644 \u0645\u0639\u0637\u064A\u0627\u062A \u0633\u0631\u064A\u0629.",
    ctaLabelFr: "Demander un rappel cabinet",
    ctaLabelAr: "\u0637\u0644\u0628 \u0627\u062A\u0635\u0627\u0644 \u0644\u062A\u062D\u062F\u064A\u062F \u0645\u0648\u0639\u062F",
    sections: ["hero", "practice_areas", "hours", "light_callback_form"]
  },
  logistics_delivery: {
    category: "logistics_delivery",
    templateKey: "courier_wilaya_tracker",
    layoutVariant: "logistics_tracker",
    heroStyle: "compact_storefront",
    fontPairing: "industrial_mono",
    surfaceTone: "slate_technical",
    kickerFr: "Messagerie \xB7 Suivi & Enl\xE8vement",
    kickerAr: "\u062A\u0648\u0635\u064A\u0644 \u0648\u0634\u062D\u0646 \xB7 \u062A\u062A\u0628\u0639 \u0648\u0637\u0644\u0628\u0627\u062A \u0627\u0633\u062A\u0644\u0627\u0645",
    catalogHeadingFr: "Services & Lignes d\u2019exp\xE9dition",
    catalogHeadingAr: "\u062E\u062F\u0645\u0627\u062A \u0627\u0644\u0634\u062D\u0646 \u0648\u0627\u0644\u062E\u0637\u0648\u0637 \u0627\u0644\u0645\u062A\u0627\u062D\u0629",
    highlightsHeadingFr: "Suivi & Tarifs express",
    highlightsHeadingAr: "\u0627\u0644\u062A\u062A\u0628\u0639 \u0648\u062A\u0639\u0631\u064A\u0641\u0629 \u0627\u0644\u062A\u0648\u0635\u064A\u0644",
    highlights: [
      { titleFr: "Suivi colis en direct", titleAr: "\u062A\u062A\u0628\u0639 \u0641\u0648\u0631\u064A \u0644\u0644\u0637\u0631\u0648\u062F", metaFr: "V\xE9rifiez votre num\xE9ro en ligne", metaAr: "\u062A\u062D\u0642\u0642 \u0645\u0646 \u062D\u0627\u0644\u0629 \u0627\u0644\u0634\u062D\u0646\u0629 \u0628\u0631\u0642\u0645 \u0627\u0644\u062A\u062A\u0628\u0639" },
      { titleFr: "Couverture nationale", titleAr: "\u062A\u063A\u0637\u064A\u0629 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A", metaFr: "Stop-desk ou livraison domicile", metaAr: "\u062A\u0648\u0635\u064A\u0644 \u0644\u0644\u0645\u0646\u0632\u0644 \u0623\u0648 \u0627\u0644\u0645\u0643\u062A\u0628" },
      { titleFr: "Retour fonds COD suivi", titleAr: "\u062A\u062D\u0635\u064A\u0644 \u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645", metaFr: "Tra\xE7abilit\xE9 bordereau par bordereau", metaAr: "\u0645\u062A\u0627\u0628\u0639\u0629 \u062F\u0642\u064A\u0642\u0629 \u0644\u0644\u0645\u0628\u0627\u0644\u063A \u0627\u0644\u0645\u062D\u0635\u0644\u0629" }
    ],
    accentHex: "#0284C7",
    submissionKind: "inquiry",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "Suivi de colis, tarifs par wilaya & enl\xE8vement",
    heroTitleAr: "\u062A\u062A\u0628\u0639 \u0627\u0644\u0637\u0631\u0648\u062F\u060C \u062A\u0633\u0639\u064A\u0631\u0629 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A \u0648\u0637\u0644\u0628 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645",
    heroSubtitleFr: "V\xE9rifiez le statut de votre envoi et estimez le tarif vers toutes les wilayas.",
    heroSubtitleAr: "\u062A\u062D\u0642\u0642\u0648\u0627 \u0645\u0646 \u062D\u0627\u0644\u0629 \u0637\u0631\u062F\u0643\u0645 \u0648\u0627\u062D\u0633\u0628\u0648\u0627 \u062A\u0639\u0631\u064A\u0641\u0629 \u0627\u0644\u062A\u0648\u0635\u064A\u0644 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A.",
    aboutFr: "R\xE9seau de distribution rapide avec suivi \xE0 chaque \xE9tape et paiement \xE0 la livraison.",
    aboutAr: "\u0634\u0628\u0643\u0629 \u062A\u0648\u0632\u064A\u0639 \u0633\u0631\u064A\u0639\u0629 \u0645\u0639 \u062A\u062A\u0628\u0639 \u0643\u0644 \u0645\u0631\u062D\u0644\u0629 \u0648\u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645.",
    ctaLabelFr: "Demander un enl\xE8vement",
    ctaLabelAr: "\u0637\u0644\u0628 \u0627\u0633\u062A\u0644\u0627\u0645 \u0637\u0631\u062F",
    sections: ["hero", "parcel_tracker", "wilaya_calculator", "pickup_form"]
  },
  construction_contractor: {
    category: "construction_contractor",
    templateKey: "btp_projects_showcase",
    layoutVariant: "btp_showcase",
    heroStyle: "split_feature",
    fontPairing: "condensed_sans",
    surfaceTone: "warm_paper",
    kickerFr: "BTP \xB7 Chantiers & \xC9tudes techniques",
    kickerAr: "\u0627\u0644\u0628\u0646\u0627\u0621 \u0648\u0627\u0644\u0623\u0634\u063A\u0627\u0644 \xB7 \u0645\u0634\u0627\u0631\u064A\u0639 \u0648\u062F\u0631\u0627\u0633\u0627\u062A",
    catalogHeadingFr: "Corps d\u2019\xE9tat & Prestations",
    catalogHeadingAr: "\u0627\u0644\u062A\u062E\u0635\u0635\u0627\u062A \u0648\u0627\u0644\u0623\u0634\u063A\u0627\u0644",
    highlightsHeadingFr: "Engagement chantier",
    highlightsHeadingAr: "\u0636\u0645\u0627\u0646\u0627\u062A \u0627\u0644\u062A\u0646\u0641\u064A\u0630 \u0648\u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629",
    highlights: [
      { titleFr: "Visite technique pr\xE9alable", titleAr: "\u0645\u0639\u0627\u064A\u0646\u0629 \u062A\u0642\u0646\u064A\u0629 \u0642\u0628\u0644 \u0627\u0644\u0628\u062F\u0621", metaFr: "Relev\xE9 m\xE9tr\xE9 et \xE9tude sur site", metaAr: "\u062A\u0642\u064A\u064A\u0645 \u0645\u064A\u062F\u0627\u0646\u064A \u0648\u0645\u0642\u0627\u064A\u0633\u0629 \u0623\u0648\u0644\u064A\u0629" },
      { titleFr: "Planning d\u2019ex\xE9cution structur\xE9", titleAr: "\u062C\u062F\u0648\u0644 \u0632\u0645\u0646\u064A \u0645\u0646\u0638\u0645 \u0644\u0644\u0623\u0634\u063A\u0627\u0644", metaFr: "Suivi par corps de m\xE9tier", metaAr: "\u0645\u062A\u0627\u0628\u0639\u0629 \u062F\u0642\u064A\u0642\u0629 \u0644\u0645\u0631\u0627\u062D\u0644 \u0627\u0644\u0628\u0646\u0627\u0621" },
      { titleFr: "Devis quantitatif d\xE9taill\xE9", titleAr: "\u0643\u0634\u0641 \u0643\u0645\u064A \u0648\u062A\u0642\u062F\u064A\u0631\u064A \u0645\u0641\u0635\u0644", metaFr: "Fourniture & pose ou main-d\u2019\u0153uvre", metaAr: "\u0627\u0644\u062A\u0648\u0631\u064A\u062F \u0648\u0627\u0644\u062A\u0631\u0643\u064A\u0628 \u062D\u0633\u0628 \u0627\u0644\u0637\u0644\u0628" }
    ],
    accentHex: "#CA8A04",
    submissionKind: "quote",
    isRegulatedLight: false,
    supportsDirectOrder: false,
    supportsVariantSwitch: false,
    heroTitleFr: "R\xE9alisations BTP, travaux & \xE9tudes sur devis",
    heroTitleAr: "\u0625\u0646\u062C\u0627\u0632\u0627\u062A \u0627\u0644\u0628\u0646\u0627\u0621 \u0648\u0627\u0644\u0623\u0634\u063A\u0627\u0644 \u0648\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u062F\u0631\u0627\u0633\u0629",
    heroSubtitleFr: "Galerie de chantiers r\xE9alis\xE9s, sp\xE9cialit\xE9s techniques et contact devis.",
    heroSubtitleAr: "\u0645\u0639\u0631\u0636 \u0627\u0644\u0645\u0634\u0627\u0631\u064A\u0639 \u0627\u0644\u0645\u0646\u062C\u0632\u0629\u060C \u0627\u0644\u062A\u062E\u0635\u0635\u0627\u062A \u0627\u0644\u062A\u0642\u0646\u064A\u0629 \u0648\u0637\u0644\u0628 \u0639\u0631\u0648\u0636 \u0627\u0644\u0623\u0633\u0639\u0627\u0631.",
    aboutFr: "Entreprise qualifi\xE9e pour vos travaux de construction, am\xE9nagement et maintenance.",
    aboutAr: "\u0645\u0624\u0633\u0633\u0629 \u0645\u0624\u0647\u0644\u0629 \u0644\u0623\u0634\u063A\u0627\u0644 \u0627\u0644\u0628\u0646\u0627\u0621 \u0648\u0627\u0644\u062A\u0647\u064A\u0626\u0629 \u0648\u0627\u0644\u0635\u064A\u0627\u0646\u0629.",
    ctaLabelFr: "Demander un devis travaux",
    ctaLabelAr: "\u0637\u0644\u0628 \u062F\u0631\u0627\u0633\u0629 \u0648\u0645\u0642\u0627\u064A\u0633\u0629",
    sections: ["hero", "showcase", "capabilities", "quote_form"]
  },
  agriculture_farming: {
    category: "agriculture_farming",
    templateKey: "harvest_wholesale_catalog",
    layoutVariant: "harvest_market",
    heroStyle: "split_feature",
    fontPairing: "editorial_serif",
    surfaceTone: "warm_paper",
    kickerFr: "Exploitation \xB7 R\xE9coltes & Lots frais",
    kickerAr: "\u0645\u0632\u0631\u0639\u0629 \u0648\u0625\u0646\u062A\u0627\u062C \u0641\u0644\u0627\u062D\u064A \xB7 \u0645\u062D\u0627\u0635\u064A\u0644 \u0637\u0627\u0632\u062C\u0629",
    catalogHeadingFr: "R\xE9coltes & Lots disponibles",
    catalogHeadingAr: "\u0627\u0644\u0645\u062D\u0627\u0635\u064A\u0644 \u0648\u0627\u0644\u062F\u0641\u0639\u0627\u062A \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629",
    highlightsHeadingFr: "Fra\xEEcheur & Approvisionnement",
    highlightsHeadingAr: "\u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u062D\u0635\u0648\u0644 \u0648\u0627\u0644\u062A\u0632\u0648\u064A\u062F",
    highlights: [
      { titleFr: "R\xE9colte directe parcelle", titleAr: "\u0625\u0646\u062A\u0627\u062C \u0645\u0628\u0627\u0634\u0631 \u0645\u0646 \u0627\u0644\u0645\u0632\u0631\u0639\u0629", metaFr: "Lots frais tri\xE9s et calibr\xE9s", metaAr: "\u0641\u0631\u0632 \u0648\u062A\u0648\u0636\u064A\u0628 \u0637\u0627\u0632\u062C" },
      { titleFr: "D\xE9tail ou gros professionnel", titleAr: "\u0628\u064A\u0639 \u0628\u0627\u0644\u062A\u062C\u0632\u0626\u0629 \u0623\u0648 \u0627\u0644\u062C\u0645\u0644\u0629", metaFr: "Conditionnement adapt\xE9 au volume", metaAr: "\u062A\u063A\u0644\u064A\u0641 \u062D\u0633\u0628 \u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629" },
      { titleFr: "Enl\xE8vement ferme ou exp\xE9dition", titleAr: "\u0627\u0633\u062A\u0644\u0627\u0645 \u0645\u0646 \u0627\u0644\u0645\u0632\u0631\u0639\u0629 \u0623\u0648 \u0634\u062D\u0646", metaFr: "Planification rapide de d\xE9part", metaAr: "\u062A\u0646\u0633\u064A\u0642 \u0633\u0631\u064A\u0639 \u0644\u0644\u062A\u0633\u0644\u064A\u0645" }
    ],
    accentHex: "#15803D",
    submissionKind: "order",
    isRegulatedLight: false,
    supportsDirectOrder: true,
    supportsVariantSwitch: false,
    heroTitleFr: "Produits de la ferme & disponibilit\xE9s de saison",
    heroTitleAr: "\u0645\u0646\u062A\u062C\u0627\u062A \u0627\u0644\u0645\u0632\u0631\u0639\u0629 \u0648\u0627\u0644\u0645\u062D\u0627\u0635\u064A\u0644 \u0627\u0644\u0645\u0648\u0633\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629",
    heroSubtitleFr: "Lots disponibles au d\xE9tail ou en gros avec commande directe.",
    heroSubtitleAr: "\u0645\u062D\u0627\u0635\u064A\u0644 \u0648\u0645\u0646\u062A\u062C\u0627\u062A \u0637\u0627\u0632\u062C\u0629 \u0645\u062A\u0648\u0641\u0631\u0629 \u0628\u0627\u0644\u062A\u062C\u0632\u0626\u0629 \u0623\u0648 \u0627\u0644\u062C\u0645\u0644\u0629.",
    aboutFr: "R\xE9coltes et produits agricoles frais suivis directement depuis nos parcelles et chambres froides.",
    aboutAr: "\u0645\u062D\u0627\u0635\u064A\u0644 \u0637\u0627\u0632\u062C\u0629 \u0648\u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0646 \u0627\u0644\u062D\u0642\u0648\u0644 \u0648\u063A\u0631\u0641 \u0627\u0644\u062A\u0628\u0631\u064A\u062F.",
    ctaLabelFr: "Commander / R\xE9server un lot",
    ctaLabelAr: "\u0637\u0644\u0628 \u0645\u0646\u062A\u062C \u0623\u0648 \u062F\u0641\u0639\u0629",
    sections: ["hero", "harvest_catalog", "showcase", "order_form"]
  }
};
function getCategoryWebsiteTemplate(category, tradeVariant) {
  const cat = normalizeBusinessCategory(category);
  const base = CATEGORY_WEBSITE_TEMPLATES[cat];
  if (cat === "pos_inventory" && tradeVariant === "restaurant_menu") {
    return {
      ...base,
      templateKey: "restaurant_menu_cod",
      layoutVariant: "menu_board",
      heroStyle: "editorial_center",
      fontPairing: "editorial_serif",
      surfaceTone: "warm_paper",
      kickerFr: "Restaurant & Caf\xE9 \xB7 Menu du jour",
      kickerAr: "\u0645\u0637\u0639\u0645 \u0648\u0645\u0642\u0647\u0649 \xB7 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0637\u0639\u0627\u0645 \u0627\u0644\u064A\u0648\u0645\u064A\u0629",
      catalogHeadingFr: "La Carte & Suggestions du chef",
      catalogHeadingAr: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0623\u0637\u0628\u0627\u0642 \u0648\u0627\u0644\u0645\u0634\u0631\u0648\u0628\u0627\u062A",
      heroTitleFr: "Menu du jour & commande \xE0 emporter / livraison",
      heroTitleAr: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0637\u0639\u0627\u0645 \u0627\u0644\u064A\u0648\u0645\u064A\u0629 \u0648\u0627\u0644\u0637\u0644\u0628 \u0627\u0644\u0633\u0631\u064A\u0639",
      heroSubtitleFr: "Plats pr\xE9par\xE9s sur place, tarifs actualis\xE9s et confirmation rapide.",
      heroSubtitleAr: "\u0623\u0637\u0628\u0627\u0642 \u0645\u062D\u0636\u0631\u0629 \u064A\u0648\u0645\u064A\u0627\u064B\u060C \u0623\u0633\u0639\u0627\u0631 \u0645\u062D\u062F\u062B\u0629 \u0648\u062A\u0623\u0643\u064A\u062F \u0633\u0631\u064A\u0639.",
      ctaLabelFr: "Commander mon repas",
      ctaLabelAr: "\u0627\u0637\u0644\u0628 \u0627\u0644\u0622\u0646",
      sections: ["hero", "menu_categories", "showcase", "delivery_wilaya", "hours"]
    };
  }
  if (cat === "trading_commercial" && tradeVariant === "price_on_request") {
    return {
      ...base,
      heroSubtitleFr: "Catalogue B2B \u2014 tarifs professionnels communiqu\xE9s sur proforma.",
      heroSubtitleAr: "\u0643\u062A\u0627\u0644\u0648\u062C \u0627\u0644\u062C\u0645\u0644\u0629 \u2014 \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u062A\u0642\u062F\u0645 \u0639\u0628\u0631 \u0641\u0627\u062A\u0648\u0631\u0629 \u0623\u0648\u0644\u064A\u0629 \u062D\u0633\u0628 \u0627\u0644\u0643\u0645\u064A\u0629."
    };
  }
  return base;
}
var SOCIAL_PLATFORM_REGISTRY = [
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/votrecompte", basePrefix: "https://instagram.com/" },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@votrecompte", basePrefix: "https://tiktok.com/@" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/votrepage", basePrefix: "https://facebook.com/" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@votrechaine", basePrefix: "https://youtube.com/@" },
  { key: "x", label: "X / Twitter", placeholder: "https://x.com/votrecompte", basePrefix: "https://x.com/" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/entreprise", basePrefix: "https://linkedin.com/company/" },
  { key: "website", label: "Site externe", placeholder: "https://exemple.dz", basePrefix: "https://" }
];
function normalizeSocialUrl(platform, raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return void 0;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:")) {
    return void 0;
  }
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.startsWith("@")) {
      const handle = candidate.slice(1);
      if (platform === "tiktok") candidate = `https://tiktok.com/@${handle}`;
      else if (platform === "youtube") candidate = `https://youtube.com/@${handle}`;
      else if (platform === "instagram") candidate = `https://instagram.com/${handle}`;
      else if (platform === "x") candidate = `https://x.com/${handle}`;
      else candidate = `https://${handle}`;
    } else if (candidate.includes(".")) {
      candidate = `https://${candidate}`;
    } else {
      const meta = SOCIAL_PLATFORM_REGISTRY.find((p) => p.key === platform);
      candidate = `${meta?.basePrefix || "https://"}${candidate.replace(/^\/+/, "")}`;
    }
  }
  const safe = sanitizePublicHref(candidate);
  return safe === "#" ? void 0 : safe;
}
function extractConfiguredSocialLinks(links) {
  if (!links) return [];
  const out = [];
  for (const meta of SOCIAL_PLATFORM_REGISTRY) {
    const url = normalizeSocialUrl(meta.key, links[meta.key]);
    if (url) {
      out.push({ key: meta.key, label: meta.label, url });
    }
  }
  return out;
}
function getNeutralPrivacyNotice(lang) {
  if (lang === "ar") {
    return "\u062A\u064F\u0633\u062A\u0639\u0645\u0644 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0627\u0644\u062E\u0627\u0635\u0629 \u0628\u0643\u0645 \u0641\u0642\u0637 \u0644\u0645\u0639\u0627\u0644\u062C\u0629 \u0647\u0630\u0627 \u0627\u0644\u0637\u0644\u0628 \u0623\u0648 \u0627\u0644\u0627\u0633\u062A\u0641\u0633\u0627\u0631 \u0645\u0646 \u0637\u0631\u0641 \u0627\u0644\u0645\u0646\u0634\u0623\u0629 \u0627\u0644\u0645\u0639\u0646\u064A\u0629.";
  }
  if (lang === "en") {
    return "Your contact details are used solely by this business to process and follow up on your request.";
  }
  return "Vos coordonn\xE9es sont utilis\xE9es uniquement par cet \xE9tablissement pour traiter et suivre votre demande.";
}
function escapeHtml(raw) {
  return String(raw ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function sanitizePublicHref(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "#";
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:" || parsed.protocol === "tel:") {
      return parsed.toString();
    }
  } catch {
    return "#";
  }
  return "#";
}

// src/server/workerDispatch.ts
var pendingQueue = [];
var deliveryRecords = /* @__PURE__ */ new Map();
var deadLetterAlerts = [];
var pushSubscriptionStore = /* @__PURE__ */ new Map();
var vapidKeysCache = null;
function getVapidConfig() {
  if (vapidKeysCache) return vapidKeysCache;
  const pub = process.env.VAPID_PUBLIC_KEY?.trim() || "";
  const priv = process.env.VAPID_PRIVATE_KEY?.trim() || "";
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:noreply@atrium-app.dz";
  if (pub && priv) {
    webpush.setVapidDetails(subject, pub, priv);
    vapidKeysCache = { publicKey: pub, privateKey: priv, subject, configured: true };
    return vapidKeysCache;
  }
  const generated = webpush.generateVAPIDKeys();
  webpush.setVapidDetails(subject, generated.publicKey, generated.privateKey);
  vapidKeysCache = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
    configured: false
  };
  return vapidKeysCache;
}
function buildDeliveryIdempotencyKey(notificationId, channel) {
  return crypto2.createHash("sha256").update(`${notificationId}::${channel}`).digest("hex").slice(0, 32);
}
function registerPushSubscription(params) {
  const key = `${params.staffId}::${params.endpoint}`;
  const entry = {
    staffId: params.staffId,
    businessId: params.businessId,
    endpoint: params.endpoint,
    p256dh: params.p256dh,
    auth: params.auth,
    platform: params.platform || "web"
  };
  pushSubscriptionStore.set(key, entry);
  return entry;
}
function listPushSubscriptionsForStaff(staffId) {
  return Array.from(pushSubscriptionStore.values()).filter((s) => s.staffId === staffId);
}
function enqueueNotificationForDispatch(envelope) {
  const existingIdx = pendingQueue.findIndex((e) => e.notificationId === envelope.notificationId);
  if (existingIdx >= 0) {
    pendingQueue[existingIdx] = envelope;
  } else {
    pendingQueue.push(envelope);
  }
  return { queued: true, notificationId: envelope.notificationId };
}
function getDeadLetterAlerts(businessId) {
  if (!businessId) return [...deadLetterAlerts];
  return deadLetterAlerts.filter((a) => a.businessId === businessId);
}
function isQuietHoursActive(now, quiet) {
  if (!quiet?.enabled) return false;
  const hhmm = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Algiers",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(now);
  const start = quiet.start || "21:00";
  const end = quiet.end || "08:00";
  if (start <= end) {
    return hhmm >= start && hhmm < end;
  }
  return hhmm >= start || hhmm < end;
}
async function runReminderWorkerTick(options) {
  const now = options?.now || /* @__PURE__ */ new Date();
  const maxBatch = Math.max(1, Math.min(options?.maxBatch ?? 50, 200));
  const dueEnvelopes = pendingQueue.filter((env) => new Date(env.dueDispatchAt).getTime() <= now.getTime()).slice(0, maxBatch);
  let processed = 0;
  let sent = 0;
  let skippedDuplicate = 0;
  let skippedQuietHours = 0;
  let failed = 0;
  let deadLettered = 0;
  for (const env of dueEnvelopes) {
    for (const channel of env.channels) {
      processed += 1;
      const idempotencyKey = buildDeliveryIdempotencyKey(env.notificationId, channel);
      const existing = deliveryRecords.get(idempotencyKey);
      if (existing && (existing.status === "sent" || existing.status === "dead_lettered")) {
        skippedDuplicate += 1;
        continue;
      }
      if (channel !== "in_app" && isQuietHoursActive(now, env.quietHours)) {
        deliveryRecords.set(idempotencyKey, {
          id: existing?.id || `del_${idempotencyKey.slice(0, 12)}`,
          notificationId: env.notificationId,
          channel,
          idempotencyKey,
          status: "skipped_quiet_hours",
          attempts: existing?.attempts ?? 0,
          lastError: "Deferred during quiet hours (Africa/Algiers)"
        });
        skippedQuietHours += 1;
        continue;
      }
      const attempts = (existing?.attempts ?? 0) + 1;
      try {
        if (options?.simulateChannelFailure === channel) {
          throw new Error(`Simulated ${channel} transport error`);
        }
        const safeCopy = formatNotificationForExternalChannel({
          category: env.category,
          kind: env.kind,
          title: env.title,
          body: env.body,
          lang: env.language,
          channel
        });
        if (channel === "email") {
          const resendKey = process.env.RESEND_API_KEY?.trim();
          const emailFrom = process.env.EMAIL_FROM?.trim() || "Atrium Alerts <onboarding@resend.dev>";
          if (resendKey && env.recipientEmail) {
            const resp = await fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${resendKey}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                from: emailFrom,
                to: [env.recipientEmail],
                subject: safeCopy.title,
                text: `${safeCopy.body}
${env.linkUrl ? `
Open: ${env.linkUrl}` : ""}`
              })
            });
            if (!resp.ok) {
              throw new Error(`Resend HTTP ${resp.status}`);
            }
          }
        } else if (channel === "web_push") {
          const vapid = getVapidConfig();
          const subs = env.pushSubscriptions.length > 0 ? env.pushSubscriptions : listPushSubscriptionsForStaff(env.staffId);
          for (const sub of subs) {
            if (!vapid.configured && sub.endpoint.includes("example.invalid")) {
              throw new Error("Invalid push endpoint");
            }
            if (vapid.configured) {
              await webpush.sendNotification(
                { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
                JSON.stringify({
                  title: safeCopy.title,
                  body: safeCopy.body,
                  url: env.linkUrl || "/",
                  kind: env.kind
                })
              );
            }
          }
        }
        deliveryRecords.set(idempotencyKey, {
          id: existing?.id || `del_${idempotencyKey.slice(0, 12)}`,
          notificationId: env.notificationId,
          channel,
          idempotencyKey,
          status: "sent",
          attempts,
          sentAt: now.toISOString(),
          lastError: null
        });
        sent += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Delivery failed";
        const isDead = attempts >= 5;
        deliveryRecords.set(idempotencyKey, {
          id: existing?.id || `del_${idempotencyKey.slice(0, 12)}`,
          notificationId: env.notificationId,
          channel,
          idempotencyKey,
          status: isDead ? "dead_lettered" : "failed",
          attempts,
          lastError: msg,
          deadLetteredAt: isDead ? now.toISOString() : null
        });
        if (isDead) {
          deadLettered += 1;
          deadLetterAlerts.unshift({
            id: `dlq_${idempotencyKey.slice(0, 10)}_${attempts}`,
            notificationId: env.notificationId,
            businessId: env.businessId,
            channel,
            lastError: msg,
            deadLetteredAt: now.toISOString()
          });
        } else {
          failed += 1;
        }
      }
    }
  }
  return {
    processed,
    sent,
    skippedDuplicate,
    skippedQuietHours,
    failed,
    deadLettered
  };
}

// src/server/publicSiteEngine.ts
import crypto3 from "node:crypto";
import { createClient as createClient2 } from "@supabase/supabase-js";
var publicSiteStore = /* @__PURE__ */ new Map();
var slugToSiteId = /* @__PURE__ */ new Map();
var domainToSiteId = /* @__PURE__ */ new Map();
var submissionStore = /* @__PURE__ */ new Map();
var submissionIdempotency = /* @__PURE__ */ new Map();
var parcelLookupStore = /* @__PURE__ */ new Map();
var publicVoucherStore = /* @__PURE__ */ new Map();
var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function getSiteAdminSupabase() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key || !url.startsWith("http")) return null;
  return createClient2(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function persistPublicSiteToSupabase(site) {
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(site.id) || !UUID_RE.test(site.accountId) || !UUID_RE.test(site.businessId)) {
    return;
  }
  try {
    await admin.from("sites").upsert(
      {
        id: site.id,
        account_id: site.accountId,
        business_id: site.businessId,
        branch_id: site.branchId && UUID_RE.test(site.branchId) ? site.branchId : null,
        context: site.context,
        slug: site.slug,
        slug_history: site.slugHistory || [],
        status: site.status,
        suspension_reason: site.suspensionReason || null,
        suspended_at: site.suspendedAt || null,
        template_key: site.templateKey,
        trade_variant: site.tradeVariant || null,
        default_lang: site.defaultLang,
        published_version_id: site.publishedVersionId && UUID_RE.test(site.publishedVersionId) ? site.publishedVersionId : null,
        draft_content: site.draftContent || {},
        draft_updated_at: site.draftUpdatedAt || site.updatedAt,
        published_at: site.publishedAt || null,
        plan_flags: site.planFlags || {},
        updated_at: site.updatedAt || (/* @__PURE__ */ new Date()).toISOString()
      },
      { onConflict: "id" }
    );
    if (site.settings) {
      await admin.from("site_settings").upsert(
        {
          account_id: site.accountId,
          business_id: site.businessId,
          site_id: site.id,
          languages: site.settings.languages || ["fr", "ar"],
          whatsapp: site.settings.whatsapp || null,
          phone: site.settings.phone || null,
          email: site.settings.email || null,
          address_fr: site.settings.addressFr || null,
          address_ar: site.settings.addressAr || null,
          wilaya_code: site.settings.wilayaCode ?? null,
          payment_options: site.settings.paymentOptions || {},
          shipping_options: site.settings.shippingOptions || {},
          wilaya_delivery_fees: site.settings.wilayaDeliveryFees || {},
          hours: site.settings.hours || {},
          after_submit_message: {
            fr: site.settings.afterSubmitMessageFr,
            ar: site.settings.afterSubmitMessageAr
          },
          privacy_notice_fr: site.settings.privacyNoticeFr || null,
          privacy_notice_ar: site.settings.privacyNoticeAr || null,
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { onConflict: "site_id" }
      );
    }
  } catch (err) {
    console.warn("[publicSiteEngine] supabase site upsert failed:", err);
  }
}
async function persistSiteSubmissionToSupabase(sub) {
  const admin = getSiteAdminSupabase();
  if (!admin || !UUID_RE.test(sub.accountId) || !UUID_RE.test(sub.businessId) || !UUID_RE.test(sub.siteId)) {
    return;
  }
  try {
    await admin.from("site_submissions").upsert(
      {
        id: UUID_RE.test(sub.id) ? sub.id : crypto3.randomUUID(),
        account_id: sub.accountId,
        business_id: sub.businessId,
        branch_id: sub.branchId && UUID_RE.test(sub.branchId) ? sub.branchId : null,
        site_id: sub.siteId,
        reference_code: sub.referenceCode,
        kind: sub.kind,
        status: sub.status,
        customer_name: sub.customerName,
        customer_phone: sub.customerPhone,
        customer_email: sub.customerEmail || null,
        wilaya_code: sub.wilayaCode ?? null,
        commune: sub.commune || null,
        delivery_mode: sub.deliveryMode || "pickup",
        payment_method: sub.paymentMethod || "cod",
        payload: {
          ...sub.payload,
          items: sub.items,
          clientSubmissionId: sub.id
        },
        computed_subtotal_centimes: sub.computedSubtotalCentimes,
        delivery_fee_centimes: sub.deliveryFeeCentimes,
        computed_total_centimes: sub.computedTotalCentimes,
        price_rechecked_at: sub.priceRecheckedAt,
        stock_deducted_at: sub.stockDeductedAt || null,
        converted_link_type: sub.convertedLinkType || null,
        converted_link_id: sub.convertedLinkId || null,
        utm_source: sub.utmSource || null,
        utm_medium: sub.utmMedium || null,
        utm_campaign: sub.utmCampaign || null,
        updated_at: sub.updatedAt
      },
      { onConflict: "site_id,reference_code" }
    );
  } catch (err) {
    console.warn("[publicSiteEngine] supabase submission upsert failed:", err);
  }
}
async function hydratePublicSitesFromSupabase() {
  const admin = getSiteAdminSupabase();
  if (!admin) return 0;
  try {
    const { data: siteRows } = await admin.from("sites").select(
      "id, account_id, business_id, branch_id, context, slug, slug_history, status, suspension_reason, suspended_at, template_key, trade_variant, default_lang, published_version_id, draft_content, draft_updated_at, published_at, plan_flags, created_at, updated_at"
    ).is("deleted_at", null).limit(1e3);
    if (!Array.isArray(siteRows) || siteRows.length === 0) return 0;
    const [{ data: settingsRows }, { data: catalogRows }, { data: subRows }] = await Promise.all([
      admin.from("site_settings").select("*").is("deleted_at", null),
      admin.from("site_catalog_items").select("*").is("deleted_at", null),
      admin.from("site_submissions").select("*").is("deleted_at", null).order("created_at", { ascending: false }).limit(2e3)
    ]);
    const settingsBySite = /* @__PURE__ */ new Map();
    for (const s of settingsRows || []) {
      settingsBySite.set(String(s.site_id), s);
    }
    const catalogBySite = /* @__PURE__ */ new Map();
    for (const c of catalogRows || []) {
      const sid = String(c.site_id);
      const arr = catalogBySite.get(sid) || [];
      arr.push(c);
      catalogBySite.set(sid, arr);
    }
    for (const r of siteRows) {
      const siteId = String(r.id);
      const st = settingsBySite.get(siteId);
      const msg = st?.after_submit_message || {};
      const record = {
        id: siteId,
        accountId: String(r.account_id),
        businessId: String(r.business_id),
        branchId: r.branch_id ? String(r.branch_id) : void 0,
        context: r.context,
        slug: String(r.slug),
        slugHistory: Array.isArray(r.slug_history) ? r.slug_history : [],
        status: r.status,
        suspensionReason: r.suspension_reason || void 0,
        suspendedAt: r.suspended_at || void 0,
        templateKey: String(r.template_key || "modern"),
        tradeVariant: r.trade_variant || void 0,
        defaultLang: r.default_lang || "fr",
        publishedVersionId: r.published_version_id || void 0,
        draftContent: r.draft_content || {},
        draftUpdatedAt: String(r.draft_updated_at || r.updated_at),
        publishedAt: r.published_at || void 0,
        planFlags: r.plan_flags || { allowCustomDomain: false, maxShowcaseItems: 12 },
        catalogItems: (catalogBySite.get(siteId) || []).map((c) => ({
          id: String(c.id),
          siteId,
          businessId: String(c.business_id),
          sourceTable: String(c.source_table || "products"),
          sourceId: String(c.source_id || ""),
          itemKind: String(c.item_kind || "product"),
          titleFr: String(c.title_fr || ""),
          titleAr: String(c.title_ar || ""),
          descFr: c.desc_fr || void 0,
          descAr: c.desc_ar || void 0,
          priceCentimes: Number(c.price_centimes || 0),
          priceOnRequest: Boolean(c.price_on_request),
          currency: String(c.currency || "DZD"),
          stockQty: c.stock_qty != null ? Number(c.stock_qty) : null,
          available: Boolean(c.available),
          isVisible: Boolean(c.is_visible),
          photoUrl: c.photo_url || void 0,
          badgeFr: c.badge_fr || void 0,
          badgeAr: c.badge_ar || void 0,
          sortOrder: Number(c.sort_order || 0),
          updatedAt: String(c.updated_at || (/* @__PURE__ */ new Date()).toISOString())
        })),
        showcaseItems: [],
        versions: [],
        settings: {
          siteId,
          businessId: String(r.business_id),
          languages: Array.isArray(st?.languages) ? st.languages : ["fr", "ar"],
          whatsapp: st?.whatsapp || "",
          phone: st?.phone || "",
          email: st?.email || "",
          addressFr: st?.address_fr || "",
          addressAr: st?.address_ar || "",
          wilayaCode: st?.wilaya_code != null ? Number(st.wilaya_code) : void 0,
          paymentOptions: st?.payment_options || { cod: true, pickupCash: true, ccpBaridimobInfo: false },
          shippingOptions: st?.shipping_options || { pickup: true, localDelivery: true, wilayaCourier: true },
          wilayaDeliveryFees: st?.wilaya_delivery_fees || {},
          hours: st?.hours || {},
          afterSubmitMessageFr: msg.fr || "Merci ! Votre demande est enregistr\xE9e.",
          afterSubmitMessageAr: msg.ar || "\u0634\u0643\u0631\u0627\u064B \u0644\u0643\u0645! \u062A\u0645 \u062A\u0633\u062C\u064A\u0644 \u0637\u0644\u0628\u0643\u0645 \u0628\u0646\u062C\u0627\u062D.",
          privacyNoticeFr: st?.privacy_notice_fr || void 0,
          privacyNoticeAr: st?.privacy_notice_ar || void 0
        },
        analytics: {
          views: 0,
          shares: 0,
          whatsappClicks: 0,
          callClicks: 0,
          submissions: 0,
          utmSources: {}
        },
        createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(r.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      };
      publicSiteStore.set(record.id, record);
      slugToSiteId.set(record.slug.toLowerCase(), record.id);
      for (const prevSlug of record.slugHistory || []) {
        if (!slugToSiteId.has(prevSlug.toLowerCase())) {
          slugToSiteId.set(prevSlug.toLowerCase(), record.id);
        }
      }
    }
    for (const s of subRows || []) {
      const sid = String(s.site_id);
      const payload = s.payload || {};
      const rec = {
        id: typeof payload.clientSubmissionId === "string" ? payload.clientSubmissionId : String(s.id),
        accountId: String(s.account_id),
        businessId: String(s.business_id),
        branchId: s.branch_id ? String(s.branch_id) : void 0,
        siteId: sid,
        referenceCode: String(s.reference_code),
        kind: s.kind,
        status: s.status,
        customerName: String(s.customer_name || ""),
        customerPhone: String(s.customer_phone || ""),
        customerEmail: s.customer_email || void 0,
        wilayaCode: s.wilaya_code != null ? Number(s.wilaya_code) : void 0,
        commune: s.commune || void 0,
        deliveryMode: s.delivery_mode || "pickup",
        paymentMethod: s.payment_method || "cod",
        items: Array.isArray(payload.items) ? payload.items : [],
        payload: {
          notes: typeof payload.notes === "string" ? payload.notes : "",
          preferredDate: typeof payload.preferredDate === "string" ? payload.preferredDate : void 0,
          regulatedLightMode: Boolean(payload.regulatedLightMode),
          signupType: payload.signupType === "client_brief" || payload.signupType === "talent" ? payload.signupType : void 0,
          voucherId: typeof payload.voucherId === "string" ? payload.voucherId : void 0,
          voucherCode: typeof payload.voucherCode === "string" ? payload.voucherCode : void 0,
          voucherDiscountCentimes: typeof payload.voucherDiscountCentimes === "number" ? payload.voucherDiscountCentimes : void 0
        },
        computedSubtotalCentimes: Number(s.computed_subtotal_centimes || 0),
        deliveryFeeCentimes: Number(s.delivery_fee_centimes || 0),
        computedTotalCentimes: Number(s.computed_total_centimes || 0),
        priceRecheckedAt: String(s.price_rechecked_at || s.created_at),
        stockDeductedAt: s.stock_deducted_at || null,
        convertedLinkType: s.converted_link_type || void 0,
        convertedLinkId: s.converted_link_id || void 0,
        utmSource: s.utm_source || void 0,
        utmMedium: s.utm_medium || void 0,
        utmCampaign: s.utm_campaign || void 0,
        createdAt: String(s.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        updatedAt: String(s.updated_at || (/* @__PURE__ */ new Date()).toISOString())
      };
      const arr = submissionStore.get(sid) || [];
      arr.push(rec);
      submissionStore.set(sid, arr);
    }
    return siteRows.length;
  } catch (err) {
    console.warn("[publicSiteEngine] supabase hydration failed:", err);
    return 0;
  }
}
var rateBuckets = /* @__PURE__ */ new Map();
function syncPublicSiteSnapshotToServer(site) {
  publicSiteStore.set(site.id, structuredClone(site));
  slugToSiteId.set(site.slug.toLowerCase(), site.id);
  for (const prevSlug of site.slugHistory || []) {
    if (!slugToSiteId.has(prevSlug.toLowerCase())) {
      slugToSiteId.set(prevSlug.toLowerCase(), site.id);
    }
  }
  void persistPublicSiteToSupabase(site);
  return site;
}
function registerCustomDomainHost(hostname, siteId) {
  const clean = hostname.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  if (clean) domainToSiteId.set(clean, siteId);
}
function resolveSiteBySlugOrHost(slug, hostHeader) {
  if (slug) {
    const id = slugToSiteId.get(slug.trim().toLowerCase());
    if (id) return publicSiteStore.get(id) || null;
  }
  if (hostHeader) {
    const bareHost = hostHeader.split(":")[0].trim().toLowerCase();
    const id = domainToSiteId.get(bareHost);
    if (id) return publicSiteStore.get(id) || null;
  }
  return null;
}
function listAllPublicSites() {
  return Array.from(publicSiteStore.values());
}
function syncPublicVouchersForBusiness(businessId, vouchers) {
  const byCode = /* @__PURE__ */ new Map();
  for (const v of vouchers) {
    if (!v || v.businessId !== businessId || v.deletedAt) continue;
    const key = String(v.codeDisplay || "").trim().toUpperCase();
    if (!key) continue;
    byCode.set(key, structuredClone(v));
  }
  publicVoucherStore.set(businessId, byCode);
  return byCode.size;
}
function validatePublicSiteVoucher(slug, rawCode, subtotalCentimes = 0) {
  const site = resolveSiteBySlugOrHost(slug);
  if (!site) return { ok: false, error: "SITE_NOT_FOUND" };
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return { ok: false, error: "VOUCHER_CODE_REQUIRED" };
  const bizMap = publicVoucherStore.get(site.businessId);
  const v = bizMap?.get(code);
  if (!v || v.deletedAt) return { ok: false, error: "VOUCHER_NOT_FOUND" };
  if (v.status !== "active" || v.usedCount >= v.maxUses) {
    return { ok: false, error: "VOUCHER_ALREADY_USED" };
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  if (v.expiresAt && v.expiresAt < nowIso) {
    return { ok: false, error: "VOUCHER_EXPIRED" };
  }
  const safeSub = Math.max(0, Math.round(Number(subtotalCentimes || 0)));
  let discountCentimes = 0;
  if (v.rewardKind === "credit_centimes" || v.rewardKind === "discount_fixed_centimes") {
    discountCentimes = Math.min(safeSub, Math.max(0, Math.round(Number(v.rewardValue || 0))));
  } else if (v.rewardKind === "discount_percent") {
    const pct = Math.min(100, Math.max(0, Number(v.rewardValue || 0)));
    discountCentimes = Math.min(safeSub, Math.round(safeSub * pct / 100));
  }
  return {
    ok: true,
    voucherId: v.id,
    codeDisplay: v.codeDisplay,
    rewardKind: v.rewardKind,
    rewardValue: v.rewardValue,
    discountCentimes
  };
}
function checkCgnatRateLimit(params) {
  const nowMs = params.nowMs ?? Date.now();
  const windowMs = params.windowMs ?? 6e4;
  const maxRequests = params.maxRequests ?? 15;
  const uaHash = crypto3.createHash("sha256").update(params.userAgent || "unknown").digest("hex").slice(0, 12);
  const key = `${params.ip || "127.0.0.1"}::${uaHash}::${params.slug}`;
  const recent = (rateBuckets.get(key) || []).filter((ts) => nowMs - ts < windowMs);
  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1e3))
    };
  }
  recent.push(nowMs);
  rateBuckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}
function recordSiteBeaconEvent(slug, eventType, utmSource) {
  const site = resolveSiteBySlugOrHost(slug);
  if (!site) return false;
  if (eventType === "view") site.analytics.views += 1;
  if (eventType === "share") site.analytics.shares += 1;
  if (eventType === "whatsapp") site.analytics.whatsappClicks += 1;
  if (eventType === "call") site.analytics.callClicks += 1;
  if (utmSource) {
    const cleanUtm = utmSource.trim().slice(0, 40);
    site.analytics.utmSources[cleanUtm] = (site.analytics.utmSources[cleanUtm] || 0) + 1;
  }
  publicSiteStore.set(site.id, site);
  return true;
}
function createPublicSiteSubmission(slug, input) {
  const site = resolveSiteBySlugOrHost(slug);
  if (!site) {
    return { ok: false, statusCode: 404, error: "SITE_NOT_FOUND" };
  }
  if (site.status !== "published") {
    return { ok: false, statusCode: 503, error: `SITE_${site.status.toUpperCase()}` };
  }
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { ok: false, statusCode: 400, error: "BOT_TRAP_TRIGGERED" };
  }
  const name = (input.customerName || "").trim();
  const phone = (input.customerPhone || "").trim();
  if (!name || name.length < 2 || !phone || phone.length < 8) {
    return { ok: false, statusCode: 400, error: "INVALID_CONTACT_FIELDS" };
  }
  if (input.consentGiven === false) {
    return { ok: false, statusCode: 400, error: "CONSENT_REQUIRED" };
  }
  if (input.idempotencyKey) {
    const existing = submissionIdempotency.get(`${site.id}::${input.idempotencyKey}`);
    if (existing) {
      return { ok: true, submission: existing, deduplicated: true };
    }
  }
  const tpl = getCategoryWebsiteTemplate(site.context, site.tradeVariant);
  const verifiedItems = [];
  let subtotalCentimes = 0;
  for (const reqItem of input.items || []) {
    if (!reqItem.catalogItemId) continue;
    const catItem = site.catalogItems.find(
      (c) => c.id === reqItem.catalogItemId && c.isVisible
    );
    if (!catItem) {
      return { ok: false, statusCode: 400, error: "CATALOG_ITEM_UNAVAILABLE" };
    }
    if (!catItem.available) {
      return { ok: false, statusCode: 409, error: `OUT_OF_STOCK:${catItem.titleFr}` };
    }
    const qty = Math.max(1, Math.min(99, Math.round(Number(reqItem.quantity || 1))));
    if (typeof catItem.stockQty === "number" && catItem.stockQty >= 0 && qty > catItem.stockQty && catItem.itemKind === "product") {
      return { ok: false, statusCode: 409, error: `INSUFFICIENT_STOCK:${catItem.titleFr}` };
    }
    const unitPrice = catItem.priceOnRequest ? 0 : Math.max(0, Math.round(catItem.priceCentimes));
    const lineTotal = unitPrice * qty;
    subtotalCentimes += lineTotal;
    verifiedItems.push({
      catalogItemId: catItem.id,
      sourceTable: catItem.sourceTable,
      sourceId: catItem.sourceId,
      title: catItem.titleFr,
      quantity: qty,
      unitPriceCentimes: unitPrice,
      lineTotalCentimes: lineTotal
    });
  }
  const deliveryMode = input.deliveryMode || (tpl.supportsDirectOrder ? "pickup" : "none");
  let deliveryFeeCentimes = 0;
  if (deliveryMode === "wilaya_courier" && input.wilayaCode) {
    deliveryFeeCentimes = Math.max(
      0,
      Math.round(Number(site.settings.wilayaDeliveryFees[String(input.wilayaCode)] ?? 6e4))
    );
  } else if (deliveryMode === "local_delivery") {
    const localCode = String(site.settings.wilayaCode || 16);
    deliveryFeeCentimes = Math.max(
      0,
      Math.round(Number(site.settings.wilayaDeliveryFees[localCode] ?? 3e4))
    );
  }
  let voucherId;
  let voucherCodeApplied;
  let voucherDiscountCentimes = 0;
  const rawVoucherCode = (input.voucherCode || "").trim();
  if (rawVoucherCode) {
    const vRes = validatePublicSiteVoucher(slug, rawVoucherCode, subtotalCentimes);
    if (!vRes.ok) {
      const errMsg = "error" in vRes ? vRes.error : "VOUCHER_INVALID";
      return { ok: false, statusCode: 400, error: errMsg };
    }
    voucherId = vRes.voucherId;
    voucherCodeApplied = vRes.codeDisplay;
    voucherDiscountCentimes = vRes.discountCentimes;
    const bizMap = publicVoucherStore.get(site.businessId);
    const vEntry = bizMap?.get(vRes.codeDisplay.trim().toUpperCase());
    if (vEntry) {
      const nextUsed = vEntry.usedCount + 1;
      bizMap.set(vRes.codeDisplay.trim().toUpperCase(), {
        ...vEntry,
        usedCount: nextUsed,
        status: nextUsed >= vEntry.maxUses ? "reserved" : "active",
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
  const netSubtotalCentimes = Math.max(0, subtotalCentimes - voucherDiscountCentimes);
  const totalCentimes = netSubtotalCentimes + deliveryFeeCentimes;
  const list = submissionStore.get(site.id) || [];
  const seq = list.length + 1;
  const year = (/* @__PURE__ */ new Date()).getUTCFullYear();
  const referenceCode = `WEB-${year}-${String(seq).padStart(4, "0")}`;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const submission = {
    id: `sub_${crypto3.randomUUID()}`,
    accountId: site.accountId,
    businessId: site.businessId,
    branchId: site.branchId,
    siteId: site.id,
    referenceCode,
    kind: tpl.submissionKind,
    status: "new",
    customerName: name,
    customerPhone: phone,
    customerEmail: input.customerEmail?.trim() || void 0,
    wilayaCode: input.wilayaCode,
    commune: input.commune?.trim() || void 0,
    deliveryMode,
    paymentMethod: input.paymentMethod || (tpl.supportsDirectOrder ? "cod" : "quote_only"),
    items: verifiedItems,
    payload: {
      notes: tpl.isRegulatedLight ? "" : (input.notes || "").trim().slice(0, 600),
      preferredDate: input.preferredDate || void 0,
      regulatedLightMode: tpl.isRegulatedLight,
      signupType: input.signupType || void 0,
      voucherId,
      voucherCode: voucherCodeApplied,
      voucherDiscountCentimes
    },
    computedSubtotalCentimes: subtotalCentimes,
    deliveryFeeCentimes,
    computedTotalCentimes: totalCentimes,
    priceRecheckedAt: nowIso,
    stockDeductedAt: null,
    // Strictly NEVER deducted until staff clicks Accept
    utmSource: input.utmSource,
    utmMedium: input.utmMedium,
    utmCampaign: input.utmCampaign,
    createdAt: nowIso,
    updatedAt: nowIso
  };
  list.unshift(submission);
  submissionStore.set(site.id, list);
  if (input.idempotencyKey) {
    submissionIdempotency.set(`${site.id}::${input.idempotencyKey}`, submission);
  }
  site.analytics.submissions += 1;
  publicSiteStore.set(site.id, site);
  void persistSiteSubmissionToSupabase(submission);
  return { ok: true, submission, deduplicated: false };
}
function listSubmissionsForSite(siteId) {
  return [...submissionStore.get(siteId) || []];
}
function updateSiteSubmissionStatus(siteId, submissionId, status, extra) {
  const list = submissionStore.get(siteId);
  if (!list) return null;
  const idx = list.findIndex((s) => s.id === submissionId);
  if (idx < 0) return null;
  const updated = {
    ...list[idx],
    status,
    stockDeductedAt: extra?.stockDeductedAt !== void 0 ? extra.stockDeductedAt : list[idx].stockDeductedAt,
    convertedLinkType: extra?.convertedLinkType || list[idx].convertedLinkType,
    convertedLinkId: extra?.convertedLinkId || list[idx].convertedLinkId,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  list[idx] = updated;
  submissionStore.set(siteId, list);
  void persistSiteSubmissionToSupabase(updated);
  return updated;
}
function lookupCustomerTrackingStatus(slug, referenceOrParcel) {
  const site = resolveSiteBySlugOrHost(slug);
  const query = (referenceOrParcel || "").trim().toUpperCase();
  if (!site || !query) return { found: false };
  const parcelHit = parcelLookupStore.get(query);
  if (parcelHit && parcelHit.businessId === site.businessId) {
    return {
      found: true,
      kind: "logistics_parcel",
      referenceCode: query,
      status: parcelHit.status,
      updatedAt: parcelHit.updatedAt,
      wilayaName: parcelHit.wilayaName
    };
  }
  const list = submissionStore.get(site.id) || [];
  const sub = list.find((s) => s.referenceCode.toUpperCase() === query);
  if (!sub) return { found: false };
  const w = sub.wilayaCode ? getWilayaByCode(sub.wilayaCode) : void 0;
  return {
    found: true,
    kind: "site_submission",
    referenceCode: sub.referenceCode,
    status: sub.status,
    updatedAt: sub.updatedAt,
    wilayaName: w ? `${String(w.code).padStart(2, "0")} - ${w.nameFr}` : void 0,
    totalDzd: Math.round(sub.computedTotalCentimes / 100)
  };
}
function renderDisabledOrSuspendedSiteHtml(params) {
  const isAr = params.lang === "ar";
  const dir = isAr ? "rtl" : "ltr";
  const isSuspended = params.site?.status === "suspended";
  const title = isSuspended ? isAr ? "\u0627\u0644\u0645\u0648\u0642\u0639 \u0645\u0648\u0642\u0648\u0641 \u0645\u0624\u0642\u062A\u0627\u064B" : "Site suspendu temporairement" : isAr ? "\u0627\u0644\u0635\u0641\u062D\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629 \u0645\u0624\u0642\u062A\u0627\u064B" : "Site temporairement indisponible";
  const body = isSuspended ? isAr ? "\u062A\u0645 \u062A\u0639\u0644\u064A\u0642 \u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0642\u0639 \u0645\u0646 \u0642\u0628\u0644 \u0627\u0644\u0625\u062F\u0627\u0631\u0629." : "Ce site public a \xE9t\xE9 suspendu par la plateforme." : isAr ? "\u0623\u063A\u0644\u0642 \u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0646\u0634\u0623\u0629 \u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062D\u0629 \u0645\u0624\u0642\u062A\u0627\u064B. \u0644\u0627 \u064A\u062A\u0645 \u0642\u0628\u0648\u0644 \u0623\u064A \u0637\u0644\u0628\u0627\u062A \u062D\u0627\u0644\u064A\u0627\u064B." : "Cet \xE9tablissement a mis sa page hors ligne temporairement. Aucune commande ou demande n\u2019est accept\xE9e pour le moment.";
  const html = `<!doctype html>
<html lang="${isAr ? "ar" : "fr"}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(title)}</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#FBF8F5;color:#1F1D1B;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
    .card{max-width:480px;background:#fff;border:1px solid #E6DED5;border-radius:16px;padding:32px;text-align:center}
    h1{font-size:1.35rem;margin:0 0 12px}
    p{color:#665F59;line-height:1.6;margin:0}
  </style>
</head>
<body>
  <main class="card">
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(body)}</p>
  </main>
</body>
</html>`;
  return { statusCode: 503, html };
}
function renderSocialGlyphSvg(platform) {
  switch (platform) {
    case "instagram":
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>';
    case "tiktok":
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.3z"/></svg>';
    case "facebook":
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>';
    case "youtube":
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.94C17.92 4.8 12 4.8 12 4.8s-5.92 0-7.64.45A2.75 2.75 0 0 0 2.42 7.19 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.94c1.72.45 7.64.45 7.64.45s5.92 0 7.64-.45a2.75 2.75 0 0 0 1.94-1.94A28.6 28.6 0 0 0 22 12a28.6 28.6 0 0 0-.42-4.81zM10 15.1V8.9l5.4 3.1L10 15.1z"/></svg>';
    case "x":
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
    case "linkedin":
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z"/></svg>';
    default:
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
  }
}
function renderPublishedPublicSiteHtml(params) {
  const { site, lang, originUrl = "" } = params;
  const isAr = lang === "ar";
  const dir = isAr ? "rtl" : "ltr";
  const published = site.versions.find((v) => v.id === site.publishedVersionId)?.snapshot;
  const content = published?.content || site.draftContent;
  const settings = published?.settings || site.settings;
  const bizName = published?.businessName || content.heroTitleFr.split("\u2014")[0]?.trim() || site.slug;
  const tpl = getCategoryWebsiteTemplate(site.context, site.tradeVariant);
  const heroTitle = isAr ? content.heroTitleAr : content.heroTitleFr;
  const heroSubtitle = isAr ? content.heroSubtitleAr : content.heroSubtitleFr;
  const aboutText = isAr ? content.aboutAr : content.aboutFr;
  const ctaLabel = isAr ? content.ctaLabelAr : content.ctaLabelFr;
  const address = isAr ? settings.addressAr || settings.addressFr || "" : settings.addressFr || "";
  const canonicalUrl = `${(originUrl || "").replace(/\/$/, "")}/s/${encodeURIComponent(site.slug)}`;
  const liveUpdatedAt = site.catalogItems.reduce(
    (latest, item) => item.updatedAt > latest ? item.updatedAt : latest,
    site.draftUpdatedAt
  ) || (/* @__PURE__ */ new Date()).toISOString();
  const visibleCatalog = site.catalogItems.filter((c) => c.isVisible).sort((a, b) => a.sortOrder - b.sortOrder);
  const visibleShowcase = site.showcaseItems.filter((s) => s.isVisible).sort((a, b) => a.sortOrder - b.sortOrder);
  const configuredSocials = extractConfiguredSocialLinks(settings.socialLinks);
  const categoryTags = Array.from(
    new Set(
      visibleCatalog.map((c) => (isAr ? c.descAr || c.descFr : c.descFr) || "").map((s) => s.trim()).filter(Boolean)
    )
  ).slice(0, 6);
  const surfacePalette = tpl.surfaceTone === "crisp_white" ? { bg: "#FAFAFA", surface: "#FFFFFF", soft: "#F4F4F5", ink: "#18181B", muted: "#52525B", line: "#E4E4E7" } : tpl.surfaceTone === "slate_technical" ? { bg: "#F3F5F8", surface: "#FFFFFF", soft: "#EBF0F5", ink: "#0F172A", muted: "#475569", line: "#CBD5E1" } : tpl.surfaceTone === "calm_mineral" ? { bg: "#F4F8F7", surface: "#FFFFFF", soft: "#EAF1EF", ink: "#14201E", muted: "#4B5E5A", line: "#D5E1DE" } : { bg: "#FBF8F5", surface: "#FFFFFF", soft: "#F4EEE7", ink: "#1F1D1B", muted: "#645C54", line: "#E6DDD3" };
  const headingFontCss = isAr ? "'Cairo',system-ui,sans-serif" : tpl.fontPairing === "condensed_sans" ? "'Barlow Condensed',system-ui,sans-serif" : tpl.fontPairing === "editorial_serif" ? "Georgia,'Times New Roman',serif" : "'Inter',system-ui,-apple-system,sans-serif";
  const bodyFontCss = isAr ? "'Cairo',system-ui,sans-serif" : "'Inter',system-ui,-apple-system,sans-serif";
  const schemaType = site.context === "medical_clinic" ? "MedicalClinic" : site.context === "legal_accounting" ? "LegalService" : site.context === "pos_inventory" && site.tradeVariant === "restaurant_menu" ? "Restaurant" : "LocalBusiness";
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": schemaType,
    name: bizName,
    description: heroSubtitle,
    url: canonicalUrl,
    telephone: settings.phone || settings.whatsapp || void 0,
    address: address ? { "@type": "PostalAddress", streetAddress: address, addressCountry: "DZ" } : void 0,
    sameAs: configuredSocials.length > 0 ? configuredSocials.map((s) => s.url) : void 0
  }).replace(/</g, "\\u003c");
  const wilayaOptionsHtml = ALGERIAN_WILAYAS.map(
    (w) => `<option value="${w.code}">${String(w.code).padStart(2, "0")} - ${escapeHtml(
      isAr ? w.nameAr : w.nameFr
    )}</option>`
  ).join("");
  const supportsQtyPick = tpl.supportsDirectOrder || tpl.submissionKind === "quote";
  const catalogCardsHtml = visibleCatalog.map((item) => {
    const title = isAr ? item.titleAr || item.titleFr : item.titleFr;
    const desc = isAr ? item.descAr || item.descFr || "" : item.descFr || "";
    const priceText = !content.showPrices || item.priceOnRequest ? isAr ? "\u0627\u0644\u0633\u0639\u0631 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628" : "Prix sur demande" : `${Math.round(item.priceCentimes / 100).toLocaleString("fr-FR")} ${escapeHtml(item.currency || "DZD")}`;
    const availLabel = item.available ? isAr ? "\u0645\u062A\u0648\u0641\u0631" : "Disponible" : isAr ? "\u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631" : "Indisponible";
    const searchHay = `${item.titleFr} ${item.titleAr || ""} ${item.descFr || ""} ${item.descAr || ""}`.toLowerCase();
    return `<article class="card interactive-card" tabindex="0" role="button" data-card-kind="catalog" data-item-id="${escapeHtml(item.id)}" data-item-title="${escapeHtml(title)}" data-item-desc="${escapeHtml(desc)}" data-item-price="${escapeHtml(priceText)}" data-item-avail="${escapeHtml(availLabel)}" data-item-available="${item.available ? "1" : "0"}" data-item-photo="${item.photoUrl ? escapeHtml(sanitizePublicHref(item.photoUrl)) : ""}" data-item-kind="${escapeHtml(item.itemKind)}" data-search-hay="${escapeHtml(searchHay)}" data-cat-tag="${escapeHtml(desc.trim())}">
        ${item.photoUrl ? `<div class="thumb-wrap"><img class="thumb" src="${escapeHtml(sanitizePublicHref(item.photoUrl))}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer" /></div>` : ""}
        <div class="card-body">
          <div class="card-meta">
            <span>${escapeHtml(desc || item.itemKind)}</span>
            <span aria-hidden="true">\xB7</span>
            <span class="avail ${item.available ? "ok" : "no"}">${escapeHtml(availLabel)}</span>
          </div>
          <h3>${escapeHtml(title)}</h3>
          <div class="card-foot">
            <strong class="price">${escapeHtml(priceText)}</strong>
            ${item.available && supportsQtyPick ? `<div class="qty-stepper" onclick="event.stopPropagation()">
                    <button type="button" class="step-btn" data-step="-1" data-target-id="${escapeHtml(item.id)}" aria-label="${isAr ? "\u0625\u0646\u0642\u0627\u0635" : "Diminuer"}">\u2212</button>
                    <input type="number" min="0" max="99" value="0" data-catalog-id="${escapeHtml(item.id)}" data-price="${item.priceOnRequest ? 0 : item.priceCentimes}" aria-label="${isAr ? "\u0627\u0644\u0643\u0645\u064A\u0629" : "Quantit\xE9"}" />
                    <button type="button" class="step-btn step-add" data-step="1" data-target-id="${escapeHtml(item.id)}" aria-label="${isAr ? "\u0625\u0636\u0627\u0641\u0629" : "Ajouter"}">+</button>
                  </div>` : `<span class="card-cta">${isAr ? "\u0639\u0631\u0636 \u0627\u0644\u062A\u0641\u0627\u0635\u064A\u0644" : "D\xE9tails \u2192"}</span>`}
          </div>
        </div>
      </article>`;
  }).join("");
  const showcaseHtml = content.showShowcaseSection && visibleShowcase.length > 0 ? `<section class="section" id="showcaseSection">
          <div class="section-head">
            <h2>${isAr ? "\u0645\u0639\u0631\u0636 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0648\u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A" : "Galerie & r\xE9alisations"}</h2>
          </div>
          <div class="grid showcase-grid">
            ${visibleShowcase.map((sh) => {
    const t = isAr ? sh.titleAr || sh.titleFr : sh.titleFr;
    const d = isAr ? sh.descAr || sh.descFr || "" : sh.descFr || "";
    const pText = sh.priceCentimes ? `${Math.round(sh.priceCentimes / 100).toLocaleString("fr-FR")} DZD` : "";
    const hay = `${sh.titleFr} ${sh.titleAr || ""} ${sh.descFr || ""}`.toLowerCase();
    return `<figure class="card interactive-card" tabindex="0" role="button" data-card-kind="showcase" data-item-title="${escapeHtml(t)}" data-item-desc="${escapeHtml(d)}" data-item-price="${escapeHtml(pText)}" data-item-photo="${escapeHtml(sanitizePublicHref(sh.photoUrl))}" data-search-hay="${escapeHtml(hay)}">
                  <div class="thumb-wrap"><img class="thumb" src="${escapeHtml(sanitizePublicHref(sh.photoUrl))}" alt="${escapeHtml(t)}" loading="lazy" referrerpolicy="no-referrer" /></div>
                  <figcaption class="card-body">
                    <h3>${escapeHtml(t)}</h3>
                    ${d ? `<p class="muted">${escapeHtml(d)}</p>` : ""}
                    ${pText ? `<strong class="price">${escapeHtml(pText)}</strong>` : ""}
                  </figcaption>
                </figure>`;
  }).join("")}
          </div>
        </section>` : "";
  const hoursListHtml = content.showHoursSection ? `<div class="hours-drawer" id="hoursPanel" hidden>
        <div class="hours-grid">
          ${Object.entries(settings.hours || {}).map(
    ([day, slot]) => `<div class="hour-row"><span class="hour-day">${escapeHtml(day)}</span><span class="tabular">${slot.closed ? isAr ? "\u0645\u063A\u0644\u0642" : "Ferm\xE9" : `${escapeHtml(slot.open)}\u2013${escapeHtml(slot.close)}`}</span></div>`
  ).join("")}
        </div>
      </div>` : "";
  const highlightsHtml = `<div class="highlights-grid">
    ${tpl.highlights.map(
    (hl) => `<div class="highlight-card">
          <div class="hl-title">${escapeHtml(isAr ? hl.titleAr : hl.titleFr)}</div>
          <div class="hl-meta">${escapeHtml(isAr ? hl.metaAr : hl.metaFr)}</div>
        </div>`
  ).join("")}
  </div>`;
  const headerSocialsHtml = configuredSocials.slice(0, 5).map(
    (soc) => `<a class="social-icon-btn" href="${escapeHtml(soc.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(soc.label)}" data-feedback="${escapeHtml(soc.label)}">${renderSocialGlyphSvg(soc.key)}</a>`
  ).join("");
  const footerSocialsHtml = configuredSocials.length > 0 ? `<div class="footer-socials" aria-label="${isAr ? "\u0631\u0648\u0627\u0628\u0637 \u0627\u0644\u062A\u0648\u0627\u0635\u0644 \u0627\u0644\u0627\u062C\u062A\u0645\u0627\u0639\u064A" : "R\xE9seaux sociaux"}">
          ${configuredSocials.map(
    (soc) => `<a class="social-pill-link" href="${escapeHtml(soc.url)}" target="_blank" rel="noopener noreferrer" data-feedback="${escapeHtml(soc.label)}">${renderSocialGlyphSvg(soc.key)}<span>${escapeHtml(soc.label)}</span></a>`
  ).join("")}
        </div>` : "";
  const deliveryRatesJson = JSON.stringify(settings.wilayaDeliveryFees || {}).replace(/</g, "\\u003c");
  const waNumber = (settings.whatsapp || "").replace(/[^0-9]/g, "");
  const madeByLabel = isAr ? "\u0635\u064F\u0645\u0645 \u0639\u0628\u0631 Atrium" : "Con\xE7u avec Atrium";
  return `<!doctype html>
<html lang="${isAr ? "ar" : "fr"}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(bizName)}</title>
  <meta name="description" content="${escapeHtml(heroSubtitle)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:title" content="${escapeHtml(bizName)}" />
  <meta property="og:description" content="${escapeHtml(heroSubtitle)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  ${content.coverUrl ? `<meta property="og:image" content="${escapeHtml(sanitizePublicHref(content.coverUrl))}" />` : ""}
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    @font-face{font-family:'Barlow Condensed';src:url('/fonts/BarlowCondensed-Bold.woff2') format('woff2');font-weight:700;font-display:swap}
    @font-face{font-family:'Barlow Condensed';src:url('/fonts/BarlowCondensed-Medium.woff2') format('woff2');font-weight:500;font-display:swap}
    @font-face{font-family:'Cairo';src:url('/fonts/Cairo-arabic.woff2') format('woff2');font-weight:400 700;font-display:swap}
    :root{--accent:${escapeHtml(content.accentHex || tpl.accentHex)};--bg:${surfacePalette.bg};--surface:${surfacePalette.surface};--soft:${surfacePalette.soft};--ink:${surfacePalette.ink};--muted:${surfacePalette.muted};--line:${surfacePalette.line}}
    *{box-sizing:border-box}
    html{scroll-behavior:smooth}
    body{margin:0;font-family:${bodyFontCss};background:var(--bg);color:var(--ink);line-height:1.6;-webkit-font-smoothing:antialiased}
    .tabular{font-variant-numeric:tabular-nums}
    .wrap{max-width:1120px;margin:0 auto;padding:16px 20px 40px}
    .topbar{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(10px);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
    .brand{display:flex;align-items:center;gap:10px;font-weight:700;font-size:1.05rem;white-space:nowrap;text-decoration:none;color:var(--ink)}
    .brand img{width:38px;height:38px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
    .brand-monogram{width:38px;height:38px;border-radius:10px;background:var(--accent);color:#fff;display:grid;place-items:center;font-weight:700;font-size:.85rem}
    .search-wrap{position:relative;flex:1 1 240px;max-width:380px}
    .search-icon{position:absolute;top:50%;transform:translateY(-50%);inset-inline-start:12px;color:var(--muted);pointer-events:none;display:flex}
    .search-input{width:100%;height:42px;padding-inline:38px 36px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);font:inherit;font-size:.9rem;transition:border-color 150ms ease,box-shadow 150ms ease}
    .search-input:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 16%,transparent)}
    .search-clear{position:absolute;top:50%;transform:translateY(-50%);inset-inline-end:8px;width:28px;height:28px;border-radius:8px;border:0;background:transparent;color:var(--muted);cursor:pointer;display:none;place-items:center;font-size:1rem}
    .search-clear.visible{display:grid}
    .top-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .social-icon-btn{width:40px;height:40px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);display:grid;place-items:center;text-decoration:none;transition:transform 150ms cubic-bezier(.16,1,.3,1),border-color 150ms ease}
    .social-icon-btn:hover{border-color:var(--accent);color:var(--accent);transform:translateY(-1px)}
    .social-icon-btn:active{transform:scale(.95)}
    .nav-link{text-decoration:none;color:var(--ink);min-height:40px;padding:0 12px;border:1px solid var(--line);border-radius:10px;font-size:.84rem;font-weight:600;display:inline-flex;align-items:center;background:var(--surface);white-space:nowrap;transition:transform 150ms ease,border-color 150ms ease}
    .nav-link:hover{border-color:var(--accent)}
    .nav-link:active{transform:scale(.97)}
    .hero{margin:24px 0;background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:clamp(24px,4vw,42px)}
    .hero.split{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:28px;align-items:center}
    .hero.editorial{text-align:center}
    .hero.editorial .hero-inner{max-width:68ch;margin:0 auto}
    .hero.editorial .actions{justify-content:center}
    .kicker{font-size:.82rem;font-weight:600;color:var(--muted);margin-bottom:10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    .hero.editorial .kicker{justify-content:center}
    .kicker strong{color:var(--accent);font-weight:700}
    h1,h2,h3{font-family:${headingFontCss};margin:0}
    .hero h1{font-size:clamp(1.85rem,3.6vw,2.85rem);line-height:1.12;letter-spacing:-0.015em;text-wrap:balance;margin-bottom:14px}
    .hero p{margin:0 0 12px;color:var(--muted);font-size:1rem;max-width:64ch}
    .hero.editorial p{margin-inline:auto}
    .hero-about{font-size:.9rem;opacity:.88}
    .actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
    .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 20px;border-radius:12px;border:1px solid transparent;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;font-size:.92rem;white-space:nowrap;transition:transform 150ms cubic-bezier(.16,1,.3,1),background-color 150ms ease,border-color 150ms ease}
    .btn:active{transform:scale(.97)}
    .btn:focus-visible,.interactive-card:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
    .btn-primary{background:var(--accent);color:#fff}
    .btn-primary:hover{filter:brightness(1.06)}
    .btn-outline{background:var(--surface);color:var(--ink);border-color:var(--line)}
    .btn-outline:hover{border-color:var(--accent)}
    .hero-rail{background:var(--soft);border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:12px}
    .hero-rail-title{font-size:.82rem;font-weight:700;color:var(--muted)}
    .highlights-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin:24px 0}
    .highlight-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px}
    .hero-rail .highlight-card{background:var(--surface);padding:12px 14px;border-radius:12px}
    .hl-title{font-weight:700;font-size:.92rem;margin-bottom:4px}
    .hl-meta{font-size:.82rem;color:var(--muted)}
    .hours-drawer{margin-top:16px;background:var(--soft);border:1px solid var(--line);border-radius:14px;padding:14px}
    .hours-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}
    .hour-row{display:flex;justify-content:space-between;gap:8px;font-size:.82rem;padding:4px 8px;background:var(--surface);border-radius:8px;border:1px solid var(--line)}
    .hour-day{font-weight:700;text-transform:uppercase;color:var(--muted)}
    .section{margin:36px 0}
    .section-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:16px}
    .section-head h2{font-size:clamp(1.3rem,2.2vw,1.7rem)}
    .filter-bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
    .filter-tab{min-height:38px;padding:6px 14px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font:inherit;font-size:.84rem;font-weight:600;cursor:pointer;transition:transform 150ms ease,background-color 150ms ease,color 150ms ease}
    .filter-tab:active{transform:scale(.96)}
    .filter-tab.active{background:var(--accent);border-color:var(--accent);color:#fff}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(255px,1fr));gap:18px}
    .card{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:transform 160ms cubic-bezier(.16,1,.3,1),box-shadow 160ms ease,border-color 160ms ease}
    .interactive-card{cursor:pointer}
    .interactive-card:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--accent) 45%,var(--line));box-shadow:0 10px 24px rgba(15,23,42,.06)}
    .interactive-card:active{transform:scale(.99)}
    .thumb-wrap{aspect-ratio:4/3;background:var(--soft);overflow:hidden}
    .thumb{width:100%;height:100%;object-fit:cover;display:block}
    .card-body{padding:16px;display:flex;flex-direction:column;gap:10px;flex:1}
    .card-meta{display:flex;align-items:center;gap:6px;font-size:.78rem;color:var(--muted)}
    .card-body h3{font-size:1.05rem;line-height:1.3}
    .muted{color:var(--muted);font-size:.86rem;margin:0}
    .avail{font-weight:600;white-space:nowrap}
    .avail.ok{color:#047857}.avail.no{color:#B91C1C}
    .card-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:12px;border-top:1px solid var(--line)}
    .price{font-variant-numeric:tabular-nums;color:var(--accent);font-size:.98rem}
    .card-cta{font-size:.8rem;font-weight:600;color:var(--muted)}
    .qty-stepper{display:inline-flex;align-items:center;gap:4px}
    .step-btn{width:34px;height:34px;border-radius:9px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font-weight:700;font-size:1rem;cursor:pointer;display:grid;place-items:center;transition:transform 120ms ease}
    .step-btn.step-add{background:var(--accent);border-color:var(--accent);color:#fff}
    .step-btn:active{transform:scale(.9)}
    .qty-stepper input{width:46px;height:34px;padding:0 4px;text-align:center;border:1px solid var(--line);border-radius:9px;background:var(--soft);font:inherit;font-size:.86rem;font-weight:700;font-variant-numeric:tabular-nums}
    .empty-search{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:28px;text-align:center;display:none}
    .empty-search.visible{display:block}
    .tracker-box{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:20px;display:grid;gap:12px}
    .tracker-row{display:flex;flex-wrap:wrap;gap:10px}
    .tracker-row input{flex:1 1 200px}
    form.box{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:24px;display:grid;gap:14px}
    .row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
    label.field{display:grid;gap:6px;font-size:.86rem;font-weight:600}
    input,select,textarea{font:inherit;min-height:44px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink)}
    textarea{min-height:92px}
    .selected-banner{display:none;padding:10px 14px;border-radius:10px;background:var(--soft);border:1px solid var(--line);font-size:.86rem;font-weight:600;justify-content:space-between;align-items:center;gap:10px}
    .selected-banner.visible{display:flex}
    .hp{position:absolute;left:-9999px;opacity:0}
    .notice{font-size:.84rem;color:var(--muted)}
    .status-box{padding:12px 14px;border-radius:10px;background:#ECFDF5;color:#065F46;display:none}
    .status-box.err{background:#FEF2F2;color:#991B1B}
    .floating-cart{position:sticky;bottom:14px;z-index:18;margin:18px auto 0;max-width:520px;background:var(--ink);color:#fff;border-radius:14px;padding:12px 16px;display:none;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 16px 32px rgba(15,23,42,.22)}
    .floating-cart.visible{display:flex}
    .toast{position:fixed;bottom:20px;inset-inline-end:20px;z-index:60;background:var(--ink);color:#fff;padding:11px 16px;border-radius:12px;font-size:.86rem;font-weight:600;box-shadow:0 14px 30px rgba(0,0,0,.22);opacity:0;transform:translateY(10px);pointer-events:none;transition:opacity 180ms ease,transform 180ms ease}
    .toast.show{opacity:1;transform:translateY(0)}
    .modal-backdrop{position:fixed;inset:0;z-index:50;background:rgba(15,23,42,.52);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:16px}
    .modal-backdrop.open{display:flex}
    .modal-card{width:100%;max-width:480px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:20px;padding:22px;display:grid;gap:14px;max-height:90vh;overflow:auto;box-shadow:0 24px 60px rgba(15,23,42,.24)}
    .modal-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
    .modal-close{width:36px;height:36px;border-radius:10px;border:1px solid var(--line);background:var(--soft);color:var(--ink);cursor:pointer;font-size:1.1rem;display:grid;place-items:center}
    .modal-img{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:12px;background:var(--soft)}
    footer{margin-top:44px;padding-top:22px;border-top:1px solid var(--line);font-size:.84rem;color:var(--muted);display:grid;gap:14px}
    .footer-top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center}
    .footer-socials{display:flex;flex-wrap:wrap;gap:8px}
    .social-pill-link{min-height:36px;padding:6px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;font-size:.82rem;font-weight:600;display:inline-flex;align-items:center;gap:7px;transition:transform 150ms ease,border-color 150ms ease}
    .social-pill-link:hover{border-color:var(--accent);color:var(--accent)}
    .footer-bottom{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding-top:10px;border-top:1px solid var(--line)}
    .atrium-badge{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;font-size:.8rem;font-weight:600;transition:border-color 150ms ease,transform 150ms ease}
    .atrium-badge:hover{border-color:var(--accent);transform:translateY(-1px)}
    .atrium-dot{width:8px;height:8px;border-radius:3px;background:var(--accent);display:inline-block}
    @media (max-width:780px){
      .hero.split{grid-template-columns:1fr}
      .search-wrap{order:3;max-width:none;flex-basis:100%}
    }
    @media (prefers-reduced-motion:reduce){
      *{transition:none!important;scroll-behavior:auto!important}
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <a class="brand" href="/s/${encodeURIComponent(site.slug)}?lang=${lang}">
        ${content.logoUrl ? `<img src="${escapeHtml(sanitizePublicHref(content.logoUrl))}" alt="${escapeHtml(bizName)}" referrerpolicy="no-referrer" />` : `<span class="brand-monogram" aria-hidden="true">${escapeHtml(bizName.slice(0, 2).toUpperCase())}</span>`}
        <span>${escapeHtml(bizName)}</span>
      </a>

      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        </span>
        <input id="siteSearchInput" class="search-input" type="search" placeholder="${isAr ? "\u0627\u0628\u062D\u062B \u0639\u0646 \u0645\u0646\u062A\u062C \u0623\u0648 \u062E\u062F\u0645\u0629..." : "Rechercher un article, service..."}" aria-label="${isAr ? "\u0628\u062D\u062B" : "Rechercher"}" />
        <button id="siteSearchClear" class="search-clear" type="button" aria-label="${isAr ? "\u0645\u0633\u062D \u0627\u0644\u0628\u062D\u062B" : "Effacer la recherche"}">\xD7</button>
      </div>

      <nav class="top-actions" aria-label="${isAr ? "\u0631\u0648\u0627\u0628\u0637 \u0633\u0631\u064A\u0639\u0629" : "Actions rapides"}">
        ${headerSocialsHtml}
        <a class="nav-link" href="/s/${encodeURIComponent(site.slug)}?lang=${isAr ? "fr" : "ar"}">${isAr ? "FR" : "\u0627\u0644\u0639\u0631\u0628\u064A\u0629"}</a>
        <a class="nav-link" href="/s/${encodeURIComponent(site.slug)}/track?lang=${lang}">${isAr ? "\u062A\u062A\u0628\u0639 \u0627\u0644\u0637\u0644\u0628" : "Suivi"}</a>
      </nav>
    </header>

    <section class="hero ${tpl.heroStyle === "split_feature" ? "split" : tpl.heroStyle === "editorial_center" ? "editorial" : ""}">
      <div class="hero-inner">
        <div class="kicker">
          <strong>${escapeHtml(isAr ? tpl.kickerAr : tpl.kickerFr)}</strong>
          ${address ? `<span aria-hidden="true">\xB7</span><span>${escapeHtml(address)}</span>` : ""}
        </div>
        <h1>${escapeHtml(heroTitle)}</h1>
        <p>${escapeHtml(heroSubtitle)}</p>
        <p class="hero-about">${escapeHtml(aboutText)}</p>
        <div class="actions">
          <a href="#request-form" class="btn btn-primary" data-feedback="${escapeHtml(ctaLabel)}">${escapeHtml(ctaLabel)}</a>
          ${waNumber && content.allowWhatsappDirect ? `<a href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" data-feedback="WhatsApp" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'whatsapp'}))">WhatsApp</a>` : ""}
          ${settings.phone ? `<a href="tel:${escapeHtml(settings.phone)}" class="btn btn-outline tabular" data-feedback="${escapeHtml(settings.phone)}" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'call'}))">${escapeHtml(settings.phone)}</a>` : ""}
          ${content.showHoursSection ? `<button type="button" id="hoursToggleBtn" class="btn btn-outline" aria-expanded="false">${isAr ? "\u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0639\u0645\u0644" : "Horaires"}</button>` : ""}
        </div>
        ${hoursListHtml}
      </div>
      ${tpl.heroStyle === "split_feature" ? `<aside class="hero-rail" aria-label="${escapeHtml(isAr ? tpl.highlightsHeadingAr : tpl.highlightsHeadingFr)}">
              <div class="hero-rail-title">${escapeHtml(isAr ? tpl.highlightsHeadingAr : tpl.highlightsHeadingFr)}</div>
              ${tpl.highlights.map(
    (hl) => `<div class="highlight-card">
                    <div class="hl-title">${escapeHtml(isAr ? hl.titleAr : hl.titleFr)}</div>
                    <div class="hl-meta">${escapeHtml(isAr ? hl.metaAr : hl.metaFr)}</div>
                  </div>`
  ).join("")}
            </aside>` : ""}
    </section>

    ${tpl.heroStyle !== "split_feature" ? highlightsHtml : ""}

    ${site.context === "logistics_delivery" ? `<section class="section">
            <div class="section-head">
              <h2>${isAr ? "\u062A\u062A\u0628\u0639 \u0627\u0644\u0637\u0631\u0648\u062F \u0627\u0644\u0641\u0648\u0631\u064A" : "Suivi colis en direct"}</h2>
            </div>
            <div class="tracker-box">
              <div class="tracker-row">
                <input id="inlineTrackInput" type="text" placeholder="${isAr ? "\u0623\u062F\u062E\u0644 \u0631\u0642\u0645 \u0627\u0644\u062A\u062A\u0628\u0639 \u0623\u0648 \u0627\u0644\u0645\u0631\u062C\u0639..." : "Entrez votre n\xB0 colis ou r\xE9f\xE9rence WEB-..."}" />
                <button type="button" id="inlineTrackBtn" class="btn btn-primary">${isAr ? "\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062D\u0627\u0644\u0629" : "V\xE9rifier"}</button>
              </div>
              <div id="inlineTrackResult" class="status-box"></div>
            </div>
          </section>` : ""}

    ${visibleCatalog.length > 0 ? `<section class="section" id="catalogSection">
            <div class="section-head">
              <h2>${escapeHtml(isAr ? tpl.catalogHeadingAr : tpl.catalogHeadingFr)} <span id="catalogCountLabel" class="notice tabular">(${visibleCatalog.length})</span></h2>
              <span class="notice">${isAr ? "\u0622\u062E\u0631 \u062A\u062D\u062F\u064A\u062B \u0644\u0644\u0623\u0633\u0639\u0627\u0631 \u0648\u0627\u0644\u062A\u0648\u0641\u0631:" : "Tarifs & disponibilit\xE9s actualis\xE9s :"} ${escapeHtml(new Date(liveUpdatedAt).toLocaleString(isAr ? "ar-DZ" : "fr-DZ"))}</span>
            </div>
            ${categoryTags.length > 1 ? `<div class="filter-bar" role="tablist" aria-label="${isAr ? "\u062A\u0635\u0646\u064A\u0641 \u0627\u0644\u0639\u0646\u0627\u0635\u0631" : "Cat\xE9gories"}">
                    <button type="button" class="filter-tab active" data-cat-filter="all">${isAr ? "\u0627\u0644\u0643\u0644" : "Tous"}</button>
                    ${categoryTags.map(
    (tag) => `<button type="button" class="filter-tab" data-cat-filter="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
  ).join("")}
                  </div>` : ""}
            <div class="grid" id="catalogGrid">${catalogCardsHtml}</div>
            <div class="empty-search" id="emptySearchBox">
              <p>${isAr ? "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0639\u0646\u0627\u0635\u0631 \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0628\u062D\u062B\u0643." : "Aucun article ne correspond \xE0 votre recherche."}</p>
              <button type="button" class="btn btn-primary" id="resetSearchBtn">${isAr ? "\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0627\u0644\u0628\u062D\u062B" : "R\xE9initialiser"}</button>
            </div>
          </section>` : ""}

    ${showcaseHtml}

    <div class="floating-cart" id="floatingCartBar">
      <span id="floatingCartText" class="tabular"></span>
      <a href="#request-form" class="btn btn-primary" style="min-height:36px;padding:6px 14px">${escapeHtml(ctaLabel)}</a>
    </div>

    <section class="section" id="request-form">
      <div class="section-head">
        <h2>${escapeHtml(ctaLabel)}</h2>
      </div>
      <form class="box" id="pubForm">
        <input class="hp" name="website_hp" tabindex="-1" autocomplete="off" />
        <div id="selectedItemBanner" class="selected-banner">
          <span id="selectedItemLabel"></span>
          <button type="button" id="clearSelectedItemBtn" class="modal-close" aria-label="Clear">\xD7</button>
        </div>
        <div class="row2">
          <label class="field">${isAr ? "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 *" : "Nom complet *"}
            <input name="customerName" required minlength="2" />
          </label>
          <label class="field">${isAr ? "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 *" : "T\xE9l\xE9phone *"}
            <input name="customerPhone" required minlength="8" />
          </label>
        </div>
        ${site.context === "project_milestone" ? `<label class="field">${isAr ? "\u0646\u0648\u0639 \u0627\u0644\u062A\u0633\u062C\u064A\u0644 / \u0627\u0644\u0637\u0644\u0628" : "Type de demande / candidature"}
                <select name="signupType">
                  <option value="talent">${isAr ? "\u062A\u0631\u0634\u062D \u0645\u0646\u0634\u0637 / \u0645\u0636\u064A\u0641\u0629 (\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u0645\u0648\u0627\u0647\u0628)" : "Candidature Animateur / H\xF4tesse (Portail Talents)"}</option>
                  <option value="client_brief">${isAr ? "\u0637\u0644\u0628 \u0639\u0631\u0636 \u0633\u0639\u0631 / \u062A\u0641\u0639\u064A\u0644 \u0645\u064A\u062F\u0627\u0646\u064A" : "Demande Client / Brief Activation"}</option>
                </select>
              </label>` : ""}
        ${!tpl.isRegulatedLight ? `<div class="row2">
                <label class="field">${isAr ? "\u0627\u0644\u0648\u0644\u0627\u064A\u0629" : "Wilaya"}
                  <select name="wilayaCode" id="wilayaSelect">
                    <option value="">\u2014</option>
                    ${wilayaOptionsHtml}
                  </select>
                </label>
                <label class="field">${isAr ? "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645" : "Mode"}
                  <select name="deliveryMode" id="deliveryModeSelect">
                    ${settings.shippingOptions.pickup ? `<option value="pickup">${isAr ? "\u0627\u0633\u062A\u0644\u0627\u0645 \u0645\u0646 \u0627\u0644\u0645\u062D\u0644" : "Retrait sur place"}</option>` : ""}
                    ${settings.shippingOptions.localDelivery ? `<option value="local_delivery">${isAr ? "\u062A\u0648\u0635\u064A\u0644 \u0645\u062D\u0644\u064A" : "Livraison locale"}</option>` : ""}
                    ${settings.shippingOptions.wilayaCourier ? `<option value="wilaya_courier">${isAr ? "\u062A\u0648\u0635\u064A\u0644 \u0639\u0628\u0631 \u0627\u0644\u0648\u0644\u0627\u064A\u0627\u062A (\u0627\u0644\u062F\u0641\u0639 \u0639\u0646\u062F \u0627\u0644\u0627\u0633\u062A\u0644\u0627\u0645)" : "Livraison wilaya (COD)"}</option>` : ""}
                    ${!tpl.supportsDirectOrder ? `<option value="none">${isAr ? "\u0627\u0633\u062A\u0634\u0627\u0631\u0629 / \u062D\u062C\u0632 \u0641\u0642\u0637" : "Rendez-vous / Devis"}</option>` : ""}
                  </select>
                </label>
              </div>` : `<label class="field">${isAr ? "\u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0623\u0648 \u0627\u0644\u0641\u062A\u0631\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629" : "Date ou cr\xE9neau souhait\xE9"}
                <input name="preferredDate" type="date" />
              </label>`}
        ${!tpl.isRegulatedLight ? `<label class="field">${isAr ? "\u0645\u0644\u0627\u062D\u0638\u0627\u062A \u0625\u0636\u0627\u0641\u064A\u0629" : "Pr\xE9cisions / Message"}
                <textarea name="notes" id="pubNotesInput" rows="3"></textarea>
              </label>` : ""}
        ${!tpl.isRegulatedLight && tpl.supportsDirectOrder ? `<div style="display:grid;gap:6px">
                <label class="field" for="voucherCodeInput">${isAr ? "\u0631\u0645\u0632 \u0627\u0644\u0642\u0633\u064A\u0645\u0629 \u0623\u0648 \u0627\u0644\u0645\u0643\u0627\u0641\u0623\u0629 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)" : "Code promo / Bon fid\xE9lit\xE9 (optionnel)"}</label>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <input id="voucherCodeInput" name="voucherCode" placeholder="${isAr ? "\u0645\u062B\u0627\u0644: ATR-1234" : "Ex: ATR-1234"}" style="flex:1 1 180px;text-transform:uppercase" />
                  <button type="button" id="applyVoucherBtn" class="btn btn-outline">${isAr ? "\u062A\u0637\u0628\u064A\u0642" : "Appliquer"}</button>
                </div>
                <div id="voucherStatusMsg" class="notice"></div>
              </div>` : ""}
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:.84rem">
          <input type="checkbox" name="consentGiven" required checked style="min-height:auto;margin-top:3px" />
          <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
        </label>
        <div id="orderSummaryLine" class="notice tabular"></div>
        <button class="btn btn-primary" type="submit">${escapeHtml(ctaLabel)}</button>
        <div id="formResult" class="status-box"></div>
      </form>
    </section>

    <footer>
      <div class="footer-top">
        <span>${escapeHtml(bizName)}${address ? ` \xB7 ${escapeHtml(address)}` : ""}</span>
        <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
      </div>
      ${footerSocialsHtml}
      <div class="footer-bottom">
        <span>\xA9 ${(/* @__PURE__ */ new Date()).getUTCFullYear()} ${escapeHtml(bizName)}</span>
        <a class="atrium-badge" href="https://atrium.dz" target="_blank" rel="noopener noreferrer" data-feedback="Atrium">
          <span class="atrium-dot" aria-hidden="true"></span>
          <span>${escapeHtml(madeByLabel)}</span>
        </a>
      </div>
    </footer>
  </div>

  <div class="modal-backdrop" id="itemDetailModal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <div id="modalMeta" class="card-meta"></div>
          <h3 id="modalTitle" style="font-size:1.25rem;margin-top:4px"></h3>
        </div>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="${isAr ? "\u0625\u063A\u0644\u0627\u0642" : "Fermer"}">\xD7</button>
      </div>
      <img id="modalImg" class="modal-img" alt="" hidden referrerpolicy="no-referrer" />
      <p id="modalDesc" class="muted"></p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding-top:10px;border-top:1px solid var(--line)">
        <strong id="modalPrice" class="price tabular"></strong>
        <button type="button" id="modalActionBtn" class="btn btn-primary"></button>
      </div>
    </div>
  </div>

  <div id="siteToast" class="toast" role="status" aria-live="polite"></div>

  <script>
    (function(){
      var fees = ${deliveryRatesJson};
      var isAr = ${isAr ? "true" : "false"};
      var supportsQtyPick = ${supportsQtyPick ? "true" : "false"};
      var form = document.getElementById('pubForm');
      var resBox = document.getElementById('formResult');
      var sumLine = document.getElementById('orderSummaryLine');
      var toastEl = document.getElementById('siteToast');
      var toastTimer = null;
      var activeCat = 'all';
      var modal = document.getElementById('itemDetailModal');
      var modalTargetItem = null;
      var appliedVoucher = null;

      function showToastMsg(msg){
        if (!toastEl || !msg) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, 2200);
      }

      function computeCartSubtotalCentimes(){
        var inputs = document.querySelectorAll('input[data-catalog-id]');
        var sub = 0;
        var totalQty = 0;
        inputs.forEach(function(el){
          var q = Math.max(0, Number(el.value || 0));
          var p = Math.max(0, Number(el.getAttribute('data-price') || 0));
          totalQty += q;
          sub += q * p;
        });
        return { sub: sub, totalQty: totalQty };
      }

      function updateSummary(){
        var cart = computeCartSubtotalCentimes();
        var sub = cart.sub;
        var totalQty = cart.totalQty;
        var discount = appliedVoucher ? Math.min(sub, Number(appliedVoucher.discountCentimes || 0)) : 0;
        var netSub = Math.max(0, sub - discount);
        var modeEl = document.getElementById('deliveryModeSelect');
        var wEl = document.getElementById('wilayaSelect');
        var fee = 0;
        if (modeEl && modeEl.value === 'wilaya_courier' && wEl && wEl.value) {
          fee = Number(fees[String(wEl.value)] || 60000);
        }
        var totalTxt = Math.round((netSub + fee) / 100).toLocaleString('fr-FR') + ' DZD';
        if (sub > 0 || fee > 0) {
          var discLabel = discount > 0
            ? (' \xB7 -' + Math.round(discount / 100).toLocaleString('fr-FR') + ' DZD')
            : '';
          sumLine.textContent = (isAr ? '\u0627\u0644\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A: ' : 'Total estim\xE9 : ') + totalTxt + discLabel;
        } else {
          sumLine.textContent = '';
        }
        var floatBar = document.getElementById('floatingCartBar');
        var floatTxt = document.getElementById('floatingCartText');
        if (floatBar && floatTxt) {
          if (totalQty > 0) {
            floatBar.classList.add('visible');
            floatTxt.textContent = totalQty + '\xD7 \xB7 ' + totalTxt;
          } else {
            floatBar.classList.remove('visible');
          }
        }
      }

      function applySearchAndFilter(){
        var input = document.getElementById('siteSearchInput');
        var clearBtn = document.getElementById('siteSearchClear');
        var q = (input ? input.value : '').trim().toLowerCase();
        if (clearBtn) clearBtn.classList.toggle('visible', q.length > 0);
        var visibleCount = 0;
        document.querySelectorAll('#catalogGrid [data-card-kind="catalog"]').forEach(function(card){
          var hay = card.getAttribute('data-search-hay') || '';
          var tag = card.getAttribute('data-cat-tag') || '';
          var matchSearch = !q || hay.indexOf(q) !== -1;
          var matchCat = activeCat === 'all' || tag === activeCat;
          var show = matchSearch && matchCat;
          card.style.display = show ? '' : 'none';
          if (show) visibleCount += 1;
        });
        document.querySelectorAll('#showcaseSection [data-card-kind="showcase"]').forEach(function(card){
          var hay = card.getAttribute('data-search-hay') || '';
          card.style.display = (!q || hay.indexOf(q) !== -1) ? '' : 'none';
        });
        var countEl = document.getElementById('catalogCountLabel');
        if (countEl) countEl.textContent = '(' + visibleCount + ')';
        var emptyBox = document.getElementById('emptySearchBox');
        if (emptyBox) emptyBox.classList.toggle('visible', visibleCount === 0);
      }

      var searchInput = document.getElementById('siteSearchInput');
      if (searchInput) {
        searchInput.addEventListener('input', applySearchAndFilter);
        searchInput.addEventListener('keydown', function(e){
          if (e.key === 'Escape') {
            searchInput.value = '';
            applySearchAndFilter();
          }
        });
      }
      var clearSearchBtn = document.getElementById('siteSearchClear');
      if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener('click', function(){
          searchInput.value = '';
          applySearchAndFilter();
          showToastMsg(isAr ? '\u062A\u0645 \u0645\u0633\u062D \u0627\u0644\u0628\u062D\u062B' : 'Recherche r\xE9initialis\xE9e');
        });
      }
      var resetSearchBtn = document.getElementById('resetSearchBtn');
      if (resetSearchBtn && searchInput) {
        resetSearchBtn.addEventListener('click', function(){
          searchInput.value = '';
          activeCat = 'all';
          document.querySelectorAll('.filter-tab').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-cat-filter') === 'all'); });
          applySearchAndFilter();
        });
      }

      document.querySelectorAll('.filter-tab').forEach(function(btn){
        btn.addEventListener('click', function(){
          activeCat = btn.getAttribute('data-cat-filter') || 'all';
          document.querySelectorAll('.filter-tab').forEach(function(b){ b.classList.remove('active'); });
          btn.classList.add('active');
          applySearchAndFilter();
          showToastMsg(btn.textContent || '');
        });
      });

      var hoursBtn = document.getElementById('hoursToggleBtn');
      var hoursPanel = document.getElementById('hoursPanel');
      if (hoursBtn && hoursPanel) {
        hoursBtn.addEventListener('click', function(){
          var isHidden = hoursPanel.hasAttribute('hidden');
          if (isHidden) hoursPanel.removeAttribute('hidden');
          else hoursPanel.setAttribute('hidden', '');
          hoursBtn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
          showToastMsg(isAr ? '\u0623\u0648\u0642\u0627\u062A \u0627\u0644\u0639\u0645\u0644' : 'Horaires du jour');
        });
      }

      document.querySelectorAll('.step-btn').forEach(function(btn){
        btn.addEventListener('click', function(ev){
          ev.stopPropagation();
          var targetId = btn.getAttribute('data-target-id');
          var delta = Number(btn.getAttribute('data-step') || 0);
          var inp = document.querySelector('input[data-catalog-id="' + targetId + '"]');
          if (!inp) return;
          var next = Math.max(0, Math.min(99, Number(inp.value || 0) + delta));
          inp.value = String(next);
          updateSummary();
          showToastMsg(delta > 0 ? (isAr ? '\u062A\u0645\u062A \u0627\u0644\u0625\u0636\u0627\u0641\u0629 \u0644\u0644\u0637\u0644\u0628' : 'Ajout\xE9 \xE0 votre demande') : (isAr ? '\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0643\u0645\u064A\u0629' : 'Quantit\xE9 mise \xE0 jour'));
        });
      });

      function openCardModal(card){
        if (!modal) return;
        var kind = card.getAttribute('data-card-kind');
        var itemId = card.getAttribute('data-item-id') || '';
        var title = card.getAttribute('data-item-title') || '';
        var desc = card.getAttribute('data-item-desc') || '';
        var price = card.getAttribute('data-item-price') || '';
        var avail = card.getAttribute('data-item-avail') || '';
        var isAvailable = card.getAttribute('data-item-available') !== '0';
        var photo = card.getAttribute('data-item-photo') || '';

        modalTargetItem = { kind: kind, id: itemId, title: title, available: isAvailable };
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalDesc').textContent = desc;
        document.getElementById('modalPrice').textContent = price;
        document.getElementById('modalMeta').textContent = avail ? avail : (isAr ? '\u0645\u0639\u0631\u0636 \u0627\u0644\u0623\u0639\u0645\u0627\u0644' : 'R\xE9alisation');
        var imgEl = document.getElementById('modalImg');
        if (photo) {
          imgEl.src = photo;
          imgEl.alt = title;
          imgEl.removeAttribute('hidden');
        } else {
          imgEl.setAttribute('hidden', '');
        }
        var actBtn = document.getElementById('modalActionBtn');
        if (kind === 'catalog' && supportsQtyPick && isAvailable) {
          actBtn.textContent = isAr ? '\u0625\u0636\u0627\u0641\u0629 \u0644\u0644\u0637\u0644\u0628' : 'Ajouter \xE0 ma commande';
        } else {
          actBtn.textContent = isAr ? '\u0627\u062E\u062A\u064A\u0627\u0631 \u0648\u0637\u0644\u0628' : 'S\xE9lectionner & demander';
        }
        modal.classList.add('open');
      }

      document.querySelectorAll('.interactive-card').forEach(function(card){
        card.addEventListener('click', function(){ openCardModal(card); });
        card.addEventListener('keydown', function(ev){
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            openCardModal(card);
          }
        });
      });

      var closeModal = function(){ if (modal) modal.classList.remove('open'); };
      var modalCloseBtn = document.getElementById('modalCloseBtn');
      if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
      if (modal) {
        modal.addEventListener('click', function(ev){ if (ev.target === modal) closeModal(); });
      }
      var modalActionBtn = document.getElementById('modalActionBtn');
      if (modalActionBtn) {
        modalActionBtn.addEventListener('click', function(){
          if (!modalTargetItem) return;
          if (modalTargetItem.kind === 'catalog' && supportsQtyPick && modalTargetItem.available) {
            var inp = document.querySelector('input[data-catalog-id="' + modalTargetItem.id + '"]');
            if (inp) {
              inp.value = String(Math.min(99, Number(inp.value || 0) + 1));
              updateSummary();
              showToastMsg((isAr ? '\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 ' : 'Ajout\xE9 : ') + modalTargetItem.title);
            }
          } else {
            var banner = document.getElementById('selectedItemBanner');
            var labelEl = document.getElementById('selectedItemLabel');
            var notesEl = document.getElementById('pubNotesInput');
            if (banner && labelEl) {
              labelEl.textContent = (isAr ? '\u0627\u0644\u0639\u0646\u0635\u0631 \u0627\u0644\u0645\u062D\u062F\u062F: ' : 'S\xE9lection : ') + modalTargetItem.title;
              banner.classList.add('visible');
            }
            if (notesEl && !notesEl.value) {
              notesEl.value = modalTargetItem.title;
            }
            var reqForm = document.getElementById('request-form');
            if (reqForm) reqForm.scrollIntoView({ behavior: 'smooth' });
            showToastMsg((isAr ? '\u062A\u0645 \u0627\u062E\u062A\u064A\u0627\u0631 ' : 'S\xE9lectionn\xE9 : ') + modalTargetItem.title);
          }
          closeModal();
        });
      }
      var clearSelectedBtn = document.getElementById('clearSelectedItemBtn');
      if (clearSelectedBtn) {
        clearSelectedBtn.addEventListener('click', function(){
          var banner = document.getElementById('selectedItemBanner');
          if (banner) banner.classList.remove('visible');
        });
      }

      document.querySelectorAll('[data-feedback]').forEach(function(el){
        el.addEventListener('click', function(){
          showToastMsg(el.getAttribute('data-feedback') || '');
        });
      });

      var trackBtn = document.getElementById('inlineTrackBtn');
      var trackInp = document.getElementById('inlineTrackInput');
      var trackOut = document.getElementById('inlineTrackResult');
      if (trackBtn && trackInp && trackOut) {
        trackBtn.addEventListener('click', function(){
          var ref = (trackInp.value || '').trim();
          if (!ref) return;
          fetch('/api/public/sites/${escapeHtml(site.slug)}/track?ref=' + encodeURIComponent(ref))
            .then(function(r){ return r.json(); })
            .then(function(d){
              trackOut.style.display = 'block';
              if (d && d.found) {
                trackOut.className = 'status-box';
                trackOut.textContent = d.referenceCode + ' \xB7 ' + d.status + (d.wilayaName ? ' \xB7 ' + d.wilayaName : '');
              } else {
                trackOut.className = 'status-box err';
                trackOut.textContent = isAr ? '\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0631\u062C\u0639.' : 'R\xE9f\xE9rence introuvable.';
              }
            }).catch(function(){
              trackOut.style.display = 'block';
              trackOut.className = 'status-box err';
              trackOut.textContent = isAr ? '\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u062D\u0627\u0644\u064A\u0627\u064B' : 'Erreur de v\xE9rification';
            });
        });
      }

      var applyVoucherBtn = document.getElementById('applyVoucherBtn');
      var voucherInp = document.getElementById('voucherCodeInput');
      var voucherOut = document.getElementById('voucherStatusMsg');
      if (applyVoucherBtn && voucherInp && voucherOut) {
        applyVoucherBtn.addEventListener('click', function(){
          var code = (voucherInp.value || '').trim();
          if (!code) {
            appliedVoucher = null;
            voucherOut.textContent = '';
            updateSummary();
            return;
          }
          var cart = computeCartSubtotalCentimes();
          fetch('/api/public/sites/${escapeHtml(site.slug)}/validate-voucher', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code, subtotalCentimes: cart.sub })
          })
            .then(function(r){ return r.json(); })
            .then(function(d){
              if (d && d.ok) {
                appliedVoucher = d;
                voucherOut.style.color = '#065F46';
                voucherOut.textContent = (isAr ? '\u062A\u0645 \u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u0642\u0633\u064A\u0645\u0629: ' : 'Bon appliqu\xE9 : ') + d.codeDisplay + (d.discountCentimes > 0 ? (' (-' + Math.round(d.discountCentimes / 100).toLocaleString('fr-FR') + ' DZD)') : '');
              } else {
                appliedVoucher = null;
                voucherOut.style.color = '#991B1B';
                voucherOut.textContent = (d && d.error) ? d.error : (isAr ? '\u0631\u0645\u0632 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D' : 'Code invalide');
              }
              updateSummary();
            })
            .catch(function(){
              appliedVoucher = null;
              voucherOut.style.color = '#991B1B';
              voucherOut.textContent = isAr ? '\u062A\u0639\u0630\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0631\u0645\u0632' : 'Erreur de validation';
              updateSummary();
            });
        });
      }

      document.addEventListener('input', updateSummary);
      document.addEventListener('change', updateSummary);
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon', JSON.stringify({ event: 'view' }));
      }
      form.addEventListener('submit', function(ev){
        ev.preventDefault();
        var fd = new FormData(form);
        var items = [];
        document.querySelectorAll('input[data-catalog-id]').forEach(function(el){
          var q = Number(el.value || 0);
          if (q > 0) items.push({ catalogItemId: el.getAttribute('data-catalog-id'), quantity: q });
        });
        fetch('/api/public/sites/${escapeHtml(site.slug)}/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: fd.get('customerName'),
            customerPhone: fd.get('customerPhone'),
            wilayaCode: fd.get('wilayaCode') ? Number(fd.get('wilayaCode')) : undefined,
            deliveryMode: fd.get('deliveryMode') || 'none',
            preferredDate: fd.get('preferredDate') || undefined,
            notes: fd.get('notes') || '',
            signupType: fd.get('signupType') || undefined,
            voucherCode: appliedVoucher ? appliedVoucher.codeDisplay : (fd.get('voucherCode') ? String(fd.get('voucherCode')).trim() : undefined),
            honeypot: fd.get('website_hp') || '',
            consentGiven: Boolean(fd.get('consentGiven')),
            items: items,
            idempotencyKey: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now())
          })
        }).then(function(r){ return r.json(); }).then(function(data){
          resBox.style.display = 'block';
          if (data && data.ok) {
            resBox.className = 'status-box';
            resBox.textContent = (data.submission && data.submission.referenceCode ? ('Ref: ' + data.submission.referenceCode + ' \u2014 ') : '') + '${escapeHtml(isAr ? settings.afterSubmitMessageAr : settings.afterSubmitMessageFr)}';
            form.reset();
            appliedVoucher = null;
            if (voucherOut) voucherOut.textContent = '';
            updateSummary();
            showToastMsg(isAr ? '\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0637\u0644\u0628 \u0628\u0646\u062C\u0627\u062D' : 'Demande enregistr\xE9e');
          } else {
            resBox.className = 'status-box err';
            resBox.textContent = (data && data.error) ? data.error : 'Error';
          }
        }).catch(function(){
          resBox.style.display = 'block';
          resBox.className = 'status-box err';
          resBox.textContent = 'Network error';
        });
      });
    })();
  </script>
</body>
</html>`;
}
function renderPublicTrackPageHtml(params) {
  const { site, lang, queryRef } = params;
  const isAr = lang === "ar";
  const lookup = queryRef ? lookupCustomerTrackingStatus(site.slug, queryRef) : null;
  const madeByLabel = isAr ? "\u0635\u064F\u0645\u0645 \u0639\u0628\u0631 Atrium" : "Con\xE7u avec Atrium";
  return `<!doctype html>
<html lang="${isAr ? "ar" : "fr"}" dir="${isAr ? "rtl" : "ltr"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(site.slug)} \u2014 ${isAr ? "\u062A\u062A\u0628\u0639 \u0627\u0644\u0637\u0644\u0628" : "Suivi de demande"}</title>
  <style>
    body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#FBF8F5;color:#1F1D1B;padding:24px}
    .card{max-width:520px;margin:40px auto;background:#fff;border:1px solid #E7DFD7;border-radius:16px;padding:24px}
    input{width:100%;padding:10px 12px;border:1px solid #E7DFD7;border-radius:10px;margin:10px 0;min-height:44px;box-sizing:border-box}
    button{background:${escapeHtml(site.draftContent.accentHex)};color:#fff;border:none;padding:10px 18px;border-radius:10px;cursor:pointer;font-weight:600;min-height:42px}
    .track-foot{margin-top:20px;padding-top:14px;border-top:1px solid #E7DFD7;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:.82rem}
  </style>
</head>
<body>
  <main class="card">
    <h1>${isAr ? "\u062A\u062A\u0628\u0639 \u062D\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 / \u0627\u0644\u0637\u0631\u062F" : "Suivi de commande ou colis"}</h1>
    <form method="GET">
      <input name="ref" placeholder="${isAr ? "\u0645\u062B\u0627\u0644: WEB-2026-0001 \u0623\u0648 \u0631\u0642\u0645 \u0627\u0644\u0637\u0631\u062F" : "Ex: WEB-2026-0001 ou n\xB0 colis"}" value="${escapeHtml(queryRef || "")}" required />
      <input type="hidden" name="lang" value="${lang}" />
      <button type="submit">${isAr ? "\u0628\u062D\u062B" : "V\xE9rifier"}</button>
    </form>
    ${lookup ? lookup.found ? `<div style="margin-top:16px;padding:12px;background:#ECFDF5;border-radius:10px">
              <strong>${escapeHtml(lookup.referenceCode)}</strong> \xB7 ${escapeHtml(lookup.status)}
              ${lookup.wilayaName ? `<div>${escapeHtml(lookup.wilayaName)}</div>` : ""}
            </div>` : `<div style="margin-top:16px;padding:12px;background:#FEF2F2;border-radius:10px">${isAr ? "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0645\u0631\u062C\u0639." : "R\xE9f\xE9rence introuvable."}</div>` : ""}
    <div class="track-foot">
      <a href="/s/${encodeURIComponent(site.slug)}?lang=${lang}">${isAr ? "\u0627\u0644\u0639\u0648\u062F\u0629 \u0625\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639" : "Retour au site"}</a>
      <a href="https://atrium.dz" target="_blank" rel="noopener noreferrer" style="color:#645C54;text-decoration:none;font-weight:600">${escapeHtml(madeByLabel)}</a>
    </div>
  </main>
</body>
</html>`;
}

// src/server/cardEngine.ts
import crypto4 from "node:crypto";
import { createClient as createClient3 } from "@supabase/supabase-js";

// src/lib/cards/colorEngine.ts
var DEFAULT_ATRIUM_BRAND_HEX = "#E8643F";
function normalizeHex(raw, fallback = DEFAULT_ATRIUM_BRAND_HEX) {
  const clean = (raw || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}
function hexToRgb(hex) {
  const h = normalizeHex(hex);
  return [
    parseInt(h.slice(1, 3), 16) / 255,
    parseInt(h.slice(3, 5), 16) / 255,
    parseInt(h.slice(5, 7), 16) / 255
  ];
}
function rgbToHex(r, g, b) {
  const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const toHex = (n) => n.toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(clampByte(r))}${toHex(clampByte(g))}${toHex(clampByte(b))}`;
}
function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function linearToSrgb(c) {
  const clamped = Math.max(0, Math.min(1, c));
  return clamped <= 31308e-7 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}
function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}
function mixSrgbHex(brandHex, mixWithHex, brandPercent) {
  const [r1, g1, b1] = hexToRgb(brandHex);
  const [r2, g2, b2] = hexToRgb(mixWithHex);
  const p = Math.max(0, Math.min(100, brandPercent)) / 100;
  return rgbToHex(
    r1 * p + r2 * (1 - p),
    g1 * p + g2 * (1 - p),
    b1 * p + b2 * (1 - p)
  );
}
function hexToOklch(hex) {
  const [sr, sg, sb] = hexToRgb(hex);
  const r = srgbToLinear(sr);
  const g = srgbToLinear(sg);
  const b = srgbToLinear(sb);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bLab = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.hypot(a, bLab);
  let h = Math.atan2(bLab, a) * 180 / Math.PI;
  if (h < 0) h += 360;
  return { L, C, h };
}
function oklchToHex(L, C, h) {
  const clampedL = Math.max(0, Math.min(1, L));
  const rad = h * Math.PI / 180;
  let loC = 0;
  let hiC = Math.max(0, C);
  const toLinear = (testC) => {
    const a = testC * Math.cos(rad);
    const bLab = testC * Math.sin(rad);
    const l_ = clampedL + 0.3963377774 * a + 0.2158037573 * bLab;
    const m_ = clampedL - 0.1055613458 * a - 0.0638541728 * bLab;
    const s_ = clampedL - 0.0894841775 * a - 1.291485548 * bLab;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
  };
  let [lr, lg, lb] = toLinear(hiC);
  const inGamut = (x, y, z) => x >= -1e-3 && x <= 1.001 && y >= -1e-3 && y <= 1.001 && z >= -1e-3 && z <= 1.001;
  if (!inGamut(lr, lg, lb)) {
    for (let iter = 0; iter < 14; iter++) {
      const mid = (loC + hiC) / 2;
      const [mr, mg, mb] = toLinear(mid);
      if (inGamut(mr, mg, mb)) {
        loC = mid;
        [lr, lg, lb] = [mr, mg, mb];
      } else {
        hiC = mid;
      }
    }
    [lr, lg, lb] = toLinear(loC);
  }
  return rgbToHex(linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb));
}
function pickTextOnBrand(brandHex) {
  const rw = contrastRatio(brandHex, "#FFFFFF");
  const rk = contrastRatio(brandHex, "#0A0A0A");
  const textHex = rw >= rk ? "#FFFFFF" : "#0A0A0A";
  const ratio = Math.max(rw, rk);
  const grade = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : "LOW";
  return { textHex, ratio, grade };
}
function resolveBrandColorForTemplate(rawBrandHex, template) {
  const brandHex = normalizeHex(rawBrandHex);
  const surfaceHex = normalizeHex(template.surfaceHex, "#F4F4F1");
  const requiredSurfaceContrast = template.contrastTarget === "text" ? 4.5 : 3;
  const originalSurfaceContrast = contrastRatio(brandHex, surfaceHex);
  let effectiveHex = brandHex;
  let effectiveSurfaceContrast = originalSurfaceContrast;
  if (originalSurfaceContrast < requiredSurfaceContrast) {
    const surfaceLum = relativeLuminance(surfaceHex);
    const stepDir = surfaceLum > 0.35 ? -0.02 : 0.02;
    const { L, C, h } = hexToOklch(brandHex);
    let bestHex = brandHex;
    let bestRatio = originalSurfaceContrast;
    for (let step = 1; step <= 50; step++) {
      const nextL = Math.max(0.02, Math.min(0.98, L + stepDir * step));
      const candidate = oklchToHex(nextL, C, h);
      const r = contrastRatio(candidate, surfaceHex);
      if (r > bestRatio) {
        bestRatio = r;
        bestHex = candidate;
      }
      if (r >= requiredSurfaceContrast) {
        bestHex = candidate;
        bestRatio = r;
        break;
      }
      if (nextL <= 0.02 || nextL >= 0.98) break;
    }
    if (bestRatio < requiredSurfaceContrast) {
      const altDir = -stepDir;
      for (let step = 1; step <= 50; step++) {
        const nextL = Math.max(0.02, Math.min(0.98, L + altDir * step));
        const candidate = oklchToHex(nextL, C, h);
        const r = contrastRatio(candidate, surfaceHex);
        if (r > bestRatio) {
          bestRatio = r;
          bestHex = candidate;
        }
        if (r >= requiredSurfaceContrast) {
          bestHex = candidate;
          bestRatio = r;
          break;
        }
        if (nextL <= 0.02 || nextL >= 0.98) break;
      }
    }
    effectiveHex = bestHex;
    effectiveSurfaceContrast = bestRatio;
  }
  const onBrand = pickTextOnBrand(effectiveHex);
  const darkShadeHex = mixSrgbHex(effectiveHex, "#000000", 58);
  const lightTintHex = mixSrgbHex(effectiveHex, "#FFFFFF", 45);
  return {
    brandHex,
    brandEffectiveHex: effectiveHex,
    wasAdjusted: effectiveHex !== brandHex,
    darkShadeHex,
    lightTintHex,
    textOnBrandHex: onBrand.textHex,
    onBrandContrast: onBrand.ratio,
    onBrandGrade: onBrand.grade,
    surfaceHex,
    requiredSurfaceContrast,
    originalSurfaceContrast,
    effectiveSurfaceContrast,
    passesSurface: effectiveSurfaceContrast >= requiredSurfaceContrast
  };
}

// src/lib/cards/registry.ts
var CARD_TEMPLATE_VERSION = 1;
var CARD_TEMPLATE_REGISTRY = [
  // ======================== SERIES 0 (16 BASE CARDS — ALL BRANDS) ========================
  {
    key: "base-cla-cla",
    cssClass: "k-b-cla k-s-cla",
    series: 0,
    order: 1,
    baseLayout: "cla",
    baseSurface: "cla",
    name: "Classic \xB7 Light",
    nameFr: "Classique \xB7 Clair",
    nameAr: "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \xB7 \u0641\u0627\u062A\u062D",
    era: "Classique",
    material: "Pure white stock, brand rule divider",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-cla-som",
    cssClass: "k-b-cla k-s-som",
    series: 0,
    order: 2,
    baseLayout: "cla",
    baseSurface: "som",
    name: "Classic \xB7 Dark",
    nameFr: "Classique \xB7 Sombre",
    nameAr: "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \xB7 \u062F\u0627\u0643\u0646",
    era: "Classique",
    material: "Deep obsidian stock, brand rule divider",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#0C0D10",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-cla-cou",
    cssClass: "k-b-cla k-s-cou",
    series: 0,
    order: 3,
    baseLayout: "cla",
    baseSurface: "cou",
    name: "Classic \xB7 Brand",
    nameFr: "Classique \xB7 Couleur",
    nameAr: "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \xB7 \u0644\u0648\u0646 \u0627\u0644\u0639\u0644\u0627\u0645\u0629",
    era: "Classique",
    material: "Full brand surface, contrast rule",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-cla-duo",
    cssClass: "k-b-cla k-s-duo",
    series: 0,
    order: 4,
    baseLayout: "cla",
    baseSurface: "duo",
    name: "Classic \xB7 Duo",
    nameFr: "Classique \xB7 Duo",
    nameAr: "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \xB7 \u062B\u0646\u0627\u0626\u064A",
    era: "Classique",
    material: "Soft tinted brand gradient wash",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-ban-cla",
    cssClass: "k-b-ban k-s-cla",
    series: 0,
    order: 5,
    baseLayout: "ban",
    baseSurface: "cla",
    name: "Banner \xB7 Light",
    nameFr: "Bandeau \xB7 Clair",
    nameAr: "\u0634\u0631\u064A\u0637 \u0639\u0644\u0648\u064A \xB7 \u0641\u0627\u062A\u062D",
    era: "Bandeau",
    material: "Full-bleed top brand header band on white",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-ban-som",
    cssClass: "k-b-ban k-s-som",
    series: 0,
    order: 6,
    baseLayout: "ban",
    baseSurface: "som",
    name: "Banner \xB7 Dark",
    nameFr: "Bandeau \xB7 Sombre",
    nameAr: "\u0634\u0631\u064A\u0637 \u0639\u0644\u0648\u064A \xB7 \u062F\u0627\u0643\u0646",
    era: "Bandeau",
    material: "Full-bleed top brand header band on obsidian",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#0C0D10",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-ban-cou",
    cssClass: "k-b-ban k-s-cou",
    series: 0,
    order: 7,
    baseLayout: "ban",
    baseSurface: "cou",
    name: "Banner \xB7 Brand",
    nameFr: "Bandeau \xB7 Couleur",
    nameAr: "\u0634\u0631\u064A\u0637 \u0639\u0644\u0648\u064A \xB7 \u0644\u0648\u0646 \u0627\u0644\u0639\u0644\u0627\u0645\u0629",
    era: "Bandeau",
    material: "Tonal deep header band over brand surface",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-ban-duo",
    cssClass: "k-b-ban k-s-duo",
    series: 0,
    order: 8,
    baseLayout: "ban",
    baseSurface: "duo",
    name: "Banner \xB7 Duo",
    nameFr: "Bandeau \xB7 Duo",
    nameAr: "\u0634\u0631\u064A\u0637 \u0639\u0644\u0648\u064A \xB7 \u062B\u0646\u0627\u0626\u064A",
    era: "Bandeau",
    material: "Full-bleed top band over soft brand wash",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-tra-cla",
    cssClass: "k-b-tra k-s-cla",
    series: 0,
    order: 9,
    baseLayout: "tra",
    baseSurface: "cla",
    name: "Spine \xB7 Light",
    nameFr: "Tranche \xB7 Clair",
    nameAr: "\u0639\u0645\u0648\u062F \u062C\u0627\u0646\u0628\u064A \xB7 \u0641\u0627\u062A\u062D",
    era: "Tranche",
    material: "Vertical brand spine with rotated wordmark on white",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-tra-som",
    cssClass: "k-b-tra k-s-som",
    series: 0,
    order: 10,
    baseLayout: "tra",
    baseSurface: "som",
    name: "Spine \xB7 Dark",
    nameFr: "Tranche \xB7 Sombre",
    nameAr: "\u0639\u0645\u0648\u062F \u062C\u0627\u0646\u0628\u064A \xB7 \u062F\u0627\u0643\u0646",
    era: "Tranche",
    material: "Vertical brand spine with rotated wordmark on obsidian",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#0C0D10",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-tra-cou",
    cssClass: "k-b-tra k-s-cou",
    series: 0,
    order: 11,
    baseLayout: "tra",
    baseSurface: "cou",
    name: "Spine \xB7 Brand",
    nameFr: "Tranche \xB7 Couleur",
    nameAr: "\u0639\u0645\u0648\u062F \u062C\u0627\u0646\u0628\u064A \xB7 \u0644\u0648\u0646 \u0627\u0644\u0639\u0644\u0627\u0645\u0629",
    era: "Tranche",
    material: "Tonal vertical spine over brand surface",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-tra-duo",
    cssClass: "k-b-tra k-s-duo",
    series: 0,
    order: 12,
    baseLayout: "tra",
    baseSurface: "duo",
    name: "Spine \xB7 Duo",
    nameFr: "Tranche \xB7 Duo",
    nameAr: "\u0639\u0645\u0648\u062F \u062C\u0627\u0646\u0628\u064A \xB7 \u062B\u0646\u0627\u0626\u064A",
    era: "Tranche",
    material: "Vertical brand spine over soft brand gradient",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-her-cla",
    cssClass: "k-b-her k-s-cla",
    series: 0,
    order: 13,
    baseLayout: "her",
    baseSurface: "cla",
    name: "Hero \xB7 Light",
    nameFr: "H\xE9ros \xB7 Clair",
    nameAr: "\u0648\u0627\u062C\u0647\u0629 \u0628\u0627\u0631\u0632\u0629 \xB7 \u0641\u0627\u062A\u062D",
    era: "H\xE9ros",
    material: "Prominent brand mark & generous QR on white",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-her-som",
    cssClass: "k-b-her k-s-som",
    series: 0,
    order: 14,
    baseLayout: "her",
    baseSurface: "som",
    name: "Hero \xB7 Dark",
    nameFr: "H\xE9ros \xB7 Sombre",
    nameAr: "\u0648\u0627\u062C\u0647\u0629 \u0628\u0627\u0631\u0632\u0629 \xB7 \u062F\u0627\u0643\u0646",
    era: "H\xE9ros",
    material: "Prominent brand mark & generous QR on obsidian",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#0C0D10",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-her-cou",
    cssClass: "k-b-her k-s-cou",
    series: 0,
    order: 15,
    baseLayout: "her",
    baseSurface: "cou",
    name: "Hero \xB7 Brand",
    nameFr: "H\xE9ros \xB7 Couleur",
    nameAr: "\u0648\u0627\u062C\u0647\u0629 \u0628\u0627\u0631\u0632\u0629 \xB7 \u0644\u0648\u0646 \u0627\u0644\u0639\u0644\u0627\u0645\u0629",
    era: "H\xE9ros",
    material: "Prominent brand mark & generous QR on brand hue",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  {
    key: "base-her-duo",
    cssClass: "k-b-her k-s-duo",
    series: 0,
    order: 16,
    baseLayout: "her",
    baseSurface: "duo",
    name: "Hero \xB7 Duo",
    nameFr: "H\xE9ros \xB7 Duo",
    nameAr: "\u0648\u0627\u062C\u0647\u0629 \u0628\u0627\u0631\u0632\u0629 \xB7 \u062B\u0646\u0627\u0626\u064A",
    era: "H\xE9ros",
    material: "Prominent brand mark & generous QR on duo tint",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Cairo",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Maison Kahina"
  },
  // ======================== SERIES 1 (16 VERTICAL-PAIRED UNIVERSES) ========================
  {
    key: "s1-roman",
    cssClass: "k-roman",
    series: 1,
    order: 1,
    name: "Roman",
    nameFr: "Romain",
    nameAr: "\u0631\u0648\u0645\u0627\u0646\u064A",
    era: "1st\u20134th c.",
    material: "Travertine, Greek meander, arches",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#E7DFCA",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT \xB7 CHANTIERS",
    defaultSampleBusinessName: "Constructions Numidia",
    defaultFor: ["construction_contractor"]
  },
  {
    key: "s1-byz",
    cssClass: "k-byz",
    series: 1,
    order: 2,
    name: "Byzantine",
    nameFr: "Byzantin",
    nameAr: "\u0628\u064A\u0632\u0646\u0637\u064A",
    era: "6th\u201311th c.",
    material: "Gold mosaic, tesserae halo",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "surface",
    surfaceHex: "#181410",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE R\xC9SERVATION",
    defaultSampleBusinessName: "R\xE9sidences El Andalus",
    defaultFor: ["rental_booking"]
  },
  {
    key: "s1-goth",
    cssClass: "k-goth",
    series: 1,
    order: 3,
    name: "Gothic",
    nameFr: "Gothique",
    nameAr: "\u0642\u0648\u0637\u064A",
    era: "12th\u201315th c.",
    material: "Pointed arches, rose window, gilt",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["UnifrakturCook", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "accent",
    surfaceHex: "#120E16",
    contrastTarget: "lines",
    defaultSampleKind: "DOSSIER CLIENT",
    defaultSampleBusinessName: "Cabinet Haddad & Associ\xE9s",
    defaultFor: ["legal_accounting"]
  },
  {
    key: "s1-ren",
    cssClass: "k-ren",
    series: 1,
    order: 4,
    name: "Renaissance",
    nameFr: "Renaissance",
    nameAr: "\u0639\u0635\u0631 \u0627\u0644\u0646\u0647\u0636\u0629",
    era: "15th\u201316th c.",
    material: "Parchment, golden ratio \u03C6, seal",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cormorant Garamond", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#EBDDBF",
    contrastTarget: "lines",
    defaultSampleKind: "COMPTE PROJET",
    defaultSampleBusinessName: "Studio Proportio",
    defaultFor: ["project_milestone"]
  },
  {
    key: "s1-bar",
    cssClass: "k-bar",
    series: 1,
    order: 5,
    name: "Baroque",
    nameFr: "Baroque",
    nameAr: "\u0628\u0627\u0631\u0648\u0643",
    era: "17th c.",
    material: "Velvet, chiaroscuro, gilt scrolls",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Playfair Display", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "surface",
    surfaceHex: "#140809",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT PRO",
    defaultSampleBusinessName: "Maison Benali N\xE9goce",
    defaultFor: ["trading_commercial"]
  },
  {
    key: "s1-neo",
    cssClass: "k-neo",
    series: 1,
    order: 6,
    name: "Neoclassical",
    nameFr: "N\xE9oclassique",
    nameAr: "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \u062C\u062F\u064A\u062F",
    era: "18th c.",
    material: "Engraving, guilloche, pediment",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Bodoni Moda", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#E6EAE0",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE DE PROMOTION",
    defaultSampleBusinessName: "Acad\xE9mie Ibn Khaldoun",
    defaultFor: ["education_cohort"]
  },
  {
    key: "s1-ind",
    cssClass: "k-ind",
    series: 1,
    order: 7,
    name: "Industrial",
    nameFr: "Industriel",
    nameAr: "\u0635\u0646\u0627\u0639\u064A",
    era: "19th c.",
    material: "Steel plate, rivets, safety stripes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "material",
    surfaceHex: "#3A3D41",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT B2B",
    defaultSampleBusinessName: "Aci\xE9ries de la Mitidja",
    defaultFor: ["manufacturing_production"]
  },
  {
    key: "s1-bp",
    cssClass: "k-bp",
    series: 1,
    order: 8,
    name: "Blueprint",
    nameFr: "Plan technique",
    nameAr: "\u0645\u062E\u0637\u0637 \u0647\u0646\u062F\u0633\u064A",
    era: "19th c.",
    material: "Cyanotype, millimeter grid, callouts",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["JetBrains Mono", "Barlow Condensed", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#123C73",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE RENDEZ-VOUS",
    defaultSampleBusinessName: "Atelier Pr\xE9cis",
    defaultFor: ["appointment_service"]
  },
  {
    key: "s1-nou",
    cssClass: "k-nou",
    series: 1,
    order: 9,
    name: "Art Nouveau",
    nameFr: "Art nouveau",
    nameAr: "\u0641\u0646 \u062D\u062F\u064A\u062B",
    era: "1890\u20131910",
    material: "Whiplash curves, botanicals",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Marcellus", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#EAE5CE",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT \xB7 EXPLOITATION",
    defaultSampleBusinessName: "Domaine El Baraka",
    defaultFor: ["agriculture_farming"]
  },
  {
    key: "s1-bau",
    cssClass: "k-bau",
    series: 1,
    order: 10,
    name: "Bauhaus",
    nameFr: "Bauhaus",
    nameAr: "\u0628\u0627\u0648\u0647\u0627\u0648\u0633",
    era: "1919",
    material: "Circle, square, triangle, grid",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Josefin Sans", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "material",
    surfaceHex: "#F0EBDD",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE MEMBRE",
    defaultSampleBusinessName: "Club Forma",
    defaultFor: ["membership_session"]
  },
  {
    key: "s1-dec",
    cssClass: "k-dec",
    series: 1,
    order: 11,
    name: "Art Deco",
    nameFr: "Art d\xE9co",
    nameAr: "\u0622\u0631\u062A \u062F\u064A\u0643\u0648",
    era: "1920\u20131930",
    material: "Sunburst fans, gold, symmetry, enamel",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Poiret One", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "surface",
    surfaceHex: "#070C0B",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT \xB7 BIENS",
    defaultSampleBusinessName: "Immobilier Capitole",
    defaultFor: ["real_estate"]
  },
  {
    key: "s1-sw",
    cssClass: "k-sw",
    series: 1,
    order: 12,
    name: "Swiss Modernist",
    nameFr: "Moderniste suisse",
    nameAr: "\u062D\u062F\u0627\u062B\u064A \u0633\u0648\u064A\u0633\u0631\u064A",
    era: "1950s",
    material: "Flat block, strict grid, single hue",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Inter", "Barlow Condensed", "JetBrains Mono"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#F4F4F1",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE PATIENT",
    defaultSampleBusinessName: "Clinique El Nour",
    defaultFor: ["medical_clinic"]
  },
  {
    key: "s1-bru",
    cssClass: "k-bru",
    series: 1,
    order: 13,
    name: "Brutalism",
    nameFr: "Brutalisme",
    nameAr: "\u0648\u062D\u0634\u064A \u062E\u0631\u0633\u0627\u0646\u064A",
    era: "1950\u20131970",
    material: "Raw concrete, formwork, massive blocks",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["JetBrains Mono", "Barlow Condensed", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#BEBAB2",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT \xB7 BOUTIQUE",
    defaultSampleBusinessName: "D\xE9p\xF4t Central",
    defaultFor: ["pos_inventory"]
  },
  {
    key: "s1-met",
    cssClass: "k-met",
    series: 1,
    order: 14,
    name: "High-Tech Metal",
    nameFr: "High-tech m\xE9tal",
    nameAr: "\u0645\u0639\u062F\u0646\u064A \u062A\u0642\u0646\u064A",
    era: "1970\u20131980",
    material: "Brushed steel, anodized alloy, screws",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Chakra Petch", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "material",
    surfaceHex: "#B6BDC3",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE ATELIER",
    defaultSampleBusinessName: "Garage Turbo Blida",
    defaultFor: ["auto_garage"]
  },
  {
    key: "s1-dc",
    cssClass: "k-dc",
    series: 1,
    order: 15,
    name: "Deconstructivism",
    nameFr: "D\xE9constructivisme",
    nameAr: "\u062A\u0641\u0643\u064A\u0643\u064A",
    era: "1980s",
    material: "Fractured planes, collage, offset",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Bebas Neue", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "material",
    surfaceHex: "#EDEBE6",
    contrastTarget: "lines",
    defaultSampleKind: "CLIENT",
    defaultSampleBusinessName: "Nour Studio",
    defaultFor: ["freelance_solo"]
  },
  {
    key: "s1-fut",
    cssClass: "k-fut",
    series: 1,
    order: 16,
    name: "Futuristic",
    nameFr: "Futuriste",
    nameAr: "\u0645\u0633\u062A\u0642\u0628\u0644\u064A",
    era: "21st c.",
    material: "Black glass, neon grid, chamfered corners",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Orbitron", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#070914",
    contrastTarget: "lines",
    defaultSampleKind: "COMPTE EXP\xC9DITEUR",
    defaultSampleBusinessName: "Rapido Logistique",
    defaultFor: ["logistics_delivery"]
  },
  // ======================== SERIES 2 (16 UNIVERSAL ART STYLES) ========================
  {
    key: "s2-egy",
    cssClass: "k-egy",
    series: 2,
    order: 1,
    name: "Egyptian",
    nameFr: "\xC9gyptien",
    nameAr: "\u0641\u0631\u0639\u0648\u0646\u064A",
    era: "c. 2600\u201330 BC",
    material: "Sandstone, lapis, glyph frieze, solar disk",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "accent",
    surfaceHex: "#E3D2A8",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-isl",
    cssClass: "k-isl",
    series: 2,
    order: 2,
    name: "Geometric Zellige",
    nameFr: "Zellige g\xE9om\xE9trique",
    nameAr: "\u0632\u0644\u064A\u062C \u0647\u0646\u062F\u0633\u064A",
    era: "8th\u201315th c.",
    material: "Eight-pointed stars, gold strapwork, faience",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Amiri", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: false,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "surface",
    surfaceHex: "#0B1620",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-jp",
    cssClass: "k-jp",
    series: 2,
    order: 3,
    name: "Japanese (Edo)",
    nameFr: "Japonais (Edo)",
    nameAr: "\u064A\u0627\u0628\u0627\u0646\u064A (\u0625\u064A\u062F\u0648)",
    era: "17th\u201319th c.",
    material: "Washi paper, seigaiha waves, hanko seal",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Shippori Mincho", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F1EBDD",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-roc",
    cssClass: "k-roc",
    series: 2,
    order: 4,
    name: "Rococo",
    nameFr: "Rococo",
    nameAr: "\u0631\u0648\u0643\u0648\u0643\u0648",
    era: "18th c.",
    material: "Pearlescent pastel, asymmetric rocaille, shell",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Pinyon Script", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F3DDDF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-acr",
    cssClass: "k-acr",
    series: 2,
    order: 5,
    name: "Arts & Crafts",
    nameFr: "Arts & Crafts",
    nameAr: "\u0641\u0646\u0648\u0646 \u0648\u062D\u0631\u0641",
    era: "1860\u20131910",
    material: "Repeating botanicals, wallpaper, woodblock",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Fraunces", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#DAD3B2",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-pt",
    cssClass: "k-pt",
    series: 2,
    order: 6,
    name: "Pointillism",
    nameFr: "Pointillisme",
    nameAr: "\u062A\u0646\u0642\u064A\u0637\u064A",
    era: "1880s",
    material: "Color stippling, optical mix, canvas",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["DM Serif Display", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F3EEDF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-cub",
    cssClass: "k-cub",
    series: 2,
    order: 7,
    name: "Cubism",
    nameFr: "Cubisme",
    nameAr: "\u062A\u0643\u0639\u064A\u0628\u064A",
    era: "1907\u20131914",
    material: "Faceted planes, ochres, collage",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Abril Fatface", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#D8C9A3",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-con",
    cssClass: "k-con",
    series: 2,
    order: 8,
    name: "Constructivism",
    nameFr: "Constructivisme",
    nameAr: "\u0628\u0646\u0627\u0626\u064A",
    era: "1915\u20131930",
    material: "Diagonals, bold blocks, avant-garde poster",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Anton", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "material",
    surfaceHex: "#EEE6D4",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-ds",
    cssClass: "k-ds",
    series: 2,
    order: 9,
    name: "De Stijl",
    nameFr: "De Stijl",
    nameAr: "\u062F\u064A \u0633\u062A\u0627\u064A\u0644",
    era: "1917\u20131931",
    material: "Black grid, primary colors, flat planes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Josefin Sans", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#F6F3EA",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-mcm",
    cssClass: "k-mcm",
    series: 2,
    order: 10,
    name: "Mid-Century Modern",
    nameFr: "Moderne des ann\xE9es 50",
    nameAr: "\u062D\u062F\u0627\u062B\u0629 \u0627\u0644\u062E\u0645\u0633\u064A\u0646\u0627\u062A",
    era: "1950s",
    material: "Atomic starburst, boomerang, warm tones",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Righteous", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F2E8D2",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-pop",
    cssClass: "k-pop",
    series: 2,
    order: 11,
    name: "Pop Art",
    nameFr: "Pop art",
    nameAr: "\u0641\u0646 \u0627\u0644\u0628\u0648\u0628",
    era: "1960s",
    material: "Ben-Day dots, heavy black outlines, speech burst",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Bangers", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-op",
    cssClass: "k-op",
    series: 2,
    order: 12,
    name: "Op Art",
    nameFr: "Op art",
    nameAr: "\u0641\u0646 \u0628\u0635\u0631\u064A",
    era: "1960s",
    material: "Concentric rings, stark B&W contrast",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Syne", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-mem",
    cssClass: "k-mem",
    series: 2,
    order: 13,
    name: "Memphis",
    nameFr: "Memphis",
    nameAr: "\u0645\u0645\u0641\u064A\u0633",
    era: "1980s",
    material: "Squiggles, confetti, playful shapes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Lilita One", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#FFF1D6",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-syn",
    cssClass: "k-syn",
    series: 2,
    order: 14,
    name: "Synthwave",
    nameFr: "Synthwave",
    nameAr: "\u0633\u064A\u0646\u062B\u0648\u064A\u0641",
    era: "1980s / 2010s",
    material: "Slatted sunset, pink grid, violet night",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Audiowide", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#250D48",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-car",
    cssClass: "k-car",
    series: 2,
    order: 15,
    name: "Carbon Fiber",
    nameFr: "Fibre de carbone",
    nameAr: "\u0623\u0644\u064A\u0627\u0641 \u0627\u0644\u0643\u0631\u0628\u0648\u0646",
    era: "21st c.",
    material: "Twill weave, gloss coat, trim pin-stripes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Russo One", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "accent",
    surfaceHex: "#212124",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s2-aur",
    cssClass: "k-aur",
    series: 2,
    order: 16,
    name: "Aurora",
    nameFr: "Aurore",
    nameAr: "\u0634\u0641\u0642 \u0642\u0637\u0628\u064A",
    era: "2020s",
    material: "Fluid gradients, frosted glass panel",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Manrope", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#0B1020",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  // ======================== SERIES 3 (16 TECHNIQUES & MATERIALS) ========================
  {
    key: "s3-ama",
    cssClass: "k-ama",
    series: 3,
    order: 1,
    name: "Amazigh Weaving",
    nameFr: "Tissage amazigh",
    nameAr: "\u0646\u0633\u064A\u062C \u0623\u0645\u0627\u0632\u064A\u063A\u064A",
    era: "Antiquit\xE9 \u2192 aujourd\u2019hui",
    material: "Unbleached wool, zigzags, indigo, terracotta",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Manrope", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#EFE6D5",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-enl",
    cssClass: "k-enl",
    series: 3,
    order: 2,
    name: "Illuminated Manuscript",
    nameFr: "Enluminure",
    nameAr: "\u0645\u062E\u0637\u0648\u0637 \u0645\u0630\u0647\u0628",
    era: "VIIIe\u2013XVe s.",
    material: "Vellum, gold leaf, cobalt, crimson initials",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "accent",
    surfaceHex: "#F4EAD2",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-xyl",
    cssClass: "k-xyl",
    series: 3,
    order: 3,
    name: "Woodcut",
    nameFr: "Xylographie",
    nameAr: "\u0646\u0642\u0634 \u062E\u0634\u0628\u064A",
    era: "XIe\u2013XIXe s.",
    material: "Gouged wood, stark ink, sunburst rays",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["UnifrakturCook", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F3ECD9",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-typ",
    cssClass: "k-typ",
    series: 3,
    order: 4,
    name: "Letterpress",
    nameFr: "Typographie en relief",
    nameAr: "\u0637\u0628\u0627\u0639\u0629 \u0628\u0627\u0631\u0632\u0629",
    era: "XVe s. \u2192 aujourd\u2019hui",
    material: "Cotton paper, deep impression, Aldine fleuron",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cormorant Garamond", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F5F2EA",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-izn",
    cssClass: "k-izn",
    series: 3,
    order: 5,
    name: "Iznik Floral",
    nameFr: "Iznik floral",
    nameAr: "\u062E\u0632\u0641 \u0625\u0632\u0646\u064A\u0642",
    era: "XVIe s.",
    material: "Glazed ceramic, cobalt, turquoise, tulips",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Amiri", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: false,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F4F5F7",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-mar",
    cssClass: "k-mar",
    series: 3,
    order: 6,
    name: "Marquetry",
    nameFr: "Marqueterie",
    nameAr: "\u062A\u0637\u0639\u064A\u0645 \u0627\u0644\u062E\u0634\u0628",
    era: "XVIIe\u2013XVIIIe s.",
    material: "Walnut veneer, geometric inlay, compass star",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Playfair Display", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "material",
    surfaceHex: "#8D6039",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-pap",
    cssClass: "k-pap",
    series: 3,
    order: 7,
    name: "Papercut",
    nameFr: "Papier d\xE9coup\xE9",
    nameAr: "\u0648\u0631\u0642 \u0645\u0642\u0635\u0648\u0635",
    era: "XIXe s.",
    material: "Symmetrical cut paper, white filigree silhouettes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Fraunces", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "surface",
    surfaceHex: "#FFFFFF",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-aqu",
    cssClass: "k-aqu",
    series: 3,
    order: 8,
    name: "Watercolor",
    nameFr: "Aquarelle",
    nameAr: "\u0623\u0644\u0648\u0627\u0646 \u0645\u0627\u0626\u064A\u0629",
    era: "XIXe s.",
    material: "Cold-pressed paper, translucent pigment washes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["DM Serif Display", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F6F2EA",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-map",
    cssClass: "k-map",
    series: 3,
    order: 9,
    name: "Cartography",
    nameFr: "Cartographie",
    nameAr: "\u0631\u0633\u0645 \u0627\u0644\u062E\u0631\u0627\u0626\u0637",
    era: "XIXe s.",
    material: "Contour lines, graticules, compass rose",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Marcellus", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#EFE6D0",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-vit",
    cssClass: "k-vit",
    series: 3,
    order: 10,
    name: "Tiffany Stained Glass",
    nameFr: "Vitrail Tiffany",
    nameAr: "\u0632\u062C\u0627\u062C \u062A\u064A\u0641\u0627\u0646\u064A \u0627\u0644\u0645\u0639\u0634\u0642",
    era: "1890\u20131910",
    material: "Opalescent panes, lead caming, amber glow",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Poiret One", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#141920",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-cui",
    cssClass: "k-cui",
    series: 3,
    order: 11,
    name: "Leathercraft",
    nameFr: "Maroquinerie",
    nameAr: "\u0635\u0646\u0627\u0639\u0629 \u0627\u0644\u062C\u0644\u0648\u062F",
    era: "XIXe\u2013XXe s.",
    material: "Full-grain leather, saddle stitch, gold foil stamp",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Bodoni Moda", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "material",
    surfaceHex: "#5A3928",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-pcb",
    cssClass: "k-pcb",
    series: 3,
    order: 12,
    name: "Printed Circuit Board",
    nameFr: "Circuit imprim\xE9",
    nameAr: "\u0644\u0648\u062D\u0629 \u062F\u0648\u0627\u0626\u0631 \u0645\u0637\u0628\u0648\u0639\u0629",
    era: "1950s \u2192",
    material: "Solder-mask green, gold copper traces, vias",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["JetBrains Mono", "Chakra Petch", "Barlow Condensed", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#183D2B",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-ris",
    cssClass: "k-ris",
    series: 3,
    order: 13,
    name: "Risograph",
    nameFr: "Risographie",
    nameAr: "\u0637\u0628\u0627\u0639\u0629 \u0631\u064A\u0632\u0648\u063A\u0631\u0627\u0641",
    era: "1980s",
    material: "Soy ink overprint, slight misregistration, paper grain",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Righteous", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F7F4EC",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-pix",
    cssClass: "k-pix",
    series: 3,
    order: 14,
    name: "8-Bit Pixel Art",
    nameFr: "Pixel art 8 bits",
    nameAr: "\u0641\u0646 \u0627\u0644\u0628\u0643\u0633\u0644 8 \u0628\u062A",
    era: "1980s",
    material: "Night CRT sky, Bayer dithering, pixel sprite",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Chakra Petch", "JetBrains Mono", "Barlow Condensed", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#12112B",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-hol",
    cssClass: "k-hol",
    series: 3,
    order: 15,
    name: "Holographic Foil",
    nameFr: "Holographique",
    nameAr: "\u0647\u0648\u0644\u0648\u063A\u0631\u0627\u0641\u064A \u0644\u0627\u0645\u0639",
    era: "2000s\u20132020s",
    material: "Iridescent diffraction foil, pastel specular beams",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Syne", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "accent",
    surfaceHex: "#EAEFF8",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s3-iso",
    cssClass: "k-iso",
    series: 3,
    order: 16,
    name: "Isometric",
    nameFr: "Isom\xE9trique",
    nameAr: "\u0645\u0646\u0638\u0648\u0631 \u0645\u062A\u0633\u0627\u0648\u064A",
    era: "2010s",
    material: "30\xB0 axonometric grid, shaded 3D volume blocks",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Manrope", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F2F0EC",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  // ======================== SERIES 4 (16 HERITAGES & EPHEMERA) ========================
  {
    key: "s4-cun",
    cssClass: "k-cun",
    series: 4,
    order: 1,
    name: "Cuneiform",
    nameFr: "Cun\xE9iforme",
    nameAr: "\u0645\u0633\u0645\u0627\u0631\u064A",
    era: "c. 3200 av. J.-C.",
    material: "Clay tablet, reed-wedge script, cylinder seal",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#C6B08E",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-gre",
    cssClass: "k-gre",
    series: 4,
    order: 2,
    name: "Greek Pottery",
    nameFr: "C\xE9ramique grecque",
    nameAr: "\u0641\u062E\u0627\u0631 \u0625\u063A\u0631\u064A\u0642\u064A",
    era: "VIIe\u2013Ve s. av. J.-C.",
    material: "Attic terracotta clay, black slip, palmette frieze",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "material",
    surfaceHex: "#C86D44",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-mza",
    cssClass: "k-mza",
    series: 4,
    order: 3,
    name: "M\u2019zab Architecture",
    nameFr: "Architecture du M\u2019zab",
    nameAr: "\u0639\u0645\u0627\u0631\u0629 \u0645\u0632\u0627\u0628",
    era: "XIe s. \u2192 aujourd\u2019hui",
    material: "Lime-plaster stepped volumes, Saharan pastel arcades",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Amiri", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: false,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F3ECE0",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-her",
    cssClass: "k-her",
    series: 4,
    order: 4,
    name: "Heraldry",
    nameFr: "H\xE9raldique",
    nameAr: "\u0634\u0639\u0627\u0631\u0627\u062A \u0627\u0644\u0646\u0628\u0627\u0644\u0629",
    era: "XIIe\u2013XVe s.",
    material: "Ermine fur field, azure chief, golden bezants",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cinzel", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F3EFE4",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-por",
    cssClass: "k-por",
    series: 4,
    order: 5,
    name: "Blue & White Porcelain",
    nameFr: "Porcelaine bleu et blanc",
    nameAr: "\u062E\u0632\u0641 \u0623\u0632\u0631\u0642 \u0648\u0623\u0628\u064A\u0636",
    era: "XIVe s.",
    material: "Crackle glaze porcelain, cobalt Ming lotus scroll",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Shippori Mincho", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F4F3EE",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-tap",
    cssClass: "k-tap",
    series: 4,
    order: 6,
    name: "Persian Carpet",
    nameFr: "Tapis persan",
    nameAr: "\u0633\u062C\u0627\u062F \u0641\u0627\u0631\u0633\u064A",
    era: "XVIe s.",
    material: "Crimson knot pile, herati border, woven fringes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Amiri", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: false,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "material",
    surfaceHex: "#5E1D1F",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-cel",
    cssClass: "k-cel",
    series: 4,
    order: 7,
    name: "Celestial Atlas",
    nameFr: "Atlas c\xE9leste",
    nameAr: "\u0623\u0637\u0644\u0633 \u0633\u0645\u0627\u0648\u064A",
    era: "XVIIe s.",
    material: "Prussian star map, zodiac ecliptic, gilt constellations",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cormorant Garamond", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#0D1B36",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-hbr",
    cssClass: "k-hbr",
    series: 4,
    order: 8,
    name: "Herbarium",
    nameFr: "Herbier",
    nameAr: "\u0645\u0639\u0634\u0628\u0629 \u0646\u0628\u0627\u062A\u064A\u0629",
    era: "XVIIIe s.",
    material: "Pressed botanical specimen, tape mount, archive card",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Cormorant Garamond", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#EFE8D7",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-tim",
    cssClass: "k-tim",
    series: 4,
    order: 9,
    name: "Postage Stamp",
    nameFr: "Timbre-poste",
    nameAr: "\u0637\u0627\u0628\u0639 \u0628\u0631\u064A\u062F",
    era: "1840 \u2192",
    material: "Perforated edges, line engraving, circular postmark",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Playfair Display", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F1EAD8",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-vic",
    cssClass: "k-vic",
    series: 4,
    order: 10,
    name: "Victorian Label",
    nameFr: "\xC9tiquette victorienne",
    nameAr: "\u0645\u0644\u0635\u0642 \u0641\u064A\u0643\u062A\u0648\u0631\u064A",
    era: "1880s",
    material: "Bordeaux ink, ornate gilt border, exposition medal",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Abril Fatface", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "material",
    surfaceHex: "#7B2418",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-fui",
    cssClass: "k-fui",
    series: 4,
    order: 11,
    name: "Italian Futurism",
    nameFr: "Futurisme italien",
    nameAr: "\u0645\u0633\u062A\u0642\u0628\u0644\u064A\u0629 \u0625\u064A\u0637\u0627\u0644\u064A\u0629",
    era: "1909",
    material: "Dynamic velocity wedges, diagonal kinetic planes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Anton", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#F3EFE4",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-dad",
    cssClass: "k-dad",
    series: 4,
    order: 12,
    name: "Dada Collage",
    nameFr: "Dada, collage",
    nameAr: "\u0643\u0648\u0644\u0627\u062C \u062F\u0627\u062F\u0627",
    era: "1916",
    material: "Cut newsprint strips, ransom glyphs, halftone scrap",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Bebas Neue", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#E7DFCE",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-neo",
    cssClass: "k-s4neo",
    series: 4,
    order: 13,
    name: "Neon Sign",
    nameFr: "Enseigne n\xE9on",
    nameAr: "\u0644\u0627\u0641\u062A\u0629 \u0646\u064A\u0648\u0646",
    era: "1930s \u2192",
    material: "Dark brick backdrop, glowing argon & neon glass tubes",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Audiowide", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#161015",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-act",
    cssClass: "k-act",
    series: 4,
    order: 14,
    name: "Action Painting",
    nameFr: "Action painting",
    nameAr: "\u0631\u0633\u0645 \u062D\u0631\u0643\u064A",
    era: "1947",
    material: "Raw linen canvas, poured enamel drips & splatters",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Syne", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#EDE6D5",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-ter",
    cssClass: "k-ter",
    series: 4,
    order: 15,
    name: "Phosphor Terminal",
    nameFr: "Terminal phosphore",
    nameAr: "\u0634\u0627\u0634\u0629 \u0641\u0648\u0633\u0641\u0648\u0631",
    era: "1970s",
    material: "Dark CRT bezel, amber scanlines, monospace CLI prompt",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["JetBrains Mono", "Barlow Condensed", "Inter"],
    arabicFallbackFont: "Noto Sans Arabic",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: false,
    brandBehavior: "accent",
    surfaceHex: "#0D0E10",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  },
  {
    key: "s4-mar",
    cssClass: "k-marb",
    series: 4,
    order: 16,
    name: "Marble & Gilding",
    nameFr: "Marbre et dorure",
    nameAr: "\u0631\u062E\u0627\u0645 \u0648\u062A\u0630\u0647\u064A\u0628",
    era: "Antiquit\xE9 \u2192 aujourd\u2019hui",
    material: "Carrara marble veins, kintsugi gold leaf seams",
    version: CARD_TEMPLATE_VERSION,
    fontFamilies: ["Bodoni Moda", "Barlow Condensed", "JetBrains Mono", "Inter"],
    arabicFallbackFont: "Amiri",
    needsArabicFallback: true,
    finish: "print",
    supportsFoil: true,
    brandBehavior: "accent",
    surfaceHex: "#F5F3EE",
    contrastTarget: "lines",
    defaultSampleKind: "CARTE CLIENT",
    defaultSampleBusinessName: "Atelier Nour"
  }
];
var TEMPLATE_BY_KEY = new Map(
  CARD_TEMPLATE_REGISTRY.map((t) => [t.key, t])
);
function getCardTemplateByKey(key) {
  if (key && TEMPLATE_BY_KEY.has(key)) {
    return TEMPLATE_BY_KEY.get(key);
  }
  return CARD_TEMPLATE_REGISTRY[0];
}

// src/lib/cards/templateAssets.ts
var ATRIUM_MARK_SYMBOL_SVG = '<symbol id="atrium-mk" viewBox="0 0 44 44"><rect x="0" y="0" width="10" height="10" rx="1.5" /><rect x="34" y="0" width="10" height="10" rx="1.5" /><rect x="0" y="34" width="10" height="10" rx="1.5" /><rect x="34" y="34" width="10" height="10" rx="1.5" /><path d="M10 12.5a2.5 2.5 0 012.5-2.5h19a2.5 2.5 0 012.5 2.5v19a2.5 2.5 0 01-2.5 2.5h-19A2.5 2.5 0 0110 31.5zM14 14v16h16V14z" fill-rule="evenodd" /></symbol>';
var CARD_TEMPLATE_ASSETS = {
  "base-cla-cla": { "key": "base-cla-cla", "cssClass": "k-b-cla k-s-cla", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-cla-som": { "key": "base-cla-som", "cssClass": "k-b-cla k-s-som", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-cla-cou": { "key": "base-cla-cou", "cssClass": "k-b-cla k-s-cou", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-cla-duo": { "key": "base-cla-duo", "cssClass": "k-b-cla k-s-duo", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-ban-cla": { "key": "base-ban-cla", "cssClass": "k-b-ban k-s-cla", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-ban-som": { "key": "base-ban-som", "cssClass": "k-b-ban k-s-som", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-ban-cou": { "key": "base-ban-cou", "cssClass": "k-b-ban k-s-cou", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-ban-duo": { "key": "base-ban-duo", "cssClass": "k-b-ban k-s-duo", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-tra-cla": { "key": "base-tra-cla", "cssClass": "k-b-tra k-s-cla", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-tra-som": { "key": "base-tra-som", "cssClass": "k-b-tra k-s-som", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-tra-cou": { "key": "base-tra-cou", "cssClass": "k-b-tra k-s-cou", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-tra-duo": { "key": "base-tra-duo", "cssClass": "k-b-tra k-s-duo", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-her-cla": { "key": "base-her-cla", "cssClass": "k-b-her k-s-cla", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-her-som": { "key": "base-her-som", "cssClass": "k-b-her k-s-som", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-her-cou": { "key": "base-her-cou", "cssClass": "k-b-her k-s-cou", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "base-her-duo": { "key": "base-her-duo", "cssClass": "k-b-her k-s-duo", "series": 0, "ornInner": "", "defIds": [], "defsXml": "" },
  "s1-roman": {
    "key": "s1-roman",
    "cssClass": "k-roman",
    "series": 1,
    "ornInner": '<rect x="0" y="0" width="296" height="9" fill="url(#mea)"></rect><rect x="0" y="178" width="296" height="9" fill="url(#mea)"></rect><g fill="none" stroke="var(--bd)" stroke-width="1.2" opacity=".22"><path d="M16 150v-22a11 11 0 0 1 22 0v22M38 150v-22a11 11 0 0 1 22 0v22M60 150v-22a11 11 0 0 1 22 0v22"></path><path d="M12 150h74"></path></g><text x="148" y="171" text-anchor="middle" font-family="Cinzel" font-size="7" letter-spacing="2" fill="var(--bd)" opacity=".7">MMXXVI</text>',
    "defIds": [
      "mea"
    ],
    "defsXml": '<pattern id="mea" width="12" height="9" patternUnits="userSpaceOnUse"><path d="M1 8V1H10V7H4V4H7" fill="none" stroke="var(--bd)" stroke-width="1.2"></path></pattern>'
  },
  "s1-byz": {
    "key": "s1-byz",
    "cssClass": "k-byz",
    "series": 1,
    "ornInner": '<g fill="none" stroke="#D4AF37"><circle cx="234" cy="78" r="64" stroke-width="1.6"></circle><circle cx="234" cy="78" r="58" stroke-width="3" stroke-dasharray="2.2 3"></circle><circle cx="234" cy="78" r="68" stroke-width=".8" opacity=".6"></circle></g><rect x="7" y="7" width="282" height="173" rx="6" fill="none" stroke="#D4AF37" stroke-width="1" opacity=".8"></rect><rect x="11" y="11" width="274" height="165" rx="4" fill="none" stroke="#D4AF37" stroke-width=".6" stroke-dasharray="1.5 2.5" opacity=".7"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-goth": {
    "key": "s1-goth",
    "cssClass": "k-goth",
    "series": 1,
    "ornInner": '<g fill="none" stroke="#C9A24B" stroke-width=".9" opacity=".3"><path d="M10 187V96a40 40 0 0 1 80 0v91"></path><path d="M20 187V98a30 30 0 0 1 60 0v89"></path><path d="M50 56v131"></path></g><g fill="none" stroke="#C9A24B" stroke-width=".9" opacity=".7"><circle cx="234" cy="78" r="66"></circle><circle cx="234" cy="78" r="60"></circle><circle cx="234" cy="78" r="22"></circle><circle cx="278.0" cy="78.0" r="9"></circle><circle cx="272.1" cy="100.0" r="9"></circle><circle cx="256.0" cy="116.1" r="9"></circle><circle cx="234.0" cy="122.0" r="9"></circle><circle cx="212.0" cy="116.1" r="9"></circle><circle cx="195.9" cy="100.0" r="9"></circle><circle cx="190.0" cy="78.0" r="9"></circle><circle cx="195.9" cy="56.0" r="9"></circle><circle cx="212.0" cy="39.9" r="9"></circle><circle cx="234.0" cy="34.0" r="9"></circle><circle cx="256.0" cy="39.9" r="9"></circle><circle cx="272.1" cy="56.0" r="9"></circle><path d="M258.0 78.0L269.0 78.0"></path><path d="M254.8 90.0L264.3 95.5"></path><path d="M246.0 98.8L251.5 108.3"></path><path d="M234.0 102.0L234.0 113.0"></path><path d="M222.0 98.8L216.5 108.3"></path><path d="M213.2 90.0L203.7 95.5"></path><path d="M210.0 78.0L199.0 78.0"></path><path d="M213.2 66.0L203.7 60.5"></path><path d="M222.0 57.2L216.5 47.7"></path><path d="M234.0 54.0L234.0 43.0"></path><path d="M246.0 57.2L251.5 47.7"></path><path d="M254.8 66.0L264.3 60.5"></path></g><g fill="var(--brand)" opacity=".32"><circle cx="278.0" cy="78.0" r="8"></circle><circle cx="256.0" cy="116.1" r="8"></circle><circle cx="212.0" cy="116.1" r="8"></circle><circle cx="190.0" cy="78.0" r="8"></circle><circle cx="212.0" cy="39.9" r="8"></circle><circle cx="256.0" cy="39.9" r="8"></circle></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-ren": {
    "key": "s1-ren",
    "cssClass": "k-ren",
    "series": 1,
    "ornInner": '<rect x="8" y="8" width="280" height="171" rx="5" fill="none" stroke="#6E5530" stroke-width="1.1" opacity=".7"></rect><rect x="12" y="12" width="272" height="163" rx="3" fill="none" stroke="#6E5530" stroke-width=".6" opacity=".6"></rect><circle cx="8" cy="8" r="3.2" fill="#6E5530" opacity=".75"></circle><circle cx="288" cy="8" r="3.2" fill="#6E5530" opacity=".75"></circle><circle cx="8" cy="179" r="3.2" fill="#6E5530" opacity=".75"></circle><circle cx="288" cy="179" r="3.2" fill="#6E5530" opacity=".75"></circle><g fill="none" stroke="#6E5530" stroke-width=".7" opacity=".22"><rect x="14" y="100" width="122" height="75"></rect><path d="M76 100v75M76 146h60M105 146v29"></path><path d="M76 100A75 75 0 0 1 14 175"></path><path d="M136 175A46 46 0 0 1 90 146"></path></g><g><circle cx="168" cy="156" r="12" fill="var(--brand)"></circle><circle cx="168" cy="156" r="12" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1"></circle><circle cx="168" cy="156" r="7.5" fill="none" stroke="var(--bi)" stroke-opacity=".5" stroke-width=".8"></circle></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-bar": {
    "key": "s1-bar",
    "cssClass": "k-bar",
    "series": 1,
    "ornInner": '<g fill="none" stroke="#E2C275" stroke-width="1.3"><g><path d="M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14"></path><path d="M30 6H80M6 30V70"></path><path d="M12 12C20 12 30 8 44 8" opacity=".6"></path></g><g transform="translate(296 0) scale(-1 1)"><path d="M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14"></path><path d="M30 6H80M6 30V70"></path><path d="M12 12C20 12 30 8 44 8" opacity=".6"></path></g><g transform="translate(0 187) scale(1 -1)"><path d="M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14"></path><path d="M30 6H80M6 30V70"></path><path d="M12 12C20 12 30 8 44 8" opacity=".6"></path></g><g transform="translate(296 187) scale(-1 -1)"><path d="M6 6C6 26 26 28 28 14C29 7 20 6 19 12C18 17 24 18 25 14"></path><path d="M30 6H80M6 30V70"></path><path d="M12 12C20 12 30 8 44 8" opacity=".6"></path></g><rect x="9" y="9" width="278" height="169" rx="9" stroke-width=".7" opacity=".6"></rect></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-neo": {
    "key": "s1-neo",
    "cssClass": "k-neo",
    "series": 1,
    "ornInner": '<g fill="none" stroke="var(--bd)" stroke-width=".9" opacity=".7"><rect x="7" y="7" width="282" height="173" rx="7"></rect><rect x="11" y="11" width="274" height="165" rx="4" stroke-width=".5"></rect></g><g fill="none" stroke="var(--bd)" stroke-width="1" opacity=".75"><path d="M174 168l22-12 22 12z"></path><path d="M178 168v11M186 168v11M194 168v11M202 168v11M210 168v11M172 180h48"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-ind": {
    "key": "s1-ind",
    "cssClass": "k-ind",
    "series": 1,
    "ornInner": '<rect x="0" y="0" width="296" height="10" fill="url(#haz)"></rect><circle cx="10" cy="22" r="3" fill="url(#rv)"></circle><circle cx="286" cy="22" r="3" fill="url(#rv)"></circle><circle cx="10" cy="177" r="3" fill="url(#rv)"></circle><circle cx="286" cy="177" r="3" fill="url(#rv)"></circle><circle cx="148" cy="22" r="3" fill="url(#rv)"></circle><g fill="none" stroke="#9AA0A6" stroke-width="1.2" opacity=".35"><circle cx="200" cy="156" r="14"></circle><circle cx="200" cy="156" r="6"></circle><path d="M214.0 156.0L219.0 156.0" stroke-width="4"></path><path d="M209.9 165.9L213.4 169.4" stroke-width="4"></path><path d="M200.0 170.0L200.0 175.0" stroke-width="4"></path><path d="M190.1 165.9L186.6 169.4" stroke-width="4"></path><path d="M186.0 156.0L181.0 156.0" stroke-width="4"></path><path d="M190.1 146.1L186.6 142.6" stroke-width="4"></path><path d="M200.0 142.0L200.0 137.0" stroke-width="4"></path><path d="M209.9 146.1L213.4 142.6" stroke-width="4"></path></g>',
    "defIds": [
      "haz",
      "rv"
    ],
    "defsXml": '<pattern id="haz" width="16" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="10" fill="var(--brand)"></rect><rect x="8" width="8" height="10" fill="#111"></rect></pattern><radialGradient id="rv" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#E6E8EA"></stop><stop offset="1" stop-color="#5B6167"></stop></radialGradient>'
  },
  "s1-bp": {
    "key": "s1-bp",
    "cssClass": "k-bp",
    "series": 1,
    "ornInner": '<g fill="none" stroke="#EAF2FF" stroke-width=".8"><path d="M186 22h96M186 18v8M282 18v8"></path><path d="M190 22l5-2.5v5zM278 22l-5-2.5v5z" fill="#EAF2FF"></path><path d="M296 34v0"></path></g><text x="234" y="17" text-anchor="middle" font-family="JetBrains Mono" font-size="6" fill="#EAF2FF">96,0</text><g stroke="#EAF2FF" stroke-width=".6" stroke-dasharray="8 2 1.5 2" opacity=".6"><path d="M166 78h136M234 24v110"></path></g><g fill="none" stroke="#EAF2FF" stroke-width=".9"><rect x="14" y="146" width="150" height="28"></rect><path d="M14 160h150M64 146v28M120 146v28"></path></g><rect x="14" y="146" width="50" height="14" fill="var(--brand)"></rect><text x="39" y="156" text-anchor="middle" font-family="JetBrains Mono" font-size="6" fill="var(--bi)">PL. 01</text><text x="92" y="170" text-anchor="middle" font-family="JetBrains Mono" font-size="5.5" fill="#EAF2FF">\xC9CH 1:1</text><text x="142" y="170" text-anchor="middle" font-family="JetBrains Mono" font-size="5.5" fill="#EAF2FF">REV A</text>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-nou": {
    "key": "s1-nou",
    "cssClass": "k-nou",
    "series": 1,
    "ornInner": '<g fill="none" stroke="var(--bd)" stroke-width="1.4" stroke-linecap="round"><circle cx="234" cy="78" r="64" stroke-width="2.4"></circle><circle cx="234" cy="78" r="58" stroke-width="3" stroke-dasharray="0.1 5.2"></circle><path d="M-4 140C30 128 22 98 54 94C86 90 72 128 104 120"></path><path d="M-4 164C40 156 50 138 74 142C94 146 96 160 120 156"></path><path d="M104 120C112 116 118 108 116 100"></path></g><g fill="var(--brand)" opacity=".85"><ellipse cx="38" cy="116" rx="9" ry="4.5" transform="rotate(-50 38 116)"></ellipse><ellipse cx="62" cy="130" rx="9" ry="4.5" transform="rotate(20 62 130)"></ellipse><ellipse cx="86" cy="104" rx="9" ry="4.5" transform="rotate(-70 86 104)"></ellipse><ellipse cx="94" cy="150" rx="8" ry="4" transform="rotate(10 94 150)"></ellipse><ellipse cx="116" cy="98" rx="7" ry="3.5" transform="rotate(-60 116 98)"></ellipse></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-bau": {
    "key": "s1-bau",
    "cssClass": "k-bau",
    "series": 1,
    "ornInner": '<circle cx="176" cy="150" r="50" fill="var(--brand)"></circle><rect x="0" y="0" width="9" height="187" fill="#111"></rect><polygon points="296,187 296,128 244,187" fill="#111"></polygon><polygon points="116,0 150,0 116,34" fill="var(--bl)"></polygon><g stroke="#111" stroke-width="1.4"><path d="M9 62H118M150 0L9 141"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-dec": {
    "key": "s1-dec",
    "cssClass": "k-dec",
    "series": 1,
    "ornInner": '<g stroke="url(#gold)" stroke-width="1" opacity=".5"><path d="M148 187L8.0 65.0"></path><path d="M148 187L28.0 65.0"></path><path d="M148 187L48.0 65.0"></path><path d="M148 187L68.0 65.0"></path><path d="M148 187L88.0 65.0"></path><path d="M148 187L108.0 65.0"></path><path d="M148 187L128.0 65.0"></path><path d="M148 187L148.0 65.0"></path><path d="M148 187L168.0 65.0"></path><path d="M148 187L188.0 65.0"></path><path d="M148 187L208.0 65.0"></path><path d="M148 187L228.0 65.0"></path><path d="M148 187L248.0 65.0"></path><path d="M148 187L268.0 65.0"></path><path d="M148 187L288.0 65.0"></path></g><g fill="none" stroke="url(#gold)" stroke-width="1.4"><path d="M8 24V8h16M272 8h16v16M8 163v16h16M272 179h16v-16"></path><path d="M13 29V13h16M267 13h16v16M13 158v16h16M267 174h16v-16" stroke-width=".8"></path></g><rect x="0" y="0" width="8" height="187" fill="var(--brand)" opacity=".85"></rect>',
    "defIds": [
      "gold"
    ],
    "defsXml": '<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="296" y2="187"><stop offset="0" stop-color="#F4E3A1"></stop><stop offset=".5" stop-color="#C8A24A"></stop><stop offset="1" stop-color="#8F6E22"></stop></linearGradient>'
  },
  "s1-sw": {
    "key": "s1-sw",
    "cssClass": "k-sw",
    "series": 1,
    "ornInner": '<rect x="0" y="0" width="112" height="187" fill="var(--brand)"></rect><g fill="var(--bi)" opacity=".95"><rect x="47.5" y="80" width="9" height="28" rx="1.5"></rect><rect x="38" y="89.5" width="28" height="9" rx="1.5"></rect></g><g stroke="#0A0A0A" stroke-width=".6" opacity=".3"><path d="M112 0V187M112 30H296M112 160H296"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-bru": {
    "key": "s1-bru",
    "cssClass": "k-bru",
    "series": 1,
    "ornInner": '<g fill="#000" opacity=".2"><circle cx="24" cy="30" r="2.4"></circle><circle cx="24" cy="76" r="2.4"></circle><circle cx="24" cy="122" r="2.4"></circle><circle cx="24" cy="168" r="2.4"></circle><circle cx="72" cy="30" r="2.4"></circle><circle cx="72" cy="76" r="2.4"></circle><circle cx="72" cy="122" r="2.4"></circle><circle cx="72" cy="168" r="2.4"></circle><circle cx="120" cy="30" r="2.4"></circle><circle cx="120" cy="76" r="2.4"></circle><circle cx="120" cy="122" r="2.4"></circle><circle cx="120" cy="168" r="2.4"></circle><circle cx="168" cy="30" r="2.4"></circle><circle cx="168" cy="76" r="2.4"></circle><circle cx="168" cy="122" r="2.4"></circle><circle cx="168" cy="168" r="2.4"></circle><circle cx="216" cy="30" r="2.4"></circle><circle cx="216" cy="76" r="2.4"></circle><circle cx="216" cy="122" r="2.4"></circle><circle cx="216" cy="168" r="2.4"></circle><circle cx="264" cy="30" r="2.4"></circle><circle cx="264" cy="76" r="2.4"></circle><circle cx="264" cy="122" r="2.4"></circle><circle cx="264" cy="168" r="2.4"></circle></g><g fill="none" stroke="#000" stroke-width="3"><rect x="1.5" y="1.5" width="293" height="184"></rect></g><rect x="136" y="38" width="100" height="100" fill="var(--brand)" stroke="#000" stroke-width="3"></rect><rect x="0" y="0" width="296" height="187" fill="none"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-met": {
    "key": "s1-met",
    "cssClass": "k-met",
    "series": 1,
    "ornInner": '<circle cx="14" cy="14" r="4.4" fill="url(#scr)" stroke="#5A6168" stroke-width=".6"></circle><path d="M11 16L16 11" stroke="#3C4248" stroke-width="1.1"></path><circle cx="282" cy="14" r="4.4" fill="url(#scr)" stroke="#5A6168" stroke-width=".6"></circle><path d="M279 16L284 11" stroke="#3C4248" stroke-width="1.1"></path><circle cx="14" cy="173" r="4.4" fill="url(#scr)" stroke="#5A6168" stroke-width=".6"></circle><path d="M11 175L16 170" stroke="#3C4248" stroke-width="1.1"></path><circle cx="282" cy="173" r="4.4" fill="url(#scr)" stroke="#5A6168" stroke-width=".6"></circle><path d="M279 175L284 170" stroke="#3C4248" stroke-width="1.1"></path><rect x="26" y="0" width="244" height="5" fill="url(#anod)"></rect>',
    "defIds": [
      "scr",
      "anod"
    ],
    "defsXml": '<radialGradient id="scr" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#F2F4F5"></stop><stop offset="1" stop-color="#8B9298"></stop></radialGradient><linearGradient id="anod" gradientUnits="userSpaceOnUse" x1="26" y1="0" x2="270" y2="0"><stop offset="0" stop-color="var(--bd)"></stop><stop offset=".35" stop-color="var(--bl)"></stop><stop offset=".6" stop-color="var(--brand)"></stop><stop offset="1" stop-color="var(--bd)"></stop></linearGradient>'
  },
  "s1-dc": {
    "key": "s1-dc",
    "cssClass": "k-dc",
    "series": 1,
    "ornInner": '<polygon points="0,0 150,0 92,70 0,46" fill="#0A0A0A"></polygon><polygon points="120,0 296,0 296,38 150,24" fill="var(--brand)"></polygon><polygon points="0,187 90,150 118,187" fill="var(--brand)"></polygon><polygon points="296,187 296,150 250,187" fill="#0A0A0A"></polygon><g fill="none" stroke="#0A0A0A" stroke-width="1.2"><polygon points="6,6 126,6 76,68 6,46" transform="translate(5 5)" opacity=".5"></polygon><path d="M0 100L296 78M40 187L240 0" opacity=".45"></path></g><polygon points="146,50 244,36 252,134 150,148" fill="#0A0A0A" opacity=".9"></polygon>',
    "defIds": [],
    "defsXml": ""
  },
  "s1-fut": {
    "key": "s1-fut",
    "cssClass": "k-fut",
    "series": 1,
    "ornInner": '<g stroke="var(--brand)" stroke-width=".8" fill="none" opacity=".55"><path d="M0 101.7H296"></path><path d="M0 106.8H296"></path><path d="M0 115.3H296"></path><path d="M0 127.2H296"></path><path d="M0 142.5H296"></path><path d="M0 161.2H296"></path><path d="M0 183.3H296"></path><path d="M148 100L-158.0 187"></path><path d="M148 100L-124.0 187"></path><path d="M148 100L-90.0 187"></path><path d="M148 100L-56.0 187"></path><path d="M148 100L-22.0 187"></path><path d="M148 100L12.0 187"></path><path d="M148 100L46.0 187"></path><path d="M148 100L80.0 187"></path><path d="M148 100L114.0 187"></path><path d="M148 100L148.0 187"></path><path d="M148 100L182.0 187"></path><path d="M148 100L216.0 187"></path><path d="M148 100L250.0 187"></path><path d="M148 100L284.0 187"></path><path d="M148 100L318.0 187"></path><path d="M148 100L352.0 187"></path><path d="M148 100L386.0 187"></path><path d="M148 100L420.0 187"></path><path d="M148 100L454.0 187"></path></g><g fill="none" stroke="var(--bl)" stroke-width="1.6"><path d="M8 26V8h18M270 8h18v18M8 161v18h18M270 179h18v-18"></path></g><path d="M30 8H266" stroke="var(--brand)" stroke-width="1" opacity=".7"></path>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-egy": {
    "key": "s2-egy",
    "cssClass": "k-egy",
    "series": 2,
    "ornInner": '<rect x="0" y="0" width="296" height="14" fill="var(--bd)"></rect><rect x="0" y="0" width="296" height="14" fill="url(#egy)"></rect><rect x="0" y="173" width="296" height="14" fill="var(--bd)"></rect><rect x="0" y="173" width="296" height="14" fill="url(#egy)"></rect><g stroke="#C79A2E" stroke-width="1"><path d="M0 16.5H296M0 170.5H296"></path></g><g fill="none" stroke="var(--bd)" stroke-width=".9" opacity=".7"><circle cx="234" cy="78" r="64"></circle><circle cx="234" cy="78" r="58" stroke-dasharray="1 3"></circle></g><g stroke="var(--bd)" stroke-width=".9" opacity=".6"><path d="M300.0 78.0L308.0 78.0"></path><path d="M297.8 95.1L305.5 97.2"></path><path d="M291.2 111.0L298.1 115.0"></path><path d="M280.7 124.7L286.3 130.3"></path><path d="M267.0 135.2L271.0 142.1"></path><path d="M251.1 141.8L253.2 149.5"></path><path d="M234.0 144.0L234.0 152.0"></path><path d="M216.9 141.8L214.8 149.5"></path><path d="M201.0 135.2L197.0 142.1"></path><path d="M187.3 124.7L181.7 130.3"></path><path d="M176.8 111.0L169.9 115.0"></path><path d="M170.2 95.1L162.5 97.2"></path><path d="M168.0 78.0L160.0 78.0"></path><path d="M170.2 60.9L162.5 58.8"></path><path d="M176.8 45.0L169.9 41.0"></path><path d="M187.3 31.3L181.7 25.7"></path><path d="M201.0 20.8L197.0 13.9"></path><path d="M216.9 14.2L214.8 6.5"></path><path d="M234.0 12.0L234.0 4.0"></path><path d="M251.1 14.2L253.2 6.5"></path><path d="M267.0 20.8L271.0 13.9"></path><path d="M280.7 31.3L286.3 25.7"></path><path d="M291.2 45.0L298.1 41.0"></path><path d="M297.8 60.9L305.5 58.8"></path></g>',
    "defIds": [
      "egy"
    ],
    "defsXml": '<pattern id="egy" width="24" height="14" patternUnits="userSpaceOnUse"><circle cx="5" cy="7" r="2.4" fill="#E2B84A"></circle><path d="M10 10l2-6 2 6 2-6 2 6" fill="none" stroke="#E2B84A" stroke-width="1.2"></path><rect x="21" y="3" width="1.8" height="8" fill="#E2B84A"></rect></pattern>'
  },
  "s2-isl": {
    "key": "s2-isl",
    "cssClass": "k-isl",
    "series": 2,
    "ornInner": '<rect width="296" height="187" fill="url(#isl)" opacity=".5"></rect><polygon points="234.0,-2.0 257.0,22.6 290.6,21.4 289.4,55.0 314.0,78.0 289.4,101.0 290.6,134.6 257.0,133.4 234.0,158.0 211.0,133.4 177.4,134.6 178.6,101.0 154.0,78.0 178.6,55.0 177.4,21.4 211.0,22.6" fill="var(--bd)" stroke="#E9C874" stroke-width="1.3" opacity=".95"></polygon><polygon points="260.8,13.3 280.7,31.3 298.7,51.2 300.0,78.0 298.7,104.8 280.7,124.7 260.8,142.7 234.0,144.0 207.2,142.7 187.3,124.7 169.3,104.8 168.0,78.0 169.3,51.2 187.3,31.3 207.2,13.3 234.0,12.0" fill="none" stroke="#E9C874" stroke-width=".8" opacity=".8"></polygon><rect x="6" y="6" width="284" height="175" rx="6" fill="none" stroke="#E9C874" stroke-width="1" opacity=".85"></rect><rect x="10" y="10" width="276" height="167" rx="4" fill="none" stroke="#E9C874" stroke-width=".5" opacity=".7"></rect>',
    "defIds": [
      "isl"
    ],
    "defsXml": '<pattern id="isl" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M14 3l3.2 7.8L25 14l-7.8 3.2L14 25l-3.2-7.8L3 14l7.8-3.2z" fill="none" stroke="#E9C874" stroke-width=".8"></path><path d="M0 0l3 3-3 3-3-3zM28 0l3 3-3 3-3-3zM0 28l3 3-3 3-3-3zM28 28l3 3-3 3-3-3z" fill="#E9C874" opacity=".6"></path></pattern>'
  },
  "s2-jp": {
    "key": "s2-jp",
    "cssClass": "k-jp",
    "series": 2,
    "ornInner": '<rect x="168" y="134" width="128" height="53" fill="url(#sei)" opacity=".5"></rect><rect x="8" y="0" width="2.5" height="187" fill="var(--brand)"></rect><g><rect x="150" y="146" width="22" height="22" rx="3" fill="var(--brand)"></rect><circle cx="161" cy="157" r="6" fill="none" stroke="var(--bi)" stroke-width="1.6"></circle><circle cx="161" cy="157" r="1.8" fill="var(--bi)"></circle></g>',
    "defIds": [
      "sei"
    ],
    "defsXml": '<pattern id="sei" width="20" height="10" patternUnits="userSpaceOnUse"><g fill="none" stroke="var(--bd)" stroke-width=".7"><circle cx="0" cy="10" r="10"></circle><circle cx="0" cy="10" r="7"></circle><circle cx="0" cy="10" r="4"></circle><circle cx="20" cy="10" r="10"></circle><circle cx="20" cy="10" r="7"></circle><circle cx="20" cy="10" r="4"></circle><circle cx="10" cy="5" r="10"></circle><circle cx="10" cy="5" r="7"></circle><circle cx="10" cy="5" r="4"></circle></g></pattern>'
  },
  "s2-roc": {
    "key": "s2-roc",
    "cssClass": "k-roc",
    "series": 2,
    "ornInner": '<g fill="none" stroke="#B98368" stroke-width="1.4" stroke-linecap="round"><path d="M8 46C6 22 26 8 50 10C38 14 32 24 36 34C26 28 14 34 8 46Z"></path><path d="M12 14C22 10 34 8 44 10"></path><path d="M288 150C290 168 270 180 248 178C262 172 268 164 264 154C276 160 284 156 288 150Z"></path><path d="M120 187a28 28 0 0 1 56 0Z"></path><path d="M148 187L123.8 173.0"></path><path d="M148 187L134.0 162.8"></path><path d="M148 187L148.0 159.0"></path><path d="M148 187L162.0 162.8"></path><path d="M148 187L172.2 173.0"></path><path d="M148 187L176.0 187.0"></path></g><g fill="var(--bl)" opacity=".8"><ellipse cx="60" cy="24" rx="10" ry="4" transform="rotate(-25 60 24)"></ellipse><ellipse cx="270" cy="168" rx="9" ry="4" transform="rotate(30 270 168)"></ellipse></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-acr": {
    "key": "s2-acr",
    "cssClass": "k-acr",
    "series": 2,
    "ornInner": '<rect width="296" height="187" fill="url(#acr)"></rect><rect x="3" y="3" width="290" height="181" rx="8" fill="none" stroke="var(--bd)" stroke-width="5"></rect><rect x="9" y="9" width="278" height="169" rx="4" fill="none" stroke="var(--bd)" stroke-width=".8" opacity=".7"></rect>',
    "defIds": [
      "acr"
    ],
    "defsXml": '<pattern id="acr" width="56" height="56" patternUnits="userSpaceOnUse"><g fill="none" stroke="var(--bd)" stroke-width="1" opacity=".5"><path d="M28 56C28 42 16 36 16 22C16 12 22 6 28 0M28 56C28 42 40 36 40 22C40 12 34 6 28 0"></path></g><g fill="var(--bd)" opacity=".28"><ellipse cx="18" cy="40" rx="9" ry="4" transform="rotate(-35 18 40)"></ellipse><ellipse cx="38" cy="40" rx="9" ry="4" transform="rotate(35 38 40)"></ellipse><ellipse cx="16" cy="22" rx="8" ry="3.6" transform="rotate(-60 16 22)"></ellipse><ellipse cx="40" cy="22" rx="8" ry="3.6" transform="rotate(60 40 22)"></ellipse></g><circle cx="28" cy="6" r="2.4" fill="var(--brand)"></circle></pattern>'
  },
  "s2-pt": {
    "key": "s2-pt",
    "cssClass": "k-pt",
    "series": 2,
    "ornInner": '<rect x="2.5" y="2.5" width="291" height="182" rx="9" fill="none" stroke="#fff" stroke-width="5" opacity=".9"></rect><circle cx="150" cy="150" r="13" fill="var(--brand)" opacity=".9"></circle>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-cub": {
    "key": "s2-cub",
    "cssClass": "k-cub",
    "series": 2,
    "ornInner": '<polygon points="0,0 120,0 80,70 0,50" fill="#B59E6B" stroke="#1A1510" stroke-width="1.2"></polygon><polygon points="120,0 296,0 296,60 170,40" fill="#8B7A5A" stroke="#1A1510" stroke-width="1.2"></polygon><polygon points="0,50 80,70 60,187 0,187" fill="#5F5442" stroke="#1A1510" stroke-width="1.2"></polygon><polygon points="80,70 170,40 150,130 100,150" fill="#E6D9B6" stroke="#1A1510" stroke-width="1.2"></polygon><polygon points="170,40 296,60 296,187 230,187 150,130" fill="var(--brand)" stroke="#1A1510" stroke-width="1.2" opacity=".88"></polygon><polygon points="60,187 100,150 150,130 230,187" fill="#A38B5A" stroke="#1A1510" stroke-width="1.2"></polygon><g fill="none" stroke="#1A1510" stroke-width="1"><path d="M100 150A64 64 0 0 1 170 40"></path><path d="M20 60L40 100M30 62L50 104M40 64L60 108" opacity=".5"></path><path d="M200 150l20-40M210 154l20-40" opacity=".5"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-con": {
    "key": "s2-con",
    "cssClass": "k-con",
    "series": 2,
    "ornInner": '<polygon points="0,187 0,92 118,187" fill="var(--brand)"></polygon><rect x="-30" y="150" width="360" height="13" fill="#111" transform="rotate(-18 148 93)"></rect><circle cx="258" cy="158" r="18" fill="none" stroke="#111" stroke-width="3"></circle><path d="M0 40L186 0" stroke="#111" stroke-width="1.2"></path><path d="M0 46L186 6" stroke="#111" stroke-width=".6"></path>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-ds": {
    "key": "s2-ds",
    "cssClass": "k-ds",
    "series": 2,
    "ornInner": '<rect x="0" y="0" width="182" height="46" fill="var(--brand)"></rect><rect x="0" y="164" width="112" height="23" fill="#1E4DB7"></rect><rect x="112" y="164" width="70" height="23" fill="#F2D200"></rect><rect x="182" y="164" width="114" height="23" fill="#D62718"></rect><rect x="180" y="0" width="5" height="164" fill="#0A0A0A"></rect><rect x="0" y="44" width="182" height="5" fill="#0A0A0A"></rect><rect x="0" y="162" width="296" height="5" fill="#0A0A0A"></rect><rect x="110" y="164" width="4" height="23" fill="#0A0A0A"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-mcm": {
    "key": "s2-mcm",
    "cssClass": "k-mcm",
    "series": 2,
    "ornInner": '<circle cx="296" cy="0" r="54" fill="var(--brand)"></circle><g stroke="#D9A21B" stroke-width="2.4" stroke-linecap="round" fill="#D9A21B"><path d="M262 158L284.0 158.0"></path><circle cx="284.0" cy="158.0" r="3" stroke="none"></circle><path d="M262 158L277.6 173.6"></path><circle cx="277.6" cy="173.6" r="3" stroke="none"></circle><path d="M262 158L262.0 180.0"></path><circle cx="262.0" cy="180.0" r="3" stroke="none"></circle><path d="M262 158L246.4 173.6"></path><circle cx="246.4" cy="173.6" r="3" stroke="none"></circle><path d="M262 158L240.0 158.0"></path><circle cx="240.0" cy="158.0" r="3" stroke="none"></circle><path d="M262 158L246.4 142.4"></path><circle cx="246.4" cy="142.4" r="3" stroke="none"></circle><path d="M262 158L262.0 136.0"></path><circle cx="262.0" cy="136.0" r="3" stroke="none"></circle><path d="M262 158L277.6 142.4"></path><circle cx="277.6" cy="142.4" r="3" stroke="none"></circle></g><circle cx="262" cy="158" r="5" fill="#D9A21B"></circle><path d="M170 178C178 162 202 160 212 170C196 168 184 172 170 178Z" fill="#2F7F7A"></path><g stroke="#2F7F7A" stroke-width="1.2" opacity=".6"><path d="M140 140l30-14M144 148l30-14"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-pop": {
    "key": "s2-pop",
    "cssClass": "k-pop",
    "series": 2,
    "ornInner": '<rect x="1.5" y="1.5" width="293" height="184" rx="10" fill="none" stroke="#000" stroke-width="3"></rect><polygon points="262.0,-14.0 266.5,0.5 276.8,-10.6 274.5,4.4 288.6,-1.2 280.0,11.3 295.1,12.4 282.0,20.0 295.1,27.6 280.0,28.7 288.6,41.2 274.5,35.6 276.8,50.6 266.5,39.5 262.0,54.0 257.5,39.5 247.2,50.6 249.5,35.6 235.4,41.2 244.0,28.7 228.9,27.6 242.0,20.0 228.9,12.4 244.0,11.3 235.4,-1.2 249.5,4.4 247.2,-10.6 257.5,0.5" fill="#FFD92E" stroke="#000" stroke-width="2.5"></polygon>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-op": {
    "key": "s2-op",
    "cssClass": "k-op",
    "series": 2,
    "ornInner": '<circle cx="234" cy="78" r="70" fill="none" stroke="var(--brand)" stroke-width="7"></circle><rect x="1.5" y="1.5" width="293" height="184" rx="10" fill="none" stroke="#000" stroke-width="3"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-mem": {
    "key": "s2-mem",
    "cssClass": "k-mem",
    "series": 2,
    "ornInner": '<path d="M18 112q6 -12 12 0t12 0t12 0t12 0t12 0" fill="none" stroke="#000" stroke-width="2.6" stroke-linecap="round"></path><polygon points="150,176 172,176 161,154" fill="var(--brand)" stroke="#000" stroke-width="2"></polygon><polygon points="198,124 220,124 209,146" fill="#2BB3A3" stroke="#000" stroke-width="2"></polygon><circle cx="206" cy="166" r="9" fill="#FFD23F" stroke="#000" stroke-width="2"></circle><circle cx="140" cy="130" r="6" fill="#F28AB2" stroke="#000" stroke-width="2"></circle><g fill="#000"><circle cx="196" cy="10" r="1.8"></circle><circle cx="206" cy="10" r="1.8"></circle><circle cx="216" cy="10" r="1.8"></circle><circle cx="226" cy="10" r="1.8"></circle><circle cx="236" cy="10" r="1.8"></circle><circle cx="196" cy="20" r="1.8"></circle><circle cx="206" cy="20" r="1.8"></circle><circle cx="216" cy="20" r="1.8"></circle></g><rect x="262" y="132" width="16" height="16" fill="#F28AB2" stroke="#000" stroke-width="2" transform="rotate(18 270 140)"></rect><path d="M150 112l8 -8 8 8 8 -8 8 8" fill="none" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"></path>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-syn": {
    "key": "s2-syn",
    "cssClass": "k-syn",
    "series": 2,
    "ornInner": '<g fill="#fff" opacity=".8"><circle cx="30" cy="30" r="1"></circle><circle cx="90" cy="18" r="1.2"></circle><circle cx="140" cy="40" r=".8"></circle><circle cx="270" cy="14" r="1"></circle><circle cx="60" cy="70" r=".9"></circle></g><circle cx="148" cy="118" r="46" fill="url(#sun)" mask="url(#slit)"></circle><path d="M0 126L28 106L52 122L88 98L118 124L148 112L178 126L214 100L246 124L270 108L296 124V187H0Z" fill="#150826"></path><g stroke="#FF4FD8" stroke-width=".8" opacity=".75" fill="none"><path d="M0 126H296"></path><path d="M0 128.6H296"></path><path d="M0 136.4H296"></path><path d="M0 149.4H296"></path><path d="M0 167.6H296"></path><path d="M0 191.0H296"></path><path d="M148 126L-192.0 187"></path><path d="M148 126L-158.0 187"></path><path d="M148 126L-124.0 187"></path><path d="M148 126L-90.0 187"></path><path d="M148 126L-56.0 187"></path><path d="M148 126L-22.0 187"></path><path d="M148 126L12.0 187"></path><path d="M148 126L46.0 187"></path><path d="M148 126L80.0 187"></path><path d="M148 126L114.0 187"></path><path d="M148 126L148.0 187"></path><path d="M148 126L182.0 187"></path><path d="M148 126L216.0 187"></path><path d="M148 126L250.0 187"></path><path d="M148 126L284.0 187"></path><path d="M148 126L318.0 187"></path><path d="M148 126L352.0 187"></path><path d="M148 126L386.0 187"></path><path d="M148 126L420.0 187"></path><path d="M148 126L454.0 187"></path><path d="M148 126L488.0 187"></path></g>',
    "defIds": [
      "sun",
      "slit"
    ],
    "defsXml": '<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE45C"></stop><stop offset=".55" stop-color="#FF7A59"></stop><stop offset="1" stop-color="#FF3CAC"></stop></linearGradient><mask id="slit" maskUnits="userSpaceOnUse" x="0" y="0" width="296" height="187"><rect width="296" height="187" fill="#fff"></rect><rect y="112" width="296" height="2" fill="#000"></rect><rect y="119" width="296" height="3" fill="#000"></rect><rect y="127" width="296" height="4" fill="#000"></rect></mask>'
  },
  "s2-car": {
    "key": "s2-car",
    "cssClass": "k-car",
    "series": 2,
    "ornInner": '<rect x="0" y="176" width="296" height="3" fill="var(--brand)"></rect><rect x="0" y="181" width="296" height="1.5" fill="var(--bl)"></rect><g fill="none" stroke="var(--bl)" stroke-width="1.4"><path d="M8 24V8h16M272 8h16v16"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s2-aur": {
    "key": "s2-aur",
    "cssClass": "k-aur",
    "series": 2,
    "ornInner": '<rect x="8" y="8" width="170" height="171" rx="10" fill="rgba(255,255,255,.10)" stroke="rgba(255,255,255,.28)" stroke-width="1"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  // ======================== SERIES 3 (16 TECHNIQUES & MATERIALS) ========================
  "s3-ama": {
    "key": "s3-ama",
    "cssClass": "k-ama",
    "series": 3,
    "ornInner": '<rect x="0" y="0" width="296" height="11" fill="url(#amz)"></rect><rect x="0" y="176" width="296" height="11" fill="url(#amz)"></rect><rect x="0" y="11" width="296" height="1.5" fill="var(--brand)" opacity=".85"></rect><rect x="0" y="174.5" width="296" height="1.5" fill="var(--brand)" opacity=".85"></rect><rect x="14" y="18" width="268" height="151" fill="url(#amzbg)" opacity=".22"></rect><g fill="none" stroke="var(--brand)" stroke-width="1.2" opacity=".75"><path d="M152 145l8-11 8 11-8 11z"></path><circle cx="160" cy="145" r="2" fill="#2B1B12" stroke="none"></circle></g>',
    "defIds": ["amz", "amzbg"],
    "defsXml": '<pattern id="amz" width="16" height="11" patternUnits="userSpaceOnUse"><rect width="16" height="11" fill="#2B1B12"></rect><path d="M0 9L8 2L16 9" fill="none" stroke="#EFE6D5" stroke-width="1.8"></path><polygon points="8,4.5 10.5,7.5 8,10.5 5.5,7.5" fill="var(--brand)"></polygon><circle cx="0" cy="5.5" r="1" fill="var(--bl)"></circle><circle cx="16" cy="5.5" r="1" fill="var(--bl)"></circle></pattern><pattern id="amzbg" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M9 1L17 9L9 17L1 9Z" fill="none" stroke="#7B5E42" stroke-width=".6"></path><circle cx="9" cy="9" r="1" fill="#7B5E42"></circle></pattern>'
  },
  "s3-enl": {
    "key": "s3-enl",
    "cssClass": "k-enl",
    "series": 3,
    "ornInner": '<rect x="8" y="8" width="280" height="171" rx="4" fill="none" stroke="url(#enlg)" stroke-width="1.6"></rect><rect x="12" y="12" width="272" height="163" rx="2" fill="none" stroke="url(#enlg)" stroke-width=".8"></rect><g><circle cx="10" cy="10" r="4" fill="#1D4B8F" stroke="#C9A24B" stroke-width="1.1"></circle><circle cx="286" cy="10" r="4" fill="#9E2323" stroke="#C9A24B" stroke-width="1.1"></circle><circle cx="10" cy="177" r="4" fill="#9E2323" stroke="#C9A24B" stroke-width="1.1"></circle><circle cx="286" cy="177" r="4" fill="#1D4B8F" stroke="#C9A24B" stroke-width="1.1"></circle></g><g fill="none" stroke="#C9A24B" stroke-width="1.1" opacity=".85"><path d="M24 167c14-12 28-12 42 0c12 10 26 10 38 0c12-10 26-10 38 0"></path><path d="M160 156c8-14 22-14 28 0c-6 8-18 8-28 0z" fill="#1D4B8F" opacity=".75"></path><circle cx="148" cy="160" r="5" fill="var(--brand)" stroke="#C9A24B"></circle><ellipse cx="84" cy="166" rx="7" ry="3" fill="#9E2323" stroke="#C9A24B" transform="rotate(-22 84 166)"></ellipse><ellipse cx="124" cy="166" rx="7" ry="3" fill="#1D4B8F" stroke="#C9A24B" transform="rotate(18 124 166)"></ellipse></g>',
    "defIds": ["enlg"],
    "defsXml": '<linearGradient id="enlg" x1="0" y1="0" x2="296" y2="187" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#E8CB7D"></stop><stop offset=".5" stop-color="#C9A24B"></stop><stop offset="1" stop-color="#8E6A22"></stop></linearGradient>'
  },
  "s3-xyl": {
    "key": "s3-xyl",
    "cssClass": "k-xyl",
    "series": 3,
    "ornInner": '<g stroke="#111111" stroke-linecap="round"><path d="M234 78L12 10M234 78L52 6M234 78L94 6M234 78L136 6M234 78L178 6M234 78L216 6M234 78L254 6M234 78L290 14M234 78L290 48M234 78L290 88M234 78L290 128M234 78L286 178M234 78L238 180M234 78L188 180M234 78L132 180M234 78L64 176M234 78L12 146M234 78L12 102M234 78L12 58" stroke-width="1.2" opacity=".45"></path></g><rect x="10" y="10" width="164" height="34" rx="2" fill="#F3ECD9" stroke="#111111" stroke-width="1.2"></rect><rect x="10" y="118" width="164" height="56" rx="2" fill="#F3ECD9" stroke="#111111" stroke-width="1.2"></rect><rect x="3" y="3" width="290" height="181" fill="none" stroke="#111111" stroke-width="4" stroke-dasharray="18 2 9 2"></rect><rect x="8" y="8" width="280" height="171" fill="none" stroke="var(--brand)" stroke-width="1" opacity=".7"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-typ": {
    "key": "s3-typ",
    "cssClass": "k-typ",
    "series": 3,
    "ornInner": '<rect width="296" height="187" fill="url(#laid)" opacity=".45"></rect><rect x="10.5" y="10.5" width="275" height="166" rx="3" fill="none" stroke="#FFFFFF" stroke-width="1" opacity=".8"></rect><rect x="10" y="10" width="276" height="167" rx="3" fill="none" stroke="var(--bd)" stroke-width=".9" opacity=".35"></rect><g transform="translate(148 166)" fill="var(--brand)" opacity=".9"><path d="M0-8c3 2.5 5 5 0 11c-5-6-3-8.5 0-11z"></path><path d="M-2 0c-5-2-8-1-11 2c4 1 7 1 11-2zM2 0c5-2 8-1 11 2c-4 1-7 1-11-2z" opacity=".85"></path></g>',
    "defIds": ["laid"],
    "defsXml": '<pattern id="laid" width="24" height="6" patternUnits="userSpaceOnUse"><path d="M0 3H24" stroke="#B7AF9C" stroke-width=".45" opacity=".5"></path><path d="M12 0V6" stroke="#B7AF9C" stroke-width=".35" opacity=".25"></path></pattern>'
  },
  "s3-izn": {
    "key": "s3-izn",
    "cssClass": "k-izn",
    "series": 3,
    "ornInner": '<rect x="0" y="0" width="296" height="13" fill="url(#iznh)"></rect><rect x="0" y="174" width="296" height="13" fill="url(#iznh)"></rect><path d="M0 13.5H296M0 173.5H296" stroke="#22989D" stroke-width="1.2"></path><g transform="translate(152 146)" opacity=".85"><path d="M0 24c-2-12 0-22 0-30" fill="none" stroke="#22989D" stroke-width="1.4"></path><path d="M0 12c-8-4-12-10-8-16c4 4 7 9 8 16zM0 12c8-4 12-10 8-16c-4 4-7 9-8 16z" fill="#22989D"></path><path d="M0-18c-5 5-6 12 0 15c6-3 5-10 0-15z" fill="var(--brand)"></path><path d="M-5-8c-4 2-3 8 4 8M5-8c4 2 3 8-4 8" fill="none" stroke="#153E8A" stroke-width="1.3"></path></g>',
    "defIds": ["iznh"],
    "defsXml": '<pattern id="iznh" width="20" height="13" patternUnits="userSpaceOnUse"><rect width="20" height="13" fill="#153E8A"></rect><path d="M0 13a10 10 0 0 1 20 0" fill="#22989D"></path><circle cx="10" cy="10" r="2.4" fill="#F4F5F7"></circle><circle cx="10" cy="10" r="1" fill="var(--brand)"></circle></pattern>'
  },
  "s3-mar": {
    "key": "s3-mar",
    "cssClass": "k-mar",
    "series": 3,
    "ornInner": '<rect width="296" height="187" fill="url(#marq)" opacity=".65"></rect><rect x="7" y="7" width="282" height="173" rx="4" fill="none" stroke="#E8D5B0" stroke-width="1.2" opacity=".85"></rect><rect x="10" y="10" width="276" height="167" rx="3" fill="none" stroke="#4A2E16" stroke-width=".9"></rect><g transform="translate(148 152)"><polygon points="0,-20 5,-5 20,0 5,5 0,20 -5,5 -20,0 -5,-5" fill="#E8D5B0" stroke="#3A2312" stroke-width=".8"></polygon><polygon points="12,-12 4,0 12,12 0,4 -12,12 -4,0 -12,-12 0,-4" fill="var(--brand)" stroke="#3A2312" stroke-width=".7"></polygon><circle cx="0" cy="0" r="3.2" fill="#3A2312"></circle></g>',
    "defIds": ["marq"],
    "defsXml": '<pattern id="marq" width="24" height="24" patternUnits="userSpaceOnUse"><polygon points="0,0 12,12 0,24" fill="#754C29"></polygon><polygon points="24,0 12,12 24,24" fill="#9C6C42"></polygon><polygon points="0,0 12,12 24,0" fill="#6B4423"></polygon><polygon points="0,24 12,12 24,24" fill="#A6774C"></polygon></pattern>'
  },
  "s3-pap": {
    "key": "s3-pap",
    "cssClass": "k-pap",
    "series": 3,
    "ornInner": '<rect x="6" y="6" width="284" height="175" rx="8" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-dasharray="7 3"></rect><rect x="11" y="11" width="274" height="165" rx="5" fill="none" stroke="#FFFFFF" stroke-width=".9" opacity=".75"></rect><g fill="#FFFFFF" opacity=".9"><circle cx="148" cy="156" r="7"></circle><ellipse cx="134" cy="156" rx="7" ry="3.5"></ellipse><ellipse cx="162" cy="156" rx="7" ry="3.5"></ellipse><ellipse cx="148" cy="142" rx="3.5" ry="7"></ellipse><ellipse cx="148" cy="170" rx="3.5" ry="7"></ellipse><circle cx="16" cy="16" r="2.4"></circle><circle cx="280" cy="16" r="2.4"></circle><circle cx="16" cy="171" r="2.4"></circle><circle cx="280" cy="171" r="2.4"></circle></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-aqu": {
    "key": "s3-aqu",
    "cssClass": "k-aqu",
    "series": 3,
    "ornInner": '<circle cx="242" cy="68" r="68" fill="url(#aqu1)" opacity=".58"></circle><ellipse cx="134" cy="158" rx="74" ry="34" fill="url(#aqu2)" opacity=".5"></ellipse><ellipse cx="68" cy="58" rx="56" ry="42" fill="url(#aqu3)" opacity=".34"></ellipse>',
    "defIds": ["aqu1", "aqu2", "aqu3"],
    "defsXml": '<radialGradient id="aqu1" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--brand)" stop-opacity=".7"></stop><stop offset=".65" stop-color="var(--bl)" stop-opacity=".35"></stop><stop offset="1" stop-color="var(--brand)" stop-opacity="0"></stop></radialGradient><radialGradient id="aqu2" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#4B7FD1" stop-opacity=".65"></stop><stop offset=".7" stop-color="#87B3EB" stop-opacity=".25"></stop><stop offset="1" stop-color="#4B7FD1" stop-opacity="0"></stop></radialGradient><radialGradient id="aqu3" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#E6B84D" stop-opacity=".55"></stop><stop offset="1" stop-color="#E6B84D" stop-opacity="0"></stop></radialGradient>'
  },
  "s3-map": {
    "key": "s3-map",
    "cssClass": "k-map",
    "series": 3,
    "ornInner": '<g fill="none" stroke="#8D7552" stroke-width=".6" opacity=".45"><path d="M0 44Q90 22 180 48T296 36M0 96Q110 74 200 104T296 92M0 148Q95 130 190 156T296 144"></path><path d="M72 0Q84 90 64 187M156 0Q142 95 162 187M234 0Q246 95 228 187"></path></g><g fill="none" stroke="#6B5639" stroke-width=".8" opacity=".32"><ellipse cx="234" cy="78" rx="62" ry="48"></ellipse><ellipse cx="234" cy="78" rx="48" ry="36"></ellipse><path d="M16 142c24-18 52-14 78 4"></path></g><g transform="translate(152 152)"><circle r="13" fill="none" stroke="#5A462C" stroke-width=".9"></circle><polygon points="0,-13 2.5,-2.5 13,0 2.5,2.5 0,13 -2.5,2.5 -13,0 -2.5,-2.5" fill="var(--brand)" stroke="#3A2D1A" stroke-width=".6"></polygon></g><rect x="7" y="7" width="282" height="173" fill="none" stroke="#6B5639" stroke-width=".9" opacity=".7"></rect><text x="14" y="176" font-family="JetBrains Mono" font-size="5.2" letter-spacing=".8" fill="#5A462C" opacity=".75">36\xB028\u2032N 2\xB049\u2032E</text>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-vit": {
    "key": "s3-vit",
    "cssClass": "k-vit",
    "series": 3,
    "ornInner": '<g stroke="#0B0D11" stroke-width="3" stroke-linejoin="round"><polygon points="0,0 130,0 98,54 0,44" fill="#1B435D"></polygon><polygon points="130,0 296,0 296,46 184,36 98,54" fill="#2B5B3F"></polygon><polygon points="0,44 98,54 114,116 0,118" fill="#8E5B1E"></polygon><polygon points="98,54 184,36 176,120 114,116" fill="var(--brand)" opacity=".75"></polygon><polygon points="184,36 296,46 296,138 176,120" fill="#245075"></polygon><polygon points="0,118 114,116 122,187 0,187" fill="#6D222B"></polygon><polygon points="114,116 176,120 206,187 122,187" fill="#C48F2D"></polygon><polygon points="176,120 296,138 296,187 206,187" fill="#1E493C"></polygon></g><rect x="10" y="10" width="164" height="36" rx="4" fill="rgba(13,16,22,.82)" stroke="#0B0D11" stroke-width="1.4"></rect><rect x="10" y="116" width="164" height="60" rx="4" fill="rgba(13,16,22,.84)" stroke="#0B0D11" stroke-width="1.4"></rect><rect x="2" y="2" width="292" height="183" rx="8" fill="none" stroke="#0B0D11" stroke-width="4"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-cui": {
    "key": "s3-cui",
    "cssClass": "k-cui",
    "series": 3,
    "ornInner": '<rect x="8" y="8" width="280" height="171" rx="7" fill="none" stroke="#EDE0C6" stroke-width="1.3" stroke-dasharray="5 3.5" opacity=".88"></rect><rect x="13" y="13" width="270" height="161" rx="4" fill="none" stroke="url(#cuig)" stroke-width=".9" opacity=".85"></rect><circle cx="156" cy="155" r="8" fill="var(--brand)" stroke="#D4AF37" stroke-width="1"></circle>',
    "defIds": ["cuig"],
    "defsXml": '<linearGradient id="cuig" x1="0" y1="0" x2="296" y2="187" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#F4DFA2"></stop><stop offset=".5" stop-color="#D4AF37"></stop><stop offset="1" stop-color="#8E6D22"></stop></linearGradient>'
  },
  "s3-pcb": {
    "key": "s3-pcb",
    "cssClass": "k-pcb",
    "series": 3,
    "ornInner": '<g fill="none" stroke="#C8A252" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M0 64H88L108 84H168"></path><path d="M0 72H78L98 92H164"></path><path d="M24 187V168L42 150H94"></path><path d="M168 158H246L264 140H296"></path><path d="M172 168H256L276 148H296"></path><path d="M220 140V187"></path></g><g fill="#183D2B" stroke="#C8A252" stroke-width="1.4"><circle cx="168" cy="84" r="3"></circle><circle cx="164" cy="92" r="3"></circle><circle cx="94" cy="150" r="3"></circle><circle cx="168" cy="158" r="3"></circle><circle cx="172" cy="168" r="3"></circle></g><g fill="var(--brand)" opacity=".9"><rect x="118" y="78" width="8" height="4" rx=".5"></rect><rect x="134" y="88" width="8" height="4" rx=".5"></rect></g><g font-family="JetBrains Mono" font-size="5.2" fill="#E5F3EA" opacity=".85"><text x="116" y="74">R4</text><text x="132" y="100">C7</text><text x="176" y="154">J2</text><text x="246" y="166">NFC\xB7ANT</text></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-ris": {
    "key": "s3-ris",
    "cssClass": "k-ris",
    "series": 3,
    "ornInner": '<g style="mix-blend-mode:multiply"><circle cx="144" cy="152" r="26" fill="var(--brand)" opacity=".82"></circle><circle cx="170" cy="154" r="22" fill="#2352D1" opacity=".78"></circle><polygon points="152,187 196,128 228,187" fill="#FFD02F" opacity=".82"></polygon><rect x="216" y="144" width="58" height="26" fill="#2352D1" opacity=".75"></rect></g><rect x="6" y="6" width="284" height="175" fill="none" stroke="#2352D1" stroke-width="1" stroke-dasharray="6 4" opacity=".5"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-pix": {
    "key": "s3-pix",
    "cssClass": "k-pix",
    "series": 3,
    "ornInner": '<g fill="#FFF4B8"><rect x="118" y="20" width="3" height="3"></rect><rect x="152" y="32" width="3" height="3"></rect><rect x="138" y="52" width="2" height="2"></rect><rect x="92" y="58" width="3" height="3"></rect></g><g fill="#FF4E6A" shape-rendering="crispEdges"><rect x="102" y="84" width="8" height="4"></rect><rect x="118" y="84" width="8" height="4"></rect><rect x="98" y="88" width="32" height="4"></rect><rect x="98" y="92" width="32" height="4"></rect><rect x="102" y="96" width="24" height="4"></rect><rect x="106" y="100" width="16" height="4"></rect><rect x="110" y="104" width="8" height="4"></rect></g><g shape-rendering="crispEdges"><rect x="0" y="166" width="296" height="21" fill="#2B1C58"></rect><rect x="0" y="174" width="296" height="13" fill="var(--brand)" opacity=".6"></rect><path d="M0 164h16v4h16v-4h16v4h16v-4h16v4h16v-4h16v4h16v-4h16v4h16v-4h16v4h16v-4h16v4h16v-4h16v4h16v-4h16v4h8" stroke="#8C69FF" stroke-width="4" fill="none"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s3-hol": {
    "key": "s3-hol",
    "cssClass": "k-hol",
    "series": 3,
    "ornInner": '<polygon points="0,187 120,0 168,0 48,187" fill="url(#holb)" opacity=".48"></polygon><polygon points="140,187 248,0 284,0 176,187" fill="url(#holb)" opacity=".38"></polygon><rect x="8" y="8" width="280" height="171" rx="8" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity=".85"></rect><g fill="#FFFFFF" opacity=".9"><polygon points="152,138 154,144 160,146 154,148 152,154 150,148 144,146 150,144"></polygon><polygon points="168,154 169.5,158.5 174,160 169.5,161.5 168,166 166.5,161.5 162,160 166.5,158.5"></polygon></g>',
    "defIds": ["holb"],
    "defsXml": '<linearGradient id="holb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"></stop><stop offset=".45" stop-color="#B5E2FA" stop-opacity=".5"></stop><stop offset="1" stop-color="#F7C6EE" stop-opacity=".75"></stop></linearGradient>'
  },
  "s3-iso": {
    "key": "s3-iso",
    "cssClass": "k-iso",
    "series": 3,
    "ornInner": '<rect width="296" height="187" fill="url(#isog)" opacity=".42"></rect><g transform="translate(154 156)"><polygon points="0,-20 18,-10 0,0 -18,-10" fill="var(--bl)" stroke="#181A20" stroke-width=".9"></polygon><polygon points="-18,-10 0,0 0,20 -18,10" fill="var(--brand)" stroke="#181A20" stroke-width=".9"></polygon><polygon points="18,-10 0,0 0,20 18,10" fill="var(--bd)" stroke="#181A20" stroke-width=".9"></polygon></g><g transform="translate(190 156)"><polygon points="0,-12 11,-6 0,0 -11,-6" fill="#FFFFFF" stroke="#181A20" stroke-width=".9"></polygon><polygon points="-11,-6 0,0 0,12 -11,6" fill="#D6D3CB" stroke="#181A20" stroke-width=".9"></polygon><polygon points="11,-6 0,0 0,12 11,6" fill="#9E9B93" stroke="#181A20" stroke-width=".9"></polygon></g>',
    "defIds": ["isog"],
    "defsXml": '<pattern id="isog" width="24" height="14" patternUnits="userSpaceOnUse"><path d="M0 7L12 0L24 7L12 14Z" fill="none" stroke="#B8B4AA" stroke-width=".7"></path></pattern>'
  },
  // ======================== SERIES 4 (16 HERITAGES & EPHEMERA) ========================
  "s4-cun": {
    "key": "s4-cun",
    "cssClass": "k-cun",
    "series": 4,
    "ornInner": '<rect x="5" y="5" width="286" height="177" rx="8" fill="none" stroke="#745735" stroke-width="1.4"></rect><g stroke="#745735" stroke-width=".7" opacity=".45"><path d="M14 54H168M14 70H168M14 86H168M14 102H168"></path></g><g fill="#5C4326" opacity=".62"><polygon points="22,50 28,48 25,54"></polygon><polygon points="32,50 40,50 34,53"></polygon><polygon points="46,48 52,50 46,53"></polygon><polygon points="60,64 68,66 60,69"></polygon><polygon points="74,64 78,70 72,70"></polygon><polygon points="86,80 94,82 86,85"></polygon></g><rect x="176" y="138" width="106" height="26" rx="2" fill="#A68960" stroke="#5C4326" stroke-width=".9" opacity=".82"></rect><circle cx="202" cy="151" r="7" fill="none" stroke="#5C4326" stroke-width="1"></circle><path d="M224 143v16M236 143v16M248 143l8 16" stroke="#5C4326" stroke-width="1.2" opacity=".7"></path>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-gre": {
    "key": "s4-gre",
    "cssClass": "k-gre",
    "series": 4,
    "ornInner": '<rect x="0" y="0" width="296" height="15" fill="url(#grep)"></rect><rect x="0" y="172" width="296" height="15" fill="url(#grem)"></rect><circle cx="234" cy="78" r="62" fill="none" stroke="#141210" stroke-width="4"></circle><circle cx="234" cy="78" r="56" fill="none" stroke="#141210" stroke-width="1.2"></circle><path d="M0 16H296M0 171H296" stroke="#141210" stroke-width="1"></path>',
    "defIds": ["grep", "grem"],
    "defsXml": '<pattern id="grep" width="18" height="15" patternUnits="userSpaceOnUse"><rect width="18" height="15" fill="#141210"></rect><path d="M9 2c3 3 4 7 0 11c-4-4-3-8 0-11z" fill="#C86D44"></path><path d="M3 6c2 2 2 5 0 7M15 6c-2 2-2 5 0 7" stroke="#C86D44" stroke-width="1.2" fill="none"></path></pattern><pattern id="grem" width="14" height="15" patternUnits="userSpaceOnUse"><rect width="14" height="15" fill="#141210"></rect><path d="M1 12V3H11V10H5V6H8" fill="none" stroke="#C86D44" stroke-width="1.4"></path></pattern>'
  },
  "s4-mza": {
    "key": "s4-mza",
    "cssClass": "k-mza",
    "series": 4,
    "ornInner": '<g><path d="M134 187V146H172V187Z" fill="#DFC49C"></path><path d="M168 187V132H214V187Z" fill="#C99A72"></path><path d="M206 187V148H254V187Z" fill="#E4D1B4"></path><path d="M248 187V138H296V187Z" fill="#B9805A"></path><path d="M144 187V162a8 8 0 0 1 16 0v25Z" fill="#261E16"></path><path d="M184 187V154a9 9 0 0 1 18 0v33Z" fill="#3B2D20"></path><path d="M224 187V164a7 7 0 0 1 14 0v23Z" fill="#261E16"></path><rect x="186" y="118" width="10" height="14" fill="var(--brand)"></rect><path d="M14 54H134" stroke="var(--brand)" stroke-width="1.4" opacity=".65"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-her": {
    "key": "s4-her",
    "cssClass": "k-her",
    "series": 4,
    "ornInner": '<rect width="296" height="187" fill="url(#erm)"></rect><polygon points="0,90 190,187 242,187 0,64" fill="var(--brand)" opacity=".88"></polygon><rect x="0" y="0" width="296" height="44" fill="#162642"></rect><g fill="#D4AF37"><circle cx="174" cy="22" r="4.5"></circle><circle cx="196" cy="22" r="4.5"></circle><circle cx="218" cy="22" r="4.5"></circle><circle cx="240" cy="22" r="4.5"></circle><circle cx="262" cy="22" r="4.5"></circle></g><rect x="0" y="44" width="296" height="2" fill="#D4AF37"></rect><rect x="0" y="177" width="296" height="10" fill="#162642"></rect>',
    "defIds": ["erm"],
    "defsXml": '<pattern id="erm" width="22" height="22" patternUnits="userSpaceOnUse"><g fill="#141A26" opacity=".45"><circle cx="11" cy="6" r="1"></circle><circle cx="9" cy="8" r=".9"></circle><circle cx="13" cy="8" r=".9"></circle><polygon points="11,9 13,16 11,14.5 9,16"></polygon></g></pattern>'
  },
  "s4-por": {
    "key": "s4-por",
    "cssClass": "k-por",
    "series": 4,
    "ornInner": '<rect width="296" height="187" fill="url(#crk)" opacity=".5"></rect><rect x="8" y="8" width="280" height="171" rx="5" fill="none" stroke="#1F4B8E" stroke-width="1.4"></rect><rect x="12" y="12" width="272" height="163" rx="3" fill="none" stroke="#1F4B8E" stroke-width=".6"></rect><g fill="none" stroke="#1F4B8E"><circle cx="234" cy="78" r="62" stroke-width="1.4"></circle><circle cx="234" cy="78" r="57" stroke-width=".8" stroke-dasharray="3 3"></circle><path d="M144 166c10-12 24-12 34 0c-10 8-24 8-34 0z" fill="#1F4B8E" opacity=".75"></path><path d="M161 154c6-8 14-8 20 0" stroke-width="1.2"></path></g>',
    "defIds": ["crk"],
    "defsXml": '<pattern id="crk" width="42" height="42" patternUnits="userSpaceOnUse"><path d="M0 16L18 20L32 8L42 14M18 20L14 42M32 8L28 0" fill="none" stroke="#C9CED8" stroke-width=".6"></path></pattern>'
  },
  "s4-tap": {
    "key": "s4-tap",
    "cssClass": "k-tap",
    "series": 4,
    "ornInner": '<rect x="6" y="6" width="284" height="175" fill="none" stroke="url(#taph)" stroke-width="6"></rect><rect x="10" y="10" width="276" height="167" fill="none" stroke="#E5C16C" stroke-width="1"></rect><g fill="none" stroke="#E5C16C" stroke-width="1"><polygon points="234,14 294,78 234,142 174,78" fill="#1F2A44" opacity=".65"></polygon><polygon points="234,20 288,78 234,136 180,78"></polygon></g><path d="M0 4V183M296 4V183" stroke="#F2E6C8" stroke-width="2" stroke-dasharray="2 3"></path>',
    "defIds": ["taph"],
    "defsXml": '<pattern id="taph" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#1F2A44"></rect><path d="M6 1L11 6L6 11L1 6Z" fill="none" stroke="#E5C16C" stroke-width=".9"></path><circle cx="6" cy="6" r="1.4" fill="var(--brand)"></circle></pattern>'
  },
  "s4-cel": {
    "key": "s4-cel",
    "cssClass": "k-cel",
    "series": 4,
    "ornInner": '<rect x="8" y="8" width="280" height="171" fill="none" stroke="#D8B968" stroke-width="1"></rect><rect x="12" y="12" width="272" height="163" fill="none" stroke="#D8B968" stroke-width=".5" stroke-dasharray="2 4"></rect><g fill="none" stroke="#D8B968"><circle cx="234" cy="78" r="62" stroke-width="1.2"></circle><circle cx="234" cy="78" r="55" stroke-width=".6" stroke-dasharray="1.5 3"></circle><path d="M24 108L56 84L92 98L128 74L154 90" stroke-width=".8" opacity=".55"></path></g><g fill="#F5E7C1"><circle cx="24" cy="108" r="1.8"></circle><circle cx="56" cy="84" r="2.2"></circle><circle cx="92" cy="98" r="1.5"></circle><circle cx="128" cy="74" r="2"></circle><circle cx="154" cy="90" r="1.6"></circle><circle cx="144" cy="32" r="1.3"></circle><circle cx="170" cy="148" r="1.5"></circle></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-hbr": {
    "key": "s4-hbr",
    "cssClass": "k-hbr",
    "series": 4,
    "ornInner": '<rect x="7" y="7" width="282" height="173" fill="none" stroke="#5D5342" stroke-width=".9"></rect><rect x="10" y="10" width="276" height="167" fill="none" stroke="#5D5342" stroke-width=".45"></rect><g transform="translate(138 98) rotate(-28)" opacity=".8"><path d="M-48 0H46" stroke="#4D5E3A" stroke-width="1.4"></path><g fill="#66794F"><ellipse cx="-30" cy="-8" rx="10" ry="3.2" transform="rotate(-24 -30 -8)"></ellipse><ellipse cx="-30" cy="8" rx="10" ry="3.2" transform="rotate(24 -30 8)"></ellipse><ellipse cx="-12" cy="-9" rx="11" ry="3.4" transform="rotate(-22 -12 -9)"></ellipse><ellipse cx="-12" cy="9" rx="11" ry="3.4" transform="rotate(22 -12 9)"></ellipse><ellipse cx="8" cy="-8" rx="10" ry="3" transform="rotate(-20 8 -8)"></ellipse><ellipse cx="8" cy="8" rx="10" ry="3" transform="rotate(20 8 8)"></ellipse><ellipse cx="26" cy="-6" rx="8" ry="2.6" transform="rotate(-18 26 -6)"></ellipse><ellipse cx="26" cy="6" rx="8" ry="2.6" transform="rotate(18 26 6)"></ellipse></g></g><rect x="114" y="106" width="18" height="7" transform="rotate(-38 123 109)" fill="#D8C398" opacity=".85"></rect><rect x="148" y="76" width="18" height="7" transform="rotate(24 157 79)" fill="#D8C398" opacity=".85"></rect><rect x="12" y="122" width="158" height="48" fill="#FAF6EB" stroke="#5D5342" stroke-width=".8"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-tim": {
    "key": "s4-tim",
    "cssClass": "k-tim",
    "series": 4,
    "ornInner": '<rect x="3" y="3" width="290" height="181" fill="none" stroke="#EFE8D6" stroke-width="5" stroke-dasharray="3 5"></rect><rect x="9" y="9" width="278" height="169" fill="none" stroke="#4A3E31" stroke-width="1.1"></rect><rect x="12" y="12" width="272" height="163" fill="none" stroke="var(--brand)" stroke-width=".7" opacity=".75"></rect><g transform="translate(158 92) rotate(-12)" fill="none" stroke="#3A3229" opacity=".55"><circle r="24" stroke-width="1.2"></circle><circle r="16" stroke-width=".7"></circle><path d="M-44 -4q12-6 24 0t24 0t24 0" stroke-width=".8"></path><path d="M-44 4q12-6 24 0t24 0t24 0" stroke-width=".8"></path><text x="0" y="-17" text-anchor="middle" font-family="JetBrains Mono" font-size="4.5" fill="#3A3229" stroke="none">BLIDA</text><text x="0" y="2" text-anchor="middle" font-family="JetBrains Mono" font-size="4.5" fill="#3A3229" stroke="none">06 NOV</text></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-vic": {
    "key": "s4-vic",
    "cssClass": "k-vic",
    "series": 4,
    "ornInner": '<rect x="7" y="7" width="282" height="173" rx="6" fill="none" stroke="#DFBE6F" stroke-width="1.4"></rect><rect x="11" y="11" width="274" height="165" rx="4" fill="none" stroke="#DFBE6F" stroke-width=".65"></rect><g transform="translate(152 150)" fill="none" stroke="#DFBE6F"><circle r="15" stroke-width="1.4" stroke-dasharray="2 1.5"></circle><circle r="11" stroke-width=".8"></circle><circle r="5" fill="#DFBE6F" opacity=".7"></circle></g><path d="M14 48H166" stroke="#DFBE6F" stroke-width=".8" opacity=".8"></path>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-fui": {
    "key": "s4-fui",
    "cssClass": "k-fui",
    "series": 4,
    "ornInner": '<polygon points="0,187 96,118 164,187" fill="#D6A84E" opacity=".85"></polygon><polygon points="116,187 218,98 296,144 296,187" fill="var(--brand)" opacity=".85"></polygon><polygon points="232,0 296,0 296,52" fill="#111111"></polygon><g stroke="#111111" stroke-width="1.8"><path d="M0 62L174 14M0 70L174 22M112 187L296 108"></path></g>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-dad": {
    "key": "s4-dad",
    "cssClass": "k-dad",
    "series": 4,
    "ornInner": '<rect x="-4" y="12" width="172" height="32" transform="rotate(-2.5 82 28)" fill="#F5F0E3" stroke="#111" stroke-width=".8"></rect><rect x="126" y="122" width="124" height="44" transform="rotate(3 188 144)" fill="#D7CEBA" stroke="#111" stroke-width=".8"></rect><g transform="translate(148 92)"><rect x="0" y="0" width="14" height="16" fill="#111" transform="rotate(-8)"></rect><rect x="17" y="2" width="14" height="16" fill="var(--brand)" transform="rotate(6)"></rect><rect x="34" y="-1" width="14" height="16" fill="#111" transform="rotate(-4)"></rect><text x="4" y="12" font-family="Bebas Neue" font-size="12" fill="#F5F0E3">A</text><text x="21" y="14" font-family="Bebas Neue" font-size="12" fill="var(--bi)">T</text><text x="38" y="11" font-family="Bebas Neue" font-size="12" fill="#F5F0E3">!</text></g><rect x="10" y="120" width="158" height="52" fill="#F7F3E9" stroke="#111" stroke-width="1"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-neo": {
    "key": "s4-neo",
    "cssClass": "k-s4neo",
    "series": 4,
    "ornInner": '<rect x="6" y="6" width="284" height="175" rx="9" fill="none" stroke="#FF4FD8" stroke-width="2" opacity=".85"></rect><rect x="6" y="6" width="284" height="175" rx="9" fill="none" stroke="#FF4FD8" stroke-width="5" opacity=".22"></rect><rect x="10" y="10" width="276" height="167" rx="6" fill="none" stroke="var(--bl)" stroke-width="1.1" opacity=".8"></rect><g transform="translate(28 66)" fill="none" stroke="#FF4FD8" stroke-width="1.4"><polygon points="0,-9 2.4,-2.8 9,-2.8 3.6,1.2 5.6,7.6 0,3.8 -5.6,7.6 -3.6,1.2 -9,-2.8 -2.4,-2.8"></polygon></g><path d="M42 66Q108 48 166 72" fill="none" stroke="var(--bl)" stroke-width="1.4" opacity=".75"></path>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-act": {
    "key": "s4-act",
    "cssClass": "k-act",
    "series": 4,
    "ornInner": '<g fill="none" stroke-linecap="round"><path d="M12 52C56 18 118 92 174 36C218 -4 252 64 288 28" stroke="#141414" stroke-width="2.6"></path><path d="M8 94C64 68 116 142 184 96" stroke="var(--brand)" stroke-width="2.4"></path><path d="M142 168C188 128 242 172 288 134" stroke="#C98C2B" stroke-width="2.2"></path></g><g fill="#141414"><circle cx="92" cy="62" r="3.5"></circle><circle cx="156" cy="74" r="2.2"></circle><circle cx="212" cy="158" r="4"></circle></g><circle cx="144" cy="104" r="3" fill="var(--brand)"></circle><rect x="10" y="118" width="158" height="52" rx="2" fill="#EDE6D5" opacity=".92"></rect>',
    "defIds": [],
    "defsXml": ""
  },
  "s4-ter": {
    "key": "s4-ter",
    "cssClass": "k-ter",
    "series": 4,
    "ornInner": '<rect x="8" y="8" width="280" height="171" rx="6" fill="#141008" stroke="#2D2518" stroke-width="1.6"></rect><rect x="11" y="11" width="274" height="165" rx="4" fill="url(#crt)" opacity=".6"></rect><rect x="11" y="11" width="274" height="165" rx="4" fill="none" stroke="#FFB444" stroke-width=".8" opacity=".65"></rect>',
    "defIds": ["crt"],
    "defsXml": '<pattern id="crt" width="8" height="4" patternUnits="userSpaceOnUse"><path d="M0 2H8" stroke="#FFB444" stroke-width=".4" opacity=".32"></path></pattern>'
  },
  "s4-mar": {
    "key": "s4-mar",
    "cssClass": "k-marb",
    "series": 4,
    "ornInner": '<g fill="none" stroke="#D9D5CA" stroke-width="1.6" opacity=".7"><path d="M0 32Q72 58 148 24T296 46"></path><path d="M0 112Q84 86 168 132T296 108"></path></g><g fill="none" stroke="#C9A24B" stroke-width="1.1" opacity=".88"><path d="M18 0L46 46L34 86L88 124L72 187"></path><path d="M46 46L112 36L156 64"></path><path d="M148 187L174 142L224 128"></path></g><rect x="8" y="8" width="280" height="171" rx="4" fill="none" stroke="#C9A24B" stroke-width="1" opacity=".75"></rect>',
    "defIds": [],
    "defsXml": ""
  }
};

// src/lib/cards/identifiers.ts
import QRCode from "qrcode";
var MAX_CACHE_ENTRIES = 256;
var qrSvgCache = /* @__PURE__ */ new Map();
var barcodeSvgCache = /* @__PURE__ */ new Map();
function setLru(cache, key, value) {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== void 0) cache.delete(oldest);
  }
  cache.set(key, value);
}
function generateCardQrSvg(payload) {
  const safePayload = (payload || "https://atrium.dz/c/DEMO").trim() || "https://atrium.dz/c/DEMO";
  const cached = qrSvgCache.get(safePayload);
  if (cached) return cached;
  const qr = QRCode.create(safePayload, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const quiet = 4;
  const total = size + quiet * 2;
  const pathParts = [];
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      if (data[r * size + c]) {
        const start = c;
        while (c < size && data[r * size + c]) {
          c++;
        }
        const runLen = c - start;
        pathParts.push(`M${start + quiet},${r + quiet}h${runLen}v1h-${runLen}z`);
      } else {
        c++;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="96" height="96" shape-rendering="crispEdges"><rect x="0" y="0" width="${total}" height="${total}" fill="#FFFFFF"/><path d="${pathParts.join("")}" fill="#0A0A0A"/></svg>`;
  setLru(qrSvgCache, safePayload, svg);
  return svg;
}
var CODE128_PATTERNS = [
  "11011001100",
  "11001101100",
  "11001100110",
  "10010011000",
  "10010001100",
  "10001001100",
  "10011001000",
  "10011000100",
  "10001100100",
  "11001001000",
  "11001000100",
  "11000100100",
  "10110011100",
  "10011011100",
  "10011001110",
  "10111001100",
  "10011101100",
  "10011100110",
  "11001110010",
  "11001011100",
  "11001001110",
  "11011100100",
  "11001110100",
  "11101101110",
  "11101001100",
  "11100101100",
  "11100100110",
  "11101100100",
  "11100110100",
  "11100110010",
  "11011011000",
  "11011000110",
  "11000110110",
  "10100011000",
  "10001011000",
  "10001000110",
  "10110001000",
  "10001101000",
  "10001100010",
  "11010001000",
  "11000101000",
  "11000100010",
  "10110111000",
  "10110001110",
  "10001101110",
  "10111011000",
  "10111000110",
  "10001110110",
  "11101110110",
  "11010001110",
  "11000101110",
  "11011101000",
  "11011100010",
  "11011101110",
  "11101011000",
  "11101000110",
  "11100010110",
  "11101101000",
  "11101100010",
  "11100011010",
  "11101111010",
  "11001000010",
  "11110001010",
  "10100110000",
  "10100001100",
  "10010110000",
  "10010000110",
  "10000101100",
  "10000100110",
  "10110010000",
  "10110000100",
  "10011010000",
  "10011000010",
  "10000110100",
  "10000110010",
  "11000010010",
  "11001010000",
  "11110111010",
  "11000010100",
  "10001111010",
  "10100111100",
  "10010111100",
  "10010011110",
  "10111100100",
  "10011110100",
  "10011110010",
  "11110100100",
  "11110010100",
  "11110010010",
  "11011011110",
  "11011110110",
  "11110110110",
  "10101111000",
  "10100011110",
  "10001011110",
  "10111101000",
  "10111100010",
  "11110101000",
  "11110100010",
  "10111011110",
  "10111101110",
  "11101011110",
  "11110101110",
  "11010000100",
  "11010010000",
  "11010011100",
  "1100011101011"
];
var CODE128_START_C = 105;
var CODE128_STOP = 106;
function normalizeCardNumber(raw, seed) {
  const digits = (raw || "").replace(/\D/g, "");
  if (digits.length >= 12) {
    return digits.slice(-12);
  }
  if (digits.length > 0) {
    return digits.padStart(12, "0");
  }
  const source = seed || String(Date.now());
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = String(Math.abs(hash) % 1e9).padStart(9, "0");
  return `613${suffix}`;
}
function encodeCode128C(rawDigits) {
  const cardNumber = normalizeCardNumber(rawDigits);
  const codes = [CODE128_START_C];
  for (let i2 = 0; i2 < 12; i2 += 2) {
    codes.push(Number(cardNumber.slice(i2, i2 + 2)));
  }
  let checksum = codes[0];
  for (let i2 = 1; i2 < codes.length; i2++) {
    checksum += codes[i2] * i2;
  }
  codes.push(checksum % 103);
  codes.push(CODE128_STOP);
  const bitString = codes.map((c) => CODE128_PATTERNS[c]).join("");
  const quietModules = 10;
  const totalModules = bitString.length + quietModules * 2;
  const bars = [];
  let i = 0;
  while (i < bitString.length) {
    if (bitString[i] === "1") {
      let w = 0;
      while (i + w < bitString.length && bitString[i + w] === "1") {
        w++;
      }
      bars.push({ x: quietModules + i, w });
      i += w;
    } else {
      i++;
    }
  }
  const barPaths = bars.map((b) => `M${b.x},0h${b.w}v28h-${b.w}z`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} 28" width="188" height="28" preserveAspectRatio="none" shape-rendering="crispEdges"><rect x="0" y="0" width="${totalModules}" height="28" fill="#FFFFFF"/><path d="${barPaths}" fill="#0A0A0A"/></svg>`;
  return { cardNumber, svg, totalModules, quietModules, bars };
}
function generateCardBarcodeSvg(rawDigits) {
  const cardNumber = normalizeCardNumber(rawDigits);
  const cached = barcodeSvgCache.get(cardNumber);
  if (cached) return cached;
  const encoded = encodeCode128C(cardNumber);
  setLru(barcodeSvgCache, cardNumber, encoded.svg);
  return encoded.svg;
}
function formatCardNumberSpaced(cardNumber) {
  const norm = normalizeCardNumber(cardNumber);
  return `${norm.slice(0, 4)} ${norm.slice(4, 8)} ${norm.slice(8, 12)}`;
}
function buildCardShortUrl(token, origin) {
  const cleanToken = (token || "").trim().replace(/^\/+|\/+$/g, "");
  let base = (origin || "").trim();
  if (!base && typeof window !== "undefined" && window.location?.origin) {
    base = window.location.origin;
  }
  if (!base || !/^https?:\/\//i.test(base)) {
    return `/c/${cleanToken}`;
  }
  return `${base.replace(/\/+$/, "")}/c/${cleanToken}`;
}

// src/lib/cards/renderCard.ts
var NFC_WAVE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 8.5a7.5 7.5 0 0 1 0 7"/><path d="M8.5 6.5a11 11 0 0 1 0 11"/><path d="M12 4.5a14.5 14.5 0 0 1 0 15"/><circle cx="17" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>';
var NFC_HINT_LABELS = {
  fr: "Approcher du lecteur",
  en: "Tap reader",
  ar: "\u0645\u0631\u0631 \u0627\u0644\u0628\u0637\u0627\u0642\u0629"
};
var RETURN_TITLE_LABELS = {
  fr: "CARTE CLIENT \xB7 EN CAS DE PERTE",
  en: "CLIENT PASS \xB7 IF FOUND RETURN TO",
  ar: "\u0628\u0637\u0627\u0642\u0629 \u0639\u0645\u064A\u0644 \xB7 \u0641\u064A \u062D\u0627\u0644 \u0627\u0644\u0636\u064A\u0627\u0639 \u062A\u064F\u0639\u0627\u062F \u0625\u0644\u0649"
};
function escapeCardHtml(raw) {
  return String(raw || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function hasArabicText(raw) {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(raw || "");
}
function computeBusinessMonogram(businessName) {
  const clean = (businessName || "AT").trim();
  const words = clean.split(/[\s&·\-/]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${Array.from(words[0])[0] || "A"}${Array.from(words[1])[0] || "T"}`.toUpperCase();
  }
  const chars = Array.from(clean.replace(/\s+/g, ""));
  return ((chars[0] || "A") + (chars[1] || chars[0] || "T")).toUpperCase();
}
function isSafeLogoUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith("blob:") || trimmed.startsWith("/")) {
    return true;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return true;
  }
  return false;
}
function sanitizeEmbeddedInlineSvg(rawSvg) {
  const input = (rawSvg || "").trim();
  if (!input.toLowerCase().includes("<svg")) {
    return "";
  }
  return input.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "").replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
}
function sanitizeInstanceNamespace(raw) {
  const clean = (raw || "c").replace(/[^a-zA-Z0-9_-]/g, "");
  return clean || "c";
}
function buildNamespacedOrnSvg(templateKey, instanceId, extraClass = "") {
  const asset = CARD_TEMPLATE_ASSETS[templateKey] || CARD_TEMPLATE_ASSETS["s1-roman"];
  let defsXml = asset.defsXml;
  let ornInner = asset.ornInner;
  for (const defId of asset.defIds) {
    const namespaced = `${instanceId}-${defId}`;
    defsXml = defsXml.replace(new RegExp(`id="${defId}"`, "g"), `id="${namespaced}"`);
    ornInner = ornInner.replace(new RegExp(`url\\(#${defId}\\)`, "g"), `url(#${namespaced})`);
  }
  const cls = extraClass ? `orn ${extraClass}` : "orn";
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="0 0 296 187" aria-hidden="true">${defsXml ? `<defs>${defsXml}</defs>` : ""}${ornInner}</svg>`;
}
function fitClientNameForSlot(clientName, templateCssClass, isRtl) {
  const normalized = (clientName || "CLIENT ATRIUM").trim().replace(/\s+/g, " ");
  const maxWidthUnits = templateCssClass === "k-sw" ? 92 : templateCssClass === "k-bru" ? 118 : templateCssClass.includes("k-b-tra") ? 102 : templateCssClass.includes("k-b-her") ? 146 : 150;
  const baseUnits = templateCssClass === "k-sw" ? 15 : 17;
  const minUnits = 12;
  const glyphAdvanceFactor = isRtl ? 0.62 : 0.54;
  const chars = Array.from(normalized);
  let chosenUnits = baseUnits;
  for (let size = baseUnits; size >= minUnits; size -= 1) {
    const estimatedWidth = chars.length * size * glyphAdvanceFactor;
    chosenUnits = size;
    if (estimatedWidth <= maxWidthUnits) {
      return { displayName: normalized, fontUnits: size, truncated: false };
    }
  }
  const maxChars = Math.max(6, Math.floor(maxWidthUnits / (minUnits * glyphAdvanceFactor)) - 1);
  if (chars.length <= maxChars) {
    return { displayName: normalized, fontUnits: minUnits, truncated: false };
  }
  return {
    displayName: `${chars.slice(0, maxChars).join("").trimEnd()}\u2026`,
    fontUnits: minUnits,
    truncated: true
  };
}
function fitBusinessNameForSlot(businessName) {
  const clean = (businessName || "ATRIUM").trim().replace(/\s+/g, " ");
  const chars = Array.from(clean);
  if (chars.length <= 40) {
    return { displayName: clean, truncated: false };
  }
  return {
    displayName: `${chars.slice(0, 39).join("").trimEnd()}\u2026`,
    truncated: true
  };
}
function renderCard(input) {
  const template = getCardTemplateByKey(input.templateKey);
  const contrast = resolveBrandColorForTemplate(input.brandHex, template);
  const effectiveBrand = input.brandEffectiveHex || contrast.brandEffectiveHex;
  const logoStyle = input.baseLogoStyle || "square_mono";
  const typography = input.baseTypography || "atrium";
  const uppercase = input.baseUppercase ?? true;
  const bizFit = fitBusinessNameForSlot(
    input.businessName || template.defaultSampleBusinessName
  );
  const isRtl = input.locale === "ar" || template.series === 0 && typography === "arabic_rtl" || hasArabicText(input.clientName) || hasArabicText(bizFit.displayName);
  const clientFit = fitClientNameForSlot(
    input.clientName || "CLIENT",
    template.cssClass,
    isRtl
  );
  const safeLogoUrl = isSafeLogoUrl(input.logo?.url) ? input.logo.url.trim() : "";
  const hasLogo = Boolean(safeLogoUrl);
  const monogram = escapeCardHtml(computeBusinessMonogram(bizFit.displayName));
  const instanceNs = sanitizeInstanceNamespace(
    input.instanceId || `${template.key}-${input.side}`
  );
  const safeBusinessHtml = escapeCardHtml(bizFit.displayName);
  const safeClientNameHtml = escapeCardHtml(clientFit.displayName);
  const safeKindHtml = escapeCardHtml(
    (input.kindLabel || template.defaultSampleKind || "CARTE CLIENT").trim().slice(0, 32)
  );
  const formattedNumber = formatCardNumberSpaced(input.clientNumber || "613000000001");
  const safeClientNumberHtml = escapeCardHtml(formattedNumber);
  const cssVarsStyle = [
    `--brand:${effectiveBrand}`,
    `--bd:${contrast.darkShadeHex}`,
    `--bl:${contrast.lightTintHex}`,
    `--bi:${contrast.textOnBrandHex}`
  ].join(";");
  const rootAttrs = [
    'class="atrium-card-root"',
    `style="${cssVarsStyle}"`,
    `data-template="${template.key}"`,
    `data-version="${template.version}"`,
    `data-side="${input.side}"`,
    `data-logo="${hasLogo ? "1" : "0"}"`,
    `data-logo-transparent="${input.logo?.hasTransparency ? "1" : "0"}"`,
    `data-logo-engraved="${input.logo?.engraved ? "1" : "0"}"`,
    `data-logo-style="${logoStyle}"`,
    `data-typo="${typography}"`,
    `data-upper="${uppercase ? "1" : "0"}"`,
    `data-guides="${input.showGuides ? "1" : "0"}"`,
    `data-bleed="${input.showBleed ? "1" : "0"}"`
  ].join(" ");
  const logoTileHtml = `<div class="lt2" data-slot="logo">${hasLogo ? `<img src="${escapeCardHtml(safeLogoUrl)}" alt="" /><span>${monogram}</span>` : `<span>${monogram}</span>`}</div>`;
  const atriumSignatureHtml = `<div class="by" data-slot="atrium-signature"><svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 44 44" aria-hidden="true">${ATRIUM_MARK_SYMBOL_SVG}<use href="#atrium-mk" fill="#E8643F"/></svg><span>by Atrium</span></div>`;
  if (input.side === "front") {
    const ornSvg = buildNamespacedOrnSvg(template.key, instanceNs);
    const qrSvg = sanitizeEmbeddedInlineSvg(input.qrSvg);
    const dirAttr2 = isRtl ? ' dir="rtl"' : "";
    const fontFamilyOverride = template.series === 0 && typography === "arabic_rtl" ? ` style="--f:'Cairo','Amiri','Inter',sans-serif"` : isRtl ? ` style="--f:'${template.arabicFallbackFont}','Cairo','Noto Sans Arabic',sans-serif"` : "";
    const clientStyleAttr = clientFit.fontUnits !== (template.cssClass === "k-sw" ? 15 : 17) ? ` style="font-size:${clientFit.fontUnits}px"` : "";
    const baseStructureHtml = template.baseLayout === "cla" ? '<span class="base-rule" aria-hidden="true"></span>' : template.baseLayout === "ban" ? '<span class="base-band" aria-hidden="true"></span>' : template.baseLayout === "tra" ? '<span class="base-spine" aria-hidden="true"></span>' : "";
    const digitsOnly = (input.clientNumber || "613000000001").replace(/\D/g, "");
    const cliSuffix = escapeCardHtml((digitsOnly || "000001").slice(-6));
    const terminalCliHtml = template.cssClass === "k-ter" ? `<div class="s4-ter-cli" data-slot="cli" dir="ltr"><div>&gt; CARTE_CLIENT --LIRE</div><div>&gt; ID : ${cliSuffix} STATUT : OK</div><div>&gt; QR : PR\xCAT NFC : ${input.nfc?.fitted ? "PR\xCAT" : "OPT"}</div><div>&gt; CODE-BARRES : PR\xCAT</div></div>` : "";
    const html2 = `<div ${rootAttrs}><article class="cd ${template.cssClass}"${dirAttr2}${fontFamilyOverride}><div class="bg"></div>${ornSvg}${baseStructureHtml}<div class="hd2">${logoTileHtml}<span class="bn" data-slot="business-name">${safeBusinessHtml}</span></div>${terminalCliHtml}<div class="nfc-slot" data-slot="nfc" data-fitted="${input.nfc?.fitted ? "true" : "false"}" title="${input.nfc?.fitted ? "NFC Ready" : "NFC Optional"}">${NFC_WAVE_SVG}</div><div class="qp" data-slot="qr"><i></i><i></i><i></i><i></i>${qrSvg}</div><div class="cl"><small data-slot="kind-label">${safeKindHtml}</small><b data-slot="client-name"${clientStyleAttr}>${safeClientNameHtml}</b><span data-slot="client-id">${safeClientNumberHtml}</span></div>${atriumSignatureHtml}</article></div>`;
    return {
      html: html2,
      template,
      effectiveBrandHex: effectiveBrand,
      brandWasAdjusted: contrast.wasAdjusted,
      textOnBrandHex: contrast.textOnBrandHex,
      clientNameFontUnits: clientFit.fontUnits,
      clientNameTruncated: clientFit.truncated,
      businessNameTruncated: bizFit.truncated,
      isRtl
    };
  }
  const ornBackSvg = buildNamespacedOrnSvg(template.key, `${instanceNs}-b`, "orn-back");
  const barcodeSvg = sanitizeEmbeddedInlineSvg(input.barcodeSvg || "") || generateCardBarcodeSvg(input.clientNumber || "613000000001");
  const dirAttr = isRtl ? ' dir="rtl"' : "";
  const nfcHintLabel = escapeCardHtml(NFC_HINT_LABELS[input.locale] || NFC_HINT_LABELS.fr);
  const returnTitle = escapeCardHtml(RETURN_TITLE_LABELS[input.locale] || RETURN_TITLE_LABELS.fr);
  const cleanAddress = escapeCardHtml(
    (input.returnAddress || "Alg\xE9rie \xB7 Service Client Atrium").trim().slice(0, 84)
  );
  const cleanPhone = escapeCardHtml((input.returnPhone || "+213 550 00 00 00").trim().slice(0, 32));
  const validLine = input.validUntil ? ` \xB7 ${escapeCardHtml(input.validUntil.slice(0, 16))}` : "";
  const html = `<div ${rootAttrs}><article class="cd cd-back ${template.cssClass}"${dirAttr}><div class="bg"></div>${ornBackSvg}<div class="back-scrim" aria-hidden="true"></div><div class="hd2-back">${logoTileHtml}<span class="bn" data-slot="business-name">${safeBusinessHtml}</span></div><div class="nfc-hint-slot" data-slot="nfc-hint" data-fitted="${input.nfc?.fitted ? "true" : "false"}">${NFC_WAVE_SVG}<span>${nfcHintLabel}</span></div><div class="return-info-slot" data-slot="return-info"><div class="ret-title">${returnTitle}${validLine}</div><div class="ret-line">${cleanAddress}</div><div class="ret-line">${cleanPhone}</div></div><div class="barcode-plate" data-slot="barcode">${barcodeSvg}<span class="bc-num">${safeClientNumberHtml}</span></div>${atriumSignatureHtml}</article></div>`;
  return {
    html,
    template,
    effectiveBrandHex: effectiveBrand,
    brandWasAdjusted: contrast.wasAdjusted,
    textOnBrandHex: contrast.textOnBrandHex,
    clientNameFontUnits: clientFit.fontUnits,
    clientNameTruncated: clientFit.truncated,
    businessNameTruncated: bizFit.truncated,
    isRtl
  };
}

// src/server/cardEngine.ts
var BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
var EPHEMERAL_CARD_SECRET = crypto4.randomBytes(32).toString("hex");
function getCardTokenSecret() {
  const configured = process.env.CARD_TOKEN_SECRET?.trim() || process.env.AUTOID_SIGNING_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "CARD_TOKEN_SECRET or AUTOID_SIGNING_SECRET (>= 16 characters) must be set in production."
    );
  }
  return EPHEMERAL_CARD_SECRET;
}
var UUID_RE2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function getCardAdminSupabase() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key || !url.startsWith("http")) return null;
  return createClient3(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
var cardPublicRewardsStore = /* @__PURE__ */ new Map();
function setServerCardRewardSnapshot(cardId, snapshot) {
  if (!cardId) return;
  cardPublicRewardsStore.set(cardId, snapshot);
}
function encodeBase32Bytes(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = value << 8 | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[value << 5 - bits & 31];
  }
  return out;
}
function deriveCardPlainToken(cardId, rotation) {
  const mac = crypto4.createHmac("sha256", getCardTokenSecret()).update(`atrium:card:v1:${cardId}:${rotation}`).digest().subarray(0, 16);
  return encodeBase32Bytes(mac).slice(0, 26);
}
function hashCardPlainToken(plainToken) {
  return crypto4.createHash("sha256").update((plainToken || "").trim().toUpperCase(), "utf8").digest("hex");
}
var cardStore = /* @__PURE__ */ new Map();
var cardTokenIndex = /* @__PURE__ */ new Map();
var idempotencyCardIndex = /* @__PURE__ */ new Map();
var cardEventsStore = [];
var scanRateBucket = /* @__PURE__ */ new Map();
function checkCardScanRateLimit(key, maxPerMinute = 60) {
  const now = Date.now();
  const existing = scanRateBucket.get(key);
  if (!existing || existing.resetAt <= now) {
    scanRateBucket.set(key, { count: 1, resetAt: now + 6e4 });
    return { allowed: true, retryAfterSec: 0 };
  }
  existing.count += 1;
  if (existing.count > maxPerMinute) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1e3))
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}
function appendServerCardEvent(cardId, tenantId, type, actorId, meta = {}) {
  const ev = {
    id: crypto4.randomUUID(),
    cardId,
    tenantId,
    type,
    actorId: actorId || null,
    meta,
    at: (/* @__PURE__ */ new Date()).toISOString()
  };
  cardEventsStore.unshift(ev);
  if (cardEventsStore.length > 5e3) {
    cardEventsStore.length = 5e3;
  }
  const card = cardStore.get(cardId);
  if (card) {
    void persistCardEventToSupabase(ev, card.businessId);
  }
  return ev;
}
async function persistCardToSupabase(card) {
  const admin = getCardAdminSupabase();
  if (!admin || !UUID_RE2.test(card.id) || !UUID_RE2.test(card.tenantId) || !UUID_RE2.test(card.businessId)) {
    return;
  }
  try {
    await admin.from("card").upsert(
      {
        id: card.id,
        account_id: card.tenantId,
        business_id: card.businessId,
        client_id: card.clientId,
        client_name: card.clientName,
        vertical: card.vertical,
        template_key: card.templateKey,
        template_version: card.templateVersion || 1,
        brand_hex: card.brandHex,
        brand_effective_hex: card.brandEffectiveHex,
        logo_asset_id: card.logoAssetId || null,
        logo_url: card.logoUrl || null,
        logo_has_transparency: Boolean(card.logoHasTransparency),
        logo_engraved: Boolean(card.logoEngraved),
        display_name: card.displayName,
        kind_label: card.kindLabel || null,
        card_number: card.cardNumber,
        token_hash: card.tokenHash,
        rotation: card.rotation || 1,
        nfc_uid: card.nfcUid || null,
        nfc_fitted: Boolean(card.nfcFitted),
        nfc_ndef_written_at: card.nfcNdefWrittenAt || null,
        status: card.status,
        valid_until: card.validUntil || null,
        print_batch_id: card.printBatchId || null,
        created_at: card.createdAt,
        activated_at: card.activatedAt || null,
        revoked_at: card.revokedAt || null
      },
      { onConflict: "id" }
    );
  } catch (err) {
    console.warn("[cardEngine] supabase card upsert failed:", err);
  }
}
async function persistCardEventToSupabase(ev, businessId) {
  const admin = getCardAdminSupabase();
  if (!admin || !UUID_RE2.test(ev.id) || !UUID_RE2.test(ev.cardId) || !UUID_RE2.test(ev.tenantId) || !UUID_RE2.test(businessId)) {
    return;
  }
  try {
    await admin.from("card_event").upsert(
      {
        id: ev.id,
        account_id: ev.tenantId,
        business_id: businessId,
        card_id: ev.cardId,
        type: ev.type,
        actor_id: ev.actorId || null,
        meta: ev.meta || {},
        at: ev.at
      },
      { onConflict: "id" }
    );
  } catch (err) {
    console.warn("[cardEngine] supabase card_event upsert failed:", err);
  }
}
async function hydrateServerCardsFromSupabase() {
  const admin = getCardAdminSupabase();
  if (!admin) return 0;
  try {
    const { data: rows } = await admin.from("card").select(
      "id, account_id, business_id, client_id, client_name, vertical, template_key, template_version, brand_hex, brand_effective_hex, logo_asset_id, logo_url, logo_has_transparency, logo_engraved, display_name, kind_label, card_number, token_hash, rotation, nfc_uid, nfc_fitted, nfc_ndef_written_at, status, valid_until, print_batch_id, created_at, activated_at, revoked_at"
    ).is("deleted_at", null).limit(5e3);
    if (!Array.isArray(rows)) return 0;
    for (const r of rows) {
      const card = {
        id: String(r.id),
        tenantId: String(r.account_id),
        businessId: String(r.business_id),
        clientId: String(r.client_id || ""),
        clientName: String(r.client_name || "Client"),
        vertical: String(r.vertical || "membership_session"),
        templateKey: String(r.template_key || "s1-roman"),
        templateVersion: Number(r.template_version || 1),
        brandHex: String(r.brand_hex || DEFAULT_ATRIUM_BRAND_HEX),
        brandEffectiveHex: String(r.brand_effective_hex || r.brand_hex || DEFAULT_ATRIUM_BRAND_HEX),
        logoAssetId: r.logo_asset_id || null,
        logoUrl: r.logo_url || null,
        logoHasTransparency: Boolean(r.logo_has_transparency),
        logoEngraved: Boolean(r.logo_engraved),
        displayName: String(r.display_name || ""),
        kindLabel: r.kind_label || void 0,
        cardNumber: String(r.card_number || ""),
        tokenHash: String(r.token_hash || ""),
        rotation: Number(r.rotation || 1),
        nfcUid: r.nfc_uid || null,
        nfcFitted: Boolean(r.nfc_fitted),
        nfcNdefWrittenAt: r.nfc_ndef_written_at || null,
        status: r.status || "active",
        validUntil: r.valid_until || null,
        printBatchId: r.print_batch_id || null,
        createdAt: String(r.created_at || (/* @__PURE__ */ new Date()).toISOString()),
        activatedAt: r.activated_at || null,
        revokedAt: r.revoked_at || null
      };
      cardStore.set(card.id, card);
      if (card.tokenHash) cardTokenIndex.set(card.tokenHash, card.id);
    }
    return rows.length;
  } catch (err) {
    console.warn("[cardEngine] supabase card hydration failed:", err);
    return 0;
  }
}
function issueOrGetServerCard(params) {
  const tpl = getCardTemplateByKey(params.templateKey);
  const idemKey = params.requestKey ? `${params.businessId}:${params.clientId}:${tpl.key}:${params.requestKey}` : "";
  if (idemKey && idempotencyCardIndex.has(idemKey)) {
    const existing = cardStore.get(idempotencyCardIndex.get(idemKey));
    if (existing) {
      const plainToken2 = deriveCardPlainToken(existing.id, existing.rotation);
      return {
        card: existing,
        plainToken: plainToken2,
        shortUrl: buildCardShortUrl(plainToken2, params.origin),
        deduplicated: true
      };
    }
  }
  const cardId = crypto4.randomUUID();
  const rotation = 1;
  const plainToken = deriveCardPlainToken(cardId, rotation);
  const tokenHash = hashCardPlainToken(plainToken);
  const contrast = resolveBrandColorForTemplate(
    params.brandHex || DEFAULT_ATRIUM_BRAND_HEX,
    tpl
  );
  const cardNumber = normalizeCardNumber(params.cardNumber, `${params.businessId}:${params.clientId}:${Date.now()}`);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const card = {
    id: cardId,
    tenantId: params.tenantId,
    businessId: params.businessId,
    clientId: params.clientId,
    clientName: params.clientName.trim() || "Client Atrium",
    vertical: params.vertical || "membership_session",
    templateKey: tpl.key,
    templateVersion: tpl.version,
    brandHex: contrast.brandHex,
    brandEffectiveHex: contrast.brandEffectiveHex,
    logoAssetId: params.logoAssetId || null,
    logoUrl: params.logoUrl || null,
    logoHasTransparency: Boolean(params.logoHasTransparency),
    logoEngraved: Boolean(params.logoEngraved),
    displayName: (params.displayName || tpl.defaultSampleBusinessName).trim().slice(0, 40),
    kindLabel: params.kindLabel || tpl.defaultSampleKind,
    cardNumber,
    tokenHash,
    rotation,
    nfcUid: params.nfcUid ? params.nfcUid.trim().toUpperCase() : null,
    nfcFitted: Boolean(params.nfcFitted || params.nfcUid),
    nfcNdefWrittenAt: null,
    status: "active",
    validUntil: params.validUntil || null,
    printBatchId: null,
    createdAt: nowIso,
    activatedAt: nowIso,
    revokedAt: null,
    qrShortUrl: buildCardShortUrl(plainToken, params.origin),
    baseLogoStyle: params.baseLogoStyle || "square_mono",
    baseTypography: params.baseTypography || "atrium",
    baseUppercase: params.baseUppercase !== false
  };
  cardStore.set(card.id, card);
  cardTokenIndex.set(card.tokenHash, card.id);
  if (idemKey) {
    idempotencyCardIndex.set(idemKey, card.id);
  }
  void persistCardToSupabase(card);
  appendServerCardEvent(card.id, card.tenantId, "issued", params.actorId, {
    templateKey: card.templateKey,
    rotation: card.rotation,
    cardNumber: card.cardNumber
  });
  return {
    card,
    plainToken,
    shortUrl: buildCardShortUrl(plainToken, params.origin),
    deduplicated: false
  };
}
function getServerCardById(cardId) {
  return cardStore.get(cardId) || null;
}
function syncServerCardRecord(record, rewardsSnapshot) {
  cardStore.set(record.id, record);
  if (record.tokenHash) {
    cardTokenIndex.set(record.tokenHash, record.id);
  }
  if (rewardsSnapshot) {
    setServerCardRewardSnapshot(record.id, rewardsSnapshot);
  }
  void persistCardToSupabase(record);
  return record;
}
function updateServerCard(cardId, patch) {
  const existing = cardStore.get(cardId);
  if (!existing) return null;
  const tpl = getCardTemplateByKey(patch.templateKey || existing.templateKey);
  const contrast = resolveBrandColorForTemplate(
    patch.brandHex || existing.brandHex,
    tpl
  );
  const updated = {
    ...existing,
    templateKey: tpl.key,
    templateVersion: tpl.version,
    brandHex: contrast.brandHex,
    brandEffectiveHex: contrast.brandEffectiveHex,
    logoUrl: patch.logoUrl !== void 0 ? patch.logoUrl : existing.logoUrl,
    logoAssetId: patch.logoAssetId !== void 0 ? patch.logoAssetId : existing.logoAssetId,
    logoHasTransparency: patch.logoHasTransparency !== void 0 ? patch.logoHasTransparency : existing.logoHasTransparency,
    logoEngraved: patch.logoEngraved !== void 0 ? patch.logoEngraved : existing.logoEngraved,
    displayName: patch.displayName !== void 0 ? patch.displayName.trim().slice(0, 40) : existing.displayName,
    kindLabel: patch.kindLabel !== void 0 ? patch.kindLabel : existing.kindLabel,
    nfcUid: patch.nfcUid !== void 0 ? patch.nfcUid ? patch.nfcUid.trim().toUpperCase() : null : existing.nfcUid,
    nfcFitted: patch.nfcFitted !== void 0 ? patch.nfcFitted : existing.nfcFitted,
    nfcNdefWrittenAt: patch.nfcNdefWrittenAt !== void 0 ? patch.nfcNdefWrittenAt : existing.nfcNdefWrittenAt,
    validUntil: patch.validUntil !== void 0 ? patch.validUntil : existing.validUntil,
    printBatchId: patch.printBatchId !== void 0 ? patch.printBatchId : existing.printBatchId,
    status: patch.status !== void 0 ? patch.status : existing.status,
    baseLogoStyle: patch.baseLogoStyle !== void 0 ? patch.baseLogoStyle : existing.baseLogoStyle,
    baseTypography: patch.baseTypography !== void 0 ? patch.baseTypography : existing.baseTypography,
    baseUppercase: patch.baseUppercase !== void 0 ? patch.baseUppercase : existing.baseUppercase
  };
  cardStore.set(updated.id, updated);
  void persistCardToSupabase(updated);
  return updated;
}
function revokeServerCard(cardId, reason, actorId) {
  const existing = cardStore.get(cardId);
  if (!existing) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const updated = {
    ...existing,
    status: "revoked",
    revokedAt: nowIso
  };
  cardStore.set(updated.id, updated);
  void persistCardToSupabase(updated);
  appendServerCardEvent(updated.id, updated.tenantId, "revoked", actorId, {
    reason: reason || "manual_revoke"
  });
  return updated;
}
function reissueServerCard(cardId, actorId, origin) {
  const existing = cardStore.get(cardId);
  if (!existing) return null;
  const nextRotation = (existing.rotation || 1) + 1;
  const plainToken = deriveCardPlainToken(existing.id, nextRotation);
  const nextTokenHash = hashCardPlainToken(plainToken);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  if (existing.tokenHash) {
    cardTokenIndex.delete(existing.tokenHash);
  }
  const updated = {
    ...existing,
    rotation: nextRotation,
    tokenHash: nextTokenHash,
    status: "active",
    revokedAt: null,
    activatedAt: nowIso,
    qrShortUrl: buildCardShortUrl(plainToken, origin)
  };
  cardStore.set(updated.id, updated);
  cardTokenIndex.set(updated.tokenHash, updated.id);
  void persistCardToSupabase(updated);
  appendServerCardEvent(updated.id, updated.tenantId, "reissued", actorId, {
    rotation: nextRotation
  });
  return {
    card: updated,
    plainToken,
    shortUrl: buildCardShortUrl(plainToken, origin)
  };
}
function resolveCardScanOnServer(params) {
  const raw = (params.value || "").trim();
  if (!raw) {
    return { found: false, valid: false, status: "unknown", reason: "EMPTY_VALUE", events: [] };
  }
  let matchedCard;
  if (params.channel === "qr" || params.channel === "nfc_ndef") {
    let token = raw;
    const match = raw.match(/\/c\/([A-Za-z0-9_-]+)/);
    if (match) token = match[1];
    const tokenHash = hashCardPlainToken(token);
    const id = cardTokenIndex.get(tokenHash);
    if (id) {
      matchedCard = cardStore.get(id);
    }
  } else if (params.channel === "barcode") {
    const digits = raw.replace(/\D/g, "");
    for (const c of cardStore.values()) {
      if (params.businessId && c.businessId !== params.businessId) continue;
      if (c.cardNumber === digits) {
        matchedCard = c;
        break;
      }
    }
  } else if (params.channel === "nfc_uid") {
    const uid = raw.replace(/[:\-\s]/g, "").toUpperCase();
    for (const c of cardStore.values()) {
      if (params.businessId && c.businessId !== params.businessId) continue;
      if (c.nfcUid && c.nfcUid.replace(/[:\-\s]/g, "").toUpperCase() === uid) {
        matchedCard = c;
        break;
      }
    }
  }
  if (!matchedCard) {
    return {
      found: false,
      valid: false,
      status: "unknown",
      reason: "CARD_NOT_FOUND_OR_ROTATED",
      events: []
    };
  }
  if (params.businessId && matchedCard.businessId !== params.businessId) {
    return {
      found: false,
      valid: false,
      status: "unknown",
      reason: "CROSS_TENANT_CARD_REJECTED",
      events: []
    };
  }
  const eventType = params.channel === "barcode" ? "scanned_barcode" : params.channel === "nfc_uid" || params.channel === "nfc_ndef" ? "scanned_nfc" : "scanned_qr";
  appendServerCardEvent(matchedCard.id, matchedCard.tenantId, eventType, params.actorId, {
    channel: params.channel,
    cardStatusAtScan: matchedCard.status
  });
  const isExpired = Boolean(
    matchedCard.validUntil && new Date(matchedCard.validUntil).getTime() < Date.now()
  );
  const effectiveStatus = isExpired && matchedCard.status === "active" ? "expired" : matchedCard.status;
  const { tokenHash: _omitHash, ...safeCard } = matchedCard;
  const recentEvents = cardEventsStore.filter((e) => e.cardId === matchedCard.id).slice(0, 12);
  return {
    found: true,
    valid: effectiveStatus === "active",
    status: effectiveStatus,
    reason: effectiveStatus === "active" ? void 0 : `CARD_${effectiveStatus.toUpperCase()}`,
    card: safeCard,
    events: recentEvents
  };
}
function renderCardFragmentOnServer(params) {
  const plainToken = deriveCardPlainToken(params.card.id, params.card.rotation);
  const shortUrl = buildCardShortUrl(plainToken, params.origin);
  const qrSvg = params.side === "front" ? generateCardQrSvg(shortUrl) : "";
  const barcodeSvg = params.side === "back" ? generateCardBarcodeSvg(params.card.cardNumber) : void 0;
  const result = renderCard({
    templateKey: params.card.templateKey,
    side: params.side,
    brandHex: params.card.brandHex,
    brandEffectiveHex: params.card.brandEffectiveHex,
    logo: params.card.logoUrl ? {
      url: params.card.logoUrl,
      hasTransparency: params.card.logoHasTransparency,
      engraved: params.card.logoEngraved
    } : null,
    businessName: params.card.displayName,
    clientName: params.card.clientName,
    clientNumber: params.card.cardNumber,
    kindLabel: params.card.kindLabel || "CARTE CLIENT",
    validUntil: params.card.validUntil || void 0,
    qrSvg,
    barcodeSvg,
    nfc: { fitted: params.card.nfcFitted },
    locale: params.locale,
    baseLogoStyle: params.card.baseLogoStyle,
    baseTypography: params.card.baseTypography,
    baseUppercase: params.card.baseUppercase
  });
  return result.html;
}
async function resolvePublicCardRewardSnapshot(token) {
  const tokenHash = hashCardPlainToken(token);
  const cardId = cardTokenIndex.get(tokenHash);
  const cached = cardId ? cardPublicRewardsStore.get(cardId) || null : null;
  const card = cardId ? cardStore.get(cardId) : null;
  if (!card) return cached;
  const admin = getCardAdminSupabase();
  if (!admin || !UUID_RE2.test(card.businessId)) return cached;
  try {
    const [{ data: policyRow }, { data: linkRow }] = await Promise.all([
      admin.from("reward_policies").select("qr_public_visibility, is_enabled").eq("business_id", card.businessId).is("deleted_at", null).is("branch_id", null).maybeSingle(),
      admin.from("crm_party_links").select("party_id").eq("business_id", card.businessId).eq("entity_id", card.clientId).is("deleted_at", null).maybeSingle()
    ]);
    const policyVisibility = policyRow?.is_enabled === false ? "hidden" : policyRow?.qr_public_visibility || cached?.qrPublicVisibility || "hidden";
    const partyId = linkRow?.party_id ? String(linkRow.party_id) : null;
    if (!partyId) {
      return {
        ...cached,
        qrPublicVisibility: policyVisibility
      };
    }
    const [{ data: partyRow }, { data: walletRow }, { count: vouchersCount }] = await Promise.all([
      admin.from("crm_parties").select("phone_norm, phone_raw").eq("id", partyId).maybeSingle(),
      admin.from("reward_wallets").select("points_balance, stamps_by_program, reward_credit_centimes, current_tier_id").eq("party_id", partyId).is("deleted_at", null).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      admin.from("reward_vouchers").select("id", { count: "exact", head: true }).eq("party_id", partyId).eq("status", "active").is("deleted_at", null)
    ]);
    let tierName = cached?.tierName || null;
    if (walletRow?.current_tier_id && UUID_RE2.test(String(walletRow.current_tier_id))) {
      const { data: tierRow } = await admin.from("reward_tiers").select("name").eq("id", String(walletRow.current_tier_id)).is("deleted_at", null).maybeSingle();
      if (tierRow?.name) {
        tierName = String(tierRow.name);
      }
    }
    const stampsObj = walletRow?.stamps_by_program && typeof walletRow.stamps_by_program === "object" ? walletRow.stamps_by_program : null;
    const summedStamps = stampsObj ? Object.values(stampsObj).reduce((sum, val) => sum + Math.max(0, Number(val || 0)), 0) : null;
    const phoneDigits = String(partyRow?.phone_norm || partyRow?.phone_raw || "").replace(/\D/g, "");
    return {
      qrPublicVisibility: policyVisibility,
      pointsBalance: Number(walletRow?.points_balance ?? cached?.pointsBalance ?? 0),
      stampsCount: summedStamps !== null ? summedStamps : Number(cached?.stampsCount ?? 0),
      rewardCreditDzd: walletRow?.reward_credit_centimes !== void 0 && walletRow?.reward_credit_centimes !== null ? Math.round(Number(walletRow.reward_credit_centimes) / 100) : Number(cached?.rewardCreditDzd ?? 0),
      tierName,
      activeVouchersCount: typeof vouchersCount === "number" ? vouchersCount : cached?.activeVouchersCount ?? 0,
      expiringSoonText: cached?.expiringSoonText || null,
      phoneLast4: phoneDigits.length >= 4 ? phoneDigits.slice(-4) : cached?.phoneLast4 || null
    };
  } catch (err) {
    void err;
    return cached;
  }
}
function renderPublicCardTokenLandingHtml(token, origin, options) {
  const tokenHash = hashCardPlainToken(token);
  const cardId = cardTokenIndex.get(tokenHash);
  const card = cardId ? cardStore.get(cardId) : null;
  const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  if (!card) {
    return {
      statusCode: 404,
      html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Atrium Card \xB7 Introuvable</title><style>body{font-family:Inter,system-ui,sans-serif;background:#F5F1EC;color:#1E1B18;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px}.box{max-width:420px;width:100%;background:#fff;border:1px solid #E5DDD5;border-radius:16px;padding:24px;text-align:center}h1{font-size:18px;margin:0 0 8px}p{font-size:14px;color:#5C564F;margin:0}</style></head><body><main class="box"><h1>Carte introuvable ou r\xE9voqu\xE9e</h1><p>Ce jeton n\u2019est plus actif. Demandez une nouvelle carte aupr\xE8s de votre \xE9tablissement.</p></main></body></html>`
    };
  }
  const isExpired = Boolean(card.validUntil && new Date(card.validUntil).getTime() < Date.now());
  const effectiveStatus = isExpired && card.status === "active" ? "expired" : card.status;
  const statusBadge = effectiveStatus === "active" ? { label: "CARTE VALIDE / ACTIVE", bg: "#DCFCE7", fg: "#166534" } : effectiveStatus === "revoked" || effectiveStatus === "lost" ? { label: "CARTE R\xC9VOQU\xC9E", bg: "#FEE2E2", fg: "#991B1B" } : { label: "CARTE INACTIVE", bg: "#FEF3C7", fg: "#92400E" };
  const tpl = getCardTemplateByKey(card.templateKey);
  const staffDeepLink = `${(origin || "").replace(/\/+$/, "")}/?verify=${encodeURIComponent(
    `/c/${token}`
  )}`;
  const snap = options?.rewardSnapshot ?? cardPublicRewardsStore.get(card.id) ?? null;
  const visibility = snap?.qrPublicVisibility || "hidden";
  const inputLast4 = (options?.phoneLast4Input || "").replace(/\D/g, "").slice(-4);
  const storedLast4 = (snap?.phoneLast4 || "").replace(/\D/g, "").slice(-4);
  const isUnlockedByPhone = visibility === "phone_last4_unlock" && inputLast4.length === 4 && storedLast4.length === 4 && inputLast4 === storedLast4;
  let rewardsBlockHtml = "";
  if (snap && effectiveStatus === "active" && visibility === "points_stamps_only") {
    rewardsBlockHtml = `<section style="border:1px solid #E7DFD7;border-radius:12px;padding:12px;margin-bottom:16px;background:#FBF8F5">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#6E665E;margin-bottom:6px">Fid\xE9lit\xE9</div>
      <div style="display:flex;gap:14px;font-variant-numeric:tabular-nums;font-size:14px;font-weight:600">
        <span>${Number(snap.pointsBalance || 0)} pts</span>
        <span>\xB7</span>
        <span>${Number(snap.stampsCount || 0)} tampons</span>
        <span>\xB7</span>
        <span>${Number(snap.activeVouchersCount || 0)} bons</span>
      </div>
      ${snap.tierName ? `<div style="font-size:12px;color:#5C564F;margin-top:4px">Niveau : ${esc(snap.tierName)}</div>` : ""}
    </section>`;
  } else if (snap && effectiveStatus === "active" && visibility === "phone_last4_unlock") {
    if (isUnlockedByPhone) {
      rewardsBlockHtml = `<section style="border:1px solid #166534;border-radius:12px;padding:12px;margin-bottom:16px;background:#F0FDF4">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#166534;margin-bottom:6px">Portefeuille Fid\xE9lit\xE9 D\xE9verrouill\xE9</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;font-variant-numeric:tabular-nums;font-size:14px;font-weight:700;color:#14532D">
          <span>${Number(snap.pointsBalance || 0)} pts</span>
          <span>\xB7</span>
          <span>${Number(snap.stampsCount || 0)} tampons</span>
          <span>\xB7</span>
          <span>${Number(snap.rewardCreditDzd || 0).toLocaleString("fr-DZ")} DZD</span>
          <span>\xB7</span>
          <span>${Number(snap.activeVouchersCount || 0)} bons</span>
        </div>
        ${snap.tierName ? `<div style="font-size:12px;color:#166534;margin-top:4px">Niveau : ${esc(snap.tierName)}</div>` : ""}
        ${snap.expiringSoonText ? `<div style="font-size:12px;color:#92400E;margin-top:4px">${esc(snap.expiringSoonText)}</div>` : ""}
      </section>`;
    } else {
      rewardsBlockHtml = `<form method="GET" style="border:1px solid #E7DFD7;border-radius:12px;padding:12px;margin-bottom:16px;background:#FBF8F5">
        <div style="font-size:12px;font-weight:600;color:#1E1B18;margin-bottom:6px">Consulter le solde fid\xE9lit\xE9</div>
        <div style="display:flex;gap:8px">
          <input name="unlock" inputmode="numeric" maxlength="4" pattern="\\d{4}" placeholder="4 derniers chiffres t\xE9l." style="flex:1;padding:8px 10px;border:1px solid #D8CFC6;border-radius:8px;font-size:13px" required />
          <button type="submit" style="padding:8px 12px;border:none;border-radius:8px;background:#1E1B18;color:#fff;font-size:12px;font-weight:600;cursor:pointer">Voir</button>
        </div>
        ${inputLast4 ? '<div style="font-size:11px;color:#991B1B;margin-top:6px">Code incorrect.</div>' : ""}
      </form>`;
    }
  }
  return {
    statusCode: effectiveStatus === "active" ? 200 : 410,
    html: `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${esc(
      card.displayName
    )} \xB7 Carte Client Atrium</title><style>body{font-family:Inter,system-ui,sans-serif;background:#F5F1EC;color:#1E1B18;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}.panel{max-width:420px;width:100%;background:#fff;border:1px solid #E5DDD5;border-radius:18px;padding:24px;box-shadow:0 12px 30px rgba(0,0,0,.07)}.badge{display:inline-block;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;background:${statusBadge.bg};color:${statusBadge.fg};margin-bottom:14px}.brand{font-size:20px;font-weight:700;margin:0 0 4px}.meta{font-size:13px;color:#5C564F;margin:0 0 18px}.num{font-family:monospace;font-size:14px;padding:10px 12px;background:#F7F3EE;border-radius:10px;border:1px solid #E7DFD7;margin-bottom:16px}.btn{display:inline-block;padding:10px 16px;border-radius:10px;background:#E8643F;color:#fff;text-decoration:none;font-size:13px;font-weight:600}</style></head><body><main class="panel"><div class="badge">${esc(
      statusBadge.label
    )}</div><h1 class="brand">${esc(card.displayName)}</h1><p class="meta">Mod\xE8le ${esc(
      tpl.nameFr
    )} \xB7 Rotation #${card.rotation}</p><div class="num">N\xB0 Carte : ${esc(
      card.cardNumber.slice(0, 4) + " \u2022\u2022\u2022\u2022 " + card.cardNumber.slice(-4)
    )}</div>${rewardsBlockHtml}<a class="btn" href="${esc(staffDeepLink)}">V\xE9rification terminal Atrium</a></main></body></html>`
  };
}
function listAllServerCardTemplates() {
  return CARD_TEMPLATE_REGISTRY;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var HOST = process.env.HOST || "0.0.0.0";
var IS_PROD = process.env.NODE_ENV === "production";
var EPHEMERAL_SIGNING_KEY = crypto5.randomBytes(32).toString("hex");
function getSigningKey() {
  const configured = process.env.AUTOID_SIGNING_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SIGNING_KEY;
}
function getSupabaseAuthVerifier() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!url || !key || !url.startsWith("http")) return null;
  return createClient4(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
function isSafeHttpsUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("169.254.") || /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
function getProviderConfiguration() {
  const whatsappToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const whatsappPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const smsUrl = process.env.SMS_GATEWAY_URL?.trim();
  const smsKey = process.env.SMS_GATEWAY_API_KEY?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const whatsappConfigured = Boolean(whatsappToken && whatsappPhoneId);
  const smsConfigured = Boolean(smsUrl && smsKey && isSafeHttpsUrl(smsUrl));
  const emailConfigured = Boolean(resendKey);
  return {
    whatsappConfigured,
    smsConfigured,
    emailConfigured,
    anyConfigured: whatsappConfigured || smsConfigured || emailConfigured,
    channels: {
      whatsapp: {
        configured: whatsappConfigured,
        provider: whatsappConfigured ? "meta_whatsapp_cloud" : "wa_me_handoff"
      },
      sms: {
        configured: smsConfigured,
        provider: smsConfigured ? "http_sms_gateway" : "sms_uri_handoff"
      },
      email: {
        configured: emailConfigured,
        provider: emailConfigured ? "resend_api" : "mailto_handoff"
      }
    }
  };
}
async function requireValidUserIfConfigured(req, res, next) {
  const verifier = getSupabaseAuthVerifier();
  if (!verifier) {
    next();
    return;
  }
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    if (!IS_PROD && process.env.VITE_ATRIUM_DEMO_MODE === "true") {
      next();
      return;
    }
    res.status(401).json({ ok: false, error: "Authentication required" });
    return;
  }
  try {
    const { data, error } = await verifier.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({ ok: false, error: "Invalid or expired session token" });
      return;
    }
    req.authUserId = data.user.id;
    next();
  } catch {
    res.status(401).json({ ok: false, error: "Failed to validate session token" });
  }
}
function encodeBase64Url(input) {
  return Buffer.from(input, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function decodeBase64Url(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const normalized = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  return Buffer.from(normalized, "base64").toString("utf8");
}
function signAutoIdToken(payload) {
  const body = encodeBase64Url(JSON.stringify(payload));
  const hmac = crypto5.createHmac("sha256", getSigningKey()).update(body).digest("base64url");
  const signature = hmac.slice(0, 16);
  return {
    token: `ATR:V1:${body}:${signature}`,
    signature
  };
}
function unwrapAutoIdToken(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/?") || trimmed.startsWith("?")) {
    try {
      const parsedUrl = new URL(trimmed, "https://atrium.local");
      const qp = parsedUrl.searchParams.get("verify");
      if (qp && qp.trim()) return qp.trim();
    } catch {
    }
  }
  return trimmed;
}
function verifyAutoIdToken(token) {
  const cleanToken = unwrapAutoIdToken(token);
  if (!cleanToken) {
    return { valid: false, expired: false, payload: null, reason: "EMPTY_TOKEN" };
  }
  const parts = cleanToken.split(":");
  if (parts.length !== 4 || parts[0] !== "ATR" || parts[1] !== "V1") {
    return { valid: false, expired: false, payload: null, reason: "MALFORMED_PREFIX" };
  }
  const [, , body, sig] = parts;
  if (!body || !sig || sig.length < 8) {
    return { valid: false, expired: false, payload: null, reason: "MALFORMED_SIGNATURE" };
  }
  const expectedFull = crypto5.createHmac("sha256", getSigningKey()).update(body).digest("base64url");
  const expectedSig = expectedFull.slice(0, 16);
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto5.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, expired: false, payload: null, reason: "SIGNATURE_MISMATCH" };
  }
  try {
    const parsed = JSON.parse(decodeBase64Url(body));
    if (!parsed || parsed.v !== 1 || !parsed.b || !parsed.e || !parsed.t) {
      return { valid: false, expired: false, payload: null, reason: "INVALID_PAYLOAD" };
    }
    const nowEpoch = Math.floor(Date.now() / 1e3);
    if (parsed.exp && parsed.exp < nowEpoch) {
      return { valid: false, expired: true, payload: parsed, reason: "TOKEN_EXPIRED" };
    }
    return { valid: true, expired: false, payload: parsed };
  } catch {
    return { valid: false, expired: false, payload: null, reason: "DECODE_ERROR" };
  }
}
async function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "3mb" }));
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    const configuredPublicOrigin = (process.env.PUBLIC_SITE_ORIGIN || "").trim();
    if (configuredPublicOrigin) {
      try {
        const publicHost = new URL(configuredPublicOrigin).hostname.toLowerCase();
        const reqHost = (req.get("host") || "").split(":")[0].trim().toLowerCase();
        if (reqHost && reqHost === publicHost) {
          const allowed = req.path.startsWith("/s/") || req.path === "/s" || req.path.startsWith("/api/public/sites/") || req.path === "/api/health";
          if (!allowed) {
            const matched = resolveSiteBySlugOrHost(void 0, reqHost);
            if (req.path === "/" && matched) {
              res.redirect(302, `/s/${encodeURIComponent(matched.slug)}`);
              return;
            }
            res.status(404).send("Not found on public storefront origin");
            return;
          }
        }
      } catch {
      }
    }
    next();
  });
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app.get("/api/crm/providers/status", (_req, res) => {
    const status = getProviderConfiguration();
    res.json({ ok: true, ...status });
  });
  app.post("/api/crm/dispatch", requireValidUserIfConfigured, async (req, res) => {
    const {
      businessId,
      partyId,
      channel,
      recipientAddress,
      subject,
      body,
      language
    } = req.body || {};
    if (typeof businessId !== "string" || !businessId.trim() || typeof partyId !== "string" || !partyId.trim() || typeof recipientAddress !== "string" || !recipientAddress.trim() || typeof body !== "string" || !body.trim()) {
      res.status(400).json({ ok: false, error: "Missing required dispatch parameters" });
      return;
    }
    if (channel !== "whatsapp" && channel !== "sms" && channel !== "email") {
      res.status(400).json({ ok: false, error: "Unsupported dispatch channel" });
      return;
    }
    const cleanRecipient = recipientAddress.trim();
    const cleanBody = body.trim().slice(0, 4e3);
    const cleanSubject = typeof subject === "string" ? subject.trim().slice(0, 240) : "";
    const cleanLang = language === "ar" || language === "en" ? language : "fr";
    try {
      if (channel === "whatsapp") {
        const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
        const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
        if (!token || !phoneId) {
          res.json({
            ok: false,
            configured: false,
            status: "handoff_required",
            providerName: "wa_me_handoff",
            errorCode: "PROVIDER_NOT_CONFIGURED",
            errorMessage: "WhatsApp Cloud gateway not configured on server"
          });
          return;
        }
        const waPhone = cleanRecipient.replace(/[^\d]/g, "");
        if (!waPhone || waPhone.length < 8) {
          res.status(400).json({ ok: false, error: "Invalid WhatsApp phone number" });
          return;
        }
        const upstream2 = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: waPhone,
              type: "text",
              text: { body: cleanBody }
            })
          }
        );
        const data2 = await upstream2.json().catch(() => ({}));
        if (!upstream2.ok) {
          res.status(502).json({
            ok: false,
            configured: true,
            status: "failed",
            providerName: "meta_whatsapp_cloud",
            errorCode: String(data2?.error?.code || upstream2.status),
            errorMessage: data2?.error?.message || "WhatsApp Cloud API error"
          });
          return;
        }
        res.json({
          ok: true,
          configured: true,
          status: "sent",
          providerName: "meta_whatsapp_cloud",
          providerMessageId: data2?.messages?.[0]?.id || `wa_${Date.now()}`
        });
        return;
      }
      if (channel === "email") {
        const resendKey = process.env.RESEND_API_KEY?.trim();
        const fromAddress = process.env.EMAIL_FROM?.trim() || "Atrium CRM <no-reply@atrium-erp.local>";
        if (!resendKey) {
          res.json({
            ok: false,
            configured: false,
            status: "handoff_required",
            providerName: "mailto_handoff",
            errorCode: "PROVIDER_NOT_CONFIGURED",
            errorMessage: "Email gateway not configured on server"
          });
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanRecipient)) {
          res.status(400).json({ ok: false, error: "Invalid recipient email address" });
          return;
        }
        const upstream2 = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [cleanRecipient],
            subject: cleanSubject || "Notification Atrium",
            text: cleanBody
          })
        });
        const data2 = await upstream2.json().catch(() => ({}));
        if (!upstream2.ok) {
          res.status(502).json({
            ok: false,
            configured: true,
            status: "failed",
            providerName: "resend_api",
            errorCode: String(upstream2.status),
            errorMessage: data2?.message || "Email provider rejected dispatch"
          });
          return;
        }
        res.json({
          ok: true,
          configured: true,
          status: "sent",
          providerName: "resend_api",
          providerMessageId: data2?.id || `em_${Date.now()}`
        });
        return;
      }
      const smsUrl = process.env.SMS_GATEWAY_URL?.trim();
      const smsKey = process.env.SMS_GATEWAY_API_KEY?.trim();
      if (!smsUrl || !smsKey || !isSafeHttpsUrl(smsUrl)) {
        res.json({
          ok: false,
          configured: false,
          status: "handoff_required",
          providerName: "sms_uri_handoff",
          errorCode: "PROVIDER_NOT_CONFIGURED",
          errorMessage: "SMS gateway not configured on server"
        });
        return;
      }
      const upstream = await fetch(smsUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${smsKey}`,
          "X-API-Key": smsKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          to: cleanRecipient,
          message: cleanBody,
          language: cleanLang,
          metadata: { businessId, partyId }
        })
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        res.status(502).json({
          ok: false,
          configured: true,
          status: "failed",
          providerName: "http_sms_gateway",
          errorCode: String(upstream.status),
          errorMessage: data?.error || "SMS gateway rejected request"
        });
        return;
      }
      res.json({
        ok: true,
        configured: true,
        status: "sent",
        providerName: "http_sms_gateway",
        providerMessageId: data?.messageId || data?.id || `sms_${Date.now()}`
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        configured: true,
        status: "failed",
        providerName: "server_dispatch",
        errorCode: "DISPATCH_EXCEPTION",
        errorMessage: err instanceof Error ? err.message : "Unexpected dispatch error"
      });
    }
  });
  app.get("/api/crm/webhook", (req, res) => {
    const mode = typeof req.query["hub.mode"] === "string" ? req.query["hub.mode"] : "";
    const verifyToken = typeof req.query["hub.verify_token"] === "string" ? req.query["hub.verify_token"] : "";
    const challenge = typeof req.query["hub.challenge"] === "string" ? req.query["hub.challenge"] : "";
    const expectedToken = process.env.CRM_WEBHOOK_VERIFY_TOKEN?.trim();
    if (mode === "subscribe" && challenge) {
      if (expectedToken && verifyToken !== expectedToken) {
        res.status(403).json({ ok: false, error: "Webhook verification token mismatch" });
        return;
      }
      res.status(200).type("text/plain").send(challenge);
      return;
    }
    res.json({ ok: true, status: "crm_webhook_ready" });
  });
  app.post("/api/crm/webhook", (req, res) => {
    const sharedSecret = process.env.CRM_WEBHOOK_SECRET?.trim();
    if (sharedSecret) {
      const incomingSecret = req.headers["x-crm-webhook-secret"]?.trim() || "";
      const hubSig = req.headers["x-hub-signature-256"]?.trim() || "";
      let authorized = false;
      if (incomingSecret && incomingSecret.length === sharedSecret.length) {
        authorized = crypto5.timingSafeEqual(
          Buffer.from(incomingSecret, "utf8"),
          Buffer.from(sharedSecret, "utf8")
        );
      } else if (hubSig.startsWith("sha256=")) {
        const expected = "sha256=" + crypto5.createHmac("sha256", sharedSecret).update(JSON.stringify(req.body || {})).digest("hex");
        if (hubSig.length === expected.length) {
          authorized = crypto5.timingSafeEqual(
            Buffer.from(hubSig, "utf8"),
            Buffer.from(expected, "utf8")
          );
        }
      }
      if (!authorized) {
        res.status(401).json({ ok: false, error: "Invalid webhook signature" });
        return;
      }
    }
    const payload = req.body || {};
    const normalizedEvents = [];
    const entry = Array.isArray(payload.entry) ? payload.entry : [];
    for (const item of entry) {
      const changes = Array.isArray(item?.changes) ? item.changes : [];
      for (const ch of changes) {
        const value = ch.value || {};
        const statuses = Array.isArray(value.statuses) ? value.statuses : [];
        for (const st of statuses) {
          const rawStatus = String(st.status || "sent").toLowerCase();
          normalizedEvents.push({
            provider: "meta_whatsapp_cloud",
            messageId: typeof st.id === "string" ? st.id : void 0,
            status: rawStatus === "delivered" || rawStatus === "read" || rawStatus === "failed" ? rawStatus : "sent",
            recipient: typeof st.recipient_id === "string" ? st.recipient_id : void 0,
            timestamp: (/* @__PURE__ */ new Date()).toISOString()
          });
        }
      }
    }
    if (normalizedEvents.length === 0 && typeof payload.type === "string") {
      const dataObj = payload.data || {};
      const rawType = payload.type.toLowerCase();
      normalizedEvents.push({
        provider: rawType.startsWith("email.") ? "resend_api" : "http_sms_gateway",
        messageId: typeof dataObj.email_id === "string" ? dataObj.email_id : typeof dataObj.messageId === "string" ? dataObj.messageId : void 0,
        status: rawType.includes("delivered") ? "delivered" : rawType.includes("bounced") || rawType.includes("failed") ? "failed" : "sent",
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    } else if (normalizedEvents.length === 0 && typeof payload.messageId === "string") {
      const st = String(payload.status || "delivered").toLowerCase();
      normalizedEvents.push({
        provider: typeof payload.provider === "string" ? payload.provider : "http_sms_gateway",
        messageId: payload.messageId,
        status: st === "failed" || st === "read" || st === "sent" ? st : "delivered",
        recipient: typeof payload.recipient === "string" ? payload.recipient : void 0,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    res.json({
      ok: true,
      received: normalizedEvents.length,
      events: normalizedEvents
    });
  });
  app.post("/api/autoid/sign", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    const allowedTypes = /* @__PURE__ */ new Set([
      "client",
      "product",
      "lot",
      "parcel",
      "rx",
      "cert",
      "inv",
      "asset",
      "staff"
    ]);
    const tokenType = typeof body.tokenType === "string" ? body.tokenType : "";
    const businessId = typeof body.businessId === "string" ? body.businessId.trim() : "";
    const entityId = typeof body.entityId === "string" ? body.entityId.trim() : "";
    const subjectId = typeof body.subjectId === "string" ? body.subjectId.trim() : void 0;
    const issuerName = typeof body.issuerName === "string" ? body.issuerName.trim() : void 0;
    const ttlSeconds = typeof body.ttlSeconds === "number" && Number.isFinite(body.ttlSeconds) && body.ttlSeconds > 0 ? Math.round(body.ttlSeconds) : void 0;
    if (!allowedTypes.has(tokenType) || !businessId || !entityId) {
      res.status(400).json({ ok: false, error: "Invalid Auto-ID signing payload" });
      return;
    }
    const iat = Math.floor(Date.now() / 1e3);
    const payload = {
      v: 1,
      t: tokenType,
      b: businessId.slice(0, 64),
      e: entityId.slice(0, 96),
      ...subjectId ? { s: subjectId.slice(0, 64) } : {},
      ...issuerName ? { n: issuerName.slice(0, 80) } : {},
      iat,
      ...ttlSeconds ? { exp: iat + ttlSeconds } : {}
    };
    const { token, signature } = signAutoIdToken(payload);
    const persistentKeyConfigured = Boolean(
      process.env.AUTOID_SIGNING_SECRET?.trim() && process.env.AUTOID_SIGNING_SECRET.trim().length >= 16
    );
    res.json({ ok: true, token, signature, payload, persistentKeyConfigured });
  });
  app.post("/api/autoid/verify", (req, res) => {
    const { token } = req.body || {};
    const result = verifyAutoIdToken(typeof token === "string" ? token : "");
    const persistentKeyConfigured = Boolean(
      process.env.AUTOID_SIGNING_SECRET?.trim() && process.env.AUTOID_SIGNING_SECRET.trim().length >= 16
    );
    res.json({ ok: true, ...result, persistentKeyConfigured });
  });
  app.get("/api/autoid/verify", (req, res) => {
    const rawToken = typeof req.query.token === "string" ? req.query.token : "";
    const result = verifyAutoIdToken(rawToken);
    const persistentKeyConfigured = Boolean(
      process.env.AUTOID_SIGNING_SECRET?.trim() && process.env.AUTOID_SIGNING_SECRET.trim().length >= 16
    );
    res.json({ ok: true, ...result, persistentKeyConfigured });
  });
  app.post("/api/staff/pin-unlock", requireValidUserIfConfigured, async (req, res) => {
    const body = req.body || {};
    const businessId = typeof body.businessId === "string" ? body.businessId.trim() : "";
    const branchId = typeof body.branchId === "string" ? body.branchId.trim() : void 0;
    const terminalId = typeof body.terminalId === "string" ? body.terminalId.trim() : "terminal_default";
    const staffId = typeof body.staffId === "string" ? body.staffId.trim() : "";
    let staffName = typeof body.staffName === "string" ? body.staffName.trim() : "";
    let role = typeof body.role === "string" ? body.role.trim() : "Staff";
    let roleRank = typeof body.roleRank === "number" ? body.roleRank : 1;
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const verifiedPinMatch = Boolean(body.verifiedPinMatch);
    if (!businessId) {
      res.status(400).json({ ok: false, error: "Missing businessId" });
      return;
    }
    const lock = getPinLockStatus(businessId, terminalId);
    if (lock.locked) {
      res.status(429).json({
        ok: false,
        locked: true,
        retryAfterSeconds: lock.retryAfterSeconds,
        error: "Terminal temporarily locked after repeated failed PIN attempts."
      });
      return;
    }
    const isPinFormatValid = /^\d{4,8}$/.test(pin);
    const isDemoEnv = !IS_PROD && process.env.VITE_ATRIUM_DEMO_MODE === "true";
    const authUserId = req.authUserId;
    let serverPinVerified = false;
    const supabaseUrl2 = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (supabaseUrl2 && serviceRoleKey && staffId) {
      try {
        const adminClient = createClient4(supabaseUrl2, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false }
        });
        const { data: staffRow, error: staffErr } = await adminClient.from("staff").select("id, full_name, role, role_rank, pin_code, status, is_active, account_id, business_id").eq("id", staffId).eq("business_id", businessId).is("deleted_at", null).maybeSingle();
        if (!staffErr && staffRow) {
          if (authUserId && staffRow.account_id && staffRow.account_id !== authUserId) {
            const nextLock = recordFailedPinAttempt(businessId, terminalId);
            res.status(403).json({
              ok: false,
              locked: nextLock.locked,
              remainingAttempts: nextLock.remainingAttempts,
              error: "Cross-tenant staff PIN unlock rejected."
            });
            return;
          }
          const isSuspended = staffRow.is_active === false || staffRow.status === "frozen" || staffRow.status === "terminated";
          const storedPin = typeof staffRow.pin_code === "string" ? staffRow.pin_code.trim() : "";
          if (!isSuspended && isPinFormatValid && storedPin && storedPin === pin) {
            serverPinVerified = true;
            staffName = staffRow.full_name || staffName;
            role = staffRow.role || role;
            roleRank = typeof staffRow.role_rank === "number" ? staffRow.role_rank : roleRank;
          } else {
            serverPinVerified = false;
          }
        }
      } catch {
        serverPinVerified = false;
      }
    } else if (IS_PROD && !isDemoEnv) {
      serverPinVerified = Boolean(authUserId && verifiedPinMatch && isPinFormatValid);
    } else {
      serverPinVerified = Boolean(verifiedPinMatch && staffId && (isPinFormatValid || isDemoEnv));
    }
    if (!serverPinVerified || !staffId) {
      const nextLock = recordFailedPinAttempt(businessId, terminalId);
      res.status(nextLock.locked ? 429 : 401).json({
        ok: false,
        locked: nextLock.locked,
        remainingAttempts: nextLock.remainingAttempts,
        retryAfterSeconds: nextLock.retryAfterSeconds,
        error: nextLock.locked ? "Terminal locked after 5 failed PIN attempts." : "Invalid PIN code."
      });
      return;
    }
    clearPinLockout(businessId, terminalId);
    const issued = issueActingStaffToken({
      staffId,
      staffName: staffName || staffId,
      role,
      roleRank,
      businessId,
      branchId
    });
    res.json({
      ok: true,
      token: issued.token,
      claims: issued.claims
    });
  });
  app.post("/api/staff/pin-verify", (req, res) => {
    const { token } = req.body || {};
    const result = verifyActingStaffToken(typeof token === "string" ? token : "");
    if (!result.valid || !result.claims) {
      res.status(401).json({ ok: false, expired: result.expired, reason: result.reason });
      return;
    }
    const refreshed = issueActingStaffToken({
      staffId: result.claims.staffId,
      staffName: result.claims.staffName,
      role: result.claims.role,
      roleRank: result.claims.roleRank,
      businessId: result.claims.businessId,
      branchId: result.claims.branchId
    });
    res.json({
      ok: true,
      token: refreshed.token,
      claims: refreshed.claims
    });
  });
  app.get("/api/notifications/vapid-public-key", (_req, res) => {
    const cfg = getVapidConfig();
    res.json({ ok: true, publicKey: cfg.publicKey, persistentConfigured: cfg.configured });
  });
  app.post("/api/notifications/push-subscribe", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    const staffId = typeof body.staffId === "string" ? body.staffId.trim() : "";
    const businessId = typeof body.businessId === "string" ? body.businessId.trim() : "";
    const subscription = body.subscription || {};
    if (!staffId || !businessId || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
      res.status(400).json({ ok: false, error: "Invalid push subscription payload" });
      return;
    }
    const saved = registerPushSubscription({
      staffId,
      businessId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      platform: typeof body.platform === "string" ? body.platform : "web"
    });
    res.json({ ok: true, endpoint: saved.endpoint });
  });
  app.post("/api/notifications/enqueue", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    if (!body.notificationId || !body.businessId || !body.staffId || !body.title || !body.body) {
      res.status(400).json({ ok: false, error: "Missing required notification fields" });
      return;
    }
    const result = enqueueNotificationForDispatch({
      notificationId: String(body.notificationId),
      accountId: String(body.accountId || body.businessId),
      businessId: String(body.businessId),
      category: String(body.category || "pos_inventory"),
      staffId: String(body.staffId),
      kind: body.kind || "task_assigned",
      title: String(body.title),
      body: String(body.body),
      linkUrl: typeof body.linkUrl === "string" ? body.linkUrl : void 0,
      recipientEmail: typeof body.recipientEmail === "string" ? body.recipientEmail : void 0,
      language: body.language === "ar" || body.language === "en" ? body.language : "fr",
      channels: Array.isArray(body.channels) && body.channels.length > 0 ? body.channels : ["in_app"],
      pushSubscriptions: Array.isArray(body.pushSubscriptions) ? body.pushSubscriptions : [],
      dueDispatchAt: typeof body.dueDispatchAt === "string" ? body.dueDispatchAt : (/* @__PURE__ */ new Date()).toISOString(),
      quietHours: body.quietHours && typeof body.quietHours === "object" ? body.quietHours : void 0
    });
    res.json({ ok: true, ...result });
  });
  app.get("/api/notifications/dead-letters", requireValidUserIfConfigured, (req, res) => {
    const businessId = typeof req.query.businessId === "string" ? req.query.businessId : void 0;
    res.json({ ok: true, alerts: getDeadLetterAlerts(businessId) });
  });
  app.post("/api/workers/tick-reminders", async (req, res) => {
    const configuredSecret = process.env.CRON_WORKER_SECRET?.trim();
    const providedSecret = String(req.headers["x-worker-secret"] || "");
    if (configuredSecret) {
      const a = Buffer.from(providedSecret, "utf8");
      const b = Buffer.from(configuredSecret, "utf8");
      if (a.length !== b.length || !crypto5.timingSafeEqual(a, b)) {
        res.status(401).json({ ok: false, error: "Unauthorized worker call" });
        return;
      }
    } else if (IS_PROD) {
      res.status(503).json({ ok: false, error: "CRON_WORKER_SECRET not configured" });
      return;
    }
    const summary = await runReminderWorkerTick();
    res.json({ ok: true, ...summary, ranAt: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.post("/api/sites/sync-public", requireValidUserIfConfigured, (req, res) => {
    const site = req.body || {};
    if (!site?.site?.id || !site?.site?.slug) {
      res.status(400).json({ ok: false, error: "Invalid site payload" });
      return;
    }
    const saved = syncPublicSiteSnapshotToServer(site.site);
    if (site.customDomain) {
      registerCustomDomainHost(site.customDomain, saved.id);
    }
    res.json({ ok: true, siteId: saved.id, slug: saved.slug, status: saved.status });
  });
  app.post("/api/sites/:siteId/vouchers/sync", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    if (!body.businessId || !Array.isArray(body.vouchers)) {
      res.status(400).json({ ok: false, error: "Missing businessId or vouchers array" });
      return;
    }
    const syncedCount = syncPublicVouchersForBusiness(String(body.businessId), body.vouchers);
    res.json({ ok: true, siteId: String(req.params.siteId || ""), syncedCount });
  });
  app.get("/api/sites/:siteId/submissions", requireValidUserIfConfigured, (req, res) => {
    res.json({ ok: true, submissions: listSubmissionsForSite(String(req.params.siteId || "")) });
  });
  app.patch("/api/sites/:siteId/submissions/:submissionId", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    const updated = updateSiteSubmissionStatus(
      String(req.params.siteId || ""),
      String(req.params.submissionId || ""),
      body.status,
      {
        stockDeductedAt: body.stockDeductedAt,
        convertedLinkType: body.convertedLinkType,
        convertedLinkId: body.convertedLinkId
      }
    );
    if (!updated) {
      res.status(404).json({ ok: false, error: "Submission not found" });
      return;
    }
    res.json({ ok: true, submission: updated });
  });
  app.post("/api/public/sites/:slug/beacon", express.text({ type: "*/*" }), (req, res) => {
    const slug = String(req.params.slug || "");
    let parsed = {};
    if (typeof req.body === "string" && req.body.trim()) {
      try {
        parsed = JSON.parse(req.body);
      } catch {
        parsed = {};
      }
    } else if (req.body && typeof req.body === "object") {
      parsed = req.body;
    }
    const event = parsed.event === "share" || parsed.event === "whatsapp" || parsed.event === "call" ? parsed.event : "view";
    const utmSource = typeof parsed.utmSource === "string" ? parsed.utmSource : void 0;
    recordSiteBeaconEvent(slug, event, utmSource);
    res.status(204).end();
  });
  app.post("/api/public/sites/:slug/submit", (req, res) => {
    const slug = String(req.params.slug || "");
    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "127.0.0.1";
    const userAgent = String(req.headers["user-agent"] || "");
    const rl = checkCgnatRateLimit({ ip, userAgent, slug });
    if (!rl.allowed) {
      res.setHeader("Retry-After", String(rl.retryAfterSec));
      res.status(429).json({ ok: false, error: "Too many requests. Please wait a moment." });
      return;
    }
    const result = createPublicSiteSubmission(slug, req.body || {});
    if (!result.ok) {
      const errResult = result;
      res.status(errResult.statusCode).json({ ok: false, error: errResult.error });
      return;
    }
    res.status(result.deduplicated ? 200 : 201).json({
      ok: true,
      deduplicated: result.deduplicated,
      submission: result.submission
    });
  });
  app.post("/api/public/sites/:slug/validate-voucher", (req, res) => {
    const slug = String(req.params.slug || "");
    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "127.0.0.1";
    const userAgent = String(req.headers["user-agent"] || "");
    const rl = checkCgnatRateLimit({ ip, userAgent, slug: `${slug}_voucher`, maxRequests: 25 });
    if (!rl.allowed) {
      res.setHeader("Retry-After", String(rl.retryAfterSec));
      res.status(429).json({ ok: false, error: "Too many requests" });
      return;
    }
    const body = req.body || {};
    const result = validatePublicSiteVoucher(
      slug,
      String(body.code || ""),
      Number(body.subtotalCentimes || 0)
    );
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });
  app.get("/api/public/sites/:slug/track", (req, res) => {
    const slug = String(req.params.slug || "");
    const ref = typeof req.query.ref === "string" ? req.query.ref : "";
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ ok: true, ...lookupCustomerTrackingStatus(slug, ref) });
  });
  app.get("/s/robots.txt", (_req, res) => {
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.send("User-agent: *\nAllow: /s/\nDisallow: /api/\nDisallow: /s/*/track\n");
  });
  app.get("/s/sitemap.xml", (req, res) => {
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    const published = listAllPublicSites().filter((s) => s.status === "published");
    const urls = published.map(
      (s) => `<url><loc>${origin.replace(/\/$/, "")}/s/${encodeURIComponent(s.slug)}</loc><lastmod>${(s.publishedAt || s.updatedAt).slice(0, 10)}</lastmod></url>`
    ).join("");
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  });
  app.get("/s/:slug/track", (req, res) => {
    const slug = String(req.params.slug || "");
    const site = resolveSiteBySlugOrHost(slug, req.get("host"));
    if (!site || site.status === "disabled" || site.status === "suspended") {
      const { statusCode, html } = renderDisabledOrSuspendedSiteHtml({
        site,
        lang: req.query.lang === "ar" ? "ar" : "fr"
      });
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.status(site ? statusCode : 404).type("html").send(html);
      return;
    }
    const lang = req.query.lang === "ar" ? "ar" : site.defaultLang === "ar" ? "ar" : "fr";
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.type("html").send(
      renderPublicTrackPageHtml({
        site,
        lang,
        queryRef: typeof req.query.ref === "string" ? req.query.ref : void 0
      })
    );
  });
  app.get("/s/:slug", (req, res) => {
    const slug = String(req.params.slug || "");
    const site = resolveSiteBySlugOrHost(slug, req.get("host"));
    const lang = req.query.lang === "ar" ? "ar" : site?.defaultLang === "ar" ? "ar" : "fr";
    if (!site) {
      const { html } = renderDisabledOrSuspendedSiteHtml({ site: null, lang });
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.status(404).type("html").send(html);
      return;
    }
    if (site.status !== "published") {
      const { statusCode, html } = renderDisabledOrSuspendedSiteHtml({ site, lang });
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.status(statusCode).type("html").send(html);
      return;
    }
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    res.setHeader("Content-Security-Policy", "default-src 'self' 'unsafe-inline' data: https:; frame-ancestors 'none';");
    res.type("html").send(renderPublishedPublicSiteHtml({ site, lang, originUrl: origin }));
  });
  app.get("/api/card-templates", (_req, res) => {
    res.json({ ok: true, templates: listAllServerCardTemplates() });
  });
  app.post("/api/cards", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    const businessId = typeof body.businessId === "string" ? body.businessId.trim() : "";
    const clientId = typeof body.clientId === "string" ? body.clientId.trim() : "";
    const clientName = typeof body.clientName === "string" ? body.clientName.trim() : "";
    if (!businessId || !clientId || !clientName) {
      res.status(400).json({ ok: false, error: "Missing businessId, clientId, or clientName" });
      return;
    }
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    const issued = issueOrGetServerCard({
      tenantId: typeof body.tenantId === "string" && body.tenantId.trim() ? body.tenantId.trim() : businessId,
      businessId,
      clientId,
      clientName,
      vertical: typeof body.vertical === "string" ? body.vertical : void 0,
      templateKey: typeof body.templateKey === "string" ? body.templateKey : void 0,
      brandHex: typeof body.brandHex === "string" ? body.brandHex : void 0,
      logoAssetId: typeof body.logoAssetId === "string" ? body.logoAssetId : null,
      logoUrl: typeof body.logoUrl === "string" ? body.logoUrl : null,
      logoHasTransparency: Boolean(body.logoHasTransparency),
      logoEngraved: Boolean(body.logoEngraved),
      displayName: typeof body.displayName === "string" ? body.displayName : void 0,
      kindLabel: typeof body.kindLabel === "string" ? body.kindLabel : void 0,
      cardNumber: typeof body.cardNumber === "string" ? body.cardNumber : void 0,
      nfcUid: typeof body.nfcUid === "string" ? body.nfcUid : null,
      nfcFitted: Boolean(body.nfcFitted),
      validUntil: typeof body.validUntil === "string" ? body.validUntil : null,
      requestKey: typeof body.requestKey === "string" ? body.requestKey : void 0,
      actorId: req.authUserId || null,
      origin,
      baseLogoStyle: typeof body.baseLogoStyle === "string" ? body.baseLogoStyle : void 0,
      baseTypography: typeof body.baseTypography === "string" ? body.baseTypography : void 0,
      baseUppercase: typeof body.baseUppercase === "boolean" ? body.baseUppercase : void 0
    });
    if (body.rewardsSummary && typeof body.rewardsSummary === "object") {
      setServerCardRewardSnapshot(issued.card.id, body.rewardsSummary);
    }
    const { tokenHash: _omitHash, ...safeCard } = issued.card;
    res.status(issued.deduplicated ? 200 : 201).json({
      ok: true,
      deduplicated: issued.deduplicated,
      card: safeCard,
      shortUrl: issued.shortUrl
    });
  });
  app.post("/api/cards/sync", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    if (!body?.card?.id || !body?.card?.tokenHash) {
      res.status(400).json({ ok: false, error: "Invalid card snapshot" });
      return;
    }
    const saved = syncServerCardRecord(body.card, body.rewardsSummary);
    const { tokenHash: _omitHash, ...safeCard } = saved;
    res.json({ ok: true, card: safeCard });
  });
  app.patch("/api/cards/:id", requireValidUserIfConfigured, (req, res) => {
    const id = String(req.params.id || "");
    const body = req.body || {};
    const updated = updateServerCard(id, {
      templateKey: typeof body.templateKey === "string" ? body.templateKey : void 0,
      brandHex: typeof body.brandHex === "string" ? body.brandHex : void 0,
      logoUrl: body.logoUrl === null || typeof body.logoUrl === "string" ? body.logoUrl : void 0,
      logoAssetId: body.logoAssetId === null || typeof body.logoAssetId === "string" ? body.logoAssetId : void 0,
      logoHasTransparency: typeof body.logoHasTransparency === "boolean" ? body.logoHasTransparency : void 0,
      logoEngraved: typeof body.logoEngraved === "boolean" ? body.logoEngraved : void 0,
      displayName: typeof body.displayName === "string" ? body.displayName : void 0,
      kindLabel: typeof body.kindLabel === "string" ? body.kindLabel : void 0,
      nfcUid: body.nfcUid === null || typeof body.nfcUid === "string" ? body.nfcUid : void 0,
      nfcFitted: typeof body.nfcFitted === "boolean" ? body.nfcFitted : void 0,
      nfcNdefWrittenAt: body.nfcNdefWrittenAt === null || typeof body.nfcNdefWrittenAt === "string" ? body.nfcNdefWrittenAt : void 0,
      validUntil: body.validUntil === null || typeof body.validUntil === "string" ? body.validUntil : void 0,
      status: typeof body.status === "string" ? body.status : void 0,
      baseLogoStyle: typeof body.baseLogoStyle === "string" ? body.baseLogoStyle : void 0,
      baseTypography: typeof body.baseTypography === "string" ? body.baseTypography : void 0,
      baseUppercase: typeof body.baseUppercase === "boolean" ? body.baseUppercase : void 0
    });
    if (!updated) {
      res.status(404).json({ ok: false, error: "Card not found" });
      return;
    }
    const { tokenHash: _omitHash, ...safeCard } = updated;
    res.json({ ok: true, card: safeCard });
  });
  app.post("/api/cards/:id/revoke", requireValidUserIfConfigured, (req, res) => {
    const id = String(req.params.id || "");
    const reason = typeof req.body?.reason === "string" ? req.body.reason : void 0;
    const revoked = revokeServerCard(
      id,
      reason,
      req.authUserId || null
    );
    if (!revoked) {
      res.status(404).json({ ok: false, error: "Card not found" });
      return;
    }
    const { tokenHash: _omitHash, ...safeCard } = revoked;
    res.json({ ok: true, card: safeCard });
  });
  app.post("/api/cards/:id/reissue", requireValidUserIfConfigured, (req, res) => {
    const id = String(req.params.id || "");
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    const result = reissueServerCard(
      id,
      req.authUserId || null,
      origin
    );
    if (!result) {
      res.status(404).json({ ok: false, error: "Card not found" });
      return;
    }
    const { tokenHash: _omitHash, ...safeCard } = result.card;
    res.json({ ok: true, card: safeCard, shortUrl: result.shortUrl });
  });
  app.get("/api/cards/:id/render", requireValidUserIfConfigured, (req, res) => {
    const id = String(req.params.id || "");
    const card = getServerCardById(id);
    if (!card) {
      res.status(404).json({ ok: false, error: "Card not found" });
      return;
    }
    const side = req.query.side === "back" ? "back" : "front";
    const locale = req.query.lang === "ar" ? "ar" : req.query.lang === "en" ? "en" : "fr";
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    const html = renderCardFragmentOnServer({ card, side, locale, origin });
    res.setHeader("Cache-Control", "private, no-store");
    res.type("html").send(html);
  });
  app.post("/api/cards/batch-pdf", requireValidUserIfConfigured, (req, res) => {
    const cardIds = Array.isArray(req.body?.cardIds) ? req.body.cardIds : [];
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    const batchId = `batch_${Date.now().toString(36)}`;
    const cards = cardIds.map((id) => getServerCardById(String(id))).filter((c) => Boolean(c)).map((c) => {
      const updated = updateServerCard(c.id, { printBatchId: batchId }) || c;
      const { tokenHash: _omitHash, ...safe } = updated;
      return {
        ...safe,
        renderFrontUrl: `${origin}/api/cards/${encodeURIComponent(c.id)}/render?side=front`,
        renderBackUrl: `${origin}/api/cards/${encodeURIComponent(c.id)}/render?side=back`
      };
    });
    res.json({
      ok: true,
      batchId,
      count: cards.length,
      pageSpec: { format: "CR80", widthMm: 85.6, heightMm: 54, bleedMm: 3, fullWidthMm: 91.6, fullHeightMm: 60 },
      cards
    });
  });
  app.post("/api/scan/resolve", requireValidUserIfConfigured, (req, res) => {
    const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "127.0.0.1";
    const rl = checkCardScanRateLimit(`scan:${ip}`, 120);
    if (!rl.allowed) {
      res.setHeader("Retry-After", String(rl.retryAfterSec));
      res.status(429).json({ ok: false, error: "Too many scan lookups. Please wait." });
      return;
    }
    const body = req.body || {};
    const channel = body.channel;
    const value = typeof body.value === "string" ? body.value : "";
    const businessId = typeof body.businessId === "string" ? body.businessId : void 0;
    if (channel !== "qr" && channel !== "barcode" && channel !== "nfc_uid" && channel !== "nfc_ndef") {
      res.status(400).json({ ok: false, error: "Unsupported scan channel" });
      return;
    }
    const result = resolveCardScanOnServer({
      channel,
      value,
      businessId,
      actorId: req.authUserId || null
    });
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ ok: true, ...result });
  });
  app.get("/c/:token", async (req, res) => {
    const token = String(req.params.token || "").trim();
    const origin = process.env.PUBLIC_SITE_ORIGIN?.trim() || `${req.protocol}://${req.get("host")}`;
    const phoneLast4Input = typeof req.query.unlock === "string" ? req.query.unlock : "";
    const rewardSnapshot = await resolvePublicCardRewardSnapshot(token);
    const { statusCode, html } = renderPublicCardTokenLandingHtml(token, origin, {
      phoneLast4Input,
      rewardSnapshot
    });
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.status(statusCode).type("html").send(html);
  });
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom"
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      if (req.originalUrl.startsWith("/api/")) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(__dirname, "index.html");
        let template = fs.readFileSync(templatePath, "utf-8");
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir, { index: false }));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  void Promise.all([hydrateServerCardsFromSupabase(), hydratePublicSitesFromSupabase()]).catch(
    (err) => {
      console.warn("[Atrium Server] Initial Supabase bridge hydration skipped:", err);
    }
  );
  app.listen(PORT, HOST, () => {
    console.log(`[Atrium Server] Listening on http://${HOST}:${PORT} (${IS_PROD ? "prod" : "dev"})`);
  });
}
createApp().catch((err) => {
  console.error("[Atrium Server] Failed to start:", err);
  process.exit(1);
});
