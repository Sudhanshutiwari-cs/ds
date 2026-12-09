export type AppRole =
  | 'super_admin'
  | 'manager'
  | 'batch_leader'
  | 'team_leader'
  | 'individual'

export type AdminPermission =
  | 'cms:manage'
  | 'settings:manage'
  | 'contacts:view'
  | 'contacts:manage'
  | 'contacts:export'
  | 'crm:applications:manage'
  | 'crm:interns:hire'
  | 'crm:payments:manage'
  | 'crm:batches:manage'
  | 'crm:squads:manage'
  | 'crm:tasks:manage'
  | 'crm:tasks:delete'
  | 'crm:standups:review'
  | 'crm:reviews:grade'
  | 'crm:evaluations:write'
  | 'crm:evaluations:ppo_approve'
  | 'crm:mentorship:manage'
  | 'crm:academy:manage'
  | 'crm:leaderboard:grant'
  | 'crm:leaves:approve'
  | 'crm:payslips:manage'
  | 'crm:certificates:issue'
  | 'crm:integrations:manage'
  | 'crm:outbox:manage'
  | 'portal:switch_intern'

export interface RoleMetadata {
  key: AppRole
  label: string
  shortLabel: string
  badgeClass: string
  description: string
  allowedWork: string[]
  restrictedWork: string[]
}

export const ROLE_METADATA: Record<AppRole, RoleMetadata> = {
  super_admin: {
    key: 'super_admin',
    label: 'Chief Systems Administrator',
    shortLabel: 'Super Admin',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
    description: 'Full unrestricted control across the Agency CMS, Site Settings, and all Internship CRM modules.',
    allowedWork: [
      'Full Agency CMS (Projects, Services, Blog, Media, FAQs, Testimonials, Team)',
      'Site Settings & Client Contacts Inbox',
      'Full Internship CRM (Applications, Cohorts, Payroll, Certificates, Webhooks)',
      'Destructive actions & final PPO approvals',
    ],
    restrictedWork: [],
  },
  manager: {
    key: 'manager',
    label: 'Operations Manager',
    shortLabel: 'Manager',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    description: 'Full Internship CRM operations, hiring, cohorts, payroll, leaves, certificates, and client leads.',
    allowedWork: [
      'Applications AI screening & Offer Letters',
      'Active Payment QR Codes & ₹100 UTR Verification',
      'Batches, Squads & Intern Onboarding',
      'Leaves approval, Stipends & Payslips disbursement',
      'PPO approvals, Certificates issuance & Client Inbox',
    ],
    restrictedWork: [
      'Agency CMS (Projects, Blog, Services, Media, Testimonials, FAQs, Team)',
      'Site Settings & System Webhooks Configuration',
    ],
  },
  batch_leader: {
    key: 'batch_leader',
    label: 'Cohort Batch Leader',
    shortLabel: 'Batch Leader',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    description: 'Cohort oversight: manage squads & intern assignments, review daily standups, run retros, and track velocity.',
    allowedWork: [
      'Batches & Squads (create teams & assign interns)',
      'Sprint Tasks Kanban (assign & update status)',
      'Daily Standups review & Sprint Retrospectives',
      'XP Leaderboard & Tech Academy overview',
    ],
    restrictedWork: [
      'Stipends & Payslips (Payroll)',
      'Applications, Hiring & Leave Approvals',
      'PPO Offers, Certificates & PR Code Reviews',
      'Creating/terminating top-level Batches or deleting Tasks',
      'Agency CMS, Contacts, Webhooks & Site Settings',
    ],
  },
  team_leader: {
    key: 'team_leader',
    label: 'Engineering Tech Lead',
    shortLabel: 'Tech Lead',
    badgeClass: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
    description: 'Technical mentorship: sprint tasks, GitHub PR code reviews, standup blockers, 1:1 sessions, and skill evaluations.',
    allowedWork: [
      'Sprint Tasks Kanban (create, assign & update)',
      'PR & Code Review rubric grading',
      'Daily Standup feedback & 1:1 Mentorship',
      '30/60-day Technical Skill Matrix assessments & XP grants',
    ],
    restrictedWork: [
      'Final PPO Offer Recommendation sign-off',
      'Stipends & Payslips (Payroll)',
      'Applications, Hiring, Batches & Leave Approvals',
      'Official Certificates & Deleting Tasks',
      'Agency CMS, Contacts, Webhooks & Site Settings',
    ],
  },
  individual: {
    key: 'individual',
    label: 'Active Intern',
    shortLabel: 'Intern',
    badgeClass: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
    description: 'Personal intern workspace scoped strictly to own sprint tasks, standups, leaves, payslips, and certificates.',
    allowedWork: [
      'Own Sprint Tasks status updates & PR submissions',
      'Own Daily Standup check-ins & Leave requests',
      'Own Payslips, Academy lessons & Verified Certificates',
    ],
    restrictedWork: [
      'All /admin and /admin/crm/* administrative modules',
      'Viewing or switching to other interns’ private profiles or payslips',
    ],
  },
}

