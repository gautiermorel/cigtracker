<template>
  <div class="pt-24 max-w-xl mx-auto bg-neutral-100 min-h-screen pb-28">
    <ul class="space-y-4">
      <li
        v-for="(entry, index) in orderedHistory"
        :key="entry.date"
        class="bg-white border border-neutral-200 rounded-xl px-4 py-3"
      >
        <div
          class="flex justify-between items-center cursor-pointer"
          @click="toggle(entry.date)"
        >
          <div>
            <div class="text-base font-medium text-neutral-800">
              {{ entry.date }}
            </div>
            <div class="text-sm text-neutral-700">
              {{ $t("cigarette") }} : <strong>{{ entry.count }}</strong>
              <span v-if="entry.taxedCount > 0" class="text-amber-600 ml-2">
                (+{{ entry.taxedCount }} taxée{{ entry.taxedCount > 1 ? 's' : '' }})
              </span>
            </div>
            <div class="text-sm text-neutral-700">
              Nicotine :
              <strong
                >{{ (entry.count * nicotinePerCig).toFixed(1) }} mg</strong
              >
            </div>
            <div class="text-sm text-neutral-700">
              {{ $t("cost") }} :
              <strong>{{ getDayCost(entry.date) }}</strong>
              <span v-if="getDayCostDetails(entry.date).coveredCount > 0" class="ml-2 text-xs">
                ({{ getDayCostDetails(entry.date).coveredCount }} au prix d'achat = {{ formatCurrency(getDayCostDetails(entry.date).coveredTotalCents) }})
              </span>
              <span v-if="getDayCostDetails(entry.date).uncoveredCount > 0" class="ml-2 text-xs">
                ({{ getDayCostDetails(entry.date).uncoveredCount }} au prix en vigueur = {{ formatCurrency(getDayCostDetails(entry.date).totalCents) }})
              </span>
            </div>
          </div>
          <div class="text-sm text-neutral-500">
            Diff. : <span :class="diffColor(index)">{{ diff(index) }}</span>
          </div>
        </div>

        <div v-if="expandedDay === entry.date" class="mt-4 space-y-3">
          <!-- Regular cigarettes -->
          <ul class="space-y-2" v-if="sorted[entry.date] && sorted[entry.date].length > 0">
            <li
              v-for="(item, i) in sorted[entry.date]"
              :key="item.realIndex"
              class="flex items-center justify-between gap-3 border border-neutral-200 rounded-lg px-4 py-2"
            >
              <div class="flex items-center gap-2">
                <span class="text-xs text-neutral-500">{{ i + 1 }}</span>
                <input
                  type="time"
                  class="text-sm text-neutral-800 border border-neutral-300 rounded-md px-2 py-1 w-28 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  v-model="timeInputs[entry.date][item.realIndex]"
                  @change="
                    debouncedUpdateTime(
                      entry.date,
                      item.realIndex,
                      timeInputs[entry.date][item.realIndex]
                    )
                  "
                />
                <span v-if="i > 0" class="text-xs text-neutral-500">
                  +{{ computeDiffMinutes( sorted[entry.date][i - 1].time, item.time, entry.date ) }}
                </span>
                <span v-else class="text-xs text-neutral-400">{{ '–' }}</span>
                <span v-if="isNextDay(item.time)" class="text-xs text-blue-500">
                  → {{ getNextDate(entry.date) }}
                </span>
                <span class="text-xs ml-2" :class="getCigaretteCostClass(entry.date, item.realIndex, false)">
                  {{ getCigaretteCostLabel(entry.date, item.realIndex, false) }}
                </span>
              </div>
              <button
                @click="removeSmoke(entry.date, item.realIndex)"
                class="text-red-500 text-sm hover:underline"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </li>
          </ul>

          <!-- Taxed cigarettes -->
          <ul class="space-y-2" v-if="taxedSorted[entry.date] && taxedSorted[entry.date].length > 0">
            <li
              v-for="(item, i) in taxedSorted[entry.date]"
              :key="'taxed-' + item.realIndex"
              class="flex items-center justify-between gap-3 border border-amber-300 bg-amber-50 rounded-lg px-4 py-2"
            >
              <div class="flex items-center gap-2">
                <span class="text-xs text-amber-600 font-medium">{{ $t("taxedCigarette") }} {{ i + 1 }}</span>
                <input
                  type="time"
                  class="text-sm text-neutral-800 border border-amber-300 rounded-md px-2 py-1 w-28 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  v-model="taxedTimeInputs[entry.date][item.realIndex]"
                  @change="
                    debouncedUpdateTaxedTime(
                      entry.date,
                      item.realIndex,
                      taxedTimeInputs[entry.date][item.realIndex]
                    )
                  "
                />
                <span v-if="i > 0" class="text-xs text-neutral-500">
                  +{{ computeDiffMinutes( taxedSorted[entry.date][i - 1].time, item.time, entry.date ) }}
                </span>
                <span v-else class="text-xs text-neutral-400">{{ '–' }}</span>
                <span v-if="isNextDay(item.time)" class="text-xs text-blue-500">
                  → {{ getNextDate(entry.date) }}
                </span>
                <span class="text-xs ml-2" :class="getCigaretteCostClass(entry.date, item.realIndex, true)">
                  {{ getCigaretteCostLabel(entry.date, item.realIndex, true) }}
                </span>
              </div>
              <button
                @click="removeTaxedSmoke(entry.date, item.realIndex)"
                class="text-red-500 text-sm hover:underline"
              >
                <Trash2 class="w-4 h-4" />
              </button>
            </li>
          </ul>

          <button
            @click="addSmoke(entry.date)"
            class="text-sm text-blue-700 bg-blue-100 hover:bg-blue-200 border border-blue-300 px-4 py-2 rounded-md transition mt-2 w-full"
          >
            + {{ $t("addCigarette") }}
          </button>
          <button
            @click="addTaxedSmoke(entry.date)"
            class="text-sm text-amber-700 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-4 py-2 rounded-md transition mt-2 w-full"
          >
            + {{ $t("addTaxedCigarette") }}
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>



<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { Trash2 } from "lucide-vue-next";
import { DateTime } from "luxon";
import { usePricing } from "../composables/usePricing.js";

const STORAGE_KEY = "smokeEvents";
const STORAGE_KEY_TAXED = "smokeEventsTaxed";
const nicotinePerCig = parseFloat(localStorage.getItem("nicotinePerCig")) || 0.8;
const goal = Number(localStorage.getItem("dailyGoal") || 15);

// Use new pricing system
const { calculateTotalCost, formatCurrency, calculateCigaretteCost, getPurchasesBreakdown } = usePricing();

const events = ref([]);
const taxedEvents = ref([]);
const grouped = reactive({});
const taxedGrouped = reactive({});
const timeInputs = reactive({});
const taxedTimeInputs = reactive({});
const sorted = reactive({});
const taxedSorted = reactive({});
const expandedDay = ref(null);

const toggle = (date) => {
  expandedDay.value = expandedDay.value === date ? null : date;
};

const getShiftedDateKey = (timestamp) => {
  const dt = DateTime.fromMillis(timestamp).toLocal();
  const shifted = dt < dt.set({ hour: 4 }) ? dt.minus({ days: 1 }) : dt;
  return shifted.toFormat("yyyy-MM-dd");
};

onMounted(() => {
  events.value = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  taxedEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY_TAXED)) || [];

  // Process regular cigarettes
  for (const timestamp of events.value) {
    const dateKey = getShiftedDateKey(timestamp);
    const dt = DateTime.fromMillis(timestamp).toLocal();

    if (!grouped[dateKey]) {
      grouped[dateKey] = [];
      timeInputs[dateKey] = [];
    }

    grouped[dateKey].push(timestamp);
    timeInputs[dateKey].push(dt.toFormat("HH:mm"));
  }

  // Process taxed cigarettes
  for (const timestamp of taxedEvents.value) {
    const dateKey = getShiftedDateKey(timestamp);
    const dt = DateTime.fromMillis(timestamp).toLocal();

    if (!taxedGrouped[dateKey]) {
      taxedGrouped[dateKey] = [];
      taxedTimeInputs[dateKey] = [];
    }

    taxedGrouped[dateKey].push(timestamp);
    taxedTimeInputs[dateKey].push(dt.toFormat("HH:mm"));
  }

  sortAll();
});

