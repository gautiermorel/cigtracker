<template>
  <div class="pt-24 max-w-xl mx-auto bg-neutral-100 min-h-screen space-y-8 pb-28">
    <!-- Window selector -->
    <div class="bg-white rounded-lg shadow p-4 flex items-center gap-3">
      <select
        id="windowSelect"
        class="border rounded px-2 py-1 text-sm"
        v-model.number="windowOffset"
      >
        <option v-for="opt in windowOptions" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>
    </div>

    <!-- Routine matrix -->
    <div class="bg-white rounded-lg shadow pl-[0.5rem] pr-[1rem]">
      <h3 class="p-4 text-lg font-medium mb-4">{{ $t("routine") }} — {{ currentWindowLabel }}</h3>
      <canvas ref="routineChartRef" height="400"></canvas>
    </div>

    <!-- Bar chart with average (consumed days, excluding current day if present) -->
    <div class="bg-white rounded-lg shadow p-4">
      <div class="flex items-end justify-between mb-4">
        <h3 class="text-lg font-medium">
          {{ $t("last7days") }} — {{ currentWindowLabel }}
        </h3>
        <div class="text-sm text-neutral-600">
          Avg: <span class="font-semibold">{{ averagePerDay }}</span> / day
        </div>
      </div>
      <canvas ref="barChartRef"></canvas>
    </div>

    <!-- Global view (excluding current day) -->
    <section class="bg-white p-4 rounded-lg shadow space-y-2">
      <h3 class="text-lg font-medium">{{ $t("globalView") || "Global view" }}</h3>
      <p class="text-sm text-neutral-600">
        {{ $t("trackingSince") || "Tracking since" }}:
        <strong>{{ firstDayLabel || "-" }}</strong>
      </p>
      <div class="grid grid-cols-1 gap-2 text-sm">
        <div class="flex justify-between">
          <span>{{ $t("totalCigs") || "Total cigarettes" }}</span>
          <strong>{{ totalCigs }}</strong>
        </div>
        <div class="flex justify-between text-amber-600">
          <span>{{ $t("taxedCigarette") || "Taxed cigarettes" }} (total)</span>
          <strong>{{ totalTaxedCigs }}</strong>
        </div>
        <!-- <div class="flex justify-between">
          <span>{{ $t("avgPerDayAllDays") || "Average per day (all days)" }}</span>
          <strong>{{ avgPerDayAllDays }}</strong>
        </div> -->
        <div class="flex justify-between">
          <span>{{ $t("avgPerDayConsumedDays") || "Average per day (consumed days)" }}</span>
          <strong>{{ avgPerDayConsumedDays }}</strong>
        </div>
        <div class="flex justify-between">
          <span>{{ $t("totalSpent") || "Total spent" }}</span>
          <strong>{{ (grandTotal.grandTotalCents / 100).toFixed(2) }}€</strong>
        </div>
        <div v-if="grandTotal.mode === 'fifo'" class="text-xs text-neutral-500 space-y-1 mt-2">
          <div>{{ $t("pricing.defaultCost") || "Default Cost" }}: {{ (grandTotal.defaultCostCents / 100).toFixed(2) }}€</div>
          <div>{{ $t("pricing.purchasesCost") || "Purchases Cost" }}: {{ (grandTotal.purchasesTotalCents / 100).toFixed(2) }}€</div>
          <div>{{ $t("pricing.totalCigarettes") || "Total Cigarettes" }}: {{ grandTotal.totalCigarettes }}</div>
          <div>{{ $t("pricing.coveredByPurchases") || "Covered by Purchases" }}: {{ grandTotal.coveredByPurchases }}</div>
          <div>{{ $t("pricing.uncoveredCount") || "Uncovered" }}: {{ grandTotal.uncoveredCount }}</div>
        </div>
      </div>
      <p v-if="daysCoveredInfo" class="text-xs text-neutral-500">
        {{ daysCoveredInfo }}
      </p>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted, watch, computed } from "vue";
import {
  Chart,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  BarElement,
  BarController,
} from "chart.js";
import { MatrixController, MatrixElement } from "chartjs-chart-matrix";
import "chartjs-adapter-date-fns";
import { usePricing } from "../composables/usePricing.js";
import { useI18n } from "vue-i18n";

/** ---------- Time helpers (04:00 boundary, Europe/Brussels) ---------- */

