<template>
  <div
    class="pt-24 max-w-xl mx-auto bg-neutral-100 min-h-screen space-y-8 pb-28"
  >
    <!-- Current Price -->
    <section class="bg-white p-4 rounded-lg shadow">
      <h3 class="text-lg font-medium text-neutral-800 mb-3">
        {{ $t("pricing.currentPrice") }}
      </h3>
      <div class="flex items-center gap-4">
        <div class="text-3xl font-bold text-neutral-900">
          {{ currentPriceFormatted }}
        </div>
        <div class="text-sm text-neutral-500">
          <span v-if="currentPriceSource === 'rule'"
            >{{ $t("pricing.fromRule") }}</span
          >
          <span v-else class="text-amber-600"
            >{{ $t("pricing.fallbackWarning") }}</span
          >
        </div>
      </div>
      <p v-if="currentRule" class="text-xs text-neutral-500 mt-1">
        {{ $t("pricing.effectiveSince") }} {{ formatDate(currentRule.effectiveFrom) }}<span
          v-if="currentRule.note"
          class="ml-2"
        >— {{ currentRule.note }}</span
        >
      </p>
      <p v-else-if="hasRules" class="text-xs text-amber-600 mt-1">
        {{ $t("pricing.noRuleForToday") }}
      </p>
      <p v-else class="text-xs text-neutral-500 mt-1">
        {{ $t("pricing.noRulesYet") }}
      </p>
    </section>

    <!-- Price Rules -->
    <section class="bg-white p-4 rounded-lg shadow">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-lg font-medium text-neutral-800">
          {{ $t("pricing.rules") }}
        </h3>
        <button
          @click="openRuleModal(null)"
          class="text-sm text-blue-600 hover:underline"
        >
          {{ $t("pricing.addRule") }}
        </button>
      </div>

      <ul v-if="hasRules" class="space-y-2">
        <li
          v-for="rule in rules"
          :key="rule.id"
          class="flex items-center justify-between p-3 border border-neutral-200 rounded-lg"
        >
          <div>
            <div class="font-medium text-neutral-900">
              {{ formatCurrency(rule.unitPriceCents) }} / cig
            </div>
            <div class="text-xs text-neutral-500">
              {{ $t("pricing.effectiveFrom") }} {{ formatDate(rule.effectiveFrom) }}
              <span v-if="rule.note" class="ml-2">— {{ rule.note }}</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              @click="openRuleModal(rule)"
              class="text-sm text-blue-600 hover:underline"
            >
              {{ $t("pricing.editRule") }}
            </button>
            <button
              @click="confirmDeleteRule(rule)"
              class="text-sm text-red-600 hover:underline"
            >
              {{ $t("pricing.deleteRule") }}
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="text-sm text-neutral-500 text-center py-4">
        {{ $t("pricing.noRulesYet") }}
      </p>
    </section>

    <!-- Purchases -->
    <section class="bg-white p-4 rounded-lg shadow">
      <div class="flex items-center justify-between mb-4">
        <h3 class="text-lg font-medium text-neutral-800">
          {{ $t("pricing.purchases") }}
        </h3>
        <button
          @click="openPurchaseModal(null)"
          class="text-sm text-blue-600 hover:underline"
        >
          {{ $t("pricing.addPurchase") }}
        </button>
      </div>

      <ul v-if="hasPurchases" class="space-y-2">
        <li
          v-for="purchase in purchases"
          :key="purchase.id"
          class="flex items-center justify-between p-3 border border-neutral-200 rounded-lg"
        >
          <div>
            <div class="font-medium text-neutral-900">
              {{ purchase.quantity }} cigs × {{ formatCurrency(purchase.unitPriceCents) }} = {{ formatCurrency(purchase.quantity * purchase.unitPriceCents) }}
            </div>
            <div class="text-xs text-neutral-500">
              {{ $t("pricing.purchasedAt") }} {{ formatDate(purchase.purchasedAt) }}
              <span v-if="purchase.comment" class="ml-2">— {{ purchase.comment }}</span>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <button
              @click="openPurchaseModal(purchase)"
              class="text-sm text-blue-600 hover:underline"
            >
              {{ $t("pricing.editPurchase") }}
            </button>
            <button
              @click="confirmDeletePurchase(purchase)"
              class="text-sm text-red-600 hover:underline"
            >
              {{ $t("pricing.deletePurchase") }}
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="text-sm text-neutral-500 text-center py-4">
        {{ $t("pricing.noPurchasesYet") || "No purchases yet." }}
      </p>
    </section>

    <!-- Total Cost Summary -->
    <section
      v-if="hasRules || hasPurchases"
      class="bg-white p-4 rounded-lg shadow"
    >
      <h3 class="text-lg font-medium text-neutral-800 mb-3">
        {{ $t("pricing.totalCost") }}
      </h3>
      <div class="space-y-2 text-sm">
        <div class="flex justify-between">
          <span>{{ $t("pricing.defaultCost") }}</span>
          <strong>{{ formatCurrency(grandTotal.defaultCostCents) }}</strong>
        </div>
        <div class="flex justify-between">
          <span>{{ $t("pricing.purchasesCost") }}</span>
          <strong>{{ formatCurrency(grandTotal.purchasesTotalCents) }}</strong>
        </div>
        <div class="flex justify-between border-t pt-2">
          <span>{{ $t("pricing.totalCost") }}</span>
          <strong class="text-lg">{{ formatCurrency(grandTotal.grandTotalCents) }}</strong>
        </div>
        <div v-if="mode === 'fifo'" class="text-xs text-neutral-500 space-y-1">
          <div>{{ $t("pricing.totalCigarettes") }}: {{ grandTotal.totalCigarettes }}</div>
          <div>{{ $t("pricing.coveredByPurchases") }}: {{ grandTotal.coveredByPurchases }}</div>
          <div>{{ $t("pricing.uncoveredCount") }}: {{ grandTotal.uncoveredCount }}</div>
          <div>{{ $t("pricing.uncoveredCost") }}: {{ formatCurrency(grandTotal.uncoveredCostCents) }}</div>
        </div>
      </div>
    </section>

    <!-- General Settings -->
    <section class="bg-white p-4 rounded-lg shadow mt-6 space-y-4">
      <label
        for="nicotine"
        class="block text-sm font-medium text-neutral-700 mb-2"
      >
        {{ $t("nicotinePerCig") }}
      </label>
      <input
        id="nicotine"
        type="number"
        step="0.1"
        min="0"
        v-model="nicotine"
        class="w-full px-3 py-2 border border-neutral-300 rounded-md"
      />

      <label
        for="dailyGoal"
        class="block text-sm font-medium text-neutral-700 mt-4 mb-2"
      >
        {{ $t("objectivePerDay") }}
      </label>
      <input
        id="dailyGoal"
        type="number"
        min="0"
        v-model="dailyGoal"
        class="w-full px-3 py-2 border border-neutral-300 rounded-md"
      />

      <!-- Color thresholds -->
      <label
        for="shortIntervalThreashold"
        class="block text-sm font-medium text-neutral-700 mt-4 mb-2"
      >
        {{ $t("shortIntervalThreashold") }}
      </label>
      <div class="flex">
        <input
          id="shortIntervalThreashold"
          type="number"
          min="1"
          v-model="shortIntervalThreashold"
          class="w-full px-3 py-2 border border-neutral-300 rounded-md mr-2"
        />
        <input
          v-model="colorShortIntervalThreashold"
          type="color"
          class="w-12 h-10 p-0 border border-neutral-300 rounded-md"
        />
      </div>

      <label
        for="mediumIntervalThreashold"
        class="block text-sm font-medium text-neutral-700 mt-4 mb-2"
      >
        {{ $t("mediumIntervalThreashold") }}
      </label>
      <div class="flex">
        <input
          id="mediumIntervalThreashold"
          type="number"
          :min="shortIntervalThreashold"
          v-model="mediumIntervalThreashold"
          class="w-full px-3 py-2 border border-neutral-300 rounded-md mr-2"
        />
        <input
          v-model="colorMediumIntervalThreashold"
          type="color"
          class="w-12 h-10 p-0 border border-neutral-300 rounded-md"
        />
      </div>
      <label
        for="longIntervalThreashold"
        class="block text-sm font-medium text-neutral-700 mt-4 mb-2"
      >
        {{ $t("longIntervalThreashold") }}
      </label>

      <div class="flex">
        <input
          id="longIntervalThreashold"
          type="number"
          disabled
          :value="mediumIntervalThreashold + 1"
          class="w-full px-3 py-2 border border-neutral-300 rounded-md mr-2"
        />
        <input
          v-model="colorLongIntervalThreashold"
          type="color"
          class="w-12 h-10 p-0 border border-neutral-300 rounded-md"
        />
      </div>

      <div class="flex items-center mt-4">
        <input
          id="enablePreviousDayComparison"
          type="checkbox"
          v-model="enablePreviousDayComparison"
          class="mr-2"
        />
        <label for="enablePreviousDayComparison" class="text-sm text-neutral-700">
          {{ $t("enablePreviousDayComparison") }}
        </label>
      </div>

      <button
        @click="save"
        :style="{ backgroundColor: themeColor }"
        class="w-full mt-4 text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-md font-medium transition"
      >
        {{ $t("save") }}
      </button>

      <transition name="fade">
        <p v-if="saved" class="text-sm text-green-600 mt-3">
          {{ $t("saved") }}
        </p>
      </transition>
    </section>

    <div class="text-sm text-neutral-500 mt-6">
      {{ $t("appVersion") }} : <strong>{{ version }}</strong>
    </div>

    <!-- Rule Modal -->
    <transition name="fade">
      <div
        v-if="showRuleModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      >
        <div class="bg-white rounded-xl p-6 w-full max-w-md space-y-4">
          <h3 class="text-lg font-semibold">
            {{ editingRule ? $t("pricing.editRule") : $t("pricing.addRule") }}
          </h3>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.pricePerCigarette") }}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              v-model="ruleForm.price"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.effectiveFrom") }}
            </label>
            <input
              type="date"
              v-model="ruleForm.effectiveFrom"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.note") }}
            </label>
            <input
              type="text"
              v-model="ruleForm.note"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div class="flex gap-2 pt-2">
            <button
              @click="closeRuleModal"
              class="flex-1 px-4 py-2 border border-neutral-300 rounded-md text-neutral-700"
            >
              {{ $t("cancel") || "Cancel" }}
            </button>
            <button
              @click="saveRule"
              :style="{ backgroundColor: themeColor }"
              class="flex-1 px-4 py-2 text-white rounded-md"
            >
              {{ $t("save") }}
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Purchase Modal -->
    <transition name="fade">
      <div
        v-if="showPurchaseModal"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      >
        <div class="bg-white rounded-xl p-6 w-full max-w-md space-y-4">
          <h3 class="text-lg font-semibold">
            {{ editingPurchase ? $t("pricing.editPurchase") : $t("pricing.addPurchase") }}
          </h3>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.purchasedAt") }}
            </label>
            <input
              type="date"
              v-model="purchaseForm.purchasedAt"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.quantity") }}
            </label>
            <input
              type="number"
              min="1"
              v-model.number="purchaseForm.quantity"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.purchasePrice") }}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              v-model="purchaseForm.unitPrice"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label class="block text-sm font-medium text-neutral-700 mb-1">
              {{ $t("pricing.comment") }}
            </label>
            <input
              type="text"
              v-model="purchaseForm.comment"
              class="w-full px-3 py-2 border border-neutral-300 rounded-md"
            />
          </div>
          <div class="flex gap-2 pt-2">
            <button
              @click="closePurchaseModal"
              class="flex-1 px-4 py-2 border border-neutral-300 rounded-md text-neutral-700"
            >
              {{ $t("cancel") || "Cancel" }}
            </button>
            <button
              @click="savePurchase"
              :style="{ backgroundColor: themeColor }"
              class="flex-1 px-4 py-2 text-white rounded-md"
            >
              {{ $t("save") }}
            </button>
          </div>
        </div>
      </div>
    </transition>

    <!-- Export/Import Modal -->
    <transition name="fade">
      <div
        v-if="showExportImport"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      >
        <div class="bg-white rounded-xl p-6 w-full max-w-md space-y-4">
          <h3 class="text-lg font-semibold">
            {{ $t("pricing.exportImport") }}
          </h3>
          <div class="space-y-3">
            <button
              @click="doExport"
              :style="{ backgroundColor: themeColor }"
              class="w-full px-4 py-2 text-white rounded-md"
            >
              {{ $t("pricing.exportData") }}
            </button>
            <div>
              <label class="block text-sm font-medium text-neutral-700 mb-1">
                {{ $t("pricing.importData") }}
              </label>
              <textarea
                v-model="importJson"
                rows="6"
                class="w-full px-3 py-2 border border-neutral-300 rounded-md text-sm font-mono"
                placeholder="Paste exported JSON here..."
              ></textarea>
            </div>
            <div class="flex gap-2">
              <button
                @click="doImport"
                :style="{ backgroundColor: themeColor }"
                class="flex-1 px-4 py-2 text-white rounded-md"
              >
                {{ $t("import") }}
              </button>
              <button
                @click="showExportImport = false"
                class="flex-1 px-4 py-2 border border-neutral-300 rounded-md text-neutral-700"
              >
                {{ $t("cancel") || "Cancel" }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { usePricing } from "../composables/usePricing.js";
import { useAppVersion } from "../composables/useAppVersion.js";
import { useI18n } from "vue-i18n";
import { DateTime } from "luxon";

const { version } = useAppVersion({ checkInterval: 0 });
const { t } = useI18n();

// Pricing composable
const {
  rules,
  purchases,
  mode,
  hasRules,
  hasPurchases,
  currentPriceCents,
  currentPriceEuros,
  currentPriceFormatted,
  currentPriceSource,
  currentRule,
  formatCurrency,
  addPriceRule,
  updatePriceRule,
  deletePriceRule,
  addPurchase,
  updatePurchase,
  deletePurchase,
  resetAll,
  exportData,
  importData,
  calculateGrandTotal,
  todayLocal,
  formatLocalDate,
} = usePricing();

// Pricing modals
const showRuleModal = ref(false);
const showPurchaseModal = ref(false);
const showExportImport = ref(false);
const editingRule = ref(null);
const editingPurchase = ref(null);
const ruleForm = ref({ price: "", effectiveFrom: "", note: "" });
const purchaseForm = ref({
  purchasedAt: "",
  quantity: 20,
  unitPrice: "",
  comment: "",
});
const importJson = ref("");

// Computed
const grandTotal = computed(() => {
  const regularEvents = JSON.parse(localStorage.getItem("smokeEvents")) || [];
  const taxedEvents = JSON.parse(localStorage.getItem("smokeEventsTaxed")) || [];
  return calculateGrandTotal(regularEvents, taxedEvents);
});

// Date formatting
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  return DateTime.fromFormat(dateStr, "yyyy-MM-dd").toFormat("dd/MM/yyyy");
};

