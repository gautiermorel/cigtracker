<template>
  <div
    class="min-h-screen bg-neutral-100 flex items-center justify-center px-4 py-10"
  >
    <div
      class="w-full max-w-sm bg-white rounded-xl border border-neutral-200 p-6 text-center"
    >
      <h1 class="text-3xl font-semibold text-neutral-900 mb-1 lowercase">
        {{ count }} {{ $t("cigarette") }}<span v-if="count > 1">s</span>
        <span v-if="taxedCount > 0" class="text-lg font-normal text-amber-600 ml-2">
          (+{{ taxedCount }})
        </span>
      </h1>

      <p class="text-sm text-neutral-500 mb-1">
        {{ $t("lastCigarette") }} :
        <span v-if="timeSinceLast !== null">{{ timeSinceLast }} min</span>
        <span v-else>—</span>
      </p>

      <p
        v-if="enablePreviousDayComparison && previousDayComparison"
        class="text-sm text-neutral-500 mb-1"
      >
        {{ previousDayComparison.ordinal }} - {{ previousDayComparison.previousTime }}
        <span :class="previousDayComparison.deltaClass">
          ({{ previousDayComparison.deltaLabel }})
        </span>
      </p>

      <div class="mb-6"></div>

      <button
        @click="addCigarette"
        :style="{ backgroundColor: themeColor }"
        class="w-full py-3 text-base font-medium rounded-lg text-white bg-red-500 hover:bg-red-600 transition-colors"
      >
        {{ $t("addCigarette") }}
      </button>

      <div class="mt-3 text-center">
        <button
          @click="addTaxedCigarette"
          class="text-sm text-amber-600 hover:text-amber-700 underline hover:no-underline transition-colors"
        >
          {{ $t("addTaxedCigarette") }}
        </button>
      </div>
    </div>

    <!-- Bouton de partage discret en bas -->
    <button
      @click="share"
      class="fixed bottom-28 left-1/2 transform -translate-x-1/2 bg-white p-3 rounded-full shadow-md hover:shadow-lg transition-shadow text-gray-700"
      aria-label="Partager"
      title="Partager"
    >
      <Upload class="w-6 h-6" />
    </button>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { Upload } from "lucide-vue-next";

const themeColor = localStorage.getItem("themeColor") || "#ef4444";
const enablePreviousDayComparison =
  localStorage.getItem("enablePreviousDayComparison") !== "false";
const STORAGE_KEY = "smokeEvents";
const STORAGE_KEY_TAXED = "smokeEventsTaxed";
const events = ref([]);
const taxedEvents = ref([]);
const nowTimestamp = ref(Date.now());

const updateEvents = () => {
  events.value = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  taxedEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY_TAXED)) || [];
};

const addCigarette = () => {
  const now = Date.now();
  events.value.push(now);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events.value));
  updateTimeSinceLast();
};

const addTaxedCigarette = () => {
  const now = Date.now();
  taxedEvents.value.push(now);
  localStorage.setItem(STORAGE_KEY_TAXED, JSON.stringify(taxedEvents.value));
  // Taxed cigarettes don't update timeSinceLast (they don't count as regular cigarettes)
};

const getLocalDayBounds = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  const start = new Date(year, month, day, 4, 0, 0).getTime();
  let end = new Date(year, month, day + 1, 4, 0, 0).getTime();

  if (Date.now() < start) {
    const newStart = new Date(year, month, day - 1, 4, 0, 0).getTime();
    end = start;
    return { start: newStart, end };
  }

  return { start, end };
};

const filteredEvents = computed(() => {
  const { start, end } = getLocalDayBounds();
  return events.value.filter((ts) => ts >= start && ts < end);
});

const count = computed(() => filteredEvents.value.length);

const filteredTaxedEvents = computed(() => {
  const { start, end } = getLocalDayBounds();
  return taxedEvents.value.filter((ts) => ts >= start && ts < end);
});

const taxedCount = computed(() => filteredTaxedEvents.value.length);

const getPreviousDayBounds = () => {
  const { start } = getLocalDayBounds();
  const currentStart = new Date(start);
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - 1);

  return {
    start: previousStart.getTime(),
    end: currentStart.getTime(),
  };
};