const sortAll = () => {
  // Sort regular cigarettes
  for (const date in grouped) {
    const combined = grouped[date].map((ts, i) => {
      const time = timeInputs[date][i];
      const [h, m] = time.split(":").map(Number);
      const isEarly = h < 4;
      return {
        ts,
        time,
        realIndex: i,
        sortKey: isEarly ? h + m / 60 + 24 : h + m / 60,
      };
    });
    sorted[date] = combined.sort((a, b) => a.sortKey - b.sortKey);
  }

  // Sort taxed cigarettes
  for (const date in taxedGrouped) {
    const combined = taxedGrouped[date].map((ts, i) => {
      const time = taxedTimeInputs[date][i];
      const [h, m] = time.split(":").map(Number);
      const isEarly = h < 4;
      return {
        ts,
        time,
        realIndex: i,
        sortKey: isEarly ? h + m / 60 + 24 : h + m / 60,
      };
    });
    taxedSorted[date] = combined.sort((a, b) => a.sortKey - b.sortKey);
  }
};

// Compute combined position for each cigarette in a date (regular + taxed, sorted by timestamp)
const cigarettePositions = computed(() => {
  const positions = {};
  for (const date in grouped) {
    const regular = grouped[date] || [];
    const taxed = taxedGrouped[date] || [];
    const allTimestamps = [...regular, ...taxed].sort((a, b) => a - b);
    
    positions[date] = {};
    for (let i = 0; i < allTimestamps.length; i++) {
      positions[date][allTimestamps[i]] = i;
    }
  }
  return positions;
});