// Rule Modal
const openRuleModal = (rule) => {
  editingRule.value = rule;
  if (rule) {
    ruleForm.value = {
      price: (rule.unitPriceCents / 100).toFixed(2),
      effectiveFrom: rule.effectiveFrom,
      note: rule.note || "",
    };
  } else {
    ruleForm.value = {
      price: "",
      effectiveFrom: todayLocal(),
      note: "",
    };
  }
  showRuleModal.value = true;
};

const closeRuleModal = () => {
  showRuleModal.value = false;
  editingRule.value = null;
  ruleForm.value = { price: "", effectiveFrom: "", note: "" };
};

const saveRule = () => {
  const priceCents = Math.round(parseFloat(ruleForm.value.price) * 100);
  if (isNaN(priceCents) || priceCents < 0) return;

  if (editingRule.value) {
    updatePriceRule(editingRule.value.id, {
      unitPriceCents: priceCents,
      effectiveFrom: ruleForm.value.effectiveFrom,
      note: ruleForm.value.note,
    });
  } else {
    addPriceRule(priceCents, ruleForm.value.effectiveFrom, ruleForm.value.note);
  }
  closeRuleModal();
};

// Purchase Modal
const openPurchaseModal = (purchase) => {
  editingPurchase.value = purchase;
  if (purchase) {
    purchaseForm.value = {
      purchasedAt: purchase.purchasedAt,
      quantity: purchase.quantity,
      unitPrice: (purchase.unitPriceCents / 100).toFixed(2),
      comment: purchase.comment || "",
    };
  } else {
    purchaseForm.value = {
      purchasedAt: todayLocal(),
      quantity: 20,
      unitPrice: "",
      comment: "",
    };
  }
  showPurchaseModal.value = true;
};