/** Return a Date pinned to local 04:00 of the adjusted day for the given timestamp */
function getAdjustedDayStart(dateLike) {
  const d = new Date(dateLike);
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  d.setHours(4, 0, 0, 0);
  return d;
}

/** Return "YYYY-MM-DD" using LOCAL components (no UTC/ISO) */
function ymdLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/** Human label for a day column */
function formatDayLabel(dateLike, locale) {
  return new Date(dateLike).toLocaleDateString(locale, {
    weekday: "short",
    timeZone: "Europe/Brussels",
  });
}

/** ---------- Chart plugin: Timeline with intervals zones (only for overlaps) ---------- */
const cigaretteTimelinePlugin = {
  id: "cigaretteTimelinePlugin",
  afterDatasetsDraw(chart) {
    const dataset = chart.data.datasets?.[0];
    if (!dataset || dataset.customType !== "cigarette-timeline") return;

    const meta = chart.getDatasetMeta(0);
    const ctx = chart.ctx;
    const xScale = chart.scales.x;
    const yScale = chart.scales.y;
    const labels = xScale.getLabels ? xScale.getLabels() : (chart.data.labels || []);
    if (!xScale) return;

    // Map label -> index pour retrouver la colonne de chaque jour
    const labelToIndex = {};
    labels.forEach((label, idx) => {
      labelToIndex[label] = idx;
    });

    // Group data points by day (x label)
    const pointsByDay = {};
    dataset.data.forEach((point, index) => {
      if (!pointsByDay[point.x]) pointsByDay[point.x] = [];
      pointsByDay[point.x].push({ ...point, _index: index });
    });

    // Sort points within each day by time (y)
    Object.keys(pointsByDay).forEach((day) => {
      pointsByDay[day].sort((a, b) => a.y - b.y);
    });

    // Draw for each day
    Object.keys(pointsByDay).forEach((day) => {
      const points = pointsByDay[day];
      if (points.length === 0) return;

      const dayIndex = labelToIndex[day];
      if (dayIndex === undefined) return;

      // Centre X de la colonne : via l'axe X de Chart.js avec le label (string),
      // pas l'index numérique. Avec offset: true, c'est le centre de la barre.
      const centerX = xScale.getPixelForValue(day);
      // Largeur d'une colonne : même formule que le dataset des barres
      const columnWidth = (chart.chartArea?.width || 0) / 7 - 3;
      const barLeft = centerX - columnWidth / 2;
      const barWidth = columnWidth;

      // --- Zones entre cigarettes consécutives (intervalle > 3 min) ---
      for (let i = 1; i < points.length; i++) {
        const currPoint = points[i];
        const prevPoint = points[i - 1];
        const intervalFromPrevious = currPoint.__intervalFromPrevious || 0;

        // Zone seulement si l'intervalle dépasse le seuil de regroupement (3 min)
        if (intervalFromPrevious <= 3) continue;

        // Positions Y du centre de chaque barre via l'échelle Y (fiable)
        const pixelPrev = yScale.getPixelForValue(prevPoint.y);
        const pixelCurr = yScale.getPixelForValue(currPoint.y);

        // La zone s'étend du bas de la barre précédente au haut de la barre suivante
        const barHeight = 7;
        const zoneTop = Math.min(pixelPrev, pixelCurr) + barHeight / 2;
        const zoneBottom = Math.max(pixelPrev, pixelCurr) - barHeight / 2;
        const zoneHeight = zoneBottom - zoneTop;

        if (zoneHeight <= 0) continue;

        // Nombre de cigarettes fumées dans cet intervalle (cumulatif - précédent)
        const additionalCount =
          currPoint.__dayCigaretteIndex - prevPoint.__dayCigaretteIndex;

        // Zone seulement si au moins 2 cigarettes supplémentaires dans l'intervalle
        if (additionalCount < 2) continue;

        // Couleur selon l'intervalle moyen (pré-calculé dans les données)
        const zoneColor =
          currPoint.__zoneColor || colorLongIntervalThreashold.value;

        // Rectangle de la zone (pleine largeur de la colonne, même largeur que les barres)
        ctx.save();
        ctx.fillStyle = zoneColor + "40"; // 25% opacity
        ctx.fillRect(barLeft, zoneTop, barWidth, zoneHeight);
        ctx.restore();

        // Texte +N au centre de la zone
        if (additionalCount > 0) {
          ctx.save();
          ctx.fillStyle = zoneColor;
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("+" + additionalCount, centerX, zoneTop + zoneHeight / 2);
          ctx.restore();
        }
      }

      // --- Numéro de cigarette au centre de chaque barre ---
      points.forEach((point) => {
        const rect = meta.data[point._index];
        if (!rect) return;

        // Centre Y via l'axe Y de Chart.js (position exacte de la barre sur le canvas)
        const centerY = yScale.getPixelForValue(point.y);

        const displayNumber =
          point.__displayNumber || point.__dayCigaretteIndex || 1;

        ctx.save();
        ctx.fillStyle = "white";
        ctx.font = "bold 8px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("" + displayNumber, centerX, centerY);
        ctx.restore();
      });
    });
  },
};

