const STORAGE_KEY = "mali-demo-data-v1";

const ago = (hours) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

export function createSeedData() {
  const shops = [
    {
      id: "shop-kiambu",
      name: "Kijani Farm Supplies",
      county: "Kiambu",
      locality: "Ruiru",
      hours: "Mon–Sat, 8:00 am–6:00 pm",
      phone: "+254 700 000 101",
      directions: "Along Thika Road, next to the Ruiru market entrance.",
      verified: true,
    },
    {
      id: "shop-nakuru",
      name: "Nakuru Harvest Corner",
      county: "Nakuru",
      locality: "Njoro",
      hours: "Mon–Sat, 8:30 am–5:30 pm",
      phone: "+254 700 000 202",
      directions: "Opposite the Njoro bus stage, beside the green water tank.",
      verified: true,
    },
    {
      id: "shop-kirinyaga",
      name: "Mwea Growers Depot",
      county: "Kirinyaga",
      locality: "Wang’uru",
      hours: "Mon–Sat, 7:30 am–6:00 pm",
      phone: "+254 700 000 303",
      directions: "On the Wang’uru–Kimbimbi road, near the rice mill junction.",
      verified: false,
    },
    {
      id: "shop-limuru",
      name: "Hilltop Agro Centre",
      county: "Kiambu",
      locality: "Limuru",
      hours: "Mon–Fri, 8:00 am–5:00 pm; Sat, 9:00 am–3:00 pm",
      phone: "+254 700 000 404",
      directions: "Limuru town, opposite the old post office.",
      verified: true,
    },
  ];

  const products = [
    {
      id: "product-maize",
      name: "Hybrid maize seed",
      category: "Seeds",
      packSize: "2 kg pack",
      description: "Maize seed for a range of growing areas.",
    },
    {
      id: "product-dap",
      name: "DAP fertilizer",
      category: "Fertilizer",
      packSize: "50 kg bag",
      description: "Planting fertilizer, listed by local shops.",
    },
    {
      id: "product-can",
      name: "CAN fertilizer",
      category: "Fertilizer",
      packSize: "50 kg bag",
      description: "Top-dressing fertilizer, listed by local shops.",
    },
    {
      id: "product-mancozeb",
      name: "Mancozeb fungicide",
      category: "Crop protection",
      packSize: "500 g pack",
      description: "Crop-protection product; ask a shop for suitability.",
    },
    {
      id: "product-knapsack",
      name: "Knapsack sprayer",
      category: "Tools",
      packSize: "16 L unit",
      description: "Manual sprayer for farm use.",
    },
  ];

  const inventory = [
    {
      id: "listing-1",
      shopId: "shop-kiambu",
      productId: "product-maize",
      quantity: 18,
      price: 680,
      updatedAt: ago(1),
    },
    {
      id: "listing-2",
      shopId: "shop-kiambu",
      productId: "product-dap",
      quantity: 7,
      price: 5_650,
      updatedAt: ago(5),
    },
    {
      id: "listing-3",
      shopId: "shop-kiambu",
      productId: "product-can",
      quantity: 12,
      price: 4_200,
      updatedAt: ago(72),
    },
    {
      id: "listing-4",
      shopId: "shop-kiambu",
      productId: "product-mancozeb",
      quantity: 0,
      price: 430,
      updatedAt: ago(8),
    },
    {
      id: "listing-5",
      shopId: "shop-nakuru",
      productId: "product-maize",
      quantity: 9,
      price: 710,
      updatedAt: ago(3),
    },
    {
      id: "listing-6",
      shopId: "shop-nakuru",
      productId: "product-dap",
      quantity: 22,
      price: 5_500,
      updatedAt: ago(72),
    },
    {
      id: "listing-7",
      shopId: "shop-nakuru",
      productId: "product-mancozeb",
      quantity: 5,
      price: 450,
      updatedAt: ago(2),
    },
    {
      id: "listing-8",
      shopId: "shop-kirinyaga",
      productId: "product-can",
      quantity: 15,
      price: 4_100,
      updatedAt: ago(14),
    },
    {
      id: "listing-9",
      shopId: "shop-kirinyaga",
      productId: "product-maize",
      quantity: 4,
      price: 695,
      updatedAt: ago(96),
    },
    {
      id: "listing-10",
      shopId: "shop-limuru",
      productId: "product-dap",
      quantity: 11,
      price: 5_720,
      updatedAt: ago(10),
    },
    {
      id: "listing-11",
      shopId: "shop-limuru",
      productId: "product-knapsack",
      quantity: 3,
      price: 2_800,
      updatedAt: ago(4),
    },
  ];

  const reservations = [
    {
      id: "reservation-seed-1",
      code: "ML-2481",
      farmerName: "Wanjiku Kamau",
      farmerPhone: "+254 711 000 321",
      shopId: "shop-kiambu",
      inventoryId: "listing-1",
      productId: "product-maize",
      quantity: 2,
      status: "Confirmed",
      createdAt: ago(2),
      expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "reservation-seed-2",
      code: "ML-2482",
      farmerName: "Wanjiku Kamau",
      farmerPhone: "+254 711 000 321",
      shopId: "shop-nakuru",
      inventoryId: "listing-6",
      productId: "product-dap",
      quantity: 1,
      status: "Requested",
      createdAt: ago(0.5),
      expiresAt: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "reservation-seed-3",
      code: "ML-2483",
      farmerName: "Wanjiku Kamau",
      farmerPhone: "+254 711 000 321",
      shopId: "shop-kirinyaga",
      inventoryId: "listing-9",
      productId: "product-maize",
      quantity: 1,
      status: "Expired",
      createdAt: ago(96),
      expiresAt: ago(90),
    },
  ];

  return {
    shops,
    products,
    inventory,
    reservations,
    issues: [
      {
        id: "issue-seed-1",
        shopId: "shop-nakuru",
        inventoryId: "listing-6",
        reservationId: "reservation-seed-2",
        type: "Price mismatch",
        details: "The price shown may not match what the shop quoted.",
        status: "Open",
        createdAt: ago(0.25),
      },
    ],
  };
}

export function loadDemoData() {
  if (typeof window === "undefined") return createSeedData();
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return createSeedData();
    const parsed = JSON.parse(stored);
    if (
      !parsed?.shops ||
      !parsed?.products ||
      !parsed?.inventory ||
      !parsed?.reservations ||
      !parsed?.issues
    ) {
      return createSeedData();
    }
    return parsed;
  } catch {
    return createSeedData();
  }
}

export function saveDemoData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // The prototype continues to work for this session if storage is unavailable.
  }
}

export function resetDemoData() {
  const data = createSeedData();
  saveDemoData(data);
  return data;
}

export function formatRelativeTime(value) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60_000),
  );
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function isStale(value) {
  return Date.now() - new Date(value).getTime() > 48 * 60 * 60 * 1000;
}

export function formatKES(value) {
  return new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(
    value,
  );
}

export function formatExpiry(value) {
  const date = new Date(value);
  const today = new Date();
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1,
  );
  const label =
    date.toDateString() === today.toDateString()
      ? "today"
      : date.toDateString() === tomorrow.toDateString()
        ? "tomorrow"
        : date.toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  return `${label} at ${date.toLocaleTimeString("en-KE", { hour: "numeric", minute: "2-digit", hour12: true })}`;
}
