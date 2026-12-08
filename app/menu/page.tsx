"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ref, push, set, onValue } from "firebase/database";
import { db } from "../../lib/firebase";

type Lang = "am" | "en";

interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: string;
  description?: string;
  image?: string;
  available?: boolean;
}

interface ActiveOrder {
  id: string;
  target_identifier: string;
  total_amount: number;
  order_status: "PENDING" | "PREPARING" | "READY" | "DELIVERED"| "CANCELLED";
  payment_status?: "PAID" | "UNPAID";
  items?: { name: string; qty: number; price: number }[];
}

interface BrandingSettings {
  hotelNameAm: string;
  hotelNameEn: string;
  logo: string;
  wifiName: string;
  wifiPassword: string;
}

const ROOM_SERVICES = [
  {
    id: "bedsheet",
    value: "የአንሶላ ቅያሪ",
    am: "የአንሶላ ቅያሪ",
    en: "Fresh Bedsheets",
    descAm: "ንጹህ አንሶላ እና የትራስ ልብስ",
    descEn: "Clean sheets & pillowcases",
    icon: "🛏️",
  },
  {
    id: "towel",
    value: "ንጹህ ፎጣ",
    am: "ንጹህ ፎጣ",
    en: "Fresh Towels",
    descAm: "የመታጠቢያ እና የፊት ፎጣ",
    descEn: "Bath & hand towels",
    icon: "🧻",
  },
  {
    id: "soap",
    value: "ሳሙና እና ሻምፑ",
    am: "ሳሙና እና ሻምፑ",
    en: "Soap & Toiletries",
    descAm: "ሳሙና፣ ሻምፑ እና የጥርስ ብሩሽ",
    descEn: "Soap, shampoo & dental kit",
    icon: "🧼",
  },
  {
    id: "cleaning",
    value: "የክፍል ጽዳት",
    am: "የክፍል ጽዳት",
    en: "Room Cleaning",
    descAm: "የጽዳት ሰራተኛ ወደ ክፍል እንዲመጣ",
    descEn: "Request housekeeping service",
    icon: "🧹",
  },
  {
    id: "water",
    value: "የመጠጥ ውሃ",
    am: "የመጠጥ ውሃ",
    en: "Bottled Water",
    descAm: "ተጨማሪ የታሸገ ውሃ",
    descEn: "Extra drinking water",
    icon: "💧",
  },
  {
    id: "blanket",
    value: "ተጨማሪ ብርድ ልብስ / ትራስ",
    am: "ተጨማሪ ብርድ ልብስ / ትራስ",
    en: "Extra Blanket / Pillow",
    descAm: "ተጨማሪ አልጋ ልብስ",
    descEn: "Additional bedding",
    icon: "🛋️",
  },
  {
    id: "maintenance",
    value: "የጥገና እርዳታ",
    am: "የጥገና እርዳታ",
    en: "Maintenance Help",
    descAm: "መብራት፣ ቧንቧ፣ Wi-Fi ወይም TV",
    descEn: "Lights, plumbing, Wi-Fi or TV",
    icon: "🔧",
  },
];

