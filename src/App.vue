<script setup>
import { computed, watch, onUnmounted, ref } from "vue";
import { useRoute } from "vue-router";
import Header from "./components/Header.vue";
import BottomNav from "./components/BottomNav.vue";
import UpdatePopup from "./components/UpdatePopup.vue";
import { useAppVersion } from "./composables/useAppVersion";

const route = useRoute();
const isSharePage = computed(() => route.path === "/share");

const { version, updateAvailable, reloadApp } = useAppVersion();

// Contrôle l'affichage du popup (masqué si l'utilisateur clique "Plus tard")
const showUpdatePopup = ref(true);

let autoReloadTimer = null;

watch(
  updateAvailable,
  (isAvailable) => {
    if (isAvailable && !autoReloadTimer) {
      showUpdatePopup.value = true;
      autoReloadTimer = setTimeout(() => {
        reloadApp();
      }, 3000);
    }
  },
  { immediate: true }
);

const dismissUpdate = () => {
  showUpdatePopup.value = false;
  if (autoReloadTimer) {
    clearTimeout(autoReloadTimer);
    autoReloadTimer = null;
  }
};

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

    <!-- Mise à jour disponible : popup design aligné avec l'app -->
    <UpdatePopup
      v-if="showUpdatePopup && updateAvailable"
      :update-available="updateAvailable"
      :version="version"
      @dismiss="dismissUpdate"
    />
  </div>
</template>
