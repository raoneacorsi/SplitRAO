import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  initializeAuth, connectAuthEmulator, browserPopupRedirectResolver,
  browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { emulators, firebaseConfig } from "./environment.js";

export const app = emulators ? initializeApp(firebaseConfig, firebaseConfig.projectId) : initializeApp(firebaseConfig);
// A mesma ordem em todas as abas evita mover uma sessão persistente ativa de localStorage para IndexedDB.
export const auth = initializeAuth(app, {
  persistence: [browserLocalPersistence, browserSessionPersistence, indexedDBLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver
});
if (emulators) connectAuthEmulator(auth, emulators.authUrl, { disableWarnings: true });
