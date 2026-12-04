import {
  Program,
  Batch,
  Team,
  Intern,
  Task,
  Deadline,
  SalaryStructure,
  Payslip,
  Standup,
  LeaveRequest,
  Certificate,
  InternGamification,
  CodeReview,
  MilestoneReview,
  MentorshipSession,
  Retrospective,
  LearningModule,
  InternLearningProgress,
  WebhookIntegration,
  NotificationLog,
  PaymentQrCode,
  ApplicationPayment,
} from './crm-supabase'

export const VERIFIED_TEST_CREDENTIALS = [
  {
    email: 'admin@dssoftwares.com',
    aliases: ['admin@dssoftwares.dev'],
    password: 'AdminPass2026!',
    role: 'super_admin',
    name: 'Chief Systems Administrator',
    userId: 'a0000000-0000-0000-0000-000000000001',
  },
  {
    email: 'manager@dssoftwares.com',
    aliases: ['manager@dssoftwares.dev'],
    password: 'ManagerPass2026!',
    role: 'manager',
    name: 'Engineering Operations Manager',
    userId: 'a0000000-0000-0000-0000-000000000002',
  },
  {
    email: 'lead@dssoftwares.com',
    aliases: ['lead@dssoftwares.dev'],
    password: 'TechLeadPass2026!',
    role: 'team_leader',
    name: 'Tech Lead & Mentor',
    userId: 'a0000000-0000-0000-0000-000000000003',
  },
  {
    email: 'batchlead@dssoftwares.com',
    aliases: ['batchlead@dssoftwares.dev'],
    password: 'BatchLeadPass2026!',
    role: 'batch_leader',
    name: 'Alpha Cohort Batch Leader',
    userId: 'a0000000-0000-0000-0000-000000000004',
  },
  {
    email: 'aarav.sharma@dssoftwares.com',
    aliases: ['aarav.sharma@dssoftwares.dev'],
    phone: '+91 98765 43210',
    password: 'InternPass@2026!',
    role: 'individual',
    name: 'Aarav Sharma',
    userId: '11111111-1111-4111-a111-111111111111',
  },
  {
    email: 'priya.patel@dssoftwares.com',
    aliases: ['priya.patel@dssoftwares.dev'],
    phone: '+91 98765 43211',
    password: 'InternPass@2026!',
    role: 'individual',
    name: 'Priya Patel',
    userId: '22222222-2222-4222-a222-222222222222',
  },
  {
    email: 'rohan.verma@dssoftwares.com',
    aliases: ['rohan.verma@dssoftwares.dev'],
    phone: '+91 98765 43212',
    password: 'InternPass@2026!',
    role: 'individual',
    name: 'Rohan Verma',
    userId: '33333333-3333-4333-a333-333333333333',
  },
]

