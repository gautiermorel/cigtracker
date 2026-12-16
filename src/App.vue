<script setup>
import { computed, watch, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import Header from "./components/Header.vue";
import BottomNav from "./components/BottomNav.vue";
import { useAppVersion } from "./composables/useAppVersion";

const route = useRoute();
const isSharePage = computed(() => route.path === "/share");

const { version, updateAvailable, reloadApp } = useAppVersion();

// Rechargement automatique quand une nouvelle version est détectée.
// Aucun clic manuel n'est nécessaire : la page se recharge seule après un
// court délai pour laisser le temps de lire l'information.
let autoReloadTimer = null;

watch(
  updateAvailable,
  (isAvailable) => {
    if (isAvailable && !autoReloadTimer) {
      autoReloadTimer = setTimeout(() => {
        reloadApp();
      }, 3000);
    }
  },
  { immediate: true }
);

onUnmounted(() => {
  if (autoReloadTimer) {
    clearTimeout(autoReloadTimer);
    autoReloadTimer = null;
  }
});
</script>

<template>
  <div class="bg-neutral-100 relative min-h-screen">
    <!-- Header caché sur /share -->
    <Header v-if="!isSharePage" />

    <div :class="!isSharePage ? 'px-6' : ''">
      <router-view />
    </div>

    <!-- BottomNav caché sur /share -->
    <BottomNav v-if="!isSharePage" />

    <!-- Mise à jour disponible : toast non bloquant + rechargement automatique -->
    <transition name="fade">
      <div
        v-if="updateAvailable"
        class="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm shadow-lg"
      >
        <div class="flex items-center gap-2">
          <span>{{ $t("newVersionAvailable") }}</span>
          <span v-if="version" class="font-medium">({{ version }})</span>
        </div>
        <div class="text-xs text-amber-700">
          {{ $t("updateAutoReload") }}
        </div>
        <button
          @click="reloadApp"
          class="text-amber-700 underline text-xs font-medium hover:text-amber-800"
        >
          {{ $t("refreshNow") }}
        </button>
      </div>
    </transition>
  </div>
</template>