Chart.register(
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  BarElement,
  BarController,
  MatrixController,
  MatrixElement,
  cigaretteTimelinePlugin
);

/** ---------- Settings & state ---------- */
const STORAGE_KEY = "smokeEvents";
const STORAGE_KEY_TAXED = "smokeEventsTaxed";

const shortIntervalThreashold = parseInt(localStorage.getItem("shortIntervalThreashold")) || 30;
const mediumIntervalThreashold = parseInt(localStorage.getItem("mediumIntervalThreashold")) || 60;

const language = ref(localStorage.getItem("language") || "fr");
const locale = computed(() => (language.value === "fr" ? "fr-FR" : "en-GB"));

const themeColor = ref(localStorage.getItem("themeColor") || "#ef4444");
const colorShortIntervalThreashold = ref(localStorage.getItem("colorShortIntervalThreashold") || "#ef4444");
const colorMediumIntervalThreashold = ref(localStorage.getItem("colorMediumIntervalThreashold") || "#f97316");
const colorLongIntervalThreashold = ref(localStorage.getItem("colorLongIntervalThreashold") || "#3b82f6");

// Use new pricing system
const { calculateGrandTotal, formatCurrency } = usePricing();

const barChartRef = ref(null);
const routineChartRef = ref(null);
let barChartInstance = null;
let routineChartInstance = null;

/** Window selection: 0 = latest 7 days, 1 = previous 7, etc. */
const windowOffset = ref(0);
const windowOptions = ref([]);
const averagePerDay = ref("0.0");
const rawEvents = ref([]);
const taxedEvents = ref([]);

const currentWindowLabel = computed(() => makeWindowLabel(windowOffset.value));

/** ---------- Window calculation ---------- */
function getWindowRange(offset) {
  const base = getAdjustedDayStart(new Date());
  const endDateExclusive = new Date(base);
  endDateExclusive.setDate(endDateExclusive.getDate() + 1 - 7 * offset);
  const startDate = new Date(endDateExclusive);
  startDate.setDate(startDate.getDate() - 7);
  return { startDate, endDateExclusive };
}

function makeWindowLabel(offset) {
  const { startDate, endDateExclusive } = getWindowRange(offset);
  const endInclusive = new Date(endDateExclusive.getTime() - 1);
  const fmt = (d) =>
    d.toLocaleDateString(locale.value, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Brussels",
    });
  return `${fmt(startDate)} → ${fmt(endInclusive)}`;
}

