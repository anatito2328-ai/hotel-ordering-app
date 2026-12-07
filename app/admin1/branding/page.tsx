"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ref, onValue, set } from "firebase/database";
import { db } from "../../../lib/firebase";
import PinGuard from "../../../components/PinGuard";

const compressLogo = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 260;
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

export default function BrandingSettingsPage() {
  const [hotelNameAm, setHotelNameAm] = useState("ግራንድ ሆቴል");
  const [hotelNameEn, setHotelNameEn] = useState("Grand Hotel");
  const [logo, setLogo] = useState("");
  const [wifiName, setWifiName] = useState("");
  const [wifiPassword, setWifiPassword] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    if (!db) return;
    const unsub = onValue(ref(db, "settings/branding"), (snapshot) => {
      const data = snapshot.val() as Record<string, string> | null;
      if (data) {
        if (data.hotelNameAm) setHotelNameAm(data.hotelNameAm);
        if (data.hotelNameEn) setHotelNameEn(data.hotelNameEn);
        if (data.logo !== undefined) setLogo(data.logo);
        if (data.wifiName !== undefined) setWifiName(data.wifiName);
        if (data.wifiPassword !== undefined) setWifiPassword(data.wifiPassword);
      }
    });
    return () => unsub();
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const compressed = await compressLogo(file);
      setLogo(compressed);
    } catch {
      alert("ሎጎውን ማንበብ አልተቻለም፤ እባክዎ ሌላ ፎቶ ይሞክሩ።");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;

    await set(ref(db, "settings/branding"), {
      hotelNameAm: hotelNameAm.trim() || "ግራንድ ሆቴል",
      hotelNameEn: hotelNameEn.trim() || "Grand Hotel",
      logo: logo.trim(),
      wifiName: wifiName.trim(),
      wifiPassword: wifiPassword.trim(),
    });

    setSavedMsg("የሆቴሉ ስም፣ ሎጎ እና የWi-Fi መረጃ በተሳካ ሁኔታ ተቀምጧል!");
    setTimeout(() => setSavedMsg(""), 3500);
  };

  return (
    <PinGuard
      role="admin"
      title="🏨 የሆቴል መለያ ቅንብር"
      subtitle="የባለቤት (Admin) PIN ያስገቡ"
      defaultPin="1234"
    >
      <main className="min-h-screen bg-slate-950 text-white p-4 md:p-8">
        <div className="max-w-xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-amber-400">
                🏨 የሆቴል ስም፣ ሎጎ እና Wi-Fi
              </h1>
              <p className="text-slate-400 text-xs mt-1">
                እዚህ የሚቀይሩት መረጃ በእንግዶች ሜኑ እና በQR ካርዶች ላይ በቀጥታ ይታያል
              </p>
            </div>
            <Link
              href="/admin1"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold"
            >
              ← ወደ ዳሽቦርድ
            </Link>
          </div>

          {savedMsg && (
            <div className="bg-emerald-900/60 border border-emerald-500 text-emerald-200 px-4 py-3 rounded-xl text-sm font-medium">
              ✅ {savedMsg}
            </div>
          )}

          <form
            onSubmit={handleSave}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div>
              <label className="block text-xs font-bold text-amber-400 mb-1">
                የሆቴሉ ስም (በአማርኛ) *
              </label>
              <input
                type="text"
                required
                value={hotelNameAm}
                onChange={(e) => setHotelNameAm(e.target.value)}
                placeholder="ለምሳሌ፡ አየለ ደጉ ሆቴል"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-amber-400 mb-1">
                Hotel Name (in English) *
              </label>
              <input
                type="text"
                required
                value={hotelNameEn}
                onChange={(e) => setHotelNameEn(e.target.value)}
                placeholder="e.g. Ayele Degu Hotel"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            {/* Logo Upload */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
              <label className="block text-xs font-bold text-slate-300">
                🖼️ የሆቴሉ ሎጎ (Logo - አማራጭ)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-lg cursor-pointer transition">
                  {isUploading ? "በመጫን ላይ..." : "📁 ሎጎ ከፋይል ምረጥ"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  value={logo.startsWith("data:") ? "" : logo}
                  onChange={(e) => setLogo(e.target.value)}
                  placeholder="ወይም የሎጎ ሊንክ (https://...)"
                  className="flex-1 min-w-[180px] px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs focus:outline-none focus:border-amber-400"
                />
              </div>
              {logo && (
                <div className="flex items-center gap-3 pt-1">
                  <img
                    src={logo}
                    alt="Hotel Logo"
                    className="w-14 h-14 object-contain bg-white rounded-xl p-1 border border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => setLogo("")}
                    className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    ✕ ሎጎውን አንሳ
                  </button>
                </div>
              )}
            </div>

            {/* Guest Wi-Fi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-xs font-bold text-sky-400 mb-1">
                  📶 የእንግዶች Wi-Fi ስም (አማራጭ)
                </label>
                <input
                  type="text"
                  value={wifiName}
                  onChange={(e) => setWifiName(e.target.value)}
                  placeholder="ለምሳሌ፡ Hotel_Guest_WiFi"
                  className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-sky-400 mb-1">
                  🔑 የWi-Fi ፓስወርድ (አማራጭ)
                </label>
                <input
                  type="text"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                  placeholder="ለምሳሌ፡ welcome2026"
                  className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isUploading}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black rounded-xl cursor-pointer transition"
            >
              💾 መረጃውን አስቀምጥ (Save Branding)
            </button>
          </form>
        </div>
      </main>
    </PinGuard>
  );
}