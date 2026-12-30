import { initializeApp } from "firebase/app";

// Firebase web configuration is public project identification, not an admin credential.
export const app = initializeApp({
  apiKey: "AIzaSyDiR6Ke73nqtug4WHrqRK8W-zrMu2CGX-c",
  authDomain: "the-stronger-me.firebaseapp.com",
  projectId: "the-stronger-me",
  storageBucket: "the-stronger-me.firebasestorage.app",
  messagingSenderId: "1002022559862",
  appId: "1:1002022559862:web:6005f2c385c05c97d5ff57",
  measurementId: "G-7BE4PG9PEW",
});

// Health records stay on this device. Analytics is separately opt-in.
export async function enableAnalytics() {
  const { getAnalytics, isSupported, setAnalyticsCollectionEnabled } =
    await import("firebase/analytics");
  if (await isSupported()) {
    setAnalyticsCollectionEnabled(getAnalytics(app), true);
    return true;
  }
  return false;
}
