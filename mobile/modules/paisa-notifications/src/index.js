import { requireNativeModule } from 'expo-modules-core';

const PaisaNotifications = requireNativeModule('PaisaNotifications');

export async function isPermissionGranted() {
  return PaisaNotifications.isPermissionGranted();
}
export async function openNotificationSettings() {
  return PaisaNotifications.openNotificationSettings();
}
export async function getPendingTransactions() {
  return PaisaNotifications.getPendingTransactions();
}
export async function acknowledge(ids) {
  return PaisaNotifications.acknowledge(ids);
}
export function addListener(cb) {
  return PaisaNotifications.addListener('onTransactionDetected', cb);
}
export default PaisaNotifications;
