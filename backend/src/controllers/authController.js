const authService = require('../services/authService');
const z = require('zod');
const registerSchema = z.object({ email: z.string().email(), password: z.string().min(6), full_name: z.string().optional() });
const loginSchema = z.object({ email: z.string().email(), password: z.string() });

async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    const user = await authService.register(data.email, data.password, data.full_name);
    res.status(201).json({ user });
  } catch (e) {
    if (e.code === '23505' && e.constraint === 'users_email_key') {
      return res.status(409).json({ error: 'This email is already registered. Sign in to continue.' });
    }
    next(e);
  }
}
async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);
    const result = await authService.login(data.email, data.password);
    res.json(result);
  } catch (e) { next(e); }
}
module.exports = { register, login };
