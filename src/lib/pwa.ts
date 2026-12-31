// Service worker registration and update flow, wired to the injectManifest build from src/sw.ts.
// Kept dependency-free (no virtual modules) so Vitest/jsdom never needs PWA plugin globals.

let waitingWorker: ServiceWorker | null = null;
let updateRequested = false;
let reloading = false;

export interface PwaCallbacks {
  onUpdateReady: () => void;
  onOfflineReady?: () => void;
}

export function isPwaSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

export async function registerAppServiceWorker(callbacks: PwaCallbacks): Promise<ServiceWorkerRegistration | null> {
  if (!import.meta.env.PROD || !isPwaSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });

    const trackInstalling = (worker: ServiceWorker | null) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          waitingWorker = worker;
          callbacks.onUpdateReady();
        } else if (worker.state === 'activated' && !navigator.serviceWorker.controller) {
          callbacks.onOfflineReady?.();
        }
      });
    };

    if (registration.waiting && navigator.serviceWorker.controller) {
      waitingWorker = registration.waiting;
      callbacks.onUpdateReady();
    }
    trackInstalling(registration.installing);
    registration.addEventListener('updatefound', () => trackInstalling(registration.installing));

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateRequested && !reloading) {
        reloading = true;
        window.location.reload();
      }
    });

    // Check for updates when the tab becomes visible again (no background polling).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
    });

    return registration;
  } catch (err) {
    console.warn('Service worker registration failed', err);
    return null;
  }
}

export function applyServiceWorkerUpdate(): void {
  updateRequested = true;
  if (waitingWorker) {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  } else {
    window.location.reload();
  }
}