export const MOCK_PROGRAMS: Program[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    title: 'Digital Marketing',
    department: 'Marketing & Growth',
    description:
      'Open to: All courses • Master SEO, performance ads, Google Analytics, funnel optimization, and growth campaigns.',
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    title: 'Business Development',
    department: 'Business & Sales',
    description:
      'Open to: All courses • Learn B2B lead generation, client pitching, CRM pipelines, strategic partnerships, and revenue growth.',
    is_active: true,
    created_at: '2026-12-01T00:01:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    title: 'Social Media Management',
    department: 'Marketing & Growth',
    description:
      'Open to: All courses • Plan content calendars, grow brand communities, analyze engagement metrics, and run creator campaigns.',
    is_active: true,
    created_at: '2026-12-01T00:02:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    title: 'Content Writing',
    department: 'Content & Editorial',
    description:
      'Open to: All courses • Craft high-converting blogs, technical copy, brand storytelling, SEO articles, and product documentation.',
    is_active: true,
    created_at: '2026-12-01T00:03:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000005',
    title: 'Graphic Designing',
    department: 'Design & Creative',
    description:
      'Open to: All courses (basic training) • Hands-on basics in visual hierarchy, brand identity, social creatives, typography, and layout tools.',
    is_active: true,
    created_at: '2026-12-01T00:04:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    title: 'UI/UX Design',
    department: 'Design & Creative',
    description:
      'Open to: All courses (basic training) • Learn wireframing, Figma prototyping, user flows, usability testing, and design systems.',
    is_active: true,
    created_at: '2026-12-01T00:05:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    title: 'Data Analytics',
    department: 'Data & Analytics',
    description:
      'Open to: All courses (basic training) • Build foundations in Excel, SQL queries, data cleaning, KPI dashboards, and business reporting.',
    is_active: true,
    created_at: '2026-12-01T00:06:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    title: 'Project Management',
    department: 'Operations & Delivery',
    description:
      'Open to: All courses • Coordinate Agile sprints, manage timelines, track deliverables, and align cross-functional engineering teams.',
    is_active: true,
    created_at: '2026-12-01T00:07:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    title: 'Entrepreneurship & Startup Management',
    department: 'Strategy & Ventures',
    description:
      'Open to: All courses • Explore zero-to-one product validation, business models, pitch decks, unit economics, and startup execution.',
    is_active: true,
    created_at: '2026-12-01T00:08:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    title: 'Market Research & Analysis',
    department: 'Strategy & Research',
    description:
      'Open to: All courses • Conduct competitor benchmarking, customer interviews, market sizing, and actionable industry insights.',
    is_active: true,
    created_at: '2026-12-01T00:09:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    title: 'AI Tools & Automation',
    department: 'AI & Automation',
    description:
      'Open to: All courses • Automate workflows using modern AI assistants, prompt engineering, no-code integrations, and agentic tools.',
    is_active: true,
    created_at: '2026-12-01T00:10:00Z',
  },
  {
    id: '10000000-0000-4000-8000-000000000012',
    title: 'Human Resource Management',
    department: 'People & HR',
    description:
      'Open to: All courses • Manage talent sourcing, candidate screening, onboarding workflows, intern engagement, and HR operations.',
    is_active: true,
    created_at: '2026-12-01T00:11:00Z',
  },
  {
    id: '92e0c7ad-a43b-4545-a4d7-beb545fd539c',
    title: 'Full-Stack Software Engineering Internship',
    department: 'Engineering',
    description: 'Hands-on 3-month internship building modern Next.js, TypeScript, and cloud applications.',
    is_active: true,
    created_at: '2026-11-08T15:02:03Z',
  },
]

export const MOCK_BATCHES: Batch[] = [
  {
    id: 'b0000000-0000-0000-0000-000000000001',
    program_id: 'p0000000-0000-0000-0000-000000000001',
    name: '2026 Q4 Alpha Cohort',
    start_date: '2026-10-01',
    end_date: '2026-12-31',
    batch_leader_id: 'a0000000-0000-0000-0000-000000000004',
    created_at: '2026-09-15T00:00:00Z',
    programs: {
      title: 'Full-Stack Web & Next.js Architecture',
    },
    teams_count: 2,
    interns_count: 3,
  },
]

export const MOCK_TEAMS: Team[] = [
  {
    id: 't0000000-0000-0000-0000-000000000001',
    batch_id: 'b0000000-0000-0000-0000-000000000001',
    name: 'Frontend Architecture Squad',
    team_leader_id: 'a0000000-0000-0000-0000-000000000003',
    created_at: '2026-09-20T00:00:00Z',
    batches: {
      name: '2026 Q4 Alpha Cohort',
      program_id: 'p0000000-0000-0000-0000-000000000001',
    },
    interns_count: 2,
  },
  {
    id: 't0000000-0000-0000-0000-000000000002',
    batch_id: 'b0000000-0000-0000-0000-000000000001',
    name: 'Cloud Platform and APIs Squad',
    team_leader_id: 'a0000000-0000-0000-0000-000000000003',
    created_at: '2026-09-20T00:00:00Z',
    batches: {
      name: '2026 Q4 Alpha Cohort',
      program_id: 'p0000000-0000-0000-0000-000000000001',
    },
    interns_count: 1,
  },
]

