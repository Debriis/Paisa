const simulationService = require('../services/simulationService');

async function simulate(req, res, next) {
  try {
    const amount = Number(req.body?.amount || req.query?.amount);
    res.json(await simulationService.evaluate(req.userId,amount,req.body?.category));
  } catch (e) { next(e); }
}
module.exports = { simulate };
