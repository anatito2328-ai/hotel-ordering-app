"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ref, onValue } from "firebase/database";
import { db } from "../../lib/firebase";

interface LocationItem {
  id: string;
  number: string;
  type: "ROOM" | "TABLE";
}

interface WaiterItem {
  id: string;
  name: string;
  assigned: string[];
}

interface BrandingSettings {
  hotelNameAm: string;
  hotelNameEn: string;
  logo: string;
}

export default function QRGeneratorPage() {
  const [rooms, setRooms] = useState<LocationItem[]>([]);
  const [tables, setTables] = useState<LocationItem[]>([]);
  const [waiters, setWaiters] = useState<WaiterItem[]>([]);
  const [branding, setBranding] = useState<BrandingSettings>({
    hotelNameAm: "ግራንድ ሆቴል",
    hotelNameEn: "Grand Hotel",
    logo: "",
  });
  const [loading, setLoading] = useState(true);

  const [baseUrl, setBaseUrl] = useState(
    "https://hotel-ordering-app-h1t4-git-main-anatito2328-ai.vercel.app"
  );
  const [filter, setFilter] = useState<"ALL" | "TABLE" | "ROOM">("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin);
    }
  }, []);

  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }

    let roomsLoaded = false;
    let tablesLoaded = false;
    const checkDone = () => {
      if (roomsLoaded && tablesLoaded) setLoading(false);
    };

    const unsubBrand = onValue(ref(db, "settings/branding"), (snapshot) => {
      const data = snapshot.val() as Partial<BrandingSettings> | null;
      if (data) {
        setBranding((prev) => ({
          hotelNameAm: data.hotelNameAm || prev.hotelNameAm,
          hotelNameEn: data.hotelNameEn || prev.hotelNameEn,
          logo: data.logo ?? prev.logo,
        }));
      }
    });

    const unsubRooms = onValue(ref(db, "locations/rooms"), (snapshot) => {
      const data = snapshot.val() as Record<string, { number: string }> | null;
      if (data) {
        const list: LocationItem[] = Object.entries(data)
          .map(([id, val]) => ({ id, number: val.number, type: "ROOM" as const }))
          .sort((a, b) =>
            a.number.localeCompare(b.number, undefined, { numeric: true })
          );
        setRooms(list);
      } else {
        setRooms([]);
      }
      roomsLoaded = true;
      checkDone();
    });

    const unsubTables = onValue(ref(db, "locations/tables"), (snapshot) => {
      const data = snapshot.val() as Record<string, { number: string }> | null;
      if (data) {
        const list: LocationItem[] = Object.entries(data)
          .map(([id, val]) => ({ id, number: val.number, type: "TABLE" as const }))
          .sort((a, b) =>
            a.number.localeCompare(b.number, undefined, { numeric: true })
          );
        setTables(list);
      } else {
        setTables([]);
      }
      tablesLoaded = true;
      checkDone();
    });

    const unsubWaiters = onValue(ref(db, "waiters"), (snapshot) => {
      const data = snapshot.val() as Record<
        string,
        { name: string; assigned?: string[] }
      > | null;
      if (data) {
        setWaiters(
          Object.entries(data).map(([id, val]) => ({
            id,
            name: val.name,
            assigned: Array.isArray(val.assigned) ? val.assigned : [],
          }))
        );
      } else {
        setWaiters([]);
      }
    });

    return () => {
      unsubBrand();
      unsubRooms();
      unsubTables();
      unsubWaiters();
    };
  }, []);

  const cleanBaseUrl = baseUrl.trim().replace(/\/+$/, "");

  const buildTargetUrl = (item: LocationItem) =>
    `${cleanBaseUrl}/menu?source=${item.type}&id=${encodeURIComponent(item.number)}`;

  const buildQRImageUrl = (targetUrl: string) =>
    `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(
      targetUrl
    )}`;

  const getAssignedWaiter = (item: LocationItem) => {
    const label = item.type === "ROOM" ? `ክፍል ${item.number}` : `ጠረጴዛ ${item.number}`;
    const found = waiters.find((w) => w.assigned.includes(label));
    return found ? found.name : null;
  };

  const handleDownloadQR = async (qrUrl: string, fileName: string) => {
    try {
      const response = await fetch(qrUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${fileName}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(qrUrl, "_blank");
    }
  };

  const allLocations = [...tables, ...rooms];
  const filteredLocations = allLocations.filter((item) => {
    if (filter !== "ALL" && item.type !== filter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const label =
        item.type === "ROOM"
          ? `ክፍል ${item.number} room ${item.number}`
          : `ጠረጴዛ ${item.number} table ${item.number}`;
      return label.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <main className="min-h-screen bg-slate-950 text-white p-4 md:p-8 print:bg-white print:text-black print:p-2">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 print:hidden">
          <div>
            <h1 className="text-2xl font-bold text-amber-400">
              📱 የጠረጴዛ እና የክፍል QR ኮድ ማመንጫ
            </h1>
            <p className="text-slate-400 text-sm">
              በ /admin1 የተመዘገቡ እያንዳንዱ ጠረጴዛና ክፍል የየራሳቸው QR ኮድ እዚህ ይዘጋጃሉ
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => window.print()}
              disabled={filteredLocations.length === 0}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-bold rounded-xl text-xs cursor-pointer transition"
            >
              🖨️ ፕሪንት አድርግ ({filteredLocations.length})
            </button>
            <Link
              href="/admin1"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-xs font-bold"
            >
              + ክፍል / ጠረጴዛ ጨምር
            </Link>
            <Link
              href="/"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold"
            >
              🏠 ዋና ገጽ
            </Link>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 print:hidden">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                🌐 የድረ-ገጹ ዋና አድራሻ (Base URL)
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                🔍 በቁጥር ፈልግ (ለምሳሌ፡ 1 ወይም 101)
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="የጠረጴዛ ወይም የክፍል ቁጥር..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFilter("ALL")}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                filter === "ALL"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              ሁሉም ({allLocations.length})
            </button>
            <button
              onClick={() => setFilter("TABLE")}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                filter === "TABLE"
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              🪑 ጠረጴዛዎች ({tables.length})
            </button>
            <button
              onClick={() => setFilter("ROOM")}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                filter === "ROOM"
                  ? "bg-sky-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              🛏️ ክፍሎች ({rooms.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            ክፍሎችና ጠረጴዛዎች ከFirebase በመጫን ላይ ናቸው...
          </div>
        ) : allLocations.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-4">
            <p className="text-4xl">📱</p>
            <h2 className="text-lg font-bold text-white">
              እስካሁን የተመዘገበ ጠረጴዛ ወይም ክፍል የለም
            </h2>
            <Link
              href="/admin1"
              className="inline-block px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl"
            >
              ወደ /admin1 ሂድና መዝግብ ➜
            </Link>
          </div>
        ) : filteredLocations.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
            በፈለጉት ቁጥር የተመዘገበ ክፍል ወይም ጠረጴዛ አልተገኘም።
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 print:grid-cols-2 print:gap-4">
            {filteredLocations.map((item) => {
              const targetUrl = buildTargetUrl(item);
              const qrUrl = buildQRImageUrl(targetUrl);
              const isRoom = item.type === "ROOM";
              const label = isRoom ? `ክፍል ${item.number}` : `ጠረጴዛ ${item.number}`;
              const labelEn = isRoom ? `Room ${item.number}` : `Table ${item.number}`;
              const fileName = isRoom ? `Room-${item.number}-QR` : `Table-${item.number}-QR`;
              const waiterName = getAssignedWaiter(item);

              return (
                <div
                  key={`${item.type}-${item.id}`}
                  className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col items-center text-center space-y-3 break-inside-avoid print:bg-white print:border-2 print:border-slate-400 print:text-black"
                >
                  <div className="flex flex-col items-center space-y-1">
                    {branding.logo && (
                      <img
                        src={branding.logo}
                        alt={branding.hotelNameAm}
                        className="w-12 h-12 object-contain bg-white rounded-xl p-1 mb-1 print:border print:border-slate-200"
                      />
                    )}
                    <p className="text-xs font-black tracking-wider text-amber-400 uppercase print:text-black">
                      {branding.hotelNameAm} • {branding.hotelNameEn}
                    </p>
                    <h2 className="text-xl font-black text-white print:text-black">
                      {isRoom ? "🛏️ " : "🪑 "}
                      {label}
                    </h2>
                    <p className="text-[11px] text-slate-400 print:text-slate-700">
                      {isRoom
                        ? "ምግብ ለማዘዝ እና የክፍል አገልግሎት ለመጠየቅ ስካን ያድርጉ"
                        : "ዲጂታል ሜኑ ለማየት እና ለማዘዝ ካሜራዎን ያንሱ"}
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-2xl shadow-md print:shadow-none print:border print:border-slate-300">
                    <img
                      src={qrUrl}
                      alt={`${label} QR Code`}
                      width={200}
                      height={200}
                      className="w-44 h-44 object-contain"
                    />
                  </div>

                  {waiterName && (
                    <span className="text-[11px] bg-slate-800 text-amber-300 px-3 py-1 rounded-full print:hidden">
                      🧑‍🍳 የተመደበ አስተናጋጅ: {waiterName}
                    </span>
                  )}

                  <p className="text-[10px] text-slate-500 font-semibold print:text-black">
                    Scan to Order • {labelEn}
                  </p>

                  <div className="flex gap-2 w-full pt-2 print:hidden">
                    <button
                      onClick={() => handleDownloadQR(qrUrl, fileName)}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl cursor-pointer transition"
                    >
                      ⬇️ አውርድ (PNG)
                    </button>
                    <Link
                      href={`/menu?source=${item.type}&id=${encodeURIComponent(item.number)}`}
                      target="_blank"
                      className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs rounded-xl transition"
                    >
                      🔗 ሜኑ ሞክር
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}