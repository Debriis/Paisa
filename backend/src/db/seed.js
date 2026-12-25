const pool = require('./pool');
const SYSTEM_CATEGORIES = ['Food','Groceries','Transport','Shopping','Fashion','Entertainment','Education','Health','Rent','Subscriptions','Bills','Travel','Personal Care','Miscellaneous'];
async function run() {
  const client = await pool.connect();
  try {
    for (const name of SYSTEM_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (user_id, name, is_system)
         SELECT NULL, $1, TRUE WHERE NOT EXISTS (SELECT 1 FROM categories WHERE user_id IS NULL AND name=$1)`,
        [name]
      );
    }
    console.log('Seeded system categories.');
  } catch (e) {
    console.error(e);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}
run();