export const MOCK_INTERNS: Intern[] = [
  {
    user_id: '11111111-1111-4111-a111-111111111111',
    id: '11111111-1111-4111-a111-111111111111',
    full_name: 'Aarav Sharma',
    phone: '+91 98765 43210',
    status: 'active',
    batch_id: 'b0000000-0000-0000-0000-000000000001',
    team_id: 't0000000-0000-0000-0000-000000000001',
    joined_at: '2026-10-01T09:00:00Z',
    batches: {
      name: '2026 Q4 Alpha Cohort',
      programs: {
        title: 'Full-Stack Web & Next.js Architecture',
      },
    },
    teams: {
      name: 'Frontend Architecture Squad',
    },
  },
  {
    user_id: '22222222-2222-4222-a222-222222222222',
    id: '22222222-2222-4222-a222-222222222222',
    full_name: 'Priya Patel',
    phone: '+91 98765 43211',
    status: 'active',
    batch_id: 'b0000000-0000-0000-0000-000000000001',
    team_id: 't0000000-0000-0000-0000-000000000001',
    joined_at: '2026-10-01T09:00:00Z',
    batches: {
      name: '2026 Q4 Alpha Cohort',
      programs: {
        title: 'Full-Stack Web & Next.js Architecture',
      },
    },
    teams: {
      name: 'Frontend Architecture Squad',
    },
  },
  {
    user_id: '33333333-3333-4333-a333-333333333333',
    id: '33333333-3333-4333-a333-333333333333',
    full_name: 'Rohan Verma',
    phone: '+91 98765 43212',
    status: 'active',
    batch_id: 'b0000000-0000-0000-0000-000000000001',
    team_id: 't0000000-0000-0000-0000-000000000002',
    joined_at: '2026-10-01T09:00:00Z',
    batches: {
      name: '2026 Q4 Alpha Cohort',
      programs: {
        title: 'Cloud Infrastructure & Microservices',
      },
    },
    teams: {
      name: 'Cloud Platform and APIs Squad',
    },
  },
]

export const MOCK_TASKS: Task[] = [
  {
    id: 'task-001',
    title: 'Build Next.js 16 SSR Layout & SEO Metadata',
    description: 'Implement dynamic OpenGraph image generation, JSON-LD schema, and robots.txt generation.',
    team_id: 't0000000-0000-0000-0000-000000000001',
    assigned_to: '11111111-1111-4111-a111-111111111111',
    assigned_by: 'a0000000-0000-0000-0000-000000000003',
    priority: 'high',
    status: 'done',
    due_date: '2026-11-05',
    completed_at: '2026-11-04T18:00:00Z',
    created_at: '2026-10-25T10:00:00Z',
    teams: { id: 't0000000-0000-0000-0000-000000000001', name: 'Frontend Architecture Squad' },
  },
  {
    id: 'task-002',
    title: 'Design Dark Theme System with Tailwind v4',
    description: 'Integrate CSS modern custom properties with high-contrast purple accents (#7727ff).',
    team_id: 't0000000-0000-0000-0000-000000000001',
    assigned_to: '11111111-1111-4111-a111-111111111111',
    assigned_by: 'a0000000-0000-0000-0000-000000000003',
    priority: 'urgent',
    status: 'in_progress',
    due_date: '2026-11-25',
    completed_at: null,
    created_at: '2026-11-01T10:00:00Z',
    teams: { id: 't0000000-0000-0000-0000-000000000001', name: 'Frontend Architecture Squad' },
  },
  {
    id: 'task-003',
    title: 'Implement Supabase Row-Level Security Policies',
    description: 'Ensure multi-tenant isolation across all internship tables with role-based policies.',
    team_id: 't0000000-0000-0000-0000-000000000001',
    assigned_to: '11111111-1111-4111-a111-111111111111',
    assigned_by: 'a0000000-0000-0000-0000-000000000003',
    priority: 'high',
    status: 'review',
    due_date: '2026-11-28',
    completed_at: null,
    created_at: '2026-11-02T10:00:00Z',
    teams: { id: 't0000000-0000-0000-0000-000000000001', name: 'Frontend Architecture Squad' },
  },
  {
    id: 'task-004',
    title: 'Automate PDF Payslip & Invoice Generation',
    description: 'Build serverless PDFKit generation for monthly intern stipends with cryptographic checksums.',
    team_id: 't0000000-0000-0000-0000-000000000001',
    assigned_to: '11111111-1111-4111-a111-111111111111',
    assigned_by: 'a0000000-0000-0000-0000-000000000003',
    priority: 'medium',
    status: 'todo',
    due_date: '2026-12-02',
    completed_at: null,
    created_at: '2026-11-05T10:00:00Z',
    teams: { id: 't0000000-0000-0000-0000-000000000001', name: 'Frontend Architecture Squad' },
  },
  {
    id: 'task-005',
    title: 'Configure Slack/Discord Alert Dispatcher',
    description: 'Setup outgoing webhook pings for standup blockers and leave requests.',
    team_id: 't0000000-0000-0000-0000-000000000002',
    assigned_to: '33333333-3333-4333-a333-333333333333',
    assigned_by: 'a0000000-0000-0000-0000-000000000003',
    priority: 'low',
    status: 'todo',
    due_date: '2026-12-10',
    completed_at: null,
    created_at: '2026-11-06T10:00:00Z',
    teams: { id: 't0000000-0000-0000-0000-000000000002', name: 'Cloud Platform and APIs Squad' },
  },
]

