"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ref, onValue, set } from "firebase/database";
import { db } from "../../../lib/firebase";
import PinGuard from "../../../components/PinGuard";

export default function SecuritySettingsPage() {
  const [adminPin, setAdminPin] = useState("1234");
  const [kitchenPin, setKitchenPin] = useState("2222");
  const [housekeepingPin, setHousekeepingPin] = useState("3333");
  const [waiterPin, setWaiterPin] = useState("4444");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    if (!db) return;
    const unsub = onValue(ref(db, "settings/pins"), (snapshot) => {
      const data = snapshot.val() as Record<string, string> | null;
      if (data) {
        if (data.admin) setAdminPin(String(data.admin));
        if (data.kitchen) setKitchenPin(String(data.kitchen));
        if (data.housekeeping) setHousekeepingPin(String(data.housekeeping));
        if (data.waiter) setWaiterPin(String(data.waiter));
      }
    });
    return () => unsub();
  }, []);

  const handleSavePins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;

    const pins = {
      admin: adminPin.trim(),
      kitchen: kitchenPin.trim(),
      housekeeping: housekeepingPin.trim(),
      waiter: waiterPin.trim(),
    };

    if (Object.values(pins).some((p) => p.length < 4)) {
      alert("እያንዳንዱ PIN ቢያንስ 4 ቁጥር መሆን አለበት!");
      return;
    }

    await set(ref(db, "settings/pins"), pins);
    setSavedMsg("ሁሉም የደህንነት ፒኖች (PINs) በተሳካ ሁኔታ ተቀይረዋል!");
    setTimeout(() => setSavedMsg(""), 3500);
  };

  return (
    <PinGuard
      role="admin"
      title="🔐 የደህንነት ቅንብር"
      subtitle="የባለቤት (Admin) PIN ያስገቡ"
      defaultPin="1234"
    >
      <main className="min-h-screen bg-slate-950 text-white p-4 md:p-8">
        <div className="max-w-xl mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-amber-400">
                🔐 የሰራተኞች PIN መቆጣጠሪያ
              </h1>
              <p className="text-slate-400 text-xs mt-1">
                ለእያንዳንዱ ክፍል የመግቢያ ፒን ኮድ እዚህ ይቀይሩ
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
            onSubmit={handleSavePins}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-amber-400 mb-1">
                👑 የባለቤት PIN (Admin - በሁሉም ገጽ ይገባል)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl tracking-widest font-bold focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-emerald-400 mb-1">
                👨‍🍳 የኩሽና PIN (/kitchen)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={kitchenPin}
                onChange={(e) => setKitchenPin(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl tracking-widest font-bold focus:outline-none focus:border-emerald-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-teal-400 mb-1">
                🧹 የጽዳት ክፍል PIN (/housekeeping)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={housekeepingPin}
                onChange={(e) => setHousekeepingPin(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl tracking-widest font-bold focus:outline-none focus:border-teal-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-sky-400 mb-1">
                🧑‍🍳 የአስተናጋጆች PIN (/waiter)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={waiterPin}
                onChange={(e) => setWaiterPin(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl tracking-widest font-bold focus:outline-none focus:border-sky-400"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl cursor-pointer transition"
            >
              💾 ፒኖቹን አስቀምጥ (Save PINs)
            </button>
          </form>
        </div>
      </main>
    </PinGuard>
  );
}