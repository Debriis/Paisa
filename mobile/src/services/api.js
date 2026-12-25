import {signalJelly} from '../motion/events';
import * as authStorage from './authStorage';
import { API_BASE_URL } from '../config/apiConfig';

const BASE = API_BASE_URL;

async function getToken() { return authStorage.getToken(); }
async function setToken(t) { return authStorage.setToken(t); }
async function clearToken() { return authStorage.clearToken(); }

async function request(path, { method = 'GET', body, headers = {}, binary = false } = {}) {
  if (!/^https?:\/\//.test(BASE)) throw new Error('Set EXPO_PUBLIC_API_URL in mobile/.env and reload Metro.');
  const token = await getToken();
  const multipart = body instanceof FormData;
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        ...(multipart ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: multipart ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error(`Cannot reach PAISA backend at ${BASE}. Check EXPO_PUBLIC_API_URL and your network. (${e && e.message ? e.message : 'network error'})`);
  }
  if (binary && res.ok) return res.arrayBuffer();
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (res.status === 401 && token && !path.startsWith('/auth/') && await getToken() === token) {
    await clearToken();
    const { router } = require('expo-router');
    router.replace('/account');
  }
  if (!res.ok) throw new Error((data && data.error) || res.statusText || `HTTP ${res.status}`);
  if(method==="POST" && path==="/transactions") signalJelly("spend","success");
  if(method==="POST" && path.startsWith("/jars/")) signalJelly("save","celebration");
  return data;
}

export const api = {
  health: () => request('/health'),
  ingest: transactions => request('/transactions/ingest', { method: 'POST', body: { transactions } }),
  uploadStatement: body => request('/statements/upload', { method: 'POST', body }),
  transcribe: body => request('/agent/transcribe', { method: 'POST', body }),
  getBaseUrl: () => BASE,
  getToken, setToken, clearToken,
  register: (email, password, full_name) => request('/auth/register', { method: 'POST', body: { email, password, full_name } }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  profile: () => request('/profile'),
  onboardingTurn: body => request('/profile/onboarding/turn', { method: 'POST', body }),
  onboarding: (data) => request('/profile/onboarding', { method: 'POST', body: data }),
  updateProfile: (data) => request('/profile', { method: 'PUT', body: data }),
  balance: () => request('/transactions/balance'),
  transactions: (q = '') => request('/transactions' + (q ? '?' + q : '')),
  addTransaction: (data) => request('/transactions', { method: 'POST', body: data }),
  updateTransaction: (id, data) => request(`/transactions/${id}`, { method: 'PUT', body: data }),
  deleteTransaction: (id) => request(`/transactions/${id}`, { method: 'DELETE' }),
  categories: () => request('/transactions/categories'),
  budgets: () => request('/budgets'),
  budgetStatus: () => request('/budgets/status'),
  upsertBudget: (data) => request('/budgets', { method: 'POST', body: data }),
  deleteBudget: (id) => request(`/budgets/${id}`, { method: 'DELETE' }),
  jars: () => request('/jars'),
  transfer: (data) => request('/jars/transfer', { method: 'POST', body: data }),
  addToSavings: (amount) => request('/jars/add-to-savings', { method: 'POST', body: { amount } }),
  jarHistory: () => request('/jars/history'),
  goals: () => request('/goals'),
  createGoal: (data) => request('/goals', { method: 'POST', body: data }),
  updateGoal: (id, data) => request(`/goals/${id}`, { method: 'PUT', body: data }),
  deleteGoal: (id) => request(`/goals/${id}`, { method: 'DELETE' }),
  simulate: (amount,category) => request('/simulation', { method: 'POST', body: { amount,category } }),
  reportWeekly: () => request('/reports/weekly'),
  reportMonthly: () => request('/reports/monthly'),
  agentChat: (message, confirmed, pendingAction, language_code) => request('/agent/chat', { method: 'POST', body: { message, confirmed, pendingAction, language_code } }),
  agentHistory:()=>request('/agent/history'),
  agentStatus: () => request('/agent/status'),
  speak: (text, language_code, speaker = 'ritu') => request('/agent/speak', { method: 'POST', body: { text, language_code, speaker } }),
  exportXlsx: () => request('/export/xlsx', { binary: true }),
  commitImport: (transactions) => request('/statements/commit', { method: 'POST', body: { transactions } }),
};
export default api;