const closePurchaseModal = () => {
  showPurchaseModal.value = false;
  editingPurchase.value = null;
  purchaseForm.value = {
    purchasedAt: "",
    quantity: 20,
    unitPrice: "",
    comment: "",
  };
};

const savePurchase = () => {
  const unitPriceCents = Math.round(parseFloat(purchaseForm.value.unitPrice) * 100);
  const quantity = Math.max(1, Math.floor(purchaseForm.value.quantity));
  if (isNaN(unitPriceCents) || unitPriceCents < 0) return;

  if (editingPurchase.value) {
    updatePurchase(editingPurchase.value.id, {
      purchasedAt: purchaseForm.value.purchasedAt,
      quantity,
      unitPriceCents,
      comment: purchaseForm.value.comment,
    });
  } else {
    addPurchase(
      purchaseForm.value.purchasedAt,
      quantity,
      unitPriceCents,
      purchaseForm.value.comment
    );
  }
  closePurchaseModal();
};

// Delete confirmations
const confirmDeleteRule = (rule) => {
  if (confirm(t("pricing.confirmDeleteRule"))) {
    deletePriceRule(rule.id);
  }
};

const confirmDeletePurchase = (purchase) => {
  if (confirm(t("pricing.confirmDeletePurchase"))) {
    deletePurchase(purchase.id);
  }
};