/** ---------- Rendering (7-day window) ---------- */
function renderChartsForWindow(offset) {
  const { startDate, endDateExclusive } = getWindowRange(offset);
  const dayMs = 24 * 60 * 60 * 1000;

  // 1) Labels for the 7 columns (start .. start+6)
  const dayStarts = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i); // stays at 04:00
    return d;
  });
  const routineLabels = dayStarts.map((d) => formatDayLabel(d, locale.value));

  // 2) Filter events inside [start, end)
  const filteredDates = rawEvents.value
    .map((ts) => new Date(ts))
    .filter((d) => d >= startDate && d < endDateExclusive)
    .sort((a, b) => a - b);

  // 3) Count per adjusted day for bar chart
  const barCounts = new Array(7).fill(0);
  const countByDayKey = {};
  filteredDates.forEach((d) => {
    const dayStart = getAdjustedDayStart(d);
    const dayKey = ymdLocal(dayStart);
    const index = Math.floor((dayStart - startDate) / dayMs);
    if (index >= 0 && index < 7) barCounts[index]++;
    countByDayKey[dayKey] = (countByDayKey[dayKey] || 0) + 1;
  });

  // 4) Average only on days with consumption, EXCLUDING current day if present in the window
  const todayStart = getAdjustedDayStart(new Date());
  let todayIndex = -1;
  if (todayStart >= startDate && todayStart < endDateExclusive) {
    todayIndex = Math.floor((todayStart - startDate) / dayMs);
  }

  let total = 0;
  let consumedDays = 0;
  for (let i = 0; i < 7; i++) {
    if (i === todayIndex) continue;               // skip current day
    total += barCounts[i];
    if (barCounts[i] > 0) consumedDays++;
  }
  averagePerDay.value = consumedDays ? (total / consumedDays).toFixed(1) : "0.0";

  // 5) Bar labels
  const barLabels = dayStarts.map((d) =>
    d.toLocaleDateString(locale.value, { weekday: "short", day: "2-digit", timeZone: "Europe/Brussels" })
  );

  // 6) Routine timeline points (groups by day, then by timestamp with 3-min tolerance)
  const routineData = [];

  const GROUP_TOLERANCE_MS = 3 * 60 * 1000; // 3 minutes in milliseconds

  // First, group events by day
  const eventsByDay = {};
  filteredDates.forEach((eventDate) => {
    const dayStart = getAdjustedDayStart(eventDate);
    const dayKey = ymdLocal(dayStart);
    const xLabel = formatDayLabel(dayStart, locale.value);
    if (!eventsByDay[xLabel]) eventsByDay[xLabel] = [];
    eventsByDay[xLabel].push(eventDate);
  });

  // For each day, group by timestamp with tolerance, then create timeline points
  Object.keys(eventsByDay).forEach((xLabel) => {
    const dayEvents = eventsByDay[xLabel].sort((a, b) => a - b);
    
    // Group by timestamp with tolerance
    const eventGroups = [];
    dayEvents.forEach((eventDate) => {
      const timestamp = eventDate.getTime();
      let foundGroup = null;
      for (const group of eventGroups) {
        if (Math.abs(timestamp - group.timestamp) <= GROUP_TOLERANCE_MS) {
          foundGroup = group;
          break;
        }
      }
      if (foundGroup) {
        foundGroup.events.push(eventDate);
        const totalTs = foundGroup.events.reduce((sum, e) => sum + e.getTime(), 0);
        foundGroup.timestamp = totalTs / foundGroup.events.length;
      } else {
        eventGroups.push({ timestamp, events: [eventDate] });
      }
    });

    // Sort groups by timestamp
    eventGroups.sort((a, b) => a.timestamp - b.timestamp);

    // Create timeline points with day cigarette index and intervals
    let dayCigaretteIndex = 0; // 1st, 2nd, 3rd cigarette of the day
    let lastTimestamp = null;

    eventGroups.forEach((group) => {
      const timestamp = group.timestamp;
      const eventsAtTimestamp = group.events;
      const eventDate = eventsAtTimestamp[0];
      const countAtTimestamp = eventsAtTimestamp.length;

      // The display number is the LAST cigarette of this group
      // e.g., if we're at 3rd cigarette and add 2 more, display "5"
      dayCigaretteIndex += countAtTimestamp;
      const displayNumber = dayCigaretteIndex; // The number shown on the bar

      const dayStart = getAdjustedDayStart(eventDate);
      const dayKey = ymdLocal(dayStart);

      // Y position (hours since 04:00, wrap 00:00..03:59 to 24+)
      const h = eventDate.getHours();
      const m = eventDate.getMinutes();
      let y = h + m / 60;
      if (y < 4) y += 24;

      // Calculate interval from previous group in same day
      let intervalFromPrevious = 0;
      if (lastTimestamp !== null) {
        intervalFromPrevious = (timestamp - lastTimestamp) / 60000; // minutes
      }
      lastTimestamp = timestamp;

      // For zone color: use AVERAGE interval when multiple cigarettes at same timestamp
      // e.g., interval 60min, 2 cigarettes → average 30min each
      const avgIntervalForZone = countAtTimestamp > 1 
        ? intervalFromPrevious / countAtTimestamp 
        : intervalFromPrevious;

      // Color based on average interval for zone
      let zoneColor = colorLongIntervalThreashold.value;
      if (avgIntervalForZone > 0) {
        if (avgIntervalForZone < shortIntervalThreashold) zoneColor = colorShortIntervalThreashold.value;
        else if (avgIntervalForZone < mediumIntervalThreashold) zoneColor = colorMediumIntervalThreashold.value;
      }

      // Bar color based on the interval to THIS cigarette (not average)
      let barColor = colorLongIntervalThreashold.value;
      if (intervalFromPrevious > 0) {
        if (intervalFromPrevious < shortIntervalThreashold) barColor = colorShortIntervalThreashold.value;
        else if (intervalFromPrevious < mediumIntervalThreashold) barColor = colorMediumIntervalThreashold.value;
      }

      routineData.push({
        x: xLabel,
        y,
        v: 1,
        color: barColor, // Bar color
        __sourceDate: eventDate,
        __dayCigaretteIndex: dayCigaretteIndex, // 1, 2, 3, 4, 5...
        __displayNumber: displayNumber, // Number to show on bar (last of group)
        __countAtTimestamp: countAtTimestamp, // How many at this timestamp
        __intervalFromPrevious: intervalFromPrevious, // Raw interval
        __avgIntervalForZone: avgIntervalForZone, // Average interval for zone color
        __zoneColor: zoneColor, // Pre-calculated zone color
      });
    });
  });

  // 7) Create/update bar chart
  if (!barChartInstance) {
    barChartInstance = new Chart(barChartRef.value, {
      type: "bar",
      data: {
        labels: barLabels,
        datasets: [
          { label: "Cigarettes per day", data: barCounts, backgroundColor: themeColor.value },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });
  } else {
    barChartInstance.data.labels = barLabels;
    barChartInstance.data.datasets[0].data = barCounts;
    barChartInstance.update();
  }

  // 8) Create/update routine timeline
  if (!routineChartInstance) {
    routineChartInstance = new Chart(routineChartRef.value, {
      type: "matrix",
      data: {
        datasets: [
          {
            label: "Cigarettes",
            type: "matrix",
            customType: "cigarette-timeline",
            data: routineData,
            backgroundColor: (ctx) => ctx.raw.color, // Color the matrix elements
            width: ({ chart }) => (chart.chartArea?.width || 0) / 7 - 3, // Full column width like before
            height: 7, // Same height as before
          },
        ],
      },
      options: {
        responsive: true,
        animation: false,
        plugins: {
          cigaretteTimelinePlugin: {},
          tooltip: {
            callbacks: {
              title: (ctx) =>
                new Date(ctx[0].raw.__sourceDate).toLocaleString(locale.value, {
                  weekday: "long",
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Europe/Brussels",
                }),
              label: (ctx) => {
                const raw = ctx.raw;
                const lines = [
                  `Total: ${raw.__cumulativeCount}`,
                  `Ajoutées: +${raw.__countAtTimestamp}`,
                ];
                if (raw.__intervalFromPrevious > 0) {
                  const h = Math.floor(raw.__intervalFromPrevious / 60);
                  const m = Math.round(raw.__intervalFromPrevious % 60);
                  lines.push(`Intervalle: ${h > 0 ? h + "h" : ""}${m}min`);
                }
                return lines;
              },
            },
          },
          legend: { display: false },
        },
        scales: {
          x: { type: "category", labels: routineLabels, offset: true, grid: { display: false } },
          y: {
            type: "linear",
            min: 4,
            max: 28,
            reverse: true,
            ticks: {
              stepSize: 2,
              callback: (v) => `${String(Math.floor(v % 24)).padStart(2, "0")}h`,
            },
          },
        },
      },
    });
  } else {
    routineChartInstance.data.datasets[0].data = routineData;
    routineChartInstance.options.scales.x.labels = routineLabels;
    routineChartInstance.update();
  }
}

/** ---------- Global view (excluding current day) ---------- */
const firstDayStart = computed(() => {
  if (!rawEvents.value.length) return null;
  const minTs = Math.min(...rawEvents.value.map((ts) => new Date(ts).getTime()));
  return getAdjustedDayStart(new Date(minTs));
});

const firstDayLabel = computed(() => {
  if (!firstDayStart.value) return "";
  return firstDayStart.value.toLocaleDateString(locale.value, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Brussels",
  });
});