export const MOCK_DEADLINES: Deadline[] = [
  {
    id: 'dl-001',
    scope_type: 'batch',
    scope_id: 'b0000000-0000-0000-0000-000000000001',
    title: 'Sprint 4 Architecture & Feature Demo',
    due_date: '2026-11-26',
  },
  {
    id: 'dl-002',
    scope_type: 'program',
    scope_id: 'p0000000-0000-0000-0000-000000000001',
    title: '60-Day Midterm Milestone Evaluation',
    due_date: '2026-12-01',
  },
  {
    id: 'dl-003',
    scope_type: 'batch',
    scope_id: 'b0000000-0000-0000-0000-000000000001',
    title: 'Final Pre-Placement Offer (PPO) Decisions',
    due_date: '2026-12-28',
  },
]

export const MOCK_SALARY_STRUCTURES: Record<string, SalaryStructure> = {
  '11111111-1111-4111-a111-111111111111': {
    id: 'ss-001',
    intern_id: '11111111-1111-4111-a111-111111111111',
    base_amount: 20000,
    currency: 'INR',
    pay_cycle: 'monthly',
    effective_from: '2026-10-01',
    created_at: '2026-09-28T00:00:00Z',
  },
  '22222222-2222-4222-a222-222222222222': {
    id: 'ss-002',
    intern_id: '22222222-2222-4222-a222-222222222222',
    base_amount: 18000,
    currency: 'INR',
    pay_cycle: 'monthly',
    effective_from: '2026-10-01',
    created_at: '2026-09-28T00:00:00Z',
  },
  '33333333-3333-4333-a333-333333333333': {
    id: 'ss-003',
    intern_id: '33333333-3333-4333-a333-333333333333',
    base_amount: 20000,
    currency: 'INR',
    pay_cycle: 'monthly',
    effective_from: '2026-10-01',
    created_at: '2026-09-28T00:00:00Z',
  },
}

export const MOCK_PAYSLIPS: Record<string, Payslip[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'pay-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      period_start: '2026-10-01',
      period_end: '2026-10-31',
      gross: 20000,
      deductions: 0,
      net: 20000,
      status: 'paid',
      file_path: 'payslips/oct-2026-aarav.pdf',
      paid_at: '2026-11-01T10:00:00Z',
      created_at: '2026-10-31T20:00:00Z',
    },
    {
      id: 'pay-002',
      intern_id: '11111111-1111-4111-a111-111111111111',
      period_start: '2026-11-01',
      period_end: '2026-11-30',
      gross: 20000,
      deductions: 0,
      net: 20000,
      status: 'processing',
      file_path: null,
      paid_at: null,
      created_at: '2026-11-20T12:00:00Z',
    },
  ],
}

