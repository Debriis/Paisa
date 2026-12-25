module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const invalid = err.name === 'ZodError' || ['22P02','22007','22008','23514','22003'].includes(err.code);
  const status = invalid ? 400 : err.code === 'LIMIT_FILE_SIZE' ? 413 : err.isAxiosError ? 502 : err.status || 500;
  if (status >= 500) console.error('PAISA request failed', req.method, status);
  res.status(status).json({ error: invalid ? 'Invalid input. Check the amount, date and selected fields.' :
    err.isAxiosError ? 'Sarvam service unavailable' : status < 500 ? err.message : 'Request failed. Please try again.' });
};
