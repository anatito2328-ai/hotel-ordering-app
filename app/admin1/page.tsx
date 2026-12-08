"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ref, push, set, remove, update, onValue } from "firebase/database";
import { db } from "../../lib/firebase";
import PinGuard from "../../components/PinGuard";

interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: string;
  description: string;
  image?: string;
  available: boolean;
}

interface LocationItem {
  id: string;
  number: string;
  type: "ROOM" | "TABLE";
}

interface WaiterItem {
  id: string;
  name: string;
  phone?: string;
  assigned: string[];
}

interface OrderItem {
  id: string;
  name: string;
  price: number;
  qty: number;
}

interface OrderRecord {
  id: string;
  order_type?: string;
  target_identifier: string;
  customer_name: string;
  phone?: string;
  special_instructions?: string;
  items?: OrderItem[];
  total_amount: number;
  order_status: string;
  payment_status?: "PAID" | "UNPAID";
  payment_method?: string;
  paid_at?: string;
  cancelled_at?: string;
  created_at: string;
}

const CATEGORIES = [
  "ቁርስ (Breakfast)",
  "ምሳ እና እራት (Main)",
  "መጠጦች (Drinks)",
  "ልዩ (Special)",
];

const PAYMENT_METHODS = [
  "ጥሬ ገንዘብ (Cash)",
  "ቴሌብር (Telebirr)",
  "CBE Birr",
  "ባንክ ዝውውር (Bank)",
  "የክፍል ሂሳብ (Room Charge)",
];

const compressImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxWidth = 500;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
};

