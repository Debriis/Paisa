export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
if (__DEV__) console.info('[PAISA] API origin:', API_BASE_URL || 'missing');