export const MOCK_STANDUPS: Record<string, Standup[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'st-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      team_id: 't0000000-0000-0000-0000-000000000001',
      standup_date: new Date().toISOString().substring(0, 10),
      yesterday: 'Finished the unified Kanban task list and tested authentication handshakes.',
      today: 'Integrating peer code review grading rubric and responsive mobile filters.',
      blockers: null,
      has_blockers: false,
      reviewed_by: 'a0000000-0000-0000-0000-000000000003',
      leader_feedback: 'Great velocity on the portal overhaul! Code looks clean.',
      created_at: new Date().toISOString(),
    },
    {
      id: 'st-002',
      intern_id: '11111111-1111-4111-a111-111111111111',
      team_id: 't0000000-0000-0000-0000-000000000001',
      standup_date: new Date(Date.now() - 86400000).toISOString().substring(0, 10),
      yesterday: 'Implemented PDFKit payslip voucher export with cryptographic QR hashes.',
      today: 'Refactor portal responsive layout and connect gamification badge counters.',
      blockers: 'Waiting for staging Supabase access approval.',
      has_blockers: true,
      reviewed_by: 'a0000000-0000-0000-0000-000000000003',
      leader_feedback: 'Staging access granted, proceed with local verification.',
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
}

export const MOCK_LEAVES: Record<string, LeaveRequest[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'leave-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      leave_type: 'casual',
      start_date: '2026-10-24',
      end_date: '2026-10-25',
      days_count: 2,
      reason: 'College semester end-term examinations.',
      status: 'approved',
      reviewed_by: 'a0000000-0000-0000-0000-000000000002',
      reviewed_at: '2026-10-22T14:30:00Z',
      manager_notes: 'Approved as per exam date-sheet.',
      created_at: '2026-10-21T09:00:00Z',
    },
  ],
}

export const MOCK_LEAVE_BALANCES = {
  total_allowed: 12,
  casual_taken: 2,
  sick_taken: 1,
  unpaid_taken: 0,
  remaining: 9,
}

export const MOCK_CERTIFICATES: Record<string, Certificate[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: '00000000-0000-0000-0000-000000000001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      certificate_number: 'DS-2026-CERT-001',
      title: 'Full-Stack Web & Next.js Architecture',
      track: 'Full-Stack Engineering',
      verification_code: 'VERIFY-DS-AARAV-842',
      issue_date: '2026-11-01',
      completion_date: '2026-10-31',
      grade: 'Distinction (Grade A+)',
      status: 'issued',
      director_name: 'Chief Technology Officer',
      director_title: 'Executive Director of Engineering',
      created_at: '2026-11-01T12:00:00Z',
      programs: {
        title: 'Full-Stack Web & Next.js Architecture',
      },
    },
  ],
}

export const MOCK_GAMIFICATION: Record<string, InternGamification> = {
  '11111111-1111-4111-a111-111111111111': {
    id: 'game-001',
    intern_id: '11111111-1111-4111-a111-111111111111',
    xp: 1450,
    level: 3,
    tier: 'Full-Stack Vanguard',
    streak_days: 14,
    badges: ['Bug Hunter', 'Clean Architecture', 'Sprint Champion', '100% Standups'],
    updated_at: new Date().toISOString(),
  },
  '22222222-2222-4222-a222-222222222222': {
    id: 'game-002',
    intern_id: '22222222-2222-4222-a222-222222222222',
    xp: 820,
    level: 2,
    tier: 'Craftsman',
    streak_days: 9,
    badges: ['Clean Architecture', '100% Standups'],
    updated_at: new Date().toISOString(),
  },
  '33333333-3333-4333-a333-333333333333': {
    id: 'game-003',
    intern_id: '33333333-3333-4333-a333-333333333333',
    xp: 1980,
    level: 3,
    tier: 'Full-Stack Vanguard',
    streak_days: 21,
    badges: ['Sprint Champion', 'Bug Hunter', 'Cloud Architect'],
    updated_at: new Date().toISOString(),
  },
}

