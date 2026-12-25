const fs = require('fs');
const path = require('path');
const pool = require('./pool');
async function run() {
  const directory = path.join(__dirname, 'migrations');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(573154)');
    await client.query('CREATE TABLE IF NOT EXISTS paisa_migrations (name text PRIMARY KEY)');
    for (const name of fs.readdirSync(directory).filter(n => n.endsWith('.sql')).sort()) {
      const applied = await client.query('SELECT 1 FROM paisa_migrations WHERE name=$1', [name]);
      if (applied.rowCount) continue;
      await client.query(fs.readFileSync(path.join(directory, name), 'utf8'));
      await client.query('INSERT INTO paisa_migrations VALUES ($1)', [name]);
    }
    await client.query('COMMIT');
    console.log('Migration applied.');
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', e);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}
run();
