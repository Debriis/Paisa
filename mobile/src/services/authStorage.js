import { getItem, setItem, removeItem } from './storage';

const TOKEN_KEY = 'paisa_token';

export async function getToken() {
  return getItem(TOKEN_KEY);
}

export async function setToken(token) {
  if (token == null) {
    await removeItem(TOKEN_KEY);
    return;
  }
  await setItem(TOKEN_KEY, String(token));
}

export async function clearToken() {
  await removeItem(TOKEN_KEY);
}

export default { getToken, setToken, clearToken, TOKEN_KEY };