export const MOCK_CODE_REVIEWS: Record<string, CodeReview[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'cr-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      task_id: 'task-001',
      reviewer_name: 'Dev Lead & Mentor',
      pr_url: 'https://github.com/dssoftwares/agency/pull/42',
      pr_title: 'feat: Responsive Kanban Board & Column Layouts',
      status: 'approved',
      architecture_score: 5,
      clean_code_score: 5,
      performance_score: 4,
      tests_score: 5,
      feedback: 'Exceptional component separation and type safety across all subcomponents.',
      created_at: '2026-11-04T15:00:00Z',
    },
    {
      id: 'cr-002',
      intern_id: '11111111-1111-4111-a111-111111111111',
      task_id: 'task-003',
      reviewer_name: 'Dev Lead & Mentor',
      pr_url: 'https://github.com/dssoftwares/agency/pull/38',
      pr_title: 'fix: Deductions calculation in payroll structure',
      status: 'merged',
      architecture_score: 4,
      clean_code_score: 4,
      performance_score: 5,
      tests_score: 4,
      feedback: 'Clean SQL transaction isolation. Unit test suite passes without issues.',
      created_at: '2026-10-30T11:00:00Z',
    },
  ],
}

export const MOCK_MILESTONES: Record<string, MilestoneReview[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'mr-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      reviewer_name: 'Dev Lead & Mentor',
      milestone_type: '30_day',
      architecture: 85,
      problem_solving: 90,
      velocity: 88,
      code_quality: 86,
      ownership: 92,
      communication: 88,
      ppo_recommendation: 'recommended',
      notes: 'Outstanding architectural initiative, clean code standards and strong ownership.',
      created_at: '2026-10-31T17:00:00Z',
    },
  ],
}

export const MOCK_MENTORSHIP: Record<string, MentorshipSession[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'ms-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      mentor_name: 'Dev Lead & Mentor',
      scheduled_at: new Date(Date.now() + 86400000).toISOString(),
      duration_minutes: 45,
      meeting_url: 'https://meet.google.com/ds-softwares-demo',
      topic: 'Sprint Architecture Review & Roadmap Guidance',
      agenda: 'Review sprint deliverables, check Next.js 16 caching layers, roadmap milestones.',
      notes: null,
      action_items: null,
      status: 'scheduled',
      created_at: new Date().toISOString(),
    },
  ],
}

export const MOCK_RETROSPECTIVES: Retrospective[] = [
  {
    id: 'retro-001',
    squad_name: 'Frontend Architecture Squad',
    sprint_name: 'Sprint 3 (Core Portals)',
    category: 'went_well',
    content: 'Turbopack and Next.js 16 compile times are blazingly fast in our development workflow.',
    author_name: 'Aarav Sharma',
    votes: 6,
    created_at: '2026-11-04T12:00:00Z',
  },
  {
    id: 'retro-002',
    squad_name: 'Frontend Architecture Squad',
    sprint_name: 'Sprint 3 (Core Portals)',
    category: 'to_improve',
    content: 'We need clear documentation on local environment variables and Supabase keys.',
    author_name: 'Priya Patel',
    votes: 4,
    created_at: '2026-11-04T12:05:00Z',
  },
  {
    id: 'retro-003',
    squad_name: 'Cloud Platform and APIs Squad',
    sprint_name: 'Sprint 3 (Core Portals)',
    category: 'action_item',
    content: 'Create automated database health-check scripts to alert when free-tier projects sleep.',
    author_name: 'Rohan Verma',
    votes: 8,
    created_at: '2026-11-04T12:10:00Z',
  },
  {
    id: 'retro-004',
    squad_name: 'Frontend Architecture Squad',
    sprint_name: 'Sprint 3 (Core Portals)',
    category: 'kudos',
    content: 'Kudos to Priya for the stunning dark-mode UI design and color consistency!',
    author_name: 'Aarav Sharma',
    votes: 11,
    created_at: '2026-11-04T12:15:00Z',
  },
]

