const env = require('./config/env');
const app = require('./app');
app.listen(env.port, '0.0.0.0', () => console.log(`PAISA backend listening on 0.0.0.0:${env.port}`));