const ROLE_PERMISSIONS: Record<AppRole, AdminPermission[]> = {
  super_admin: [
    'cms:manage',
    'settings:manage',
    'contacts:view',
    'contacts:manage',
    'contacts:export',
    'crm:applications:manage',
    'crm:interns:hire',
    'crm:payments:manage',
    'crm:batches:manage',
    'crm:squads:manage',
    'crm:tasks:manage',
    'crm:tasks:delete',
    'crm:standups:review',
    'crm:reviews:grade',
    'crm:evaluations:write',
    'crm:evaluations:ppo_approve',
    'crm:mentorship:manage',
    'crm:academy:manage',
    'crm:leaderboard:grant',
    'crm:leaves:approve',
    'crm:payslips:manage',
    'crm:certificates:issue',
    'crm:integrations:manage',
    'crm:outbox:manage',
    'portal:switch_intern',
  ],
  manager: [
    'contacts:view',
    'contacts:manage',
    'contacts:export',
    'crm:applications:manage',
    'crm:interns:hire',
    'crm:payments:manage',
    'crm:batches:manage',
    'crm:squads:manage',
    'crm:tasks:manage',
    'crm:tasks:delete',
    'crm:standups:review',
    'crm:reviews:grade',
    'crm:evaluations:write',
    'crm:evaluations:ppo_approve',
    'crm:mentorship:manage',
    'crm:academy:manage',
    'crm:leaderboard:grant',
    'crm:leaves:approve',
    'crm:payslips:manage',
    'crm:certificates:issue',
    'crm:outbox:manage',
    'portal:switch_intern',
  ],
  batch_leader: [
    'crm:squads:manage',
    'crm:tasks:manage',
    'crm:standups:review',
    'crm:mentorship:manage',
    'crm:leaderboard:grant',
    'portal:switch_intern',
  ],
  team_leader: [
    'crm:tasks:manage',
    'crm:reviews:grade',
    'crm:standups:review',
    'crm:evaluations:write',
    'crm:mentorship:manage',
    'crm:leaderboard:grant',
    'portal:switch_intern',
  ],
  individual: [],
}