export const MOCK_LEARNING_MODULES: LearningModule[] = [
  {
    id: 'mod-001',
    track: 'Full-Stack Next.js',
    title: 'Next.js 16 App Router & Server Actions',
    description: 'Master asynchronous React components, streaming responses, and optimistic updates.',
    duration_hours: 6.0,
    sort_order: 1,
    lessons: [
      { id: 'l1', title: 'RSC vs Client Components', duration: '45 mins', completed: true },
      { id: 'l2', title: 'Server Actions with React 19', duration: '60 mins', completed: true },
      { id: 'l3', title: 'Parallel & Intercepting Routes', duration: '50 mins', completed: true },
      { id: 'l4', title: 'Performance & Bundle Optimization', duration: '40 mins', completed: true },
    ],
    created_at: '2026-09-01T00:00:00Z',
  },
  {
    id: 'mod-002',
    track: 'Full-Stack Next.js',
    title: 'PostgreSQL Architecture, Indexing & RLS',
    description: 'Deep dive into B-Tree/GIN indexes, query planning, and Row Level Security isolation.',
    duration_hours: 8.0,
    sort_order: 2,
    lessons: [
      { id: 'l5', title: 'ACID Transactions & Lock Contention', duration: '60 mins', completed: true },
      { id: 'l6', title: 'Designing High-Performance Indexes', duration: '50 mins', completed: true },
      { id: 'l7', title: 'Writing Secure RLS Policies', duration: '60 mins', completed: true },
      { id: 'l8', title: 'Connection Pooling & pgBouncer', duration: '45 mins', completed: false },
    ],
    created_at: '2026-09-01T00:00:00Z',
  },
  {
    id: 'mod-003',
    track: 'AI & Multi-Agent Systems',
    title: 'Autonomous Multi-Agent Systems with LLMs',
    description: 'Design multi-turn orchestrators, tool execution loops, and sandboxed agents.',
    duration_hours: 10.0,
    sort_order: 3,
    lessons: [
      { id: 'l9', title: 'Agent Core Loops & Function Calling', duration: '60 mins', completed: true },
      { id: 'l10', title: 'Context Window Optimization & Compaction', duration: '50 mins', completed: false },
      { id: 'l11', title: 'Subagent Delegation Architectures', duration: '65 mins', completed: false },
    ],
    created_at: '2026-09-01T00:00:00Z',
  },
]

export const MOCK_LEARNING_PROGRESS: Record<string, InternLearningProgress[]> = {
  '11111111-1111-4111-a111-111111111111': [
    {
      id: 'lp-001',
      intern_id: '11111111-1111-4111-a111-111111111111',
      module_id: 'mod-001',
      status: 'completed',
      progress_percent: 100,
      completed_at: '2026-10-20T10:00:00Z',
    },
    {
      id: 'lp-002',
      intern_id: '11111111-1111-4111-a111-111111111111',
      module_id: 'mod-002',
      status: 'in_progress',
      progress_percent: 75,
      completed_at: null,
    },
    {
      id: 'lp-003',
      intern_id: '11111111-1111-4111-a111-111111111111',
      module_id: 'mod-003',
      status: 'in_progress',
      progress_percent: 33,
      completed_at: null,
    },
  ],
}

export const MOCK_WEBHOOKS: WebhookIntegration[] = [
  {
    id: 'wh-001',
    platform: 'slack',
    name: 'Slack #internship-announcements',
    webhook_url: 'https://api.dssoftwares.dev/mock-slack-webhook',
    is_active: true,
    events: ['standup_blocker', 'leave_request', 'offer_accepted'],
    last_triggered_at: '2026-11-08T18:00:00Z',
    created_at: '2026-10-01T00:00:00Z',
  },
  {
    id: 'wh-002',
    platform: 'discord',
    name: 'Discord #squad-alerts',
    webhook_url: 'https://api.dssoftwares.dev/mock-discord-webhook',
    is_active: true,
    events: ['certificate_issued', 'standup_blocker'],
    last_triggered_at: '2026-11-07T12:00:00Z',
    created_at: '2026-10-01T00:00:00Z',
  },
]