const orderedHistory = computed(() => {
  return Object.entries(grouped)
    .map(([date, timestamps]) => ({
      date,
      count: timestamps.length,
      taxedCount: taxedGrouped[date]?.length || 0,
    }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
});

// Forward FIFO per-day cost calculation: purchases cover cigarettes FROM their purchase date forward
const dayCostsFIFO = computed(() => {
  // Get purchases sorted by date (oldest first)
  const purchases = getPurchasesBreakdown().sort((a, b) => 
    new Date(a.purchasedAt) - new Date(b.purchasedAt)
  );

  // Track remaining quantity for each purchase
  const purchaseQueue = purchases.map(p => ({
    quantity: p.quantity,
    unitPriceCents: p.unitPriceCents,
    purchasedAt: p.purchasedAt,
    comment: p.comment,
  }));

  // For each date in chronological order
  const dates = Object.keys(grouped).sort();
  const byDate = {};

  for (const date of dates) {
    const regularTimestamps = grouped[date] || [];
    const taxedTimestamps = taxedGrouped[date] || [];
    const allTimestamps = [...regularTimestamps, ...taxedTimestamps].sort((a, b) => a - b);

    if (!byDate[date]) {
      byDate[date] = { totalCents: 0, coveredTotalCents: 0, coveredCount: 0, uncoveredCount: 0, breakdown: [] };
    }

    // For each cigarette of this day (chronological order within the day)
    for (const ts of allTimestamps) {
      // Find the first purchase that:
      // 1. Has remaining quantity
      // 2. Was purchased ON OR BEFORE this cigarette's date (can cover forward)
      let purchaseIdx = -1;
      for (let i = 0; i < purchaseQueue.length; i++) {
        if (purchaseQueue[i].quantity > 0 && purchaseQueue[i].purchasedAt <= date) {
          purchaseIdx = i;
          break;
        }
      }

      if (purchaseIdx >= 0) {
        // Covered by purchase (purchase date <= cigarette date)
        const purchaseUnitPriceCents = purchaseQueue[purchaseIdx].unitPriceCents;
        purchaseQueue[purchaseIdx].quantity--;
        byDate[date].coveredCount++;
        byDate[date].coveredTotalCents += purchaseUnitPriceCents;
        byDate[date].breakdown.push({ ts, date, covered: true, unitPriceCents: purchaseUnitPriceCents, purchaseDate: purchaseQueue[purchaseIdx].purchasedAt });
      } else {
        // Not covered - use price rule for that day
        const costInfo = calculateCigaretteCost(ts);
        byDate[date].uncoveredCount++;
        byDate[date].totalCents += costInfo.unitPriceCents;
        byDate[date].breakdown.push({ 
          ts, 
          date, 
          covered: false, 
          unitPriceCents: costInfo.unitPriceCents,
          source: costInfo.source,
          ruleEffectiveFrom: costInfo.ruleEffectiveFrom
        });
      }
    }
  }

  return byDate;
});

// Get cost for a specific day using FIFO (includes both covered by purchases and uncovered at rule price)
const getDayCost = (date) => {
  try {
    const dayCost = dayCostsFIFO.value[date];
    if (!dayCost) return "0,00 €";
    const total = (dayCost.totalCents || 0) + (dayCost.coveredTotalCents || 0);
    return formatCurrency(total);
  } catch (e) {
    console.error("Error calculating day cost:", e);
    return "0,00 €";
  }
};

// Get day cost details for display (covered/uncovered breakdown)
const getDayCostDetails = (date) => {
  return dayCostsFIFO.value[date] || { coveredCount: 0, uncoveredCount: 0, totalCents: 0, breakdown: [] };
};

// Get cost detail for a cigarette by its position in the combined sorted list for a date
const getCigaretteCostDetail = (date, position) => {
  const dayCost = dayCostsFIFO.value[date];
  if (!dayCost || !dayCost.breakdown.length) return null;
  
  const allTimestamps = [...(grouped[date] || []), ...(taxedGrouped[date] || [])].sort((a, b) => a - b);
  if (position >= allTimestamps.length) return null;
  
  const targetTs = allTimestamps[position];
  return dayCost.breakdown.find(b => b.ts === targetTs) || null;
};

// Get cost label for a cigarette (by realIndex in grouped/taxedGrouped)
const getCigaretteCostLabel = (date, realIndex, isTaxed) => {
  const ts = isTaxed ? taxedGrouped[date]?.[realIndex] : grouped[date]?.[realIndex];
  if (!ts) return '';
  
  const position = cigarettePositions.value[date]?.[ts];
  if (position === undefined) return '';
  
  const detail = getCigaretteCostDetail(date, position);
  if (!detail) return '';
  
  if (detail.covered) {
    // Show purchase price even for covered cigarettes
    return `achat ${detail.purchaseDate} (${formatCurrency(detail.unitPriceCents)})`;
  } else {
    return `${formatCurrency(detail.unitPriceCents)}`;
  }
};

// Get cost class for a cigarette
const getCigaretteCostClass = (date, realIndex, isTaxed) => {
  const ts = isTaxed ? taxedGrouped[date]?.[realIndex] : grouped[date]?.[realIndex];
  if (!ts) return 'text-neutral-400';
  
  const position = cigarettePositions.value[date]?.[ts];
  if (position === undefined) return 'text-neutral-400';
  
  const detail = getCigaretteCostDetail(date, position);
  if (!detail) return 'text-neutral-400';
  
  return detail.covered ? 'text-green-600' : 'text-neutral-600';
};

const diff = (index) => {
  const todayCount = orderedHistory.value[index]?.count ?? 0;
  const delta = todayCount - goal;
  const sign = delta > 0 ? "+" : "";
  return sign + delta;
};

const diffColor = (index) => {
  const val = diff(index);
  if (val === "–") return "text-neutral-400";
  if (+val > 0) return "text-red-500";
  if (+val < 0) return "text-green-600";
  return "text-neutral-500";
};

const computeDiffMinutes = (time1, time2, baseDate) => {
  const dt1 = DateTime.fromFormat(`${baseDate} ${time1}`, "yyyy-MM-dd HH:mm");
  let dt2 = DateTime.fromFormat(`${baseDate} ${time2}`, "yyyy-MM-dd HH:mm");

  if (dt2 < dt1) {
    dt2 = dt2.plus({ days: 1 });
  }

  return Math.round(dt2.diff(dt1, "minutes").minutes);
};

const isNextDay = (time) => {
  const [h] = time.split(":").map(Number);
  return h < 4;
};

const getNextDate = (date) => {
  return DateTime.fromFormat(date, "yyyy-MM-dd")
    .plus({ days: 1 })
    .toFormat("dd/MM/yy");
};

let debounceTimeout = null;
const debouncedUpdateTime = (date, index, time) => {
  clearTimeout(debounceTimeout);
  debounceTimeout = setTimeout(() => {
    updateTime(date, index, time);
  }, 400);
};

const updateTime = (date, index, time) => {
  const dtLocal = DateTime.fromFormat(`${date} ${time}`, "yyyy-MM-dd HH:mm", {
    zone: "local",
  });
  const ts = dtLocal.toUTC().toMillis();
  const newDateKey = getShiftedDateKey(ts);

  if (newDateKey !== date) {
    const movedTs = grouped[date].splice(index, 1)[0];
    const movedTime = timeInputs[date].splice(index, 1)[0];

    if (!grouped[newDateKey]) {
      grouped[newDateKey] = [];
      timeInputs[newDateKey] = [];
    }

    grouped[newDateKey].push(ts);
    timeInputs[newDateKey].push(dtLocal.toFormat("HH:mm"));

    expandedDay.value = newDateKey;
  } else {
    grouped[date][index] = ts;
    timeInputs[date][index] = dtLocal.toFormat("HH:mm");
  }

  save();
  sortAll();
};

const save = () => {
  const updated = [];
  for (const date in grouped) {
    updated.push(...grouped[date]);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  events.value = updated;
};

const addSmoke = (date) => {
  const now = DateTime.local();
  const dt = now
    .set({
      year: Number(date.slice(0, 4)),
      month: Number(date.slice(5, 7)),
      day: Number(date.slice(8, 10)),
      hour: now.hour,
      minute: now.minute,
    })
    .toUTC();

  const ts = dt.toMillis();
  const targetDate = getShiftedDateKey(ts);

  if (!grouped[targetDate]) {
    grouped[targetDate] = [];
    timeInputs[targetDate] = [];
  }

  grouped[targetDate].push(ts);
  timeInputs[targetDate].push(now.toFormat("HH:mm"));

  save();
  sortAll();
};

const removeSmoke = (date, index) => {
  const confirmed = confirm("Supprimer cette cigarette ?");
  if (!confirmed) return;

  grouped[date].splice(index, 1);
  timeInputs[date].splice(index, 1);

  if (grouped[date].length === 0) {
    delete grouped[date];
    delete timeInputs[date];
    delete sorted[date];
    if (expandedDay.value === date) expandedDay.value = null;
  }

  save();
  sortAll();
};

// Taxed cigarettes functions
const saveTaxed = () => {
  const updated = [];
  for (const date in taxedGrouped) {
    updated.push(...taxedGrouped[date]);
  }
  localStorage.setItem(STORAGE_KEY_TAXED, JSON.stringify(updated));
  taxedEvents.value = updated;
};

let debounceTimeoutTaxed = null;
const debouncedUpdateTaxedTime = (date, index, time) => {
  clearTimeout(debounceTimeoutTaxed);
  debounceTimeoutTaxed = setTimeout(() => {
    updateTaxedTime(date, index, time);
  }, 400);
};

const updateTaxedTime = (date, index, time) => {
  const dtLocal = DateTime.fromFormat(`${date} ${time}`, "yyyy-MM-dd HH:mm", {
    zone: "local",
  });
  const ts = dtLocal.toUTC().toMillis();
  const newDateKey = getShiftedDateKey(ts);

  if (newDateKey !== date) {
    const movedTs = taxedGrouped[date].splice(index, 1)[0];
    const movedTime = taxedTimeInputs[date].splice(index, 1)[0];

    if (!taxedGrouped[newDateKey]) {
      taxedGrouped[newDateKey] = [];
      taxedTimeInputs[newDateKey] = [];
    }

    taxedGrouped[newDateKey].push(ts);
    taxedTimeInputs[newDateKey].push(dtLocal.toFormat("HH:mm"));

    expandedDay.value = newDateKey;
  } else {
    taxedGrouped[date][index] = ts;
    taxedTimeInputs[date][index] = dtLocal.toFormat("HH:mm");
  }

  saveTaxed();
  sortAll();
};

const addTaxedSmoke = (date) => {
  const now = DateTime.local();
  const dt = now
    .set({
      year: Number(date.slice(0, 4)),
      month: Number(date.slice(5, 7)),
      day: Number(date.slice(8, 10)),
      hour: now.hour,
      minute: now.minute,
    })
    .toUTC();

  const ts = dt.toMillis();
  const targetDate = getShiftedDateKey(ts);

  if (!taxedGrouped[targetDate]) {
    taxedGrouped[targetDate] = [];
    taxedTimeInputs[targetDate] = [];
  }

  taxedGrouped[targetDate].push(ts);
  taxedTimeInputs[targetDate].push(now.toFormat("HH:mm"));

  saveTaxed();
  sortAll();
};

const removeTaxedSmoke = (date, index) => {
  const confirmed = confirm("Supprimer cette cigarette taxée ?");
  if (!confirmed) return;

  taxedGrouped[date].splice(index, 1);
  taxedTimeInputs[date].splice(index, 1);

  if (taxedGrouped[date].length === 0) {
    delete taxedGrouped[date];
    delete taxedTimeInputs[date];
    delete taxedSorted[date];
    if (expandedDay.value === date) expandedDay.value = null;
  }

  saveTaxed();
  sortAll();
};
</script>
