"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ref, onValue } from "firebase/database";
import { db } from "../lib/firebase";

type StaffRole = "admin" | "kitchen" | "housekeeping" | "waiter";

interface PinGuardProps {
  role: StaffRole;
  title: string;
  subtitle: string;
  defaultPin: string;
  children: React.ReactNode;
}

export default function PinGuard({
  role,
  title,
  subtitle,
  defaultPin,
  children,
}: PinGuardProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [pinInput, setPinInput] = useState("");
  const [error, setError] = useState("");

  const [rolePin, setRolePin] = useState(defaultPin);
  const [adminPin, setAdminPin] = useState("1234");

  const storageKey = `hotel_unlocked_${role}`;

  // ቀድሞ ከተከፈተ በዚሁ ታብ ላይ እንዳይዘጋ ማረጋገጥ
  useEffect(() => {
    try {
      if (sessionStorage.getItem(storageKey) === "true") {
        setIsUnlocked(true);
      }
    } catch {
      // sessionStorage unavailable
    }
    setIsChecking(false);
  }, [storageKey]);

  // ባለቤቱ የቀየረውን ፒን ከFirebase ማንበብ
  useEffect(() => {
    if (!db) return;
    const unsub = onValue(ref(db, "settings/pins"), (snapshot) => {
      const data = snapshot.val() as Record<string, string> | null;
      if (data) {
        if (data[role]) setRolePin(String(data[role]).trim());
        if (data.admin) setAdminPin(String(data.admin).trim());
      }
    });
    return () => unsub();
  }, [role]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = pinInput.trim();
    if (entered === rolePin || entered === adminPin) {
      setIsUnlocked(true);
      setError("");
      setPinInput("");
      try {
        sessionStorage.setItem(storageKey, "true");
      } catch {
        // ignore
      }
    } else {
      setError("የገባው ፒን (PIN) ትክክል አይደለም!");
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  if (isChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        በመፈተሽ ላይ...
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
        <form
          onSubmit={handleSubmit}
          className="max-w-sm w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-5 shadow-xl"
        >
          <div className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-amber-400">{title}</h1>
            <p className="text-slate-400 text-sm">{subtitle}</p>
          </div>

          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="ባለ 4 አሃዝ PIN"
            className="w-full px-4 py-3 bg-slate-950 border border-slate-700 rounded-xl text-center text-xl tracking-widest focus:outline-none focus:border-amber-400"
          />

          {error && <p className="text-red-400 text-sm text-center">{error}</p>}

          <button
            type="submit"
            className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl transition cursor-pointer"
          >
            🔓 ክፈት (Unlock)
          </button>

          <Link
            href="/"
            className="block text-center text-sm text-slate-400 hover:text-white pt-2"
          >
            ← ወደ ዋናው ገጽ ተመለስ
          </Link>
        </form>
      </main>
    );
  }

  return (
    <>
      {children}
      <button
        onClick={handleLock}
        title="ገጹን ቆልፍ (Lock Screen)"
        className="fixed bottom-4 right-4 z-50 px-3 py-2 bg-slate-900/90 hover:bg-red-600 text-slate-300 hover:text-white border border-slate-700 rounded-full text-xs font-bold shadow-lg backdrop-blur cursor-pointer transition"
      >
        🔒 ቆልፍ
      </button>
    </>
  );
}