// Export/Import
const doExport = () => {
  const data = exportData();
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cigtracker-pricing-${todayLocal()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  alert(t("pricing.exportSuccess"));
};

const doImport = () => {
  try {
    const data = JSON.parse(importJson.value);
    importData(data);
    alert(t("pricing.importSuccess"));
    importJson.value = "";
    showExportImport.value = false;
  } catch (e) {
    alert("Invalid JSON");
  }
};

const nicotine = ref(parseFloat(localStorage.getItem("nicotinePerCig")) || 0.8);
const dailyGoal = ref(parseInt(localStorage.getItem("dailyGoal")) || 10);
const shortIntervalThreashold = ref(
  parseInt(localStorage.getItem("shortIntervalThreashold")) || 30
);
const mediumIntervalThreashold = ref(
  parseInt(localStorage.getItem("mediumIntervalThreashold")) || 60
);
const themeColor = ref(localStorage.getItem("themeColor") || "#ef4444");

const colorShortIntervalThreashold = ref(
  localStorage.getItem("colorShortIntervalThreashold") || "#ef4444"
);
const colorMediumIntervalThreashold = ref(
  localStorage.getItem("colorMediumIntervalThreashold") || "#f97316"
);
const colorLongIntervalThreashold = ref(
  localStorage.getItem("colorLongIntervalThreashold") || "#3b82f6"
);

const enablePreviousDayComparison = ref(
  localStorage.getItem("enablePreviousDayComparison") !== "false"
);

const saved = ref(false);

const save = () => {
  localStorage.setItem("nicotinePerCig", nicotine.value);
  localStorage.setItem("dailyGoal", dailyGoal.value);
  localStorage.setItem(
    "shortIntervalThreashold",
    shortIntervalThreashold.value
  );
  localStorage.setItem(
    "mediumIntervalThreashold",
    mediumIntervalThreashold.value
  );
  localStorage.setItem(
    "colorShortIntervalThreashold",
    colorShortIntervalThreashold.value
  );
  localStorage.setItem(
    "colorMediumIntervalThreashold",
    colorMediumIntervalThreashold.value
  );
  localStorage.setItem(
    "colorLongIntervalThreashold",
    colorLongIntervalThreashold.value
  );
  localStorage.setItem("enablePreviousDayComparison", enablePreviousDayComparison.value);
  saved.value = true;
  setTimeout(() => (saved.value = false), 2000);
};
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
