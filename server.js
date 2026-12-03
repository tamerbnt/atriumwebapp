// server.ts
import "dotenv/config";
import crypto4 from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createClient as createClient2 } from "@supabase/supabase-js";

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

// src/utils/staffRules.ts
function normalizeBusinessCategory(category) {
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
    default:
      return c || "pos_inventory";
  }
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
var publicSiteStore = /* @__PURE__ */ new Map();
var slugToSiteId = /* @__PURE__ */ new Map();
var domainToSiteId = /* @__PURE__ */ new Map();
var submissionStore = /* @__PURE__ */ new Map();
var submissionIdempotency = /* @__PURE__ */ new Map();
var parcelLookupStore = /* @__PURE__ */ new Map();
var rateBuckets = /* @__PURE__ */ new Map();
function syncPublicSiteSnapshotToServer(site) {
  publicSiteStore.set(site.id, structuredClone(site));
  slugToSiteId.set(site.slug.toLowerCase(), site.id);
  for (const prevSlug of site.slugHistory || []) {
    if (!slugToSiteId.has(prevSlug.toLowerCase())) {
      slugToSiteId.set(prevSlug.toLowerCase(), site.id);
    }
  }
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
  const totalCentimes = subtotalCentimes + deliveryFeeCentimes;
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
      regulatedLightMode: tpl.isRegulatedLight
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
  const schemaType = site.context === "medical_clinic" ? "MedicalClinic" : site.context === "legal_accounting" ? "LegalService" : site.context === "pos_inventory" && site.tradeVariant === "restaurant_menu" ? "Restaurant" : "LocalBusiness";
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": schemaType,
    name: bizName,
    description: heroSubtitle,
    url: canonicalUrl,
    telephone: settings.phone || settings.whatsapp || void 0,
    address: address ? { "@type": "PostalAddress", streetAddress: address, addressCountry: "DZ" } : void 0
  }).replace(/</g, "\\u003c");
  const wilayaOptionsHtml = ALGERIAN_WILAYAS.map(
    (w) => `<option value="${w.code}">${String(w.code).padStart(2, "0")} - ${escapeHtml(
      isAr ? w.nameAr : w.nameFr
    )}</option>`
  ).join("");
  const catalogCardsHtml = visibleCatalog.map((item) => {
    const title = isAr ? item.titleAr : item.titleFr;
    const desc = isAr ? item.descAr || item.descFr || "" : item.descFr || "";
    const priceText = !content.showPrices || item.priceOnRequest ? isAr ? "\u0627\u0644\u0633\u0639\u0631 \u0639\u0646\u062F \u0627\u0644\u0637\u0644\u0628" : "Prix sur demande" : `${Math.round(item.priceCentimes / 100).toLocaleString("fr-FR")} ${escapeHtml(item.currency || "DZD")}`;
    const availLabel = item.available ? isAr ? "\u0645\u062A\u0648\u0641\u0631" : "Disponible" : isAr ? "\u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631" : "Indisponible";
    return `<article class="card" data-item-id="${escapeHtml(item.id)}">
        ${item.photoUrl ? `<img class="thumb" src="${escapeHtml(sanitizePublicHref(item.photoUrl))}" alt="${escapeHtml(title)}" loading="lazy" />` : ""}
        <div class="card-body">
          <div class="card-top">
            <h3>${escapeHtml(title)}</h3>
            <span class="avail ${item.available ? "ok" : "no"}">${escapeHtml(availLabel)}</span>
          </div>
          ${desc ? `<p class="muted">${escapeHtml(desc)}</p>` : ""}
          <div class="card-foot">
            <strong class="price">${escapeHtml(priceText)}</strong>
            ${item.available && (tpl.supportsDirectOrder || tpl.submissionKind === "quote") ? `<label class="qty-pick"><span>${isAr ? "\u0627\u0644\u0643\u0645\u064A\u0629" : "Qt\xE9"}</span><input type="number" min="0" max="99" value="0" data-catalog-id="${escapeHtml(item.id)}" data-price="${item.priceOnRequest ? 0 : item.priceCentimes}" /></label>` : ""}
          </div>
        </div>
      </article>`;
  }).join("");
  const showcaseHtml = content.showShowcaseSection && visibleShowcase.length > 0 ? `<section class="section">
          <h2>${isAr ? "\u0645\u0639\u0631\u0636 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0648\u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A" : "Galerie & r\xE9alisations"}</h2>
          <div class="grid">
            ${visibleShowcase.map((sh) => {
    const t = isAr ? sh.titleAr : sh.titleFr;
    const d = isAr ? sh.descAr || sh.descFr || "" : sh.descFr || "";
    return `<figure class="card">
                  <img class="thumb" src="${escapeHtml(sanitizePublicHref(sh.photoUrl))}" alt="${escapeHtml(t)}" loading="lazy" />
                  <figcaption class="card-body">
                    <h3>${escapeHtml(t)}</h3>
                    ${d ? `<p class="muted">${escapeHtml(d)}</p>` : ""}
                    ${sh.priceCentimes ? `<strong class="price">${Math.round(sh.priceCentimes / 100).toLocaleString("fr-FR")} DZD</strong>` : ""}
                  </figcaption>
                </figure>`;
  }).join("")}
          </div>
        </section>` : "";
  const deliveryRatesJson = JSON.stringify(settings.wilayaDeliveryFees || {}).replace(/</g, "\\u003c");
  const waNumber = (settings.whatsapp || "").replace(/[^0-9]/g, "");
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
    :root{--accent:${escapeHtml(content.accentHex || tpl.accentHex)};--bg:#FBF8F5;--surface:#FFFFFF;--ink:#1F1D1B;--muted:#686059;--line:#E7DFD7}
    *{box-sizing:border-box}
    body{margin:0;font-family:${isAr ? "'Cairo',system-ui,sans-serif" : "'Inter',system-ui,-apple-system,sans-serif"};background:var(--bg);color:var(--ink);line-height:1.55}
    .wrap{max-width:1040px;margin:0 auto;padding:20px}
    .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}
    .brand{display:flex;align-items:center;gap:12px;font-weight:700;font-size:1.1rem}
    .brand img{width:40px;height:40px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
    .lang-links{display:flex;gap:8px;align-items:center}
    .lang-links a{text-decoration:none;color:var(--ink);padding:6px 10px;border:1px solid var(--line);border-radius:8px;font-size:.85rem}
    .hero{padding:36px 24px;margin:20px 0;background:var(--surface);border:1px solid var(--line);border-radius:20px}
    .hero h1{margin:0 0 10px;font-size:clamp(1.6rem,3vw,2.4rem);line-height:1.15}
    .hero p{margin:0 0 18px;color:var(--muted);max-width:66ch}
    .actions{display:flex;flex-wrap:wrap;gap:10px}
    .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 18px;border-radius:10px;border:1px solid transparent;font-weight:600;text-decoration:none;cursor:pointer;font-size:.95rem}
    .btn-primary{background:var(--accent);color:#fff}
    .btn-outline{background:#fff;color:var(--ink);border-color:var(--line)}
    .section{margin:28px 0}
    .section-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:14px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
    .card{background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
    .thumb{width:100%;height:170px;object-fit:cover;background:#F3EDE7}
    .card-body{padding:14px;display:flex;flex-direction:column;gap:8px;flex:1}
    .card-top{display:flex;justify-content:space-between;gap:8px;align-items:flex-start}
    .card-top h3{margin:0;font-size:1rem}
    .muted{color:var(--muted);font-size:.88rem;margin:0}
    .avail{font-size:.75rem;font-weight:600;white-space:nowrap}
    .avail.ok{color:#047857}.avail.no{color:#B91C1C}
    .card-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:8px;border-top:1px solid #F2ECE6}
    .price{font-variant-numeric:tabular-nums;color:var(--accent)}
    .qty-pick{display:flex;align-items:center;gap:6px;font-size:.82rem}
    .qty-pick input{width:60px;padding:5px 8px;border:1px solid var(--line);border-radius:8px}
    form.box{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px;display:grid;gap:12px}
    .row2{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
    label.field{display:grid;gap:5px;font-size:.85rem;font-weight:600}
    input,select,textarea{font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff}
    .hp{position:absolute;left:-9999px;opacity:0}
    .notice{font-size:.82rem;color:var(--muted)}
    .status-box{padding:12px 14px;border-radius:10px;background:#ECFDF5;color:#065F46;display:none}
    .status-box.err{background:#FEF2F2;color:#991B1B}
    footer{margin-top:36px;padding-top:16px;border-top:1px solid var(--line);font-size:.82rem;color:var(--muted);display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <div class="brand">
        ${content.logoUrl ? `<img src="${escapeHtml(sanitizePublicHref(content.logoUrl))}" alt="${escapeHtml(bizName)}" />` : ""}
        <span>${escapeHtml(bizName)}</span>
      </div>
      <nav class="lang-links">
        <a href="/s/${encodeURIComponent(site.slug)}?lang=fr">FR</a>
        <a href="/s/${encodeURIComponent(site.slug)}?lang=ar">\u0627\u0644\u0639\u0631\u0628\u064A\u0629</a>
        <a href="/s/${encodeURIComponent(site.slug)}/track?lang=${lang}">${isAr ? "\u062A\u062A\u0628\u0639 \u0627\u0644\u0637\u0644\u0628" : "Suivi"}</a>
      </nav>
    </header>

    <section class="hero">
      <h1>${escapeHtml(heroTitle)}</h1>
      <p>${escapeHtml(heroSubtitle)}</p>
      <p class="muted">${escapeHtml(aboutText)}</p>
      <div class="actions" style="margin-top:16px">
        <a href="#request-form" class="btn btn-primary">${escapeHtml(ctaLabel)}</a>
        ${waNumber && content.allowWhatsappDirect ? `<a href="https://wa.me/${escapeHtml(waNumber)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'whatsapp'}))">WhatsApp</a>` : ""}
        ${settings.phone ? `<a href="tel:${escapeHtml(settings.phone)}" class="btn btn-outline" onclick="navigator.sendBeacon&&navigator.sendBeacon('/api/public/sites/${escapeHtml(site.slug)}/beacon',JSON.stringify({event:'call'}))">${escapeHtml(settings.phone)}</a>` : ""}
      </div>
    </section>

    ${visibleCatalog.length > 0 ? `<section class="section">
            <div class="section-head">
              <h2>${isAr ? "\u0627\u0644\u0643\u062A\u0627\u0644\u0648\u062C \u0648\u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u062D\u064A\u0629" : "Offres & catalogue en direct"}</h2>
              <span class="notice">${isAr ? "\u0622\u062E\u0631 \u062A\u062D\u062F\u064A\u062B \u0644\u0644\u0623\u0633\u0639\u0627\u0631 \u0648\u0627\u0644\u062A\u0648\u0641\u0631:" : "Tarifs & disponibilit\xE9s actualis\xE9s :"} ${escapeHtml(new Date(liveUpdatedAt).toLocaleString(isAr ? "ar-DZ" : "fr-DZ"))}</span>
            </div>
            <div class="grid">${catalogCardsHtml}</div>
          </section>` : ""}

    ${showcaseHtml}

    <section class="section" id="request-form">
      <h2>${escapeHtml(ctaLabel)}</h2>
      <form class="box" id="pubForm">
        <input class="hp" name="website_hp" tabindex="-1" autocomplete="off" />
        <div class="row2">
          <label class="field">${isAr ? "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644 *" : "Nom complet *"}
            <input name="customerName" required minlength="2" />
          </label>
          <label class="field">${isAr ? "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062A\u0641 *" : "T\xE9l\xE9phone *"}
            <input name="customerPhone" required minlength="8" />
          </label>
        </div>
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
                <textarea name="notes" rows="3"></textarea>
              </label>` : ""}
        <label style="display:flex;gap:8px;align-items:flex-start;font-size:.84rem">
          <input type="checkbox" name="consentGiven" required checked />
          <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
        </label>
        <div id="orderSummaryLine" class="notice"></div>
        <button class="btn btn-primary" type="submit">${escapeHtml(ctaLabel)}</button>
        <div id="formResult" class="status-box"></div>
      </form>
    </section>

    <footer>
      <span>${escapeHtml(bizName)}${address ? ` \xB7 ${escapeHtml(address)}` : ""}</span>
      <span>${escapeHtml(getNeutralPrivacyNotice(lang))}</span>
    </footer>
  </div>
  <script>
    (function(){
      var fees = ${deliveryRatesJson};
      var form = document.getElementById('pubForm');
      var resBox = document.getElementById('formResult');
      var sumLine = document.getElementById('orderSummaryLine');
      function updateSummary(){
        var inputs = document.querySelectorAll('input[data-catalog-id]');
        var sub = 0;
        inputs.forEach(function(el){
          var q = Math.max(0, Number(el.value || 0));
          var p = Math.max(0, Number(el.getAttribute('data-price') || 0));
          sub += q * p;
        });
        var modeEl = document.getElementById('deliveryModeSelect');
        var wEl = document.getElementById('wilayaSelect');
        var fee = 0;
        if (modeEl && modeEl.value === 'wilaya_courier' && wEl && wEl.value) {
          fee = Number(fees[String(wEl.value)] || 60000);
        }
        if (sub > 0 || fee > 0) {
          sumLine.textContent = '${isAr ? "\u0627\u0644\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062A\u0642\u062F\u064A\u0631\u064A:" : "Total estim\xE9 :"} ' + Math.round((sub + fee) / 100).toLocaleString('fr-FR') + ' DZD';
        } else {
          sumLine.textContent = '';
        }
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
    input{width:100%;padding:10px 12px;border:1px solid #E7DFD7;border-radius:10px;margin:10px 0}
    button{background:${escapeHtml(site.draftContent.accentHex)};color:#fff;border:none;padding:10px 16px;border-radius:10px;cursor:pointer;font-weight:600}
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
    <p style="margin-top:18px"><a href="/s/${encodeURIComponent(site.slug)}?lang=${lang}">${isAr ? "\u0627\u0644\u0639\u0648\u062F\u0629 \u0625\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639" : "Retour au site"}</a></p>
  </main>
</body>
</html>`;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var HOST = process.env.HOST || "0.0.0.0";
var IS_PROD = process.env.NODE_ENV === "production";
var EPHEMERAL_SIGNING_KEY = crypto4.randomBytes(32).toString("hex");
function getSigningKey() {
  const configured = process.env.AUTOID_SIGNING_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SIGNING_KEY;
}
function getSupabaseAuthVerifier() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim();
  if (!url || !key || !url.startsWith("http")) return null;
  return createClient2(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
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
  const hmac = crypto4.createHmac("sha256", getSigningKey()).update(body).digest("base64url");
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
  const expectedFull = crypto4.createHmac("sha256", getSigningKey()).update(body).digest("base64url");
  const expectedSig = expectedFull.slice(0, 16);
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto4.timingSafeEqual(sigBuf, expBuf)) {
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
  app.use(express.json({ limit: "1mb" }));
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
        authorized = crypto4.timingSafeEqual(
          Buffer.from(incomingSecret, "utf8"),
          Buffer.from(sharedSecret, "utf8")
        );
      } else if (hubSig.startsWith("sha256=")) {
        const expected = "sha256=" + crypto4.createHmac("sha256", sharedSecret).update(JSON.stringify(req.body || {})).digest("hex");
        if (hubSig.length === expected.length) {
          authorized = crypto4.timingSafeEqual(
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
  app.post("/api/staff/pin-unlock", requireValidUserIfConfigured, (req, res) => {
    const body = req.body || {};
    const businessId = typeof body.businessId === "string" ? body.businessId.trim() : "";
    const branchId = typeof body.branchId === "string" ? body.branchId.trim() : void 0;
    const terminalId = typeof body.terminalId === "string" ? body.terminalId.trim() : "terminal_default";
    const staffId = typeof body.staffId === "string" ? body.staffId.trim() : "";
    const staffName = typeof body.staffName === "string" ? body.staffName.trim() : "";
    const role = typeof body.role === "string" ? body.role.trim() : "Staff";
    const roleRank = typeof body.roleRank === "number" ? body.roleRank : 1;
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
    if (!verifiedPinMatch || !staffId) {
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
      if (a.length !== b.length || !crypto4.timingSafeEqual(a, b)) {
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
  app.listen(PORT, HOST, () => {
    console.log(`[Atrium Server] Listening on http://${HOST}:${PORT} (${IS_PROD ? "prod" : "dev"})`);
  });
}
createApp().catch((err) => {
  console.error("[Atrium Server] Failed to start:", err);
  process.exit(1);
});