function AdminDashboardContent() {
  const [activeTab, setActiveTab] = useState<
    "reports" | "menu" | "locations" | "waiters"
  >("reports");

  // Menu States
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategory, setItemCategory] = useState(CATEGORIES[1]);
  const [itemDesc, setItemDesc] = useState("");
  const [itemImage, setItemImage] = useState("");
  const [isUploadingImg, setIsUploadingImg] = useState(false);

  // Locations (Rooms & Tables) States
  const [rooms, setRooms] = useState<LocationItem[]>([]);
  const [tables, setTables] = useState<LocationItem[]>([]);
  const [locationType, setLocationType] = useState<"ROOM" | "TABLE">("ROOM");
  const [locationNumber, setLocationNumber] = useState("");

  // Waiters States
  const [waiters, setWaiters] = useState<WaiterItem[]>([]);
  const [waiterName, setWaiterName] = useState("");
  const [waiterPhone, setWaiterPhone] = useState("");

  // Orders & Reports States
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reportRange, setReportRange] = useState<"TODAY" | "WEEK" | "MONTH" | "ALL">("TODAY");
  const [paymentFilter, setPaymentFilter] = useState<
    "UNPAID" | "PAID" | "CANCELLED" | "ALL"
  >("UNPAID");
  const [selectedMethods, setSelectedMethods] = useState<Record<string, string>>({});
  const [nowTs, setNowTs] = useState<number>(0);

  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    setNowTs(Date.now());
  }, [reportRange]);

  useEffect(() => {
    if (!db) return;

    const unsubMenu = onValue(ref(db, "menuItems"), (snapshot) => {
      const data = snapshot.val() as Record<string, Omit<MenuItem, "id">> | null;
      if (data) {
        setMenuItems(Object.entries(data).map(([id, val]) => ({ id, ...val })));
      } else {
        setMenuItems([]);
      }
    });

    const unsubRooms = onValue(ref(db, "locations/rooms"), (snapshot) => {
      const data = snapshot.val() as Record<string, { number: string }> | null;
      if (data) {
        setRooms(
          Object.entries(data).map(([id, val]) => ({
            id,
            number: val.number,
            type: "ROOM",
          }))
        );
      } else {
        setRooms([]);
      }
    });

    const unsubTables = onValue(ref(db, "locations/tables"), (snapshot) => {
      const data = snapshot.val() as Record<string, { number: string }> | null;
      if (data) {
        setTables(
          Object.entries(data).map(([id, val]) => ({
            id,
            number: val.number,
            type: "TABLE",
          }))
        );
      } else {
        setTables([]);
      }
    });

    const unsubWaiters = onValue(ref(db, "waiters"), (snapshot) => {
      const data = snapshot.val() as Record<
        string,
        { name: string; phone?: string; assigned?: string[] }
      > | null;
      if (data) {
        setWaiters(
          Object.entries(data).map(([id, val]) => ({
            id,
            name: val.name,
            phone: val.phone || "",
            assigned: Array.isArray(val.assigned) ? val.assigned : [],
          }))
        );
      } else {
        setWaiters([]);
      }
    });

    const unsubOrders = onValue(ref(db, "orders"), (snapshot) => {
      const data = snapshot.val() as Record<string, Omit<OrderRecord, "id">> | null;
      if (data) {
        const list = Object.entries(data)
          .map(([id, val]) => ({
            id,
            ...val,
            items: Array.isArray(val.items) ? val.items : [],
            total_amount: Number(val.total_amount || 0),
          }))
          .sort(
            (a, b) =>
              new Date(b.created_at || 0).getTime() -
              new Date(a.created_at || 0).getTime()
          );
        setOrders(list);
      } else {
        setOrders([]);
      }
    });

    return () => {
      unsubMenu();
      unsubRooms();
      unsubTables();
      unsubWaiters();
      unsubOrders();
    };
  }, []);

  const showNotice = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(""), 3000);
  };

  // ==================== MENU HANDLERS (ADD & EDIT) ====================
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImg(true);
    try {
      const compressed = await compressImage(file);
      setItemImage(compressed);
    } catch {
      showNotice("ፎቶውን ማንበብ አልተቻለም፣ እባክዎ ሌላ ፎቶ ይሞክሩ።");
    } finally {
      setIsUploadingImg(false);
    }
  };

  const resetMenuForm = () => {
    setEditingMenuId(null);
    setItemName("");
    setItemPrice("");
    setItemCategory(CATEGORIES[1]);
    setItemDesc("");
    setItemImage("");
  };

  const startEditMenu = (item: MenuItem) => {
    setEditingMenuId(item.id);
    setItemName(item.name);
    setItemPrice(String(item.price));
    setItemCategory(CATEGORIES.includes(item.category) ? item.category : CATEGORIES[1]);
    setItemDesc(item.description || "");
    setItemImage(item.image || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !itemName.trim() || !itemPrice) return;

    const payload = {
      name: itemName.trim(),
      price: Number(itemPrice),
      category: itemCategory,
      description: itemDesc.trim(),
      image: itemImage.trim(),
    };

    if (editingMenuId) {
      await update(ref(db, `menuItems/${editingMenuId}`), payload);
      showNotice(`"${payload.name}" በተሳካ ሁኔታ ተስተካክሏል!`);
    } else {
      const newRef = push(ref(db, "menuItems"));
      await set(newRef, { ...payload, available: true });
      showNotice(`"${payload.name}" ወደ ሜኑ ተጨምሯል!`);
    }

    resetMenuForm();
  };

  const toggleAvailability = async (item: MenuItem) => {
    if (!db) return;
    await update(ref(db, `menuItems/${item.id}`), {
      available: !item.available,
    });
  };

  const deleteMenuItem = async (id: string) => {
    if (!db) return;
    if (editingMenuId === id) resetMenuForm();
    await remove(ref(db, `menuItems/${id}`));
    showNotice("ምግቡ ከሜኑ ተሰርዟል።");
  };

  // ==================== LOCATION HANDLERS ====================
  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !locationNumber.trim()) return;

    const path = locationType === "ROOM" ? "locations/rooms" : "locations/tables";
    const newRef = push(ref(db, path));
    await set(newRef, {
      number: locationNumber.trim(),
      createdAt: Date.now(),
    });

    setLocationNumber("");
    showNotice(
      locationType === "ROOM"
        ? `ክፍል ${locationNumber.trim()} ተመዝግቧል!`
        : `ጠረጴዛ ${locationNumber.trim()} ተመዝግቧል!`
    );
  };

  const deleteLocation = async (type: "ROOM" | "TABLE", id: string) => {
    if (!db) return;
    const path = type === "ROOM" ? `locations/rooms/${id}` : `locations/tables/${id}`;
    await remove(ref(db, path));
    showNotice("ተሰርዟል።");
  };

  // ==================== WAITER HANDLERS ====================
  const handleAddWaiter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || !waiterName.trim()) return;

    const newRef = push(ref(db, "waiters"));
    await set(newRef, {
      name: waiterName.trim(),
      phone: waiterPhone.trim(),
      assigned: [],
      createdAt: Date.now(),
    });

    setWaiterName("");
    setWaiterPhone("");
    showNotice(`አስተናጋጅ ${waiterName.trim()} ተመዝግቧል!`);
  };

  const deleteWaiter = async (id: string) => {
    if (!db) return;
    await remove(ref(db, `waiters/${id}`));
    showNotice("አስተናጋጁ ተሰርዟል።");
  };

  const toggleAssignLocation = async (waiter: WaiterItem, locLabel: string) => {
    if (!db) return;
    const updates: Record<string, string[]> = {};
    const isCurrentlyAssigned = waiter.assigned.includes(locLabel);

    if (!isCurrentlyAssigned) {
      waiters.forEach((other) => {
        if (other.id !== waiter.id && other.assigned.includes(locLabel)) {
          updates[`waiters/${other.id}/assigned`] = other.assigned.filter(
            (item) => item !== locLabel
          );
        }
      });
    }

    updates[`waiters/${waiter.id}/assigned`] = isCurrentlyAssigned
      ? waiter.assigned.filter((item) => item !== locLabel)
      : [...waiter.assigned, locLabel];

    await update(ref(db), updates);
  };

  const allLocationLabels = [
    ...tables.map((t) => `ጠረጴዛ ${t.number}`),
    ...rooms.map((r) => `ክፍል ${r.number}`),
  ];

  const getOwnerWaiterName = (locLabel: string) => {
    const owner = waiters.find((w) => w.assigned.includes(locLabel));
    return owner ? owner.name : null;
  };

  // ==================== PAYMENT, CANCEL & ANALYTICS HANDLERS ====================
  const markOrderPaid = async (order: OrderRecord) => {
    if (!db) return;
    const defaultMethod =
      order.order_type === "ROOM" ? PAYMENT_METHODS[4] : PAYMENT_METHODS[0];
    const method = selectedMethods[order.id] || defaultMethod;

    await update(ref(db, `orders/${order.id}`), {
      payment_status: "PAID",
      payment_method: method,
      paid_at: new Date().toISOString(),
    });
    showNotice(`${order.target_identifier} (${order.total_amount} ብር) በ ${method} ተከፍሏል!`);
  };

  const markOrderUnpaid = async (orderId: string) => {
    if (!db) return;
    await update(ref(db, `orders/${orderId}`), {
      payment_status: "UNPAID",
      payment_method: "",
      paid_at: "",
    });
    showNotice("የክፍያ ሁኔታ ወደ ያልተከፈለ ተመልሷል።");
  };

  const cancelOrder = async (order: OrderRecord) => {
    if (!db) return;
    const confirmed = window.confirm(
      `የ ${order.target_identifier} (${order.total_amount.toLocaleString()} ብር) ትዕዛዝ በእርግጥ ይሰረዝ?`
    );
    if (!confirmed) return;

    await update(ref(db, `orders/${order.id}`), {
      order_status: "CANCELLED",
      payment_status: "UNPAID",
      payment_method: "",
      paid_at: "",
      cancelled_at: new Date().toISOString(),
    });
    showNotice(`${order.target_identifier} ትዕዛዝ ተሰርዟል (Cancelled)።`);
  };

  const restoreOrder = async (order: OrderRecord) => {
    if (!db) return;
    await update(ref(db, `orders/${order.id}`), {
      order_status: "PENDING",
      payment_status: "UNPAID",
      cancelled_at: "",
    });
    showNotice(`${order.target_identifier} ትዕዛዝ ወደ ነበረበት ተመልሷል።`);
  };

  const deleteOrderPermanently = async (order: OrderRecord) => {
    if (!db) return;
    const confirmed = window.confirm(
      `ይህ የተሰረዘ ትዕዛዝ (${order.target_identifier}) ከዳታቤዝ ሙሉ በሙሉ ይጥፋ?`
    );
    if (!confirmed) return;

    await remove(ref(db, `orders/${order.id}`));
    showNotice("ትዕዛዙ ከዳታቤዝ ሙሉ በሙሉ ጠፍቷል።");
  };

  const rangedOrders = useMemo(() => {
    if (reportRange === "ALL") return orders;
    if (!nowTs) return [];

    const now = new Date(nowTs);
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
    const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return orders.filter((order) => {
      const t = new Date(order.created_at || 0).getTime();
      if (Number.isNaN(t)) return false;
      if (reportRange === "TODAY") return t >= startOfToday;
      if (reportRange === "WEEK") return t >= startOfWeek;
      if (reportRange === "MONTH") return t >= startOfMonth;
      return true;
    });
  }, [orders, reportRange, nowTs]);

  const analytics = useMemo(() => {
    let paidRevenue = 0;
    let unpaidAmount = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let cancelledCount = 0;
    let activeOrderCount = 0;

    const methodTotals: Record<string, number> = {};
    const itemStats: Record<string, { name: string; qty: number; revenue: number }> = {};
    const waiterStats: Record<string, { name: string; orders: number; revenue: number }> = {};

    rangedOrders.forEach((order) => {
      if (order.order_status === "CANCELLED") {
        cancelledCount += 1;
        return;
      }

      activeOrderCount += 1;
      const isPaid = order.payment_status === "PAID";
      const amount = Number(order.total_amount || 0);

      if (isPaid) {
        paidRevenue += amount;
        paidCount += 1;
        const method = order.payment_method || "ጥሬ ገንዘብ (Cash)";
        methodTotals[method] = (methodTotals[method] || 0) + amount;
      } else {
        unpaidAmount += amount;
        unpaidCount += 1;
      }

      (order.items || []).forEach((item) => {
        const key = item.name || item.id;
        if (!itemStats[key]) {
          itemStats[key] = { name: key, qty: 0, revenue: 0 };
        }
        itemStats[key].qty += Number(item.qty || 0);
        itemStats[key].revenue += Number(item.price || 0) * Number(item.qty || 0);
      });

      const assignedWaiter =
        waiters.find((w) => w.assigned.includes(order.target_identifier))?.name ||
        "ያልተመደበ (Unassigned)";
      if (!waiterStats[assignedWaiter]) {
        waiterStats[assignedWaiter] = { name: assignedWaiter, orders: 0, revenue: 0 };
      }
      waiterStats[assignedWaiter].orders += 1;
      if (isPaid) {
        waiterStats[assignedWaiter].revenue += amount;
      }
    });

    const topItems = Object.values(itemStats)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    const waiterList = Object.values(waiterStats).sort((a, b) => b.revenue - a.revenue);

    return {
      paidRevenue,
      unpaidAmount,
      paidCount,
      unpaidCount,
      cancelledCount,
      activeOrderCount,
      methodTotals,
      topItems,
      waiterList,
    };
  }, [rangedOrders, waiters]);

  const filteredCashierOrders = useMemo(() => {
    return rangedOrders.filter((o) => {
      const isCancelled = o.order_status === "CANCELLED";
      const isPaid = o.payment_status === "PAID" && !isCancelled;
      if (paymentFilter === "CANCELLED") return isCancelled;
      if (paymentFilter === "UNPAID") return !isPaid && !isCancelled;
      if (paymentFilter === "PAID") return isPaid;
      return true;
    });
  }, [rangedOrders, paymentFilter]);

  const totalAllUnpaidCount = orders.filter(
    (o) => o.payment_status !== "PAID" && o.order_status !== "CANCELLED"
  ).length;

  const exportCSV = () => {
    const headers = [
      "ቀን/ሰዓት",
      "ቦታ",
      "የእንግዳ ስም",
      "ስልክ",
      "አስተናጋጅ",
      "ምግቦች",
      "ጠቅላላ ብር",
      "የትዕዛዝ ሁኔታ",
      "የክፍያ ሁኔታ",
      "የክፍያ መንገድ",
    ];

    const rows = rangedOrders.map((o) => {
      const isCancelled = o.order_status === "CANCELLED";
      const waiterName = getOwnerWaiterName(o.target_identifier) || "ያልተመደበ";
      const itemsText = (o.items || [])
        .map((i) => `${i.qty}x ${i.name}`)
        .join(" | ");
      const dateStr = o.created_at
        ? new Date(o.created_at).toLocaleString("en-GB")
        : "";
      return [
        dateStr,
        o.target_identifier,
        o.customer_name,
        o.phone || "",
        waiterName,
        itemsText,
        isCancelled ? "0" : String(o.total_amount),
        o.order_status,
        isCancelled ? "CANCELLED" : o.payment_status === "PAID" ? "PAID" : "UNPAID",
        o.payment_method || "",
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `hotel-sales-report-${reportRange.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white p-4 md:p-8 pb-20">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-amber-400">⚙️ የሆቴል ባለቤት መቆጣጠሪያ</h1>
            <p className="text-slate-400 text-sm">
              የሽያጭ ሪፖርት፣ ሂሳብ፣ ሜኑ፣ ክፍሎች እና የአስተናጋጅ ድልድል
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin1/branding"
              className="px-4 py-2 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40 rounded-lg text-sm font-bold transition"
            >
              🏨 ስምና ሎጎ
            </Link>
            <Link
              href="/admin1/security"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-sm font-medium"
            >
              🔐 ፒን ቀይር
            </Link>
            <Link
              href="/qr"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm font-medium"
            >
              📱 QR ኮድ
            </Link>
            <Link
              href="/"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm font-medium"
            >
              🏠 ዋና ገጽ
            </Link>
          </div>
        </div>

        {/* Status Banner */}
        {statusMsg && (
          <div className="bg-emerald-900/60 border border-emerald-500 text-emerald-200 px-4 py-3 rounded-xl text-sm font-medium">
            ✅ {statusMsg}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
          <button
            onClick={() => setActiveTab("reports")}
            className={`py-3 px-3 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
              activeTab === "reports"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
            }`}
          >
            💰 ሂሳብ እና ሪፖርት{" "}
            {totalAllUnpaidCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-red-600 text-white rounded-full text-[10px]">
                {totalAllUnpaidCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("menu")}
            className={`py-3 px-3 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
              activeTab === "menu"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
            }`}
          >
            🍽️ ሜኑ ({menuItems.length})
          </button>
          <button
            onClick={() => setActiveTab("locations")}
            className={`py-3 px-3 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
              activeTab === "locations"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
            }`}
          >
            🛏️ ክፍል/ጠረጴዛ ({rooms.length + tables.length})
          </button>
          <button
            onClick={() => setActiveTab("waiters")}
            className={`py-3 px-3 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer ${
              activeTab === "waiters"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
            }`}
          >
            🧑‍🍳 አስተናጋጆች ({waiters.length})
          </button>
        </div>

        {/* ==================== TAB 0: CASHIER & SALES REPORTS ==================== */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "TODAY", label: "ዛሬ (Today)" },
                  { key: "WEEK", label: "ያለፉት 7 ቀናት" },
                  { key: "MONTH", label: "ይህ ወር" },
                  { key: "ALL", label: "ጠቅላላ (All)" },
                ].map((r) => (
                  <button
                    key={r.key}
                    onClick={() => setReportRange(r.key as typeof reportRange)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                      reportRange === r.key
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <button
                onClick={exportCSV}
                disabled={rangedOrders.length === 0}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-xs rounded-xl cursor-pointer transition"
              >
                📥 Excel / CSV አውርድ
              </button>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-2xl p-4">
                <p className="text-xs text-emerald-300">የተከፈለ ገቢ (Paid)</p>
                <p className="text-2xl font-black text-emerald-400 mt-1">
                  {analytics.paidRevenue.toLocaleString()} ብር
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {analytics.paidCount} የተከፈሉ ትዕዛዞች
                </p>
              </div>

              <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4">
                <p className="text-xs text-amber-300">ያልተከፈለ ሂሳብ (Unpaid)</p>
                <p className="text-2xl font-black text-amber-400 mt-1">
                  {analytics.unpaidAmount.toLocaleString()} ብር
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {analytics.unpaidCount} ክፍያ የሚጠብቁ
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-xs text-slate-400">ትክክለኛ ትዕዛዞች</p>
                <p className="text-2xl font-black text-white mt-1">
                  {analytics.activeOrderCount}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {analytics.cancelledCount > 0
                    ? `${analytics.cancelledCount} የተሰረዙ ትዕዛዞች`
                    : `${(analytics.paidRevenue + analytics.unpaidAmount).toLocaleString()} ብር ጠቅላላ`}
                </p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
                <p className="text-xs text-slate-400">በክፍያ መንገድ (Paid)</p>
                <div className="mt-1.5 space-y-1 text-[11px]">
                  {Object.keys(analytics.methodTotals).length === 0 ? (
                    <p className="text-slate-500">ገና ክፍያ የለም</p>
                  ) : (
                    Object.entries(analytics.methodTotals).map(([m, total]) => (
                      <div key={m} className="flex justify-between gap-2">
                        <span className="text-slate-300 truncate">{m.split(" ")[0]}</span>
                        <span className="font-bold text-emerald-400">
                          {total.toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Cashier Order Settlement List */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-white">
                  🧾 የትዕዛዞች ሂሳብ መዝጊያ (Cashier)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "UNPAID", label: `ያልተከፈሉ (${analytics.unpaidCount})` },
                    { key: "PAID", label: `የተከፈሉ (${analytics.paidCount})` },
                    { key: "CANCELLED", label: `የተሰረዙ (${analytics.cancelledCount})` },
                    { key: "ALL", label: `ሁሉም (${rangedOrders.length})` },
                  ].map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setPaymentFilter(f.key as typeof paymentFilter)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                        paymentFilter === f.key
                          ? f.key === "CANCELLED"
                            ? "bg-red-600 text-white"
                            : "bg-amber-500 text-slate-950"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredCashierOrders.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-6">
                  በዚህ ምርጫ ውስጥ ምንም ትዕዛዝ የለም።
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredCashierOrders.map((order) => {
                    const isCancelled = order.order_status === "CANCELLED";
                    const isPaid = order.payment_status === "PAID" && !isCancelled;
                    const waiterName = getOwnerWaiterName(order.target_identifier);
                    const defaultMethod =
                      order.order_type === "ROOM"
                        ? PAYMENT_METHODS[4]
                        : PAYMENT_METHODS[0];

                    return (
                      <div
                        key={order.id}
                        className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isCancelled
                            ? "bg-red-950/20 border-red-900/60 opacity-80"
                            : isPaid
                            ? "bg-slate-950/60 border-emerald-900/60"
                            : "bg-slate-950 border-amber-500/40"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-black ${
                                isCancelled ? "line-through text-slate-400" : "text-white"
                              }`}
                            >
                              {order.target_identifier}
                            </span>
                            <span className="text-xs text-slate-400">
                              👤 {order.customer_name}
                            </span>
                            {waiterName && (
                              <span className="text-[11px] bg-slate-800 text-amber-300 px-2 py-0.5 rounded-full">
                                🧑‍🍳 {waiterName}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isCancelled
                                  ? "bg-red-600/30 text-red-300"
                                  : isPaid
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {isCancelled
                                ? "❌ ተሰርዟል (Cancelled)"
                                : isPaid
                                ? `✅ ተከፍሏል (${order.payment_method || "Cash"})`
                                : "⏳ ያልተከፈለ"}
                            </span>
                          </div>

                          <p
                            className={`text-xs ${
                              isCancelled ? "line-through text-slate-500" : "text-slate-300"
                            }`}
                          >
                            {(order.items || [])
                              .map((i) => `${i.qty}x ${i.name}`)
                              .join(" • ")}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            🕒{" "}
                            {order.created_at
                              ? new Date(order.created_at).toLocaleString("am-ET")
                              : ""}{" "}
                            • ሁኔታ: {order.order_status}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span
                            className={`text-lg font-black mr-2 ${
                              isCancelled
                                ? "line-through text-slate-500"
                                : "text-amber-400"
                            }`}
                          >
                            {order.total_amount.toLocaleString()} ብር
                          </span>

                          {isCancelled ? (
                            <>
                              <button
                                onClick={() => restoreOrder(order)}
                                className="px-3 py-1.5 bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white text-xs font-bold rounded-lg cursor-pointer transition"
                              >
                                ↩️ መልስ (Restore)
                              </button>
                              <button
                                onClick={() => deleteOrderPermanently(order)}
                                className="px-3 py-1.5 bg-red-950 hover:bg-red-600 text-red-300 hover:text-white text-xs font-bold rounded-lg cursor-pointer transition"
                              >
                                🗑️ አጥፋ
                              </button>
                            </>
                          ) : !isPaid ? (
                            <>
                              <select
                                value={selectedMethods[order.id] || defaultMethod}
                                onChange={(e) =>
                                  setSelectedMethods((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                className="px-2.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-amber-400"
                              >
                                {PAYMENT_METHODS.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => markOrderPaid(order)}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg cursor-pointer transition"
                              >
                                ✅ ክፍያ መዝግብ
                              </button>
                              <button
                                onClick={() => cancelOrder(order)}
                                className="px-3 py-2 bg-red-950 hover:bg-red-600 text-red-300 hover:text-white font-bold text-xs rounded-lg cursor-pointer transition"
                              >
                                ❌ ሰርዝ
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => markOrderUnpaid(order.id)}
                              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg cursor-pointer"
                            >
                              ↩️ አንሳ (Undo)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Analytics Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-amber-400">🔥 በብዛት የተሸጡ ምግቦች</h3>
                {analytics.topItems.length === 0 ? (
                  <p className="text-slate-500 text-xs">ገና የተመዘገበ ሽያጭ የለም።</p>
                ) : (
                  <div className="space-y-2">
                    {analytics.topItems.map((item, idx) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between bg-slate-950 px-3.5 py-2.5 rounded-xl border border-slate-800 text-xs"
                      >
                        <span className="font-semibold text-slate-200">
                          {idx + 1}. {item.name}{" "}
                          <span className="text-slate-400">({item.qty}x)</span>
                        </span>
                        <span className="font-bold text-amber-400">
                          {item.revenue.toLocaleString()} ብር
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-emerald-400">🧑‍🍳 የአስተናጋጆች ሽያጭ አፈጻጸም</h3>
                {analytics.waiterList.length === 0 ? (
                  <p className="text-slate-500 text-xs">ገና የተመዘገበ ሽያጭ የለም።</p>
                ) : (
                  <div className="space-y-2">
                    {analytics.waiterList.map((w) => (
                      <div
                        key={w.name}
                        className="flex items-center justify-between bg-slate-950 px-3.5 py-2.5 rounded-xl border border-slate-800 text-xs"
                      >
                        <span className="font-semibold text-slate-200">
                          {w.name}{" "}
                          <span className="text-slate-400">({w.orders} ትዕዛዝ)</span>
                        </span>
                        <span className="font-bold text-emerald-400">
                          {w.revenue.toLocaleString()} ብር (Paid)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 1: MENU MANAGEMENT (WITH EDIT) ==================== */}
        {activeTab === "menu" && (
          <div className="space-y-6">
            <form
              onSubmit={handleSaveMenu}
              className={`bg-slate-900 border rounded-2xl p-6 space-y-4 ${
                editingMenuId ? "border-amber-500" : "border-slate-800"
              }`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">
                  {editingMenuId
                    ? "✏️ ምግብ አስተካክል (Edit Menu Item)"
                    : "+ አዲስ ምግብ ወይም መጠጥ ጨምር"}
                </h2>
                {editingMenuId && (
                  <button
                    type="button"
                    onClick={resetMenuForm}
                    className="text-xs px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg cursor-pointer"
                  >
                    ✕ ማስተካከሉን ሰርዝ
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="የምግቡ ስም (ለምሳሌ፡ ጥብስ)"
                  className="px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                />
                <input
                  type="number"
                  required
                  min="1"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="ዋጋ በብር (ለምሳሌ፡ 450)"
                  className="px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                />
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  className="px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                placeholder="አጭር መግለጫ (አማራጭ)"
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
              />

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <label className="block text-sm font-medium text-slate-300">
                  📸 የምግቡ ፎቶ (አማራጭ)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 text-sm font-medium rounded-lg cursor-pointer transition">
                    {isUploadingImg ? "በመጫን ላይ..." : "📁 ፎቶ ከፋይል ምረጥ"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  <span className="text-xs text-slate-500">ወይም</span>
                  <input
                    type="url"
                    value={itemImage.startsWith("data:") ? "" : itemImage}
                    onChange={(e) => setItemImage(e.target.value)}
                    placeholder="የፎቶ ሊንክ (https://...)"
                    className="flex-1 min-w-[200px] px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm focus:outline-none focus:border-amber-400"
                  />
                </div>

                {itemImage && (
                  <div className="flex items-center gap-3 pt-2">
                    <img
                      src={itemImage}
                      alt="Preview"
                      className="w-16 h-16 object-cover rounded-lg border border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => setItemImage("")}
                      className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      ✕ ፎቶውን አንሳ
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={isUploadingImg}
                  className={`px-6 py-2.5 disabled:opacity-50 font-bold rounded-xl transition cursor-pointer ${
                    editingMenuId
                      ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white"
                  }`}
                >
                  {editingMenuId ? "💾 ለውጡን አስቀምጥ (Save Changes)" : "ወደ ሜኑ መዝግብ"}
                </button>
                {editingMenuId && (
                  <button
                    type="button"
                    onClick={resetMenuForm}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 font-bold rounded-xl cursor-pointer"
                  >
                    ሰርዝ
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-3">
              <h3 className="font-bold text-slate-300">የተመዘገቡ ምግቦች ዝርዝር</h3>
              {menuItems.length === 0 ? (
                <p className="text-slate-500 bg-slate-900 border border-slate-800 rounded-xl p-6 text-center">
                  እስካሁን የተመዘገበ ምግብ የለም።
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {menuItems.map((item) => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
                        editingMenuId === item.id
                          ? "bg-amber-950/30 border-amber-500"
                          : item.available
                          ? "bg-slate-900 border-slate-800"
                          : "bg-slate-900/50 border-red-900/50 opacity-70"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-14 h-14 object-cover rounded-lg border border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 bg-slate-800 rounded-lg flex items-center justify-center text-xl shrink-0">
                            🍽️
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">
                            {item.name}{" "}
                            <span className="text-amber-400 ml-1">{item.price} ብር</span>
                          </p>
                          <p className="text-xs text-slate-400">{item.category}</p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button
                          onClick={() => toggleAvailability(item)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                            item.available
                              ? "bg-emerald-900/70 text-emerald-300 border border-emerald-700"
                              : "bg-red-900/70 text-red-300 border border-red-700"
                          }`}
                        >
                          {item.available ? "አለ (Available)" : "አልቋል (Out)"}
                        </button>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => startEditMenu(item)}
                            className="flex-1 px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 rounded-lg text-xs font-bold cursor-pointer transition"
                          >
                            ✏️ አስተካክል
                          </button>
                          <button
                            onClick={() => deleteMenuItem(item.id)}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white rounded-lg text-xs cursor-pointer transition"
                          >
                            ሰርዝ
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: ROOMS & TABLES ==================== */}
        {activeTab === "locations" && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddLocation}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">+ አዲስ ክፍል ወይም ጠረጴዛ መዝግብ</h2>
              <div className="flex flex-wrap gap-3">
                <select
                  value={locationType}
                  onChange={(e) => setLocationType(e.target.value as "ROOM" | "TABLE")}
                  className="px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                >
                  <option value="ROOM">🛏️ ክፍል (Room)</option>
                  <option value="TABLE">🪑 ጠረጴዛ (Table)</option>
                </select>
                <input
                  type="text"
                  required
                  value={locationNumber}
                  onChange={(e) => setLocationNumber(e.target.value)}
                  placeholder={
                    locationType === "ROOM"
                      ? "የክፍል ቁጥር (ለምሳሌ፡ 101)"
                      : "የጠረጴዛ ቁጥር (ለምሳሌ፡ 1)"
                  }
                  className="flex-1 min-w-[200px] px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl transition cursor-pointer"
                >
                  መዝግብ
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-amber-400">🛏️ የተመዘገቡ ክፍሎች ({rooms.length})</h3>
                {rooms.length === 0 ? (
                  <p className="text-slate-500 text-sm">ገና የተመዘገበ ክፍል የለም።</p>
                ) : (
                  <div className="space-y-2">
                    {rooms.map((room) => (
                      <div
                        key={room.id}
                        className="flex items-center justify-between bg-slate-950 px-4 py-2.5 rounded-xl border border-slate-800"
                      >
                        <span className="font-semibold">ክፍል {room.number}</span>
                        <div className="flex gap-2">
                          <Link
                            href={`/menu?source=ROOM&id=${room.number}`}
                            className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-amber-300"
                          >
                            ሜኑ እይ
                          </Link>
                          <button
                            onClick={() => deleteLocation("ROOM", room.id)}
                            className="text-xs px-2.5 py-1 bg-red-950 hover:bg-red-600 text-red-300 hover:text-white rounded-lg cursor-pointer"
                          >
                            ሰርዝ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="font-bold text-emerald-400">🪑 የተመዘገቡ ጠረጴዛዎች ({tables.length})</h3>
                {tables.length === 0 ? (
                  <p className="text-slate-500 text-sm">ገና የተመዘገበ ጠረጴዛ የለም።</p>
                ) : (
                  <div className="space-y-2">
                    {tables.map((table) => (
                      <div
                        key={table.id}
                        className="flex items-center justify-between bg-slate-950 px-4 py-2.5 rounded-xl border border-slate-800"
                      >
                        <span className="font-semibold">ጠረጴዛ {table.number}</span>
                        <div className="flex gap-2">
                          <Link
                            href={`/menu?source=TABLE&id=${table.number}`}
                            className="text-xs px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg text-emerald-300"
                          >
                            ሜኑ እይ
                          </Link>
                          <button
                            onClick={() => deleteLocation("TABLE", table.id)}
                            className="text-xs px-2.5 py-1 bg-red-950 hover:bg-red-600 text-red-300 hover:text-white rounded-lg cursor-pointer"
                          >
                            ሰርዝ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: WAITER ASSIGNMENT ==================== */}
        {activeTab === "waiters" && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddWaiter}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">+ አዲስ አስተናጋጅ መዝግብ</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={waiterName}
                  onChange={(e) => setWaiterName(e.target.value)}
                  placeholder="የአስተናጋጁ ስም (ለምሳሌ፡ አበበ)"
                  className="px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                />
                <input
                  type="tel"
                  value={waiterPhone}
                  onChange={(e) => setWaiterPhone(e.target.value)}
                  placeholder="ስልክ ቁጥር (አማራጭ)"
                  className="px-4 py-2.5 bg-slate-950 border border-slate-700 rounded-xl focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl transition cursor-pointer"
                >
                  አስተናጋጅ መዝግብ
                </button>
              </div>
            </form>

            {allLocationLabels.length === 0 && (
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200">
                💡 ለአስተናጋጆች ጠረጴዛ ወይም ክፍል ለመመደብ መጀመሪያ{" "}
                <strong>&quot;🛏️ ክፍል/ጠረጴዛ&quot;</strong> የሚለው ክፍል ገብተው ጠረጴዛዎችን እና ክፍሎችን ይመዝግቡ።
              </div>
            )}

            <div className="space-y-4">
              {waiters.length === 0 ? (
                <p className="text-slate-500 bg-slate-900 border border-slate-800 rounded-xl p-6 text-center">
                  እስካሁን የተመዘገበ አስተናጋጅ የለም።
                </p>
              ) : (
                waiters.map((waiter) => (
                  <div
                    key={waiter.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div>
                        <h3 className="text-base font-bold text-amber-400">
                          🧑‍🍳 {waiter.name}
                        </h3>
                        {waiter.phone && (
                          <p className="text-xs text-slate-400">📞 {waiter.phone}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs bg-slate-800 text-slate-300 px-3 py-1 rounded-full">
                          {waiter.assigned.length} የተመደበ ቦታ
                        </span>
                        <button
                          onClick={() => deleteWaiter(waiter.id)}
                          className="text-xs px-3 py-1.5 bg-red-950 hover:bg-red-600 text-red-300 hover:text-white rounded-lg cursor-pointer transition"
                        >
                          ሰርዝ
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs text-slate-400">
                        ለ <strong>{waiter.name}</strong> የሚመደቡ ጠረጴዛዎችንና ክፍሎችን ይንኩ (አረንጓዴ = ለእሱ የተመደበ)፦
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {allLocationLabels.map((locLabel) => {
                          const isMine = waiter.assigned.includes(locLabel);
                          const ownerName = getOwnerWaiterName(locLabel);
                          const isTakenByOther = ownerName && !isMine;

                          return (
                            <button
                              key={locLabel}
                              type="button"
                              onClick={() => toggleAssignLocation(waiter, locLabel)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                                isMine
                                  ? "bg-emerald-500 text-slate-950 border-emerald-400"
                                  : isTakenByOther
                                  ? "bg-slate-950 text-slate-400 border-slate-800 hover:border-amber-500"
                                  : "bg-slate-800 text-slate-200 border-slate-700 hover:border-emerald-400"
                              }`}
                            >
                              {isMine ? "✓ " : ""}
                              {locLabel}
                              {isTakenByOther ? ` (${ownerName})` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function AdminDashboard() {
  return (
    <PinGuard
      role="admin"
      title="🔐 የባለቤት መግቢያ"
      subtitle="Admin Dashboard PIN ያስገቡ (ነባሪ፡ 1234)"
      defaultPin="1234"
    >
      <AdminDashboardContent />
    </PinGuard>
  );
}