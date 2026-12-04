require('dotenv').config()
const { Client } = require('pg')

const connectionString =
  process.env.CRM_DATABASE_URL ||
  'postgresql://postgres:UCShl5WCZXEIau5J@db.uchjkqragyvtoriflmjp.supabase.co:5432/postgres'

const NEW_INTERNSHIP_PROGRAMS = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    title: 'Digital Marketing',
    department: 'Marketing & Growth',
    description:
      'Open to: All courses • Master SEO, performance ads, Google Analytics, funnel optimization, and growth campaigns.',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Business Development',
    department: 'Business & Sales',
    description:
      'Open to: All courses • Learn B2B lead generation, client pitching, CRM pipelines, strategic partnerships, and revenue growth.',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    title: 'Social Media Management',
    department: 'Marketing & Growth',
    description:
      'Open to: All courses • Plan content calendars, grow brand communities, analyze engagement metrics, and run creator campaigns.',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    title: 'Content Writing',
    department: 'Content & Editorial',
    description:
      'Open to: All courses • Craft high-converting blogs, technical copy, brand storytelling, SEO articles, and product documentation.',
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    title: 'Graphic Designing',
    department: 'Design & Creative',
    description:
      'Open to: All courses (basic training) • Hands-on basics in visual hierarchy, brand identity, social creatives, typography, and layout tools.',
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    title: 'UI/UX Design',
    department: 'Design & Creative',
    description:
      'Open to: All courses (basic training) • Learn wireframing, Figma prototyping, user flows, usability testing, and design systems.',
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    title: 'Data Analytics',
    department: 'Data & Analytics',
    description:
      'Open to: All courses (basic training) • Build foundations in Excel, SQL queries, data cleaning, KPI dashboards, and business reporting.',
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    title: 'Project Management',
    department: 'Operations & Delivery',
    description:
      'Open to: All courses • Coordinate Agile sprints, manage timelines, track deliverables, and align cross-functional engineering teams.',
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    title: 'Entrepreneurship & Startup Management',
    department: 'Strategy & Ventures',
    description:
      'Open to: All courses • Explore zero-to-one product validation, business models, pitch decks, unit economics, and startup execution.',
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    title: 'Market Research & Analysis',
    department: 'Strategy & Research',
    description:
      'Open to: All courses • Conduct competitor benchmarking, customer interviews, market sizing, and actionable industry insights.',
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    title: 'AI Tools & Automation',
    department: 'AI & Automation',
    description:
      'Open to: All courses • Automate workflows using modern AI assistants, prompt engineering, no-code integrations, and agentic tools.',
  },
  {
    id: '10000000-0000-4000-8000-000000000012',
    title: 'Human Resource Management',
    department: 'People & HR',
    description:
      'Open to: All courses • Manage talent sourcing, candidate screening, onboarding workflows, intern engagement, and HR operations.',
  },
]

async function run() {
  const pg = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
  })
  await pg.connect()
  console.log('Connected to Supabase PostgreSQL.')

  try {
    // Deactivate unused duplicate row
    await pg.query(
      `UPDATE public.programs SET is_active = false WHERE id = '5dd12c47-1d6a-4a04-a466-ee875bcf254f'`
    )

    // Ensure the existing engineering program has clean Open to prefix too or remains active
    const { rows: existing } = await pg.query('SELECT id, title FROM public.programs')

    for (const prog of NEW_INTERNSHIP_PROGRAMS) {
      const match = existing.find(
        (p) => p.id === prog.id || p.title.toLowerCase() === prog.title.toLowerCase()
      )

      if (match) {
        await pg.query(
          `UPDATE public.programs
           SET title = $1, department = $2, description = $3, is_active = true
           WHERE id = $4`,
          [prog.title, prog.department, prog.description, match.id]
        )
        console.log(`Updated: ${prog.title}`)
      } else {
        await pg.query(
          `INSERT INTO public.programs (id, title, department, description, is_active)
           VALUES ($1, $2, $3, $4, true)`,
          [prog.id, prog.title, prog.department, prog.description]
        )
        console.log(`Inserted: ${prog.title}`)
      }
    }

    const { rows: finalRows } = await pg.query(
      `SELECT id, title, department, is_active FROM public.programs WHERE is_active = true ORDER BY created_at ASC, title ASC`
    )
    console.log(`\nTotal active programs in Supabase: ${finalRows.length}`)
    console.table(finalRows)
  } finally {
    await pg.end()
  }
}

run().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
