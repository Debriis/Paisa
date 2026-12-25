require('dotenv').config();
const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const k of required) {
  if (!process.env[k]) {
    console.error(`Missing required env: ${k}`);
    process.exit(1);
  }
}
module.exports = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  sarvam: {
    apiKey: process.env.SARVAM_API_KEY || '',
    baseUrl: process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai',
    model105b: process.env.SARVAM_MODEL_105B || 'sarvam-105b',
    stt: process.env.SARVAM_STT_MODEL || 'saaras:v4',
    tts: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
    prism: process.env.SARVAM_PRISM_MODEL || 'sarvam-prism',
    docAi: process.env.SARVAM_DOC_AI_MODEL || 'sarvam-vision-v1',
  },
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:8084,http://127.0.0.1:8084,http://localhost:8083,http://127.0.0.1:8083,http://localhost:8081,http://localhost:19006',
};
