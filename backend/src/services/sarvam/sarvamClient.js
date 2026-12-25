const env = require('../../config/env');
const axios = require('axios');
const fs = require('fs');

function hasKey() { return !!env.sarvam.apiKey; }
function headers(extra = {}) {
  const h = { 'api-subscription-key': env.sarvam.apiKey, ...extra };
  return h;
}

async function chat(messages, { model, tools, tool_choice, temperature, timeout = 60000 } = {}) {
  if (!hasKey()) throw new Error('SARVAM_API_KEY not set');
  const url = `${env.sarvam.baseUrl}/v2/chat/completions`;
  const body = {
    model: model || env.sarvam.model105b,
    messages,
  };
  if (tools) body.tools = tools;
  if (tool_choice) body.tool_choice = tool_choice;
  if (temperature !== undefined) body.temperature = temperature;
  const r = await axios.post(url, body, { headers: headers({ 'Content-Type': 'application/json' }), timeout });
  return r.data;
}

async function stt(audioBuffer, filename = 'audio.wav', { model, mode = 'transcribe', language_code, contentType = 'audio/wav' } = {}) {
  if (!hasKey()) throw new Error('SARVAM_API_KEY not set');
  const FormData = require('form-data');
  const form = new FormData();
  form.append('file', audioBuffer, { filename, contentType });
  form.append('model', model || env.sarvam.stt || 'saaras:v4');
  form.append('mode', mode);
  if (language_code) form.append('language_code', language_code);
  const r = await axios.post(`${env.sarvam.baseUrl}/speech-to-text`, form, {
    headers: { ...headers(), ...form.getHeaders() },
    timeout: 60000,
    maxBodyLength: Infinity,
  });
  return r.data;
}

async function tts(text, { model, speaker, language_code = 'en-IN', pace } = {}) {
  if (!hasKey()) throw new Error('SARVAM_API_KEY not set');
  const body = {
    text,
    language_code: language_code || 'en-IN',
    speaker: speaker || 'shubh',
    model: model || env.sarvam.tts || 'bulbul:v3',
  };
  if (pace) body.pace = pace;
  const r = await axios.post(`${env.sarvam.baseUrl}/text-to-speech`, body, {
    headers: headers({ 'Content-Type': 'application/json' }),
    timeout: 60000,
  });
  return r.data; // { audios: [base64] }
}

async function decide(state, questions, { model } = {}) {
  const m = model || env.sarvam.prism || 'sarvam-prism';
  if (!hasKey()) throw new Error('SARVAM_API_KEY not set');
  const r = await axios.post(`${env.sarvam.baseUrl}/v2/systemone`, {
    model: m, state, questions,
  }, { headers: headers({ 'Content-Type': 'application/json' }), timeout: 60000 });
  return r.data;
}

// Document AI: submit extract job and poll
async function docAiParse(filePath, { output_format = 'md', language = 'en-IN' } = {}) {
  if (!hasKey()) throw new Error('SARVAM_API_KEY not set');
  const FormData = require('form-data');
  const form = new FormData();
  form.append('file', fs.createReadStream(filePath));
  form.append('output_format', output_format);
  form.append('language', language);
  const submit = await axios.post(`${env.sarvam.baseUrl}/doc-ai/v1/job/parse`, form, {
    headers: { ...headers(), ...form.getHeaders() },
    timeout: 60000,
  });
  const jobId = submit.data.job_id;
  // poll status
  const deadline = Date.now() + 120000;
  let completed=false;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 2000));
    const st = await axios.get(`${env.sarvam.baseUrl}/doc-ai/v1/job/${jobId}/status`, { headers: headers(), timeout: 30000 });
    const status = st.data.status;
    if (status === 'completed' || status === 'partially_completed') {completed=true;break;}
    if (status === 'failed' || status === 'rejected') throw new Error('DocAI job failed: ' + status);
  }
  if (!completed) throw Object.assign(new Error("Document processing timed out"),{status:504});
  const res = await axios.get(`${env.sarvam.baseUrl}/doc-ai/v1/job/${jobId}/results`, { headers: headers(), timeout: 30000 });
  return res.data;
}

module.exports = { hasKey, chat, stt, tts, decide, docAiParse };
