import { ref } from "vue";
import { useRegisterSW } from "virtual:pwa-register/vue";

export function useAppVersion() {
  const version = ref(null);

  const { needRefresh, updateServiceWorker } = useRegisterSW();

  // Le Service Worker signale qu une nouvelle version est prete a etre installee.
  const updateAvailable = needRefresh;

  // Numero de version affiche (a titre informatif uniquement, best-effort).
  fetch("/version.json", { cache: "no-store" })
    .then((res) => res.json())
    .then(({ version: latestVersion }) => {
      version.value = latestVersion;
    })
    .catch(() => {
      // version.json est optionnel ; la version reste inconnue.
    });

  const reloadApp = async () => {
    // Demande au Service Worker en attente de passer l etape "waiting" et de
    // s activer. Une fois actif, il recharge la page avec les nouveaux assets.
    await updateServiceWorker();
  };

  return {
    version,
    updateAvailable,
    reloadApp,
  };
}
