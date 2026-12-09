require('dotenv').config()
const { Client } = require('pg')

async function migrate() {
  const connectionString = process.env.CRM_DATABASE_URL || process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error('CRM_DATABASE_URL (or DATABASE_URL) is required.')
  }

  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })
  await pg.connect()
  try {
    await pg.query(`
      alter table public.certificates
        add column if not exists start_date date;
    `)
    await pg.query("NOTIFY pgrst, 'reload schema'")
    console.log('Added start_date column to public.certificates cleanly.')
  } finally {
    await pg.end()
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