/** Exclude current day: count until today@04:00 (exclusive) */
const daysCovered = computed(() => {
  if (!firstDayStart.value) return 0;
  const todayStart = getAdjustedDayStart(new Date());
  return Math.max(1, Math.ceil((todayStart - firstDayStart.value) / (24 * 60 * 60 * 1000)));
});

const countByDayKeyGlobal = computed(() => {
  const map = {};
  const todayStart = getAdjustedDayStart(new Date());
  rawEvents.value.forEach((ts) => {
    const d = new Date(ts);
    if (d >= todayStart) return; // exclude current day
    const dayStart = getAdjustedDayStart(d);
    const key = ymdLocal(dayStart);
    map[key] = (map[key] || 0) + 1;
  });
  return map;
});

const totalCigs = computed(() => Object.values(countByDayKeyGlobal.value).reduce((a, b) => a + b, 0));
const consumedDaysGlobal = computed(() => Object.values(countByDayKeyGlobal.value).filter((n) => n > 0).length);

// Taxed cigarettes count (excluding current day)
const countByDayKeyTaxedGlobal = computed(() => {
  const map = {};
  const todayStart = getAdjustedDayStart(new Date());
  taxedEvents.value.forEach((ts) => {
    const d = new Date(ts);
    if (d >= todayStart) return; // exclude current day
    const dayStart = getAdjustedDayStart(d);
    const key = ymdLocal(dayStart);
    map[key] = (map[key] || 0) + 1;
  });
  return map;
});

