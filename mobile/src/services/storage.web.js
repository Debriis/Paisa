// Browser storage for the development web app. This is session-scoped and is not
// equivalent to encrypted native SecureStore. Never use it for long-term
// storage of sensitive financial credentials outside local development.
export async function getItem(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return window.sessionStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

export async function setItem(key, value) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, value);
  } catch (e) {
    // Ignore unavailable or quota-limited browser storage.
  }
}

export async function removeItem(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.removeItem(key);
  } catch (e) {
    // Ignore unavailable browser storage.
  }
}