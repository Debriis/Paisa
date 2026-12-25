import * as SecureStore from 'expo-secure-store';

export async function getItem(key) {
  try {
    return await SecureStore.getItemAsync(key);
  } catch (e) {
    return null;
  }
}

export async function setItem(key, value) {
  await SecureStore.setItemAsync(key, value);
}

export async function removeItem(key) {
  await SecureStore.deleteItemAsync(key);
}