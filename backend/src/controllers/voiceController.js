const { stt, tts, hasKey } = require('../services/sarvam/sarvamClient');

async function transcribe(req, res, next) {
  try {
    const contentType = req.file?.mimetype?.split(';')[0]?.toLowerCase();
    const audioTypes = ['audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/mpeg', 'audio/webm', 'audio/ogg'];
    if (!req.file?.size || !audioTypes.includes(contentType)) return res.status(400).json({ error: 'Audio file required.' });
    if (!hasKey()) return res.status(503).json({error: "Speech is unavailable. Type your answer instead."});
    const data = await stt(req.file.buffer, req.file.originalname || 'audio.wav', {contentType, language_code:req.body?.language_code});
    res.json(data);
  } catch (e) { next(e); }
}
async function speak(req, res, next) {
  try {
    const { text, language_code, speaker } = req.body || {};
    if (typeof text !== 'string' || !text.trim() || text.length>2500) return res.status(400).json({error:'Speech needs 1 to 2500 characters'});
    if (!hasKey()) return res.status(503).json({error: "Voice playback is unavailable."});
    const data = await tts(text, { language_code, speaker });
    res.json(data);
  } catch (e) { next(e); }
}
async function status(req, res, next) {
  res.json({ aiEnabled: hasKey() });
}
module.exports = { transcribe, speak, status };