export const MOCK_NOTIFICATION_LOGS: NotificationLog[] = [
  {
    id: 'nl-001',
    platform: 'discord',
    event_type: 'certificate_issued',
    payload: { recipient: 'Aarav Sharma', code: 'VERIFY-DS-AARAV-842', track: 'Full-Stack Web Development' },
    status: 'sent',
    response_status: 200,
    created_at: '2026-11-08T18:00:00Z',
  },
  {
    id: 'nl-002',
    platform: 'slack',
    event_type: 'standup_blocker',
    payload: { intern: 'Rohan Verma', squad: 'Cloud Squad', blocker: 'Waiting on AWS IAM credentials' },
    status: 'sent',
    response_status: 200,
    created_at: '2026-11-07T14:30:00Z',
  },
]

export const MOCK_PAYMENT_QR_CODES: PaymentQrCode[] = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    label: 'Default Agency UPI QR (Replace with Official Bank QR)',
    upi_id: 'dssoftwares@upi',
    image_path: 'default-upi-qr.svg',
    image_url:
      'https://uchjkqragyvtoriflmjp.supabase.co/storage/v1/object/public/qr-codes/default-upi-qr.svg',
    is_active: true,
    created_at: '2026-12-05T00:00:00Z',
  },
]

export const MOCK_APPLICATION_PAYMENTS: ApplicationPayment[] = []

/**
 * Returns complete, interactive fallback dataset for the Intern Portal
 */
export function getMockInternPortalData(userId: string) {
  const intern =
    MOCK_INTERNS.find((i) => i.user_id === userId || i.id === userId) || MOCK_INTERNS[0]
  const actualUserId = intern.user_id

  const teammates = MOCK_INTERNS.filter((i) => i.user_id !== actualUserId)
  const salaryStructure = MOCK_SALARY_STRUCTURES[actualUserId] || MOCK_SALARY_STRUCTURES['11111111-1111-4111-a111-111111111111']
  const payslips = MOCK_PAYSLIPS[actualUserId] || MOCK_PAYSLIPS['11111111-1111-4111-a111-111111111111'] || []
  const standups = MOCK_STANDUPS[actualUserId] || MOCK_STANDUPS['11111111-1111-4111-a111-111111111111'] || []
  const leaves = MOCK_LEAVES[actualUserId] || MOCK_LEAVES['11111111-1111-4111-a111-111111111111'] || []
  const certificates = MOCK_CERTIFICATES[actualUserId] || MOCK_CERTIFICATES['11111111-1111-4111-a111-111111111111'] || []
  const gamification = MOCK_GAMIFICATION[actualUserId] || MOCK_GAMIFICATION['11111111-1111-4111-a111-111111111111']
  const codeReviews = MOCK_CODE_REVIEWS[actualUserId] || MOCK_CODE_REVIEWS['11111111-1111-4111-a111-111111111111'] || []
  const milestoneReviews = MOCK_MILESTONES[actualUserId] || MOCK_MILESTONES['11111111-1111-4111-a111-111111111111'] || []
  const mentorshipSessions = MOCK_MENTORSHIP[actualUserId] || MOCK_MENTORSHIP['11111111-1111-4111-a111-111111111111'] || []
  const learningProgress = MOCK_LEARNING_PROGRESS[actualUserId] || MOCK_LEARNING_PROGRESS['11111111-1111-4111-a111-111111111111'] || []

  return {
    intern,
    tasks: MOCK_TASKS,
    teammates,
    deadlines: MOCK_DEADLINES,
    salaryStructure,
    payslips,
    standups,
    leaves,
    certificates,
    gamification,
    codeReviews,
    milestoneReviews,
    mentorshipSessions,
    learningModules: MOCK_LEARNING_MODULES,
    learningProgress,
  }
}
