"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ref, onValue } from "firebase/database";
import { db } from "../lib/firebase";

type Lang = "am" | "en";

interface BrandingSettings {
  hotelNameAm: string;
  hotelNameEn: string;
  logo: string;
  wifiName: string;
  wifiPassword: string;
}

const TEXT = {
  am: {
    welcome: "እንኳን በደህና መጡ",
    subtitle: "ዲጂታል ሜኑ፣ ፈጣን ትዕዛዝ እና የክፍል አገልግሎት",
    chooseLocation: "የሚገኙበትን ቦታ ይምረጡ (አማራጭ)",
    table: "🪑 ጠረጴዛ (Table)",
    room: "🛏️ ክፍል (Room)",
    numberPlaceholderTable: "የጠረጴዛ ቁጥር (ለምሳሌ፡ 1)",
    numberPlaceholderRoom: "የክፍል ቁጥር (ለምሳሌ፡ 101)",
    openMenu: "🍽️ ዲጂታል ሜኑ ክፈት",
    qrHint: "ወይም በጠረጴዛዎ / በክፍልዎ ላይ ያለውን QR ኮድ በካሜራዎ ስካን ያድርጉ",
    wifiTitle: "ነፃ የእንግዶች Wi-Fi",
    copy: "📋 ፓስወርድ ኮፒ",
    copied: "✅ ኮፒ ተደርጓል",
    staffToggle: "🔐 የሰራተኞች መግቢያ (Staff Portal)",
    staffHide: "▲ የሰራተኞች መግቢያ ደብቅ",
    admin: "⚙️ ባለቤት / ካሸር",
    kitchen: "👨‍🍳 ኩሽና",
    waiter: "🧑‍🍳 አስተናጋጅ",
    housekeeping: "🧹 ጽዳት",
    qr: "📱 QR ኮድ",
  },
  en: {
    welcome: "Welcome to",
    subtitle: "Digital Menu, Instant Ordering & Room Service",
    chooseLocation: "Select your location (optional)",
    table: "🪑 Table",
    room: "🛏️ Room",
    numberPlaceholderTable: "Table number (e.g. 1)",
    numberPlaceholderRoom: "Room number (e.g. 101)",
    openMenu: "🍽️ Open Digital Menu",
    qrHint: "Or scan the QR code on your table or room with your camera",
    wifiTitle: "Free Guest Wi-Fi",
    copy: "📋 Copy Password",
    copied: "✅ Copied",
    staffToggle: "🔐 Staff Portal",
    staffHide: "▲ Hide Staff Portal",
    admin: "⚙️ Admin / Cashier",
    kitchen: "👨‍🍳 Kitchen",
    waiter: "🧑‍🍳 Waiter",
    housekeeping: "🧹 Housekeeping",
    qr: "📱 QR Codes",
  },
};