const ROLE_ALLOWED_ROUTES: Record<AppRole, string[]> = {
  super_admin: [
    '/admin',
    '/admin/projects',
    '/admin/blog',
    '/admin/testimonials',
    '/admin/faqs',
    '/admin/media',
    '/admin/services',
    '/admin/team',
    '/admin/contacts',
    '/admin/settings',
    '/admin/crm/applications',
    '/admin/crm/interns',
    '/admin/crm/payments',
    '/admin/crm/whatsapp-outbox',
    '/admin/crm/batches',
    '/admin/crm/tasks',
    '/admin/crm/leaderboard',
    '/admin/crm/reviews',
    '/admin/crm/evaluations',
    '/admin/crm/mentorship',
    '/admin/crm/academy',
    '/admin/crm/standups',
    '/admin/crm/leaves',
    '/admin/crm/payslips',
    '/admin/crm/certificates',
    '/admin/crm/integrations',
  ],
  manager: [
    '/admin',
    '/admin/contacts',
    '/admin/crm/applications',
    '/admin/crm/interns',
    '/admin/crm/payments',
    '/admin/crm/whatsapp-outbox',
    '/admin/crm/batches',
    '/admin/crm/tasks',
    '/admin/crm/leaderboard',
    '/admin/crm/reviews',
    '/admin/crm/evaluations',
    '/admin/crm/mentorship',
    '/admin/crm/academy',
    '/admin/crm/standups',
    '/admin/crm/leaves',
    '/admin/crm/payslips',
    '/admin/crm/certificates',
  ],
  batch_leader: [
    '/admin',
    '/admin/crm/interns',
    '/admin/crm/batches',
    '/admin/crm/tasks',
    '/admin/crm/standups',
    '/admin/crm/mentorship',
    '/admin/crm/leaderboard',
    '/admin/crm/academy',
  ],
  team_leader: [
    '/admin',
    '/admin/crm/interns',
    '/admin/crm/tasks',
    '/admin/crm/reviews',
    '/admin/crm/standups',
    '/admin/crm/mentorship',
    '/admin/crm/evaluations',
    '/admin/crm/leaderboard',
    '/admin/crm/academy',
  ],
  individual: [],
}

export function normalizeRole(role?: string | null): AppRole {
  if (
    role === 'super_admin' ||
    role === 'manager' ||
    role === 'batch_leader' ||
    role === 'team_leader' ||
    role === 'individual'
  ) {
    return role
  }
  return 'individual'
}

export function isAdminPanelRole(role?: string | null): boolean {
  const normalized = normalizeRole(role)
  return normalized !== 'individual'
}

export function hasPermission(role: AppRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

export function canAccessAdminRoute(role: AppRole, pathname: string): boolean {
  if (role === 'individual') return false
  if (role === 'super_admin') return pathname.startsWith('/admin')

  const cleanPath = pathname.replace(/\/+$/, '') || '/admin'
  const allowed = ROLE_ALLOWED_ROUTES[role] || []

  if (cleanPath === '/admin') return allowed.includes('/admin')
  return allowed.some((route) => route !== '/admin' && (cleanPath === route || cleanPath.startsWith(`${route}/`)))
}

export function getAllowedRoutesForRole(role: AppRole): string[] {
  return ROLE_ALLOWED_ROUTES[role] || []
}

export function getRoleInfo(role?: string | null): RoleMetadata {
  return ROLE_METADATA[normalizeRole(role)]
}

export function getRequiredRolesLabel(pathname: string): string {
  const cleanPath = pathname.replace(/\/+$/, '') || '/admin'
  if (
    cleanPath.startsWith('/admin/projects') ||
    cleanPath.startsWith('/admin/blog') ||
    cleanPath.startsWith('/admin/testimonials') ||
    cleanPath.startsWith('/admin/faqs') ||
    cleanPath.startsWith('/admin/media') ||
    cleanPath.startsWith('/admin/services') ||
    cleanPath.startsWith('/admin/team') ||
    cleanPath.startsWith('/admin/settings') ||
    cleanPath.startsWith('/admin/crm/integrations')
  ) {
    return 'Super Admin only'
  }
  if (
    cleanPath.startsWith('/admin/contacts') ||
    cleanPath.startsWith('/admin/crm/applications') ||
    cleanPath.startsWith('/admin/crm/payments') ||
    cleanPath.startsWith('/admin/crm/whatsapp-outbox') ||
    cleanPath.startsWith('/admin/crm/leaves') ||
    cleanPath.startsWith('/admin/crm/payslips') ||
    cleanPath.startsWith('/admin/crm/certificates')
  ) {
    return 'Operations Manager or Super Admin'
  }
  if (cleanPath.startsWith('/admin/crm/batches')) {
    return 'Batch Leader, Operations Manager, or Super Admin'
  }
  if (cleanPath.startsWith('/admin/crm/reviews') || cleanPath.startsWith('/admin/crm/evaluations')) {
    return 'Tech Lead, Operations Manager, or Super Admin'
  }
  if (cleanPath.startsWith('/admin/crm/interns')) {
    return 'Team Lead, Batch Leader, Operations Manager, or Super Admin'
  }
  return 'Authorized Leadership Role'
}
