"use client";
import { disableChatPushAction, getChatPushStateAction, initializeChatPushAction, registerChatPushAction } from "@/server/actions/chat-push";

function supported() {
  return typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}
export async function chatPushEnabled() {
  if (!supported() || Notification.permission !== "granted") return false;
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration || !await registration.pushManager.getSubscription()) return false;
  return (await getChatPushStateAction()).enabled;
}
export async function enableChatPush() {
  if (!supported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission;
  const publicKey = await initializeChatPushAction();
  if (!publicKey) return "error";
  await navigator.serviceWorker.register("/message-alert-sw.js");
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - publicKey.length % 4) % 4)), ch => ch.charCodeAt(0));
  if (subscription && subscription.options.applicationServerKey && !new Uint8Array(subscription.options.applicationServerKey).every((v, i) => v === key[i])) {
    await subscription.unsubscribe(); subscription = null;
  }
  const created = !subscription;
  subscription = subscription ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const data = subscription.toJSON();
  if (!await registerChatPushAction({ endpoint: subscription.endpoint, p256dh: data.keys?.p256dh, auth: data.keys?.auth })) {
    if (created) await subscription.unsubscribe().catch(() => false);
    return "error";
  }
  return "enabled";
}
export async function disableChatPush() {
  // First remove server binding; local unsubscribe is a second safety net.
  if (!await disableChatPushAction()) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) await subscription.unsubscribe();
  } catch { /* server binding already removed */ }
  return true;
}