export default function HomePage() {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("am");
  const [sourceType, setSourceType] = useState<"TABLE" | "ROOM">("TABLE");
  const [locationId, setLocationId] = useState("");
  const [showStaff, setShowStaff] = useState(false);
  const [wifiCopied, setWifiCopied] = useState(false);

  const [branding, setBranding] = useState<BrandingSettings>({
    hotelNameAm: "ግራንድ ሆቴል",
    hotelNameEn: "Grand Hotel",
    logo: "",
    wifiName: "",
    wifiPassword: "",
  });

  const t = TEXT[lang];

  useEffect(() => {
    try {
      const saved = localStorage.getItem("hotel_guest_lang");
      if (saved === "am" || saved === "en") setLang(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!db) return;
    const unsub = onValue(ref(db, "settings/branding"), (snapshot) => {
      const data = snapshot.val() as Partial<BrandingSettings> | null;
      if (data) {
        setBranding((prev) => ({
          hotelNameAm: data.hotelNameAm || prev.hotelNameAm,
          hotelNameEn: data.hotelNameEn || prev.hotelNameEn,
          logo: data.logo ?? prev.logo,
          wifiName: data.wifiName ?? prev.wifiName,
          wifiPassword: data.wifiPassword ?? prev.wifiPassword,
        }));
      }
    });
    return () => unsub();
  }, []);

  const toggleLang = () => {
    const next: Lang = lang === "am" ? "en" : "am";
    setLang(next);
    try {
      localStorage.setItem("hotel_guest_lang", next);
    } catch {
      // ignore
    }
  };

  const handleOpenMenu = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedId = locationId.trim();
    const url = cleanedId
      ? `/menu?source=${sourceType}&id=${encodeURIComponent(cleanedId)}`
      : `/menu?source=${sourceType}`;
    router.push(url);
  };

  const copyWifi = async () => {
    if (!branding.wifiPassword) return;
    try {
      await navigator.clipboard.writeText(branding.wifiPassword);
      setWifiCopied(true);
      setTimeout(() => setWifiCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const hotelTitle = lang === "en" ? branding.hotelNameEn : branding.hotelNameAm;

  return (
    <main className="min-h-screen bg-slate-950 text-white flex flex-col justify-between p-5 md:p-8">
      {/* Top Bar: Language Toggle */}
      <div className="max-w-md w-full mx-auto flex justify-end">
        <button
          onClick={toggleLang}
          className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-full text-xs font-bold text-slate-200 cursor-pointer transition"
        >
          {lang === "am" ? "🌐 English" : "🌐 አማርኛ"}
        </button>
      </div>

      {/* Main Guest Welcome Card */}
      <div className="max-w-md w-full mx-auto my-6 space-y-5">
        <div className="text-center space-y-3">
          {branding.logo ? (
            <img
              src={branding.logo}
              alt={hotelTitle}
              className="w-20 h-20 object-contain bg-white rounded-2xl p-2 mx-auto shadow-lg shadow-amber-500/10 border border-slate-800"
            />
          ) : (
            <div className="w-20 h-20 bg-amber-500/15 border border-amber-500/30 rounded-2xl flex items-center justify-center text-4xl mx-auto">
              🏨
            </div>
          )}

          <div>
            <p className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              {t.welcome}
            </p>
            <h1 className="text-2xl md:text-3xl font-black text-white mt-1">
              {hotelTitle}
            </h1>
            <p className="text-xs text-slate-400 mt-1">{t.subtitle}</p>
          </div>
        </div>

        {/* Quick Menu Entry Form */}
        <form
          onSubmit={handleOpenMenu}
          className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl"
        >
          <p className="text-xs font-semibold text-slate-300 text-center">
            {t.chooseLocation}
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSourceType("TABLE")}
              className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                sourceType === "TABLE"
                  ? "bg-amber-500 text-slate-950 border-amber-400"
                  : "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700"
              }`}
            >
              {t.table}
            </button>
            <button
              type="button"
              onClick={() => setSourceType("ROOM")}
              className={`py-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                sourceType === "ROOM"
                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                  : "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700"
              }`}
            >
              {t.room}
            </button>
          </div>

          <input
            type="text"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            placeholder={
              sourceType === "TABLE"
                ? t.numberPlaceholderTable
                : t.numberPlaceholderRoom
            }
            className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-sm text-center text-white focus:outline-none focus:border-amber-400"
          />

          <button
            type="submit"
            className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm rounded-xl shadow-lg shadow-amber-500/20 cursor-pointer transition"
          >
            {t.openMenu}
          </button>

          <p className="text-[11px] text-slate-500 text-center leading-relaxed">
            {t.qrHint}
          </p>
        </form>

        {/* Guest Wi-Fi Card (shows only if configured in /admin1/branding) */}
        {branding.wifiName && (
          <div className="bg-slate-900 border border-sky-500/30 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-sky-400 font-bold">
                📶 {t.wifiTitle}
              </p>
              <p className="text-sm font-bold text-white truncate">
                {branding.wifiName}
              </p>
              {branding.wifiPassword && (
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  🔑 {branding.wifiPassword}
                </p>
              )}
            </div>
            {branding.wifiPassword && (
              <button
                onClick={copyWifi}
                className="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl shrink-0 cursor-pointer transition"
              >
                {wifiCopied ? t.copied : t.copy}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Discreet Staff Portal Footer */}
      <footer className="max-w-md w-full mx-auto pt-4 border-t border-slate-900 text-center space-y-3">
        <button
          onClick={() => setShowStaff(!showStaff)}
          className="text-xs text-slate-500 hover:text-slate-300 font-medium cursor-pointer transition"
        >
          {showStaff ? t.staffHide : t.staffToggle}
        </button>

        {showStaff && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            <Link
              href="/admin1"
              className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-bold text-amber-400 transition"
            >
              {t.admin}
            </Link>
            <Link
              href="/kitchen"
              className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-bold text-emerald-400 transition"
            >
              {t.kitchen}
            </Link>
            <Link
              href="/waiter"
              className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-bold text-sky-400 transition"
            >
              {t.waiter}
            </Link>
            <Link
              href="/housekeeping"
              className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-bold text-teal-400 transition"
            >
              {t.housekeeping}
            </Link>
            <Link
              href="/qr"
              className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl text-xs font-bold text-purple-400 transition col-span-2 sm:col-span-2"
            >
              {t.qr}
            </Link>
          </div>
        )}
      </footer>
    </main>
  );
}