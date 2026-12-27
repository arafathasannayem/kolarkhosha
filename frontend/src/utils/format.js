const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function formatPrice(value) {
  const number = Number(value);
  return currency.format(Number.isFinite(number) ? number : 0);
}

const CATEGORY_MAP = {
  cpu: { short: "CPU", gradient: "linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #a855f7 100%)" },
  gpu: { short: "GPU", gradient: "linear-gradient(135deg, #831843 0%, #db2777 55%, #fb7185 100%)" },
  motherboard: {
    short: "MB",
    gradient: "linear-gradient(135deg, #064e3b 0%, #059669 55%, #34d399 100%)",
  },
  ram: { short: "RAM", gradient: "linear-gradient(135deg, #1e3a8a 0%, #2563eb 55%, #60a5fa 100%)" },
  storage: {
    short: "SSD",
    gradient: "linear-gradient(135deg, #713f12 0%, #d97706 55%, #fbbf24 100%)",
  },
  "power supply": {
    short: "PSU",
    gradient: "linear-gradient(135deg, #7f1d1d 0%, #dc2626 55%, #f87171 100%)",
  },
  case: { short: "CASE", gradient: "linear-gradient(135deg, #1f2937 0%, #475569 55%, #94a3b8 100%)" },
  cooling: {
    short: "COOL",
    gradient: "linear-gradient(135deg, #164e63 0%, #0891b2 55%, #22d3ee 100%)",
  },
  peripherals: {
    short: "PER",
    gradient: "linear-gradient(135deg, #581c87 0%, #9333ea 55%, #e879f9 100%)",
  },
  monitor: {
    short: "MON",
    gradient: "linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #818cf8 100%)",
  },
};

const FALLBACK_GRADIENTS = [
  "linear-gradient(135deg, #4c1d95, #a855f7)",
  "linear-gradient(135deg, #1e3a8a, #38bdf8)",
  "linear-gradient(135deg, #831843, #fb7185)",
  "linear-gradient(135deg, #064e3b, #34d399)",
];

export function getCategoryMeta(category) {
  const key = (category || "").trim().toLowerCase();
  const known = CATEGORY_MAP[key];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  const short = key ? key.slice(0, 3).toUpperCase() : "PC";
  return { short, gradient: FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length] };
}

export function initials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function roleHome(role) {
  if (role === "seller") return "/seller";
  if (role === "admin") return "/admin";
  return "/";
}

export function formatDate(value, withTime = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const options = { year: "numeric", month: "short", day: "numeric" };
  if (withTime) {
    options.hour = "numeric";
    options.minute = "2-digit";
  }
  return date.toLocaleDateString("en-US", options);
}