const totalTaxedCigs = computed(() => Object.values(countByDayKeyTaxedGlobal.value).reduce((a, b) => a + b, 0));

const avgPerDayAllDays = computed(() => {
  if (!daysCovered.value) return "0.0";
  return (totalCigs.value / daysCovered.value).toFixed(1);
});

const avgPerDayConsumedDays = computed(() => {
  if (!consumedDaysGlobal.value) return "0.0";
  return (totalCigs.value / consumedDaysGlobal.value).toFixed(1);
});

// Use new pricing system for total spent
const grandTotal = computed(() => {
  try {
    const regularEvents = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    const taxedEvents = JSON.parse(localStorage.getItem(STORAGE_KEY_TAXED)) || [];
    return calculateGrandTotal(regularEvents, taxedEvents);
  } catch (e) {
    console.error("Error calculating grand total:", e);
    return {
      grandTotalCents: 0,
      defaultCostCents: 0,
      purchasesTotalCents: 0,
      totalCigarettes: 0,
      regularCount: 0,
      taxedCount: 0,
      totalPurchasedQuantity: 0,
      mode: "additive",
      breakdown: [],
      purchasesBreakdown: [],
      uncoveredCount: 0,
      coveredByPurchases: 0,
      uncoveredCostCents: 0,
    };
  }
});

const totalSpent = computed(() => ((grandTotal.value?.grandTotalCents || 0) / 100).toFixed(2));

const daysCoveredInfo = computed(() => {
  if (!firstDayStart.value) return "";
  return `${consumedDaysGlobal.value} day(s) covered, excluding current day`;
});

/** ---------- Window options based on history ---------- */
function buildWindowOptions() {
  if (!rawEvents.value.length) {
    windowOptions.value = Array.from({ length: 8 }, (_, i) => ({
      value: i,
      label: i === 0 ? `${makeWindowLabel(0)}` : makeWindowLabel(i),
    }));
    return;
  }

  const earliestTs = Math.min(...rawEvents.value.map((ts) => new Date(ts).getTime()));
  const earliestStart = getAdjustedDayStart(new Date(earliestTs));
  const base = getAdjustedDayStart(new Date());
  const tomorrow4 = new Date(base);
  tomorrow4.setDate(tomorrow4.getDate() + 1);

  const days = Math.max(0, Math.ceil((tomorrow4 - earliestStart) / (1000 * 60 * 60 * 24)));
  const maxWindows = Math.max(1, Math.ceil(days / 7));

  windowOptions.value = Array.from({ length: maxWindows }, (_, i) => ({
    value: i,
    label: i === 0 ? `${makeWindowLabel(0)} (latest)` : makeWindowLabel(i),
  }));
}

/** ---------- Init & watchers ---------- */
onMounted(() => {
  rawEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  taxedEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY_TAXED)) || [];

  buildWindowOptions();
  renderChartsForWindow(windowOffset.value);

  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      rawEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      buildWindowOptions();
      renderChartsForWindow(windowOffset.value);
    }
    if (e.key === STORAGE_KEY_TAXED) {
      taxedEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY_TAXED)) || [];
      // Taxed events only affect totalSpent, so we don't need to re-render charts
    }
    // Note: price changes are handled by the usePricing composable's watchers
  });
});

watch(windowOffset, (val) => {
  renderChartsForWindow(val);
});
</script>
