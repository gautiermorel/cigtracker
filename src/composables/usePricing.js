import { ref, computed, watch, onMounted } from "vue";
import { DateTime } from "luxon";

// ============================================================================
// localStorage Keys
// ============================================================================
const STORAGE_KEYS = {
  RULES: "priceRules",
  PURCHASES: "pricePurchases",
  SCHEMA_VERSION: "priceSchemaVersion",
  LEGACY_PRICE: "pricePerCig",
};

const CURRENT_SCHEMA_VERSION = 2;

// Default pack size used when migrating legacy data (pre-packs)
const DEFAULT_PACK_SIZE = 20;

// ============================================================================
// Helpers
// ============================================================================
const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const parseLocalDate = (dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const formatLocalDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const todayLocal = () => formatLocalDate(new Date());

const safeParse = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const compareDateStr = (a, b) => (a > b ? 1 : a < b ? -1 : 0);

// ============================================================================
// Reactive State
// ============================================================================
const priceRules = ref([]);
const pricePurchases = ref([]);
const schemaVersion = ref(CURRENT_SCHEMA_VERSION);
const isInitialized = ref(false);

// Hardcoded to FIFO only
const calculationMode = "fifo";

// ============================================================================
// Migration
// ============================================================================
const migrate = () => {
  const version = Number(localStorage.getItem(STORAGE_KEYS.SCHEMA_VERSION)) || 0;

  if (version === 0) {
    const legacyPrice = Number(localStorage.getItem(STORAGE_KEYS.LEGACY_PRICE)) || 0.5;
    const unitPriceCents = Math.round(legacyPrice * 100);

    if (unitPriceCents > 0) {
      const initialRule = {
        id: generateId(),
        unitPriceCents,
        effectiveFrom: "2020-01-01",
        note: "Prix initial (migré)",
      };
      localStorage.setItem(STORAGE_KEYS.RULES, JSON.stringify([initialRule]));
    }

    localStorage.setItem(STORAGE_KEYS.PURCHASES, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.CALCULATION_MODE, "additive");
    localStorage.setItem(STORAGE_KEYS.SCHEMA_VERSION, "1");
  }

  if (version === 1) {
    // v1 → v2: introduce pack-based pricing.
    // Legacy rules stored a per-cigarette unitPriceCents; derive a pack price
    // from the default pack size so the per-cigarette cost stays identical.
    const rules = safeParse(STORAGE_KEYS.RULES, []);
    const migratedRules = rules.map((r) => {
      const packSize = r.packSize || DEFAULT_PACK_SIZE;
      return {
        ...r,
        packSize,
        packPriceCents: r.packPriceCents ?? Math.round(r.unitPriceCents * packSize),
      };
    });
    localStorage.setItem(STORAGE_KEYS.RULES, JSON.stringify(migratedRules));

    // Legacy purchases stored a cigarette count (quantity) and a per-cigarette
    // price (unitPriceCents); derive pack count / pack price from them.
    const purchases = safeParse(STORAGE_KEYS.PURCHASES, []);
    const migratedPurchases = purchases.map((p) => {
      const packSize = p.packSize || DEFAULT_PACK_SIZE;
      const packPriceCents =
        p.packPriceCents ?? Math.round(p.unitPriceCents * packSize);
      const packCount = p.packCount ?? Math.max(1, Math.round(p.quantity / packSize));
      const quantity = packCount * packSize;
      const unitPriceCents = Math.round(packPriceCents / packSize);
      return {
        ...p,
        packSize,
        packCount,
        packPriceCents,
        quantity,
        unitPriceCents,
      };
    });
    localStorage.setItem(STORAGE_KEYS.PURCHASES, JSON.stringify(migratedPurchases));
    localStorage.setItem(STORAGE_KEYS.SCHEMA_VERSION, String(CURRENT_SCHEMA_VERSION));
  }
};

const initialize = () => {
  if (isInitialized.value) return;

  migrate();

  priceRules.value = safeParse(STORAGE_KEYS.RULES, []).sort((a, b) =>
    compareDateStr(a.effectiveFrom, b.effectiveFrom)
  );
  pricePurchases.value = safeParse(STORAGE_KEYS.PURCHASES, []).sort((a, b) =>
    compareDateStr(a.purchasedAt, b.purchasedAt)
  );
  schemaVersion.value = Number(localStorage.getItem(STORAGE_KEYS.SCHEMA_VERSION)) || CURRENT_SCHEMA_VERSION;

  isInitialized.value = true;
};

// ============================================================================
// Persistence
// ============================================================================
const saveRules = () => {
  localStorage.setItem(STORAGE_KEYS.RULES, JSON.stringify(priceRules.value));
};

const savePurchases = () => {
  localStorage.setItem(STORAGE_KEYS.PURCHASES, JSON.stringify(pricePurchases.value));
};



// ============================================================================
// Price Rules CRUD
// ============================================================================
// Compute the per-cigarette unit price (cents) from a pack price / pack size
const unitPriceFromPack = (packSize, packPriceCents) =>
  Math.max(1, Math.floor(packSize)) > 0
    ? Math.round(packPriceCents / Math.max(1, Math.floor(packSize)))
    : 0;

const addPriceRule = (packSize, packPriceCents, effectiveFrom, note = "") => {
  const size = Math.max(1, Math.floor(packSize));
  const priceCents = Math.round(packPriceCents);
  const rule = {
    id: generateId(),
    packSize: size,
    packPriceCents: priceCents,
    unitPriceCents: unitPriceFromPack(size, priceCents),
    effectiveFrom,
    note,
  };
  priceRules.value.push(rule);
  priceRules.value.sort((a, b) => compareDateStr(a.effectiveFrom, b.effectiveFrom));
  saveRules();
  return rule;
};

const updatePriceRule = (id, updates) => {
  const idx = priceRules.value.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  const existing = priceRules.value[idx];
  const size =
    updates.packSize !== undefined
      ? Math.max(1, Math.floor(updates.packSize))
      : existing.packSize;
  const priceCents =
    updates.packPriceCents !== undefined
      ? Math.round(updates.packPriceCents)
      : existing.packPriceCents;
  priceRules.value[idx] = {
    ...existing,
    ...updates,
    packSize: size,
    packPriceCents: priceCents,
    unitPriceCents: unitPriceFromPack(size, priceCents),
  };
  priceRules.value.sort((a, b) => compareDateStr(a.effectiveFrom, b.effectiveFrom));
  saveRules();
  return true;
};

const deletePriceRule = (id) => {
  const idx = priceRules.value.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  priceRules.value.splice(idx, 1);
  saveRules();
  return true;
};

// ============================================================================
// Purchases CRUD
// ============================================================================
const addPurchase = (
  purchasedAt,
  packSize,
  packCount,
  packPriceCents,
  comment = ""
) => {
  const size = Math.max(1, Math.floor(packSize));
  const count = Math.max(1, Math.floor(packCount));
  const priceCents = Math.round(packPriceCents);
  const purchase = {
    id: generateId(),
    purchasedAt,
    packSize: size,
    packCount: count,
    packPriceCents: priceCents,
    quantity: count * size,
    unitPriceCents: unitPriceFromPack(size, priceCents),
    comment,
  };
  pricePurchases.value.push(purchase);
  pricePurchases.value.sort((a, b) => compareDateStr(a.purchasedAt, b.purchasedAt));
  savePurchases();
  return purchase;
};

const updatePurchase = (id, updates) => {
  const idx = pricePurchases.value.findIndex((p) => p.id === id);
  if (idx === -1) return false;
  const existing = pricePurchases.value[idx];
  const size =
    updates.packSize !== undefined
      ? Math.max(1, Math.floor(updates.packSize))
      : existing.packSize;
  const count =
    updates.packCount !== undefined
      ? Math.max(1, Math.floor(updates.packCount))
      : existing.packCount;
  const priceCents =
    updates.packPriceCents !== undefined
      ? Math.round(updates.packPriceCents)
      : existing.packPriceCents;
  pricePurchases.value[idx] = {
    ...existing,
    ...updates,
    packSize: size,
    packCount: count,
    packPriceCents: priceCents,
    quantity: count * size,
    unitPriceCents: unitPriceFromPack(size, priceCents),
  };
  pricePurchases.value.sort((a, b) => compareDateStr(a.purchasedAt, b.purchasedAt));
  savePurchases();
  return true;
};

const deletePurchase = (id) => {
  const idx = pricePurchases.value.findIndex((p) => p.id === id);
  if (idx === -1) return false;
  pricePurchases.value.splice(idx, 1);
  savePurchases();
  return true;
};

// ============================================================================
// Calculation Logic
// ============================================================================

const getApplicableUnitPriceCents = (dateStr) => {
  let low = 0;
  let high = priceRules.value.length - 1;
  let result = null;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (compareDateStr(priceRules.value[mid].effectiveFrom, dateStr) <= 0) {
      result = priceRules.value[mid];
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return result ? result.unitPriceCents : null;
};

const calculateCigaretteCost = (timestamp) => {
  const dt = DateTime.fromMillis(timestamp).toLocal();
  const dateStr = dt.toFormat("yyyy-MM-dd");

  const unitPriceCents = getApplicableUnitPriceCents(dateStr);

  if (unitPriceCents !== null) {
    let matchedRule = null;
    for (const r of priceRules.value) {
      if (compareDateStr(r.effectiveFrom, dateStr) <= 0) {
        matchedRule = r;
      } else break;
    }
    return {
      unitPriceCents,
      source: "rule",
      ruleId: matchedRule?.id,
      ruleEffectiveFrom: matchedRule?.effectiveFrom,
    };
  }

  const fallbackRule = priceRules.value[0];
  return {
    unitPriceCents: fallbackRule?.unitPriceCents ?? 0,
    source: "fallback",
    ruleId: fallbackRule?.id,
    ruleEffectiveFrom: fallbackRule?.effectiveFrom,
  };
};

const calculateTotalCost = (timestamps) => {
  if (!timestamps.length) return { totalCents: 0, breakdown: [] };

  const byDate = {};
  for (const ts of timestamps) {
    const dt = DateTime.fromMillis(ts).toLocal();
    const dateStr = dt.toFormat("yyyy-MM-dd");
    byDate[dateStr] = (byDate[dateStr] || 0) + 1;
  }

  const breakdown = [];
  let totalCents = 0;

  for (const [dateStr, count] of Object.entries(byDate).sort()) {
    const { unitPriceCents, source, ruleId, ruleEffectiveFrom } = calculateCigaretteCost(
      parseLocalDate(dateStr).getTime()
    );
    const subtotalCents = count * unitPriceCents;
    totalCents += subtotalCents;
    breakdown.push({
      dateStr,
      count,
      unitPriceCents,
      subtotalCents,
      source,
      ruleId,
      ruleEffectiveFrom,
    });
  }

  return { totalCents, breakdown };
};

const calculatePurchasesTotal = () => {
  return pricePurchases.value.reduce((sum, p) => sum + p.quantity * p.unitPriceCents, 0);
};

const getPurchasesBreakdown = () => {
  return pricePurchases.value.map((p) => ({
    ...p,
    subtotalCents: p.quantity * p.unitPriceCents,
  }));
};

const calculateGrandTotal = (regularTimestamps, taxedTimestamps = []) => {
  const allTimestamps = [...(regularTimestamps || []), ...(taxedTimestamps || [])].sort((a, b) => a - b);
  const { totalCents: defaultCostCents, breakdown } = calculateTotalCost(allTimestamps);
  const purchasesTotalCents = calculatePurchasesTotal();
  const totalPurchasedQuantity = (pricePurchases.value || []).reduce((sum, p) => sum + (p.quantity || 0), 0);

  // FIFO only: purchases cover oldest cigarettes first
  const uncoveredCount = Math.max(0, allTimestamps.length - totalPurchasedQuantity);
  let grandTotalCents;
  let uncoveredCostCents = 0;
  let coveredByPurchases = 0;

  if (uncoveredCount === 0) {
    grandTotalCents = purchasesTotalCents;
    coveredByPurchases = allTimestamps.length;
  } else {
    const uncoveredTimestamps = allTimestamps.slice(-uncoveredCount);
    const { totalCents } = calculateTotalCost(uncoveredTimestamps);
    uncoveredCostCents = totalCents;
    grandTotalCents = uncoveredCostCents + purchasesTotalCents;
    coveredByPurchases = totalPurchasedQuantity;
  }

  return {
    grandTotalCents: grandTotalCents || 0,
    defaultCostCents: defaultCostCents || 0,
    purchasesTotalCents: purchasesTotalCents || 0,
    totalCigarettes: allTimestamps.length,
    regularCount: regularTimestamps.length,
    taxedCount: taxedTimestamps.length,
    totalPurchasedQuantity,
    mode: "fifo",
    breakdown: breakdown || [],
    purchasesBreakdown: getPurchasesBreakdown() || [],
    uncoveredCount,
    coveredByPurchases,
    uncoveredCostCents,
  };
};

const formatCents = (cents) => (cents / 100).toFixed(2);

const formatCurrency = (cents, locale = "fr-FR") => {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
};

// ============================================================================
// Export Composable
// ============================================================================
export function usePricing() {
  // Initialize synchronously on first use
  if (!isInitialized.value) {
    initialize();
  }

  watch(
    () => localStorage.getItem(STORAGE_KEYS.RULES),
    () => {
      priceRules.value = safeParse(STORAGE_KEYS.RULES, []).sort((a, b) =>
        compareDateStr(a.effectiveFrom, b.effectiveFrom)
      );
    }
  );
  watch(
    () => localStorage.getItem(STORAGE_KEYS.PURCHASES),
    () => {
      pricePurchases.value = safeParse(STORAGE_KEYS.PURCHASES, []).sort((a, b) =>
        compareDateStr(a.purchasedAt, b.purchasedAt)
      );
    }
  );

  const rules = computed(() => priceRules.value);
  const purchases = computed(() => pricePurchases.value);
  const mode = computed(() => "fifo");
  const initialized = computed(() => isInitialized.value);

  const currentPriceCents = computed(() => {
    const today = todayLocal();
    const price = getApplicableUnitPriceCents(today);
    return price ?? (priceRules.value[0]?.unitPriceCents ?? 0);
  });

  const currentPriceEuros = computed(() => formatCents(currentPriceCents.value));
  const currentPriceFormatted = computed(() => formatCurrency(currentPriceCents.value));

  const hasRules = computed(() => priceRules.value.length > 0);
  const hasPurchases = computed(() => pricePurchases.value.length > 0);

  // Current price source and rule info
  const currentPriceSource = computed(() => {
    const today = todayLocal();
    const price = getApplicableUnitPriceCents(today);
    return price !== null ? 'rule' : 'fallback';
  });

  const currentRule = computed(() => {
    const today = todayLocal();
    let matchedRule = null;
    for (const r of priceRules.value) {
      if (compareDateStr(r.effectiveFrom, today) <= 0) {
        matchedRule = r;
      } else break;
    }
    return matchedRule;
  });

  const resetAll = () => {
    if (!confirm("Supprimer TOUTES les règles de prix et achats ? Cette action est irréversible.")) return;
    priceRules.value = [];
    pricePurchases.value = [];
    saveRules();
    savePurchases();
  };

  const exportData = () => {
    return {
      priceRules: priceRules.value,
      pricePurchases: pricePurchases.value,
      schemaVersion: CURRENT_SCHEMA_VERSION,
    };
  };

  const importData = (data) => {
    if (data.priceRules) {
      priceRules.value = data.priceRules.sort((a, b) =>
        compareDateStr(a.effectiveFrom, b.effectiveFrom)
      );
      saveRules();
    }
    if (data.pricePurchases) {
      pricePurchases.value = data.pricePurchases.sort((a, b) =>
        compareDateStr(a.purchasedAt, b.purchasedAt)
      );
      savePurchases();
    }
  };

  return {
    rules,
    purchases,
    mode,
    initialized,
    currentPriceCents,
    currentPriceEuros,
    currentPriceFormatted,
    hasRules,
    hasPurchases,
    currentPriceSource,
    currentRule,
    addPriceRule,
    updatePriceRule,
    deletePriceRule,
    addPurchase,
    updatePurchase,
    deletePurchase,
    calculateCigaretteCost,
    calculateTotalCost,
    calculatePurchasesTotal,
    getPurchasesBreakdown,
    calculateGrandTotal,
    formatCents,
    formatCurrency,
    resetAll,
    exportData,
    importData,
    todayLocal,
    parseLocalDate,
    formatLocalDate,
  };
}