const TEXT = {
  am: {
    roomServiceSub: "የክፍል አገልግሎት",
    tableServiceSub: "የጠረጴዛ አገልግሎት",
    roomWord: "ክፍል",
    tableWord: "ጠረጴዛ",
    guest: "እንግዳ",
    tabFood: "🍽️ ምግብ እና መጠጥ",
    tabRoom: "🛏️ የክፍል አገልግሎት / ጽዳት",
    callWaiter: "🔔 አስተናጋጅ ጥራ",
    requestBill: "🧾 ሂሳብ አምጣ",
    callWaiterSent: "ጥሪዎ ለአስተናጋጅ ተልኳል! በቅርቡ ይመጣሉ 🔔",
    billSent: "የሂሳብ ጥያቄዎ ለአስተናጋጅ ተልኳል! 🧾",
    liveTrackerTitle: "📍 የትዕዛዝዎ ቀጥታ ሁኔታ",
    paidTag: "✅ ተከፍሏል",
    close: "✕ ዝጋ",
    stepPending: "ደርሷል",
    stepPreparing: "እየተሰራ",
    stepReady: "ዝግጁ ነው",
    stepDelivered: "ቀርቧል",
    msgPending: "⏳ ትዕዛዝዎ ኩሽና ደርሷል፤ በቅርቡ መዘጋጀት ይጀምራል።",
    msgPreparing: "🔥 ሼፎቻችን ምግብዎን በማዘጋጀት ላይ ናቸው!",
    msgReady: "🔔 ምግብዎ ዝግጁ ሆኗል! አስተናጋጅ በቅርቡ ይዞልዎት ይመጣል።",
    msgDelivered: "✅ ምግብዎ ደርሷል! መልካም ምግብ ይሁንልዎት!",
    askBillBtn: "🧾 ሂሳብ ለመክፈል አስተናጋጅ ጥራ",
    searchPlaceholder: "🔍 ምግብ ወይም መጠጥ ፈልግ (ለምሳሌ፡ ጥብስ፣ ቡና)...",
    noSearchResult: "በዚህ ስም የተገኘ ምግብ የለም",
    clearSearch: "ፍለጋውን አጥፋ",
    allCategory: "ሁሉም",
    loadingMenu: "ሜኑ በመጫን ላይ ነው...",
    emptyMenuTitle: "በአሁኑ ሰዓት የተመዘገበ ምግብ የለም",
    emptyMenuSub: "ባለቤቱ በ /admin1 በኩል ምግቦችን ሲጨምር እዚህ በቀጥታ ይታያሉ።",
    birr: "ብር",
    outOfStock: "አልቋል",
    addBtn: "+ እዘዝ",
    selectedItems: "ምግቦች ተመርጠዋል",
    confirmOrderBtn: "ትዕዛዝ አረጋግጥ ➜",
    roomReqSuccessTitle: "ጥያቄዎ ለክፍል አገልግሎት (Housekeeping) ተልኳል! ✅",
    roomReqSuccessSub: "ሰራተኛችን በቅርቡ ወደ ክፍልዎ ይደርሳል።",
    anotherReqBtn: "ሌላ ጥያቄ ላክ",
    selectServiceTitle: "የሚፈልጉትን የክፍል አገልግሎት ይምረጡ",
    selectServiceSub: "ከአንድ በላይ መምረጥ ይችላሉ (ለምሳሌ፡ ፎጣ እና ሳሙና)",
    extraNoteLabel: "ተጨማሪ ማስታወሻ (አማራጭ)",
    extraNotePlaceholder: "ለምሳሌ፡ 2 ፎጣ እና 1 ሳሙና ይላኩልኝ...",
    sendingReq: "ጥያቄውን በመላክ ላይ...",
    sendReqBtn: "ጥያቄ ላክ",
    selectedWord: "የተመረጠ",
    modalTitle: "መረጃዎን ያስገቡ",
    locationLabel: "የትዕዛዝ ቦታ",
    nameLabel: "ሙሉ ስም *",
    namePlaceholder: "ምሳሌ፡ ዮሐንስ አበበ",
    phoneLabel: "ስልክ ቁጥር *",
    noteLabel: "ልዩ ማስታወሻ (አማራጭ)",
    notePlaceholder: "ለምሳሌ፡ ቃሪያ እንዳይበዛበት",
    cancel: "ሰርዝ",
    sending: "እየላከ...",
    submit: "አረጋግጥ",
    wifiBtn: "📶 Wi-Fi",
    wifiCopied: "የWi-Fi ፓስወርድ ኮፒ ተደርጓል!",
    copyPassword: "📋 ፓስወርድ ኮፒ አድርግ",
  },
  en: {
    roomServiceSub: "Room Service",
    tableServiceSub: "Table Service",
    roomWord: "Room",
    tableWord: "Table",
    guest: "Guest",
    tabFood: "🍽️ Food & Drinks",
    tabRoom: "🛏️ Housekeeping & Room",
    callWaiter: "🔔 Call Waiter",
    requestBill: "🧾 Request Bill",
    callWaiterSent: "Waiter has been notified! Coming right over 🔔",
    billSent: "Your bill request has been sent to your waiter! 🧾",
    liveTrackerTitle: "📍 Live Order Status",
    paidTag: "✅ Paid",
    close: "✕ Close",
    stepPending: "Received",
    stepPreparing: "Cooking",
    stepReady: "Ready",
    stepDelivered: "Served",
    msgPending: "⏳ Your order reached the kitchen and will start shortly.",
    msgPreparing: "🔥 Our chefs are freshly preparing your meal!",
    msgReady: "🔔 Your food is ready! Your waiter is bringing it now.",
    msgDelivered: "✅ Order delivered! Enjoy your meal!",
    askBillBtn: "🧾 Call Waiter for the Bill",
    searchPlaceholder: "🔍 Search food or drinks (e.g. Tibs, Coffee)...",
    noSearchResult: "No matching items found",
    clearSearch: "Clear search",
    allCategory: "All",
    loadingMenu: "Loading menu...",
    emptyMenuTitle: "No menu items available yet",
    emptyMenuSub: "Menu items added from /admin1 will appear here live.",
    birr: "ETB",
    outOfStock: "Sold Out",
    addBtn: "+ Add",
    selectedItems: "items selected",
    confirmOrderBtn: "Review & Order ➜",
    roomReqSuccessTitle: "Housekeeping request sent! ✅",
    roomReqSuccessSub: "Our staff will arrive at your room shortly.",
    anotherReqBtn: "Send Another Request",
    selectServiceTitle: "Select Room Services Needed",
    selectServiceSub: "You can select multiple items (e.g., towels & soap)",
    extraNoteLabel: "Additional Note (Optional)",
    extraNotePlaceholder: "e.g., Please bring 2 extra towels...",
    sendingReq: "Sending request...",
    sendReqBtn: "Send Request",
    selectedWord: "selected",
    modalTitle: "Confirm Your Details",
    locationLabel: "Location",
    nameLabel: "Full Name *",
    namePlaceholder: "e.g., John Doe",
    phoneLabel: "Phone Number *",
    noteLabel: "Special Instructions (Optional)",
    notePlaceholder: "e.g., Less spicy, no onions",
    cancel: "Cancel",
    sending: "Sending...",
    submit: "Place Order",
    wifiBtn: "📶 Wi-Fi",
    wifiCopied: "Wi-Fi password copied!",
    copyPassword: "📋 Copy Password",
  },
};

