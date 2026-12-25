const agentService = require('../services/sarvam/agentService');

async function chat(req, res, next) {
  try {
    const { message, confirmed, pendingAction } = req.body || {};
    const result = await agentService.handle(req.userId, message, { confirmed: confirmed === true, pendingAction, language: req.body.language_code });
    await require('../db/pool').query('INSERT INTO conversation_turns(user_id,question,answer) VALUES ($1,$2,$3)',[req.userId,confirmed===true?'Confirm':String(message || '').slice(0,4000),result.reply]);
    res.json(result);
  } catch (e) { next(e); }
}
module.exports = { chat };