const previousDayEvents = computed(() => {
  const { start, end } = getPreviousDayBounds();
  return events.value
    .filter((ts) => ts >= start && ts < end)
    .sort((a, b) => a - b);
});

const formatCigaretteOrdinal = (index) => {
  const language = localStorage.getItem("language") || "fr";

  if (language === "fr") {
    return index === 1 ? "1re" : `${index}e`;
  }

  const mod10 = index % 10;
  const mod100 = index % 100;
  let suffix = "th";
  if (mod10 === 1 && mod100 !== 11) suffix = "st";
  else if (mod10 === 2 && mod100 !== 12) suffix = "nd";
  else if (mod10 === 3 && mod100 !== 13) suffix = "rd";

  return `${index}${suffix}`;
};

const formatPreviousTime = (timestamp) => {
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const language = localStorage.getItem("language") || "fr";

  return language === "fr" ? `${hh}h${mm}` : `${hh}:${mm}`;
};

const previousDayComparison = computed(() => {
  const currentCount = count.value;

  // We compare the current count with the NEXT cigarette from yesterday.
  // Example: after today's 10th cigarette, show yesterday's 11th cigarette.
  const targetIndex = currentCount + 1;
  if (currentCount === 0 || previousDayEvents.value.length < targetIndex) {
    return null;
  }

  const previousEvent = previousDayEvents.value[targetIndex - 1];
  const previousDate = new Date(previousEvent);
  const { start } = getLocalDayBounds();
  const currentSmokingDayStart = new Date(start);

  // Project yesterday's clock time onto the current smoking day.
  // Times before 04:00 belong to the next civil day of the smoking day.
  const targetDate = new Date(
    currentSmokingDayStart.getFullYear(),
    currentSmokingDayStart.getMonth(),
    currentSmokingDayStart.getDate(),
    previousDate.getHours(),
    previousDate.getMinutes(),
    0,
    0
  );

  if (previousDate.getHours() < 4) {
    targetDate.setDate(targetDate.getDate() + 1);
  }

  // Signed difference is NOW - yesterday's projected target time.
  // Negative = target is still ahead (good / green).
  // Positive = target time has already passed (red).
  const delta = Math.floor((nowTimestamp.value - targetDate.getTime()) / 60000);

  return {
    ordinal: formatCigaretteOrdinal(targetIndex),
    previousTime: formatPreviousTime(previousEvent),
    deltaLabel: `${delta >= 0 ? "+" : ""}${delta} min`,
    deltaClass:
      delta < 0
        ? "font-medium text-red-600"
        : delta > 0
          ? "font-medium text-green-600"
          : "font-medium text-neutral-500",
  };
});

const timeSinceLast = ref(null);

const updateTimeSinceLast = () => {
  const filtered = filteredEvents.value;
  if (filtered.length === 0) {
    timeSinceLast.value = null;
  } else {
    const last = filtered[filtered.length - 1];
    timeSinceLast.value = Math.floor((Date.now() - last) / 60000);
  }
};

const shareUrl = computed(() => {
  const userName = localStorage.getItem("userName") || "John Doe";
  return `${window.location.origin}/share?name=${encodeURIComponent(
    userName
  )}&count=${count.value}&taxed=${taxedCount.value}&last=${timeSinceLast.value || 0}`;
});

const share = () => {
  if (navigator.share) {
    navigator
      .share({
        title: "CigTracker",
        text: "Voici mon suivi des cigarettes fumées.",
        url: shareUrl.value,
      })
      .catch((err) => {
        // alert("Erreur lors du partage : " + err.message);
      });
  } else {
    navigator.clipboard.writeText(shareUrl.value);
    // alert("Lien copié dans le presse-papiers !");
  }
};

onMounted(() => {
  updateEvents();
  updateTimeSinceLast();
  const interval = setInterval(() => {
    nowTimestamp.value = Date.now();
    updateTimeSinceLast();
  }, 60000);

  // Listen for storage changes from other tabs
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY_TAXED) {
      taxedEvents.value = JSON.parse(localStorage.getItem(STORAGE_KEY_TAXED)) || [];
    }
    if (e.key === STORAGE_KEY) {
      events.value = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      updateTimeSinceLast();
    }
  });

  onBeforeUnmount(() => clearInterval(interval));
});

</script>