function MenuContent() {
  const searchParams = useSearchParams();
  const [lang, setLang] = useState<Lang>("am");
  const [source, setSource] = useState("ROOM");
  const [sourceId, setSourceId] = useState("");
  const [activeTab, setActiveTab] = useState<"FOOD" | "ROOM_SERVICE">("FOOD");

  // Branding & Wi-Fi
  const [branding, setBranding] = useState<BrandingSettings>({
    hotelNameAm: "ግራንድ ሆቴል",
    hotelNameEn: "Grand Hotel",
    logo: "",
    wifiName: "",
    wifiPassword: "",
  });
  const [showWifi, setShowWifi] = useState(false);
  const [wifiCopied, setWifiCopied] = useState(false);

  // Food Menu States
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<{ [key: string]: number }>({});
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [isOrdering, setIsOrdering] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Live Order Tracker States
  const [activeOrderId, setActiveOrderId] = useState<string>("");
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);

  // Quick Waiter Call States
  const [callFeedback, setCallFeedback] = useState("");
  const [isCallingWaiter, setIsCallingWaiter] = useState(false);

  // Housekeeping / Room Service States
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [serviceNote, setServiceNote] = useState("");
  const [isSendingService, setIsSendingService] = useState(false);
  const [serviceSuccess, setServiceSuccess] = useState(false);

  const t = TEXT[lang];

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("hotel_guest_lang");
      if (savedLang === "en" || savedLang === "am") setLang(savedLang);
    } catch {
      // ignore
    }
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

  useEffect(() => {
    const s = searchParams.get("source");
    const id = searchParams.get("id");
    const normalizedSource = s ? s.toUpperCase() : "ROOM";
    const normalizedId = id || "";
    setSource(normalizedSource);
    setSourceId(normalizedId);

    try {
      const savedOrderId = localStorage.getItem(
        `hotel_active_order_${normalizedSource}_${normalizedId}`
      );
      if (savedOrderId) setActiveOrderId(savedOrderId);
    } catch {
      // ignore
    }
  }, [searchParams]);

  // Branding + Menu from Firebase
  useEffect(() => {
    if (!db) {
      setLoadingMenu(false);
      return;
    }

    const unsubBrand = onValue(ref(db, "settings/branding"), (snapshot) => {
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

    const unsubMenu = onValue(
      ref(db, "menuItems"),
      (snapshot) => {
        const data = snapshot.val() as Record<string, Omit<MenuItem, "id">> | null;
        if (data) {
          setMenuItems(
            Object.entries(data).map(([id, val]) => ({ id, ...val }))
          );
        } else {
          setMenuItems([]);
        }
        setLoadingMenu(false);
      },
      (error) => {
        console.error("Menu load error:", error);
        setLoadingMenu(false);
      }
    );

    return () => {
      unsubBrand();
      unsubMenu();
    };
  }, []);

  // Live Order Tracker subscription
  useEffect(() => {
    if (!db || !activeOrderId) {
      setActiveOrder(null);
      return;
    }

    const unsub = onValue(ref(db, `orders/${activeOrderId}`), (snapshot) => {
      const data = snapshot.val() as Omit<ActiveOrder, "id"> | null;
      if (data) {
        setActiveOrder({ id: activeOrderId, ...data });
      } else {
        setActiveOrder(null);
        setActiveOrderId("");
      }
    });

    return () => unsub();
  }, [activeOrderId]);

  const targetIdentifier =
    source === "ROOM"
      ? `ክፍል ${sourceId || "ያልተጠቀሰ"}`
      : `ጠረጴዛ ${sourceId || "ያልተጠቀሰ"}`;

  const displayLocation =
    source === "ROOM"
      ? `${t.roomWord} ${sourceId || ""}`.trim()
      : `${t.tableWord} ${sourceId || ""}`.trim();

  const hotelTitle = lang === "en" ? branding.hotelNameEn : branding.hotelNameAm;

  const categories = [
    "ALL",
    ...Array.from(new Set(menuItems.map((item) => item.category).filter(Boolean))),
  ];

  const filteredMenu = menuItems.filter((item) => {
    const matchesCategory =
      selectedCategory === "ALL" || item.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      (item.description || "").toLowerCase().includes(q) ||
      (item.category || "").toLowerCase().includes(q)
    );
  });

  const addToCart = (id: string) => {
    setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => {
      const updated = { ...prev };
      if (updated[id] > 1) updated[id] -= 1;
      else delete updated[id];
      return updated;
    });
  };

  const totalItems = Object.values(cart).reduce((a, b) => a + b, 0);
  const totalPrice = Object.keys(cart).reduce((sum, id) => {
    const item = menuItems.find((m) => m.id === id);
    return sum + (item ? Number(item.price) * cart[id] : 0);
  }, 0);

  const handleOrder = async () => {
    if (!customerName.trim() || !phone.trim()) {
      alert(
        lang === "en"
          ? "Please enter your name and phone number!"
          : "እባክዎ ስም እና ስልክ ቁጥር ያስገቡ!"
      );
      return;
    }
    if (!db) {
      alert(
        lang === "en"
          ? "Database connection unavailable. Please refresh."
          : "ከዳታቤዝ ጋር መገናኘት አልተቻለም፤ ገጹን አድሰው ይሞክሩ!"
      );
      return;
    }

    setIsOrdering(true);
    try {
      const ordersRef = ref(db, "orders");
      const newOrderRef = push(ordersRef);

      const orderedItems = Object.keys(cart).map((id) => {
        const item = menuItems.find((m) => m.id === id);
        return {
          id,
          name: item?.name || "Item",
          price: Number(item?.price || 0),
          qty: cart[id],
        };
      });

      await set(newOrderRef, {
        order_type: source,
        target_identifier: targetIdentifier,
        customer_name: customerName.trim(),
        phone: phone.trim(),
        special_instructions: note.trim(),
        items: orderedItems,
        total_amount: totalPrice,
        order_status: "PENDING",
        payment_status: "UNPAID",
        created_at: new Date().toISOString(),
      });

      if (newOrderRef.key) {
        setActiveOrderId(newOrderRef.key);
        try {
          localStorage.setItem(
            `hotel_active_order_${source}_${sourceId}`,
            newOrderRef.key
          );
        } catch {
          // ignore
        }
      }

      setCart({});
      setNote("");
      setShowModal(false);
    } catch (e) {
      alert(
        lang === "en"
          ? "Could not send order. Please try again."
          : "ትዕዛዙ አልተላከም፤ እባክዎ እንደገና ይሞክሩ!"
      );
      console.error(e);
    } finally {
      setIsOrdering(false);
    }
  };

  const clearOrderTracker = () => {
    setActiveOrderId("");
    setActiveOrder(null);
    try {
      localStorage.removeItem(`hotel_active_order_${source}_${sourceId}`);
    } catch {
      // ignore
    }
  };

  const handleQuickWaiterCall = async (callType: "CALL_WAITER" | "REQUEST_BILL") => {
    if (!db || isCallingWaiter) return;
    setIsCallingWaiter(true);

    const label =
      callType === "REQUEST_BILL"
        ? "🧾 ሂሳብ ይፈለጋል (Bill Request)"
        : "🔔 አስተናጋጅ ይፈለጋል (Call Waiter)";

    try {
      const newCallRef = push(ref(db, "waiterCalls"));
      await set(newCallRef, {
        target_identifier: targetIdentifier,
        source_type: source,
        call_type: callType,
        label,
        status: "PENDING",
        created_at: new Date().toISOString(),
      });

      setCallFeedback(
        callType === "REQUEST_BILL" ? t.billSent : t.callWaiterSent
      );
      setTimeout(() => setCallFeedback(""), 5000);
    } catch (e) {
      console.error(e);
      alert(
        lang === "en"
          ? "Could not send request. Please try again."
          : "ጥሪው አልተላከም፤ እባክዎ እንደገና ይሞክሩ!"
      );
    } finally {
      setTimeout(() => setIsCallingWaiter(false), 4000);
    }
  };

  const toggleService = (value: string) => {
    setSelectedServices((prev) =>
      prev.includes(value) ? prev.filter((s) => s !== value) : [...prev, value]
    );
  };

  const handleServiceRequest = async () => {
    if (selectedServices.length === 0 && !serviceNote.trim()) {
      alert(
        lang === "en"
          ? "Please select at least one service or write a note!"
          : "እባክዎ ቢያንስ አንድ አገልግሎት ይምረጡ ወይም ማስታወሻ ይጻፉ!"
      );
      return;
    }
    if (!db) return;

    setIsSendingService(true);
    try {
      const reqRef = push(ref(db, "housekeepingRequests"));
      await set(reqRef, {
        room_number: sourceId || "ያልተጠቀሰ",
        services:
          selectedServices.length > 0 ? selectedServices : ["ልዩ የክፍል ጥያቄ"],
        note: serviceNote.trim(),
        status: "PENDING",
        created_at: new Date().toISOString(),
      });

      setServiceSuccess(true);
      setSelectedServices([]);
      setServiceNote("");
    } catch (e) {
      alert(
        lang === "en"
          ? "Could not send request. Please try again."
          : "ጥያቄው አልተላከም፤ እባክዎ እንደገና ይሞክሩ!"
      );
      console.error(e);
    } finally {
      setIsSendingService(false);
    }
  };

  const copyWifiPassword = async () => {
    if (!branding.wifiPassword) return;
    try {
      await navigator.clipboard.writeText(branding.wifiPassword);
      setWifiCopied(true);
      setTimeout(() => setWifiCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const orderSteps: {
    key: ActiveOrder["order_status"];
    label: string;
    icon: string;
  }[] = [
    { key: "PENDING", label: t.stepPending, icon: "⏳" },
    { key: "PREPARING", label: t.stepPreparing, icon: "🔥" },
    { key: "READY", label: t.stepReady, icon: "🔔" },
    { key: "DELIVERED", label: t.stepDelivered, icon: "✅" },
  ];

  const currentStepIndex = activeOrder
    ? orderSteps.findIndex((s) => s.key === activeOrder.order_status)
    : -1;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-44">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-50">
        <div className="flex justify-between items-center gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {branding.logo && (
              <img
                src={branding.logo}
                alt={hotelTitle}
                className="w-10 h-10 object-contain bg-white rounded-xl p-1 shrink-0"
              />
            )}
            <div className="min-w-0">
              <h1 className="text-base md:text-lg font-black text-amber-500 truncate">
                {hotelTitle}
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                {source === "ROOM" ? t.roomServiceSub : t.tableServiceSub} (
                {displayLocation})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {branding.wifiName && (
              <button
                onClick={() => setShowWifi(!showWifi)}
                className="text-[11px] bg-sky-500/20 text-sky-300 px-2.5 py-1.5 rounded-full border border-sky-500/30 font-bold cursor-pointer"
              >
                {t.wifiBtn}
              </button>
            )}
            <button
              onClick={toggleLang}
              className="text-[11px] bg-slate-800 hover:bg-slate-700 text-white px-2.5 py-1.5 rounded-full border border-slate-700 font-bold cursor-pointer"
            >
              {lang === "am" ? "🌐 EN" : "🌐 አማ"}
            </button>
            <span className="text-[11px] bg-amber-500/20 text-amber-400 px-2.5 py-1.5 rounded-full border border-amber-500/30 font-bold">
              {sourceId ? `#${sourceId}` : t.guest}
            </span>
          </div>
        </div>

        {/* Wi-Fi Info Box */}
        {showWifi && branding.wifiName && (
          <div className="mt-3 bg-slate-950 border border-sky-500/40 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="text-sky-300 font-bold">📶 {branding.wifiName}</p>
              {branding.wifiPassword && (
                <p className="text-slate-300 mt-0.5">
                  🔑 <span className="font-mono font-bold">{branding.wifiPassword}</span>
                </p>
              )}
            </div>
            {branding.wifiPassword && (
              <button
                onClick={copyWifiPassword}
                className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg text-[11px] cursor-pointer"
              >
                {wifiCopied ? `✅ ${t.wifiCopied}` : t.copyPassword}
              </button>
            )}
          </div>
        )}

        {/* Room Tabs vs Table Quick Call Buttons */}
        {source === "ROOM" ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setActiveTab("FOOD")}
              className={`py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "FOOD"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {t.tabFood}
            </button>
            <button
              onClick={() => setActiveTab("ROOM_SERVICE")}
              className={`py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "ROOM_SERVICE"
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {t.tabRoom}
            </button>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => handleQuickWaiterCall("CALL_WAITER")}
              disabled={isCallingWaiter}
              className="py-2.5 rounded-xl text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 disabled:opacity-50 transition cursor-pointer"
            >
              {t.callWaiter}
            </button>
            <button
              onClick={() => handleQuickWaiterCall("REQUEST_BILL")}
              disabled={isCallingWaiter}
              className="py-2.5 rounded-xl text-xs font-bold bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 disabled:opacity-50 transition cursor-pointer"
            >
              {t.requestBill}
            </button>
          </div>
        )}
      </header>

      {/* Waiter Call Confirmation */}
      {callFeedback && (
        <div className="mx-4 mt-4 bg-sky-500/20 border border-sky-500/40 px-4 py-3 rounded-2xl text-center text-xs font-bold text-sky-200">
          {callFeedback}
        </div>
      )}

      {/* ==================== LIVE ORDER TRACKER ==================== */}
      {activeOrder && (
        <div className="m-4 bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3 shadow-lg shadow-amber-500/5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black text-amber-400">
                {t.liveTrackerTitle}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {displayLocation} •{" "}
                <span className="text-white font-bold">
                  {Number(activeOrder.total_amount || 0).toLocaleString()} {t.birr}
                </span>
                {activeOrder.payment_status === "PAID" && (
                  <span className="ml-2 text-emerald-400 font-bold">
                    ({t.paidTag})
                  </span>
                )}
              </p>
            </div>
            {(activeOrder.order_status === "DELIVERED" ||
              activeOrder.order_status === "CANCELLED") && (
              <button
                onClick={clearOrderTracker}
                className="text-[11px] px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg cursor-pointer"
              >
                {t.close}
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {orderSteps.map((step, idx) => {
              const isCompleted = currentStepIndex >= idx;
              const isCurrent = currentStepIndex === idx;
              return (
                <div
                  key={step.key}
                  className={`rounded-xl p-2 text-center border transition ${
                    isCurrent
                      ? "bg-amber-500/20 border-amber-400 text-amber-300"
                      : isCompleted
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                      : "bg-slate-950 border-slate-800 text-slate-500"
                  }`}
                >
                  <div className="text-base">{step.icon}</div>
                  <p className="text-[10px] font-bold mt-0.5">{step.label}</p>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-center text-slate-300 bg-slate-950 rounded-xl py-2 px-3">
            {activeOrder.order_status === "PENDING" && t.msgPending}
            {activeOrder.order_status === "PREPARING" && t.msgPreparing}
            {activeOrder.order_status === "READY" && t.msgReady}
            {activeOrder.order_status === "DELIVERED" && t.msgDelivered} 
            {activeOrder.order_status === "CANCELLED" &&
             (lang === "en"
               ? "❌ This order was cancelled."
               : "❌ ይህ ትዕዛዝ ተሰርዟል።")}
          </p>

          {activeOrder.order_status === "DELIVERED" &&
            activeOrder.payment_status !== "PAID" && (
              <button
                onClick={() => handleQuickWaiterCall("REQUEST_BILL")}
                disabled={isCallingWaiter}
                className="w-full py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl cursor-pointer transition"
              >
                {t.askBillBtn}
              </button>
            )}
        </div>
      )}

      {/* ==================== FOOD MENU ==================== */}
      {activeTab === "FOOD" && (
        <>
          {/* Search Bar & Category Chips */}
          {!loadingMenu && menuItems.length > 0 && (
            <div className="px-4 pt-3 space-y-2.5">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full px-4 py-2.5 pr-9 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                      selectedCategory === cat
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-900 text-slate-300 border border-slate-800 hover:bg-slate-800"
                    }`}
                  >
                    {cat === "ALL" ? t.allCategory : cat}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loadingMenu ? (
            <div className="p-10 text-center text-slate-400 text-sm">
              {t.loadingMenu}
            </div>
          ) : menuItems.length === 0 ? (
            <div className="m-4 p-8 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-2">
              <p className="text-2xl">🍽️</p>
              <p className="text-slate-300 font-bold text-sm">{t.emptyMenuTitle}</p>
              <p className="text-slate-500 text-xs">{t.emptyMenuSub}</p>
            </div>
          ) : filteredMenu.length === 0 ? (
            <div className="m-4 p-8 bg-slate-900 border border-slate-800 rounded-2xl text-center space-y-3">
              <p className="text-2xl">🔍</p>
              <p className="text-slate-300 font-bold text-sm">{t.noSearchResult}</p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("ALL");
                }}
                className="px-4 py-2 bg-amber-500 text-slate-950 font-bold text-xs rounded-xl cursor-pointer"
              >
                {t.clearSearch}
              </button>
            </div>
          ) : (
            <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
              {filteredMenu.map((item) => {
                const isAvailable = item.available !== false;
                return (
                  <div
                    key={item.id}
                    className={`bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between ${
                      !isAvailable ? "opacity-60" : ""
                    }`}
                  >
                    <div className="relative h-28 w-full bg-slate-800">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-3xl">
                          🍽️
                        </div>
                      )}
                      {!isAvailable && (
                        <span className="absolute top-2 right-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                          {t.outOfStock}
                        </span>
                      )}
                    </div>

                    <div className="p-3 flex flex-col flex-1 justify-between">
                      <div>
                        <h3 className="font-bold text-xs line-clamp-1">{item.name}</h3>
                        {item.description && (
                          <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">
                            {item.description}
                          </p>
                        )}
                        <p className="text-amber-500 font-black text-sm mt-1">
                          {item.price} {t.birr}
                        </p>
                      </div>

                      <div className="mt-3">
                        {!isAvailable ? (
                          <button
                            disabled
                            className="w-full py-1.5 bg-slate-800 text-slate-500 border border-slate-700 rounded-xl text-xs font-bold cursor-not-allowed"
                          >
                            {t.outOfStock}
                          </button>
                        ) : cart[item.id] ? (
                          <div className="flex items-center justify-between bg-slate-800 rounded-xl p-1">
                            <button
                              onClick={() => removeFromCart(item.id)}
                              className="w-7 h-7 bg-slate-700 rounded-lg text-sm font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <span className="text-xs font-bold text-amber-400">
                              {cart[item.id]}
                            </span>
                            <button
                              onClick={() => addToCart(item.id)}
                              className="w-7 h-7 bg-amber-500 text-slate-950 rounded-lg text-sm font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => addToCart(item.id)}
                            className="w-full py-1.5 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-amber-400 border border-amber-500/30 rounded-xl text-xs font-bold transition cursor-pointer"
                          >
                            {t.addBtn}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {totalItems > 0 && (
            <div className="fixed bottom-[72px] left-3 right-3 max-w-2xl mx-auto p-3.5 bg-slate-900/95 backdrop-blur border border-amber-500/40 rounded-2xl shadow-2xl shadow-black/70 flex justify-between items-center z-40">
              <div>
                <p className="text-[11px] text-slate-400">
                  {totalItems} {t.selectedItems}
                </p>
                <p className="text-base font-black text-amber-500">
                  {totalPrice.toLocaleString()} {t.birr}
                </p>
              </div>
              <button
                onClick={() => setShowModal(true)}
                className="bg-amber-500 text-slate-950 font-black text-xs px-5 py-3 rounded-xl shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                {t.confirmOrderBtn}
              </button>
            </div>
          )}
        </>
      )}

      {/* ==================== ROOM SERVICE / HOUSEKEEPING ==================== */}
      {activeTab === "ROOM_SERVICE" && source === "ROOM" && (
        <div className="p-4 max-w-xl mx-auto space-y-4">
          {serviceSuccess && (
            <div className="bg-emerald-500/20 border border-emerald-500/40 p-4 rounded-2xl text-center">
              <p className="text-emerald-400 font-black text-sm">
                {t.roomReqSuccessTitle}
              </p>
              <p className="text-xs text-slate-300 mt-1">{t.roomReqSuccessSub}</p>
              <button
                onClick={() => setServiceSuccess(false)}
                className="mt-3 text-xs bg-emerald-500 text-slate-950 px-3 py-1.5 rounded-lg font-bold cursor-pointer"
              >
                {t.anotherReqBtn}
              </button>
            </div>
          )}

          <div className="space-y-1">
            <h2 className="text-base font-bold text-emerald-400">
              {t.selectServiceTitle}
            </h2>
            <p className="text-xs text-slate-400">{t.selectServiceSub}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {ROOM_SERVICES.map((srv) => {
              const isSelected = selectedServices.includes(srv.value);
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => toggleService(srv.value)}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-emerald-500/20 border-emerald-500 text-white shadow-md shadow-emerald-500/10"
                      : "bg-slate-900 border-slate-800 text-slate-200 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{srv.icon}</span>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                        isSelected
                          ? "bg-emerald-500 text-slate-950"
                          : "border border-slate-600"
                      }`}
                    >
                      {isSelected ? "✓" : ""}
                    </span>
                  </div>
                  <p className="font-bold text-xs mt-2">
                    {lang === "en" ? srv.en : srv.am}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {lang === "en" ? srv.descEn : srv.descAm}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <label className="text-xs font-semibold text-slate-300">
              {t.extraNoteLabel}
            </label>
            <textarea
              rows={2}
              value={serviceNote}
              onChange={(e) => setServiceNote(e.target.value)}
              placeholder={t.extraNotePlaceholder}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-100 outline-none focus:border-emerald-500"
            />
          </div>

          <button
            onClick={handleServiceRequest}
            disabled={isSendingService}
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-sm rounded-xl transition cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            {isSendingService
              ? t.sendingReq
              : `${t.sendReqBtn} (${selectedServices.length} ${t.selectedWord})`}
          </button>
        </div>
      )}

      {/* Order Confirmation Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm">
            <h2 className="text-base font-black text-amber-500 mb-4">
              {t.modalTitle}
            </h2>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400">
                  {t.locationLabel}
                </label>
                <input
                  type="text"
                  disabled
                  value={displayLocation}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-400 mt-1"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400">{t.nameLabel}</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-100 mt-1 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400">{t.phoneLabel}</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-100 mt-1 outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400">{t.noteLabel}</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.notePlaceholder}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-100 mt-1 outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 bg-slate-800 text-slate-300 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleOrder}
                disabled={isOrdering}
                className="flex-1 bg-amber-500 text-slate-950 py-2.5 rounded-xl text-xs font-black cursor-pointer"
              >
                {isOrdering ? t.sending : t.submit}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MenuPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-slate-400 text-center">Loading...</div>
      }
    >
      <MenuContent />
    </Suspense>
  );
}