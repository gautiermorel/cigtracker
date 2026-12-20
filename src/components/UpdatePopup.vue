<template>
  <transition name="fade">
    <div
      v-if="updateAvailable"
      class="fixed inset-0 z-[50] flex items-center justify-center p-4 sm:p-6"
    >
      <!-- Backdrop subtil et flouté -->
      <div
        class="absolute inset-0 bg-black/30 backdrop-blur-sm"
        @click="$emit('dismiss')"
      />

      <!-- Carte de notification -->
      <div
        class="relative z-[51] w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-2xl p-6"
      >
        <div class="flex flex-col items-center text-center space-y-4">
          <!-- Icône de refresh dans la couleur thème -->
          <div
            :style="{ backgroundColor: themeColor }"
            class="w-12 h-12 rounded-xl flex items-center justify-center shadow-md"
          >
            <RefreshCw class="w-6 h-6 text-white" />
          </div>

          <!-- Titre -->
          <h3 class="text-lg font-semibold text-neutral-900">
            {{ $t("newVersionAvailable") }}
          </h3>

          <!-- Numéro de version -->
          <p v-if="version" class="text-xs text-neutral-400">
            v{{ version }}
          </p>

          <!-- Message explicatif -->
          <p class="text-sm text-neutral-600 leading-relaxed">
            {{ $t("updateAutoReload") }}
          </p>

          <!-- Boutons d'action -->
          <div class="flex flex-col sm:flex-row gap-3 w-full mt-2">
            <button
              @click="onRefresh"
              :style="{ backgroundColor: themeColor }"
              class="flex-1 text-white px-4 py-3 rounded-xl font-medium transition duration-200 hover:opacity-90 flex items-center justify-center gap-2 active:scale-95"
            >
              <RefreshCw class="w-4 h-4" />
              {{ $t("refreshNow") }}
            </button>

            <button
              @click="$emit('dismiss')"
              class="flex-1 text-neutral-500 hover:text-neutral-900 px-4 py-3 rounded-xl border border-neutral-200 font-medium transition duration-200 hover:bg-neutral-50 active:scale-95"
            >
              {{ $t("later") }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { RefreshCw } from "lucide-vue-next";

defineProps({
  updateAvailable: {
    type: Boolean,
    default: false,
  },
  version: {
    type: [String, Number],
    default: null,
  },
});

const themeColor = localStorage.getItem("themeColor") || "#ef4444";

const onRefresh = () => {
  window.location.reload();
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