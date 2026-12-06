'use client'

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@supabase/supabase-js'
import {
  Project,
  MediaAsset,
  SiteSettings,
  SETTING_KEYS
} from './types'
import { VERIFIED_TEST_CREDENTIALS } from '@/lib/crm-mock-data'
import { crmSupabase, ensureCrmLeadershipAuth, fetchPendingWhatsAppCount } from '@/lib/crm-supabase'
import {
  AppRole,
  AdminPermission,
  RoleMetadata,
  canAccessAdminRoute,
  getRoleInfo,
  hasPermission as roleHasPermission,
  normalizeRole,
} from '@/lib/rbac'

// Admin credentials
export const ADMIN_EMAIL = 'admin@dssoftwares.in'
export const ADMIN_PASSWORD = 'ADMIN1239'

const ADMIN_ALLOWED_ROLES = new Set(['super_admin', 'manager', 'team_leader', 'batch_leader'])

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '')

interface AdminContextType {
  // Auth
  isAuthenticated: boolean
  adminEmail: string
  adminName: string
  adminRole: AppRole
  roleInfo: RoleMetadata
  hasPermission: (permission: AdminPermission) => boolean
  canAccessRoute: (pathname: string) => boolean
  loginEmail: string
  setLoginEmail: (val: string) => void
  loginPassword: string
  setLoginPassword: (val: string) => void
  showPassword: boolean
  setShowPassword: (val: boolean) => void
  loginError: string
  isLoggingIn: boolean
  handleLogin: (e: React.FormEvent) => Promise<void>
  handleLogout: () => void

  // Data
  projects: Project[]
  services: any[]
  testimonials: any[]
  blogPosts: any[]
  contacts: any[]
  teamMembers: any[]
  faqs: any[]
  mediaAssets: MediaAsset[]
  siteSettings: SiteSettings | null
  newContactsCount: number
  pendingWhatsAppCount: number
  refreshPendingWhatsApp: () => Promise<void>
  loading: boolean
  isRefreshing: boolean
  error: string | null
  success: string | null
  setError: (val: string | null) => void
  setSuccess: (val: string | null) => void
  fetchAllData: () => Promise<void>
  refreshData: () => Promise<void>

  // Modals & Item Actions
  showModal: boolean
  setShowModal: (val: boolean) => void
  modalType: string
  editingItem: any
  openCreateModal: (type: string) => void
  openEditModal: (type: string, item: any) => void
  closeModal: () => void
  handleSaveItem: (data: any) => Promise<void>
  handleDelete: (type: string, id: string) => Promise<void>
  handleStatusChange: (contactId: string, newStatus: string) => Promise<void>

  // UI state
  sidebarOpen: boolean
  setSidebarOpen: (val: boolean) => void
  commandPaletteOpen: boolean
  setCommandPaletteOpen: (val: boolean) => void
}

const AdminContext = createContext<AdminContextType | undefined>(undefined)

export function AdminProvider({ children }: { children: React.ReactNode }) {
  // Authentication state
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [adminEmail, setAdminEmail] = useState(ADMIN_EMAIL)
  const [adminName, setAdminName] = useState('Admin User')
  const [adminRole, setAdminRole] = useState<AppRole>('super_admin')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  // Feedback and UI
  const [loading, setLoading] = useState(false)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  // Data states
  const [projects, setProjects] = useState<Project[]>([])
  const [services, setServices] = useState<any[]>([])
  const [testimonials, setTestimonials] = useState<any[]>([])
  const [blogPosts, setBlogPosts] = useState<any[]>([])
  const [contacts, setContacts] = useState<any[]>([])
  const [teamMembers, setTeamMembers] = useState<any[]>([])
  const [faqs, setFAQs] = useState<any[]>([])
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([])
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null)
  const [pendingWhatsAppCount, setPendingWhatsAppCount] = useState(0)

  // Modal states
  const [showModal, setShowModal] = useState(false)
  const [modalType, setModalType] = useState<string>('')
  const [editingItem, setEditingItem] = useState<any>(null)

  const roleInfo = useMemo(() => getRoleInfo(adminRole), [adminRole])

  const hasPermission = useCallback(
    (permission: AdminPermission) => roleHasPermission(adminRole, permission),
    [adminRole]
  )

  const canAccessRoute = useCallback(
    (pathname: string) => canAccessAdminRoute(adminRole, pathname),
    [adminRole]
  )

  // Check existing auth on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const authStatus = sessionStorage.getItem('ds_admin_auth')
      if (authStatus === 'true') {
        const storedEmail = sessionStorage.getItem('ds_admin_email') || ADMIN_EMAIL
        const storedName = sessionStorage.getItem('ds_admin_name') || 'Admin User'
        const storedRole = sessionStorage.getItem('ds_admin_role')

        // Resolve authoritative role from stored email to prevent privilege drift
        const matchedAccount = VERIFIED_TEST_CREDENTIALS.find(
          (acc) =>
            acc.email.toLowerCase() === storedEmail.toLowerCase() ||
            acc.aliases.some((alias) => alias.toLowerCase() === storedEmail.toLowerCase())
        )

        const resolvedRole: AppRole = matchedAccount
          ? normalizeRole(matchedAccount.role)
          : storedEmail.toLowerCase() === ADMIN_EMAIL.toLowerCase()
            ? 'super_admin'
            : normalizeRole(storedRole)

        if (resolvedRole === 'individual') {
          sessionStorage.removeItem('ds_admin_auth')
          sessionStorage.removeItem('ds_admin_email')
          sessionStorage.removeItem('ds_admin_name')
          sessionStorage.removeItem('ds_admin_role')
          return
        }

        setIsAuthenticated(true)
        setAdminEmail(storedEmail)
        setAdminName(storedName)
        setAdminRole(resolvedRole)

        if (resolvedRole === 'super_admin' || resolvedRole === 'manager') {
          ensureCrmLeadershipAuth(resolvedRole).catch(() => {})
        }
      }
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError('')
    setIsLoggingIn(true)

    await new Promise(resolve => setTimeout(resolve, 400))

    const normalizedEmail = loginEmail.trim().toLowerCase()
    const normalizedPassword = loginPassword.trim()

    const isPrimaryAdmin =
      normalizedEmail === ADMIN_EMAIL.toLowerCase() && normalizedPassword === ADMIN_PASSWORD

    const matchedAccount = VERIFIED_TEST_CREDENTIALS.find(
      (acc) =>
        (acc.email.toLowerCase() === normalizedEmail ||
          acc.aliases.some((alias) => alias.toLowerCase() === normalizedEmail)) &&
        acc.password === normalizedPassword
    )

    if (matchedAccount && matchedAccount.role === 'individual') {
      setLoginError('Access restricted: Intern accounts can only sign in at /portal.')
      setIsLoggingIn(false)
      return
    }

    const leadershipAccount =
      matchedAccount && ADMIN_ALLOWED_ROLES.has(matchedAccount.role) ? matchedAccount : null

    if (isPrimaryAdmin || leadershipAccount) {
      const resolvedEmail = leadershipAccount ? leadershipAccount.email : ADMIN_EMAIL
      const resolvedName = leadershipAccount ? leadershipAccount.name : 'Chief Systems Administrator'
      const resolvedRole: AppRole = leadershipAccount
        ? normalizeRole(leadershipAccount.role)
        : 'super_admin'

      setIsAuthenticated(true)
      setAdminEmail(resolvedEmail)
      setAdminName(resolvedName)
      setAdminRole(resolvedRole)

      if (typeof window !== 'undefined') {
        sessionStorage.setItem('ds_admin_auth', 'true')
        sessionStorage.setItem('ds_admin_email', resolvedEmail)
        sessionStorage.setItem('ds_admin_name', resolvedName)
        sessionStorage.setItem('ds_admin_role', resolvedRole)
      }

      // Sync Supabase Auth session so Storage RLS (resumes/payslips) recognizes active admin/manager
      if (leadershipAccount) {
        await crmSupabase.auth
          .signInWithPassword({
            email: leadershipAccount.email,
            password: leadershipAccount.password,
          })
          .catch(() => {})
      } else if (resolvedRole === 'super_admin') {
        await ensureCrmLeadershipAuth('super_admin').catch(() => {})
      }

      setSuccess(`Signed in as ${resolvedName} (${getRoleInfo(resolvedRole).shortLabel}).`)
      setTimeout(() => setSuccess(null), 3000)
    } else {
      setLoginError('Invalid email or password. Please try again.')
    }

    setIsLoggingIn(false)
  }

  const handleLogout = () => {
    setIsAuthenticated(false)
    setAdminEmail(ADMIN_EMAIL)
    setAdminName('Admin User')
    setAdminRole('super_admin')
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('ds_admin_auth')
      sessionStorage.removeItem('ds_admin_email')
      sessionStorage.removeItem('ds_admin_name')
      sessionStorage.removeItem('ds_admin_role')
    }
    crmSupabase.auth.signOut().catch(() => {})
    setLoginEmail('')
    setLoginPassword('')
    setLoginError('')
    setSidebarOpen(false)
  }

  const refreshPendingWhatsApp = useCallback(async () => {
    if (!roleHasPermission(adminRole, 'crm:outbox:manage')) {
      setPendingWhatsAppCount(0)
      return
    }
    const count = await fetchPendingWhatsAppCount(adminRole)
    setPendingWhatsAppCount(count)
  }, [adminRole])

  const fetchAllData = useCallback(async () => {
    const canManageCms = roleHasPermission(adminRole, 'cms:manage')
    const canViewContacts = roleHasPermission(adminRole, 'contacts:view')

    refreshPendingWhatsApp().catch(() => {})

    if (!canManageCms && !canViewContacts) {
      setProjects([])
      setServices([])
      setTestimonials([])
      setBlogPosts([])
      setContacts([])
      setTeamMembers([])
      setFAQs([])
      setSiteSettings(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const [
        projectsRes,
        servicesRes,
        testimonialsRes,
        blogRes,
        contactsRes,
        teamRes,
        faqsRes,
        settingsRes,
      ] = await Promise.all([
        canManageCms
          ? supabase.from('projects').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        canManageCms
          ? supabase.from('services').select('*').order('sort_order')
          : Promise.resolve({ data: [] }),
        canManageCms
          ? supabase.from('testimonials').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        canManageCms
          ? supabase.from('blog_posts').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        canViewContacts
          ? supabase.from('contact_submissions').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        canManageCms
          ? supabase.from('team_members').select('*').order('sort_order')
          : Promise.resolve({ data: [] }),
        canManageCms
          ? supabase.from('faqs').select('*').order('sort_order')
          : Promise.resolve({ data: [] }),
        canManageCms
          ? supabase.from('site_settings').select('*').eq('is_active', true)
          : Promise.resolve({ data: [] }),
      ])

      setProjects(projectsRes.data || [])
      setServices(servicesRes.data || [])
      setTestimonials(testimonialsRes.data || [])
      setBlogPosts(blogRes.data || [])
      setContacts(contactsRes.data || [])
      setTeamMembers(teamRes.data || [])
      setFAQs(faqsRes.data || [])

      if (canManageCms && settingsRes.data && settingsRes.data.length > 0) {
        const parsedSettings: SiteSettings = {
          site_name: '',
          site_description: '',
          contact_email: '',
          contact_phone: '',
          address: '',
          social_links: {},
          seo_settings: {
            meta_title: '',
            meta_description: '',
            google_analytics_id: ''
          }
        }

        settingsRes.data.forEach((item: any) => {
          if (item.setting_key === SETTING_KEYS.SITE_INFO && item.setting_value) {
            parsedSettings.site_name = item.setting_value.name || ''
            parsedSettings.site_description = item.setting_value.description || ''
          } else if (item.setting_key === SETTING_KEYS.CONTACT_INFO && item.setting_value) {
            parsedSettings.contact_email = item.setting_value.email || ''
            parsedSettings.contact_phone = item.setting_value.phone || ''
            parsedSettings.address = item.setting_value.address || ''
          } else if (item.setting_key === SETTING_KEYS.SOCIAL_LINKS && item.setting_value) {
            parsedSettings.social_links = item.setting_value || {}
          } else if (item.setting_key === SETTING_KEYS.SEO_SETTINGS && item.setting_value) {
            parsedSettings.seo_settings = item.setting_value || {}
          }
        })

        setSiteSettings(parsedSettings)
      } else {
        setSiteSettings(null)
      }
    } catch (err: any) {
      console.error('Error fetching admin data:', err)
      setError('Failed to fetch data from Supabase. Working in offline mode.')
    } finally {
      setLoading(false)
    }
  }, [adminRole])

  const refreshData = async () => {
    setIsRefreshing(true)
    await fetchAllData()
    setIsRefreshing(false)
    setSuccess('Data synchronized successfully!')
    setTimeout(() => setSuccess(null), 3000)
  }

  useEffect(() => {
    if (isAuthenticated) {
      fetchAllData()
    }
  }, [isAuthenticated, fetchAllData])

  const newContactsCount = useMemo(() => {
    return contacts.filter((c: any) => !c.is_read).length
  }, [contacts])

  // Modals
  const openCreateModal = (type: string) => {
    if (!hasPermission('cms:manage')) {
      setError('Permission denied: Only Super Admins can modify agency CMS records.')
      setTimeout(() => setError(null), 4000)
      return
    }
    setModalType(type)
    setEditingItem(null)
    setShowModal(true)
  }

  const openEditModal = (type: string, item: any) => {
    if (!hasPermission('cms:manage')) {
      setError('Permission denied: Only Super Admins can modify agency CMS records.')
      setTimeout(() => setError(null), 4000)
      return
    }
    setModalType(type)
    setEditingItem(item)
    setShowModal(true)
  }

  const closeModal = () => {
    setShowModal(false)
    setEditingItem(null)
    setModalType('')
  }

  const handleSaveItem = async (formData: any) => {
    if (!hasPermission('cms:manage')) {
      setError('Permission denied: Your role cannot save agency CMS items.')
      setTimeout(() => setError(null), 4000)
      return
    }
    try {
      const tableName = modalType === 'projects' ? 'projects' :
        modalType === 'services' ? 'services' :
        modalType === 'testimonials' ? 'testimonials' :
        modalType === 'blog' || modalType === 'blog_posts' ? 'blog_posts' :
        modalType === 'team' || modalType === 'team_members' ? 'team_members' :
        modalType === 'faqs' ? 'faqs' : ''

      if (!tableName) return

      if (editingItem?.id) {
        const { error: updateError } = await supabase
          .from(tableName)
          .update(formData)
          .eq('id', editingItem.id)

        if (updateError) throw updateError
        setSuccess('Item updated successfully!')
      } else {
        const { error: insertError } = await supabase
          .from(tableName)
          .insert([formData])

        if (insertError) throw insertError
        setSuccess('Item created successfully!')
      }

      closeModal()
      fetchAllData()
      setTimeout(() => setSuccess(null), 3000)
    } catch (err: any) {
      console.error('Error saving item:', err)
      setError(err.message || 'Failed to save changes.')
      setTimeout(() => setError(null), 4000)
    }
  }

  const handleDelete = async (type: string, id: string) => {
    const isContact = type === 'contacts' || type === 'contact_submissions'
    const requiredPerm: AdminPermission = isContact ? 'contacts:manage' : 'cms:manage'
    if (!hasPermission(requiredPerm)) {
      setError('Permission denied: Your role does not allow deleting this record.')
      setTimeout(() => setError(null), 4000)
      return
    }
    if (!confirm('Are you sure you want to delete this item? This action cannot be undone.')) return
    try {
      const tableName = type === 'projects' ? 'projects' :
        type === 'services' ? 'services' :
        type === 'testimonials' ? 'testimonials' :
        type === 'blog' || type === 'blog_posts' ? 'blog_posts' :
        type === 'contacts' || type === 'contact_submissions' ? 'contact_submissions' :
        type === 'team' || type === 'team_members' ? 'team_members' :
        type === 'faqs' ? 'faqs' : ''

      if (!tableName) return

      const { error: delError } = await supabase
        .from(tableName)
        .delete()
        .eq('id', id)

      if (delError) throw delError
      setSuccess('Item deleted successfully!')
      fetchAllData()
      setTimeout(() => setSuccess(null), 3000)
    } catch (err: any) {
      console.error('Error deleting item:', err)
      setError(err.message || 'Failed to delete item.')
      setTimeout(() => setError(null), 4000)
    }
  }

  const handleStatusChange = async (contactId: string, newStatus: string) => {
    if (!hasPermission('contacts:manage')) {
      setError('Permission denied: Your role cannot update client inquiries.')
      setTimeout(() => setError(null), 4000)
      return
    }
    try {
      const { error: statusError } = await supabase
        .from('contact_submissions')
        .update({ status: newStatus, is_read: true })
        .eq('id', contactId)

      if (statusError) throw statusError
      setSuccess('Contact status updated!')
      fetchAllData()
      setTimeout(() => setSuccess(null), 3000)
    } catch (err: any) {
      console.error('Error updating status:', err)
      setError('Failed to update contact status.')
      setTimeout(() => setError(null), 4000)
    }
  }

  return (
    <AdminContext.Provider
      value={{
        isAuthenticated,
        adminEmail,
        adminName,
        adminRole,
        roleInfo,
        hasPermission,
        canAccessRoute,
        loginEmail,
        setLoginEmail,
        loginPassword,
        setLoginPassword,
        showPassword,
        setShowPassword,
        loginError,
        isLoggingIn,
        handleLogin,
        handleLogout,
        projects,
        services,
        testimonials,
        blogPosts,
        contacts,
        teamMembers,
        faqs,
        mediaAssets,
        siteSettings,
        newContactsCount,
        pendingWhatsAppCount,
        refreshPendingWhatsApp,
        loading,
        isRefreshing,
        error,
        success,
        setError,
        setSuccess,
        fetchAllData,
        refreshData,
        showModal,
        setShowModal,
        modalType,
        editingItem,
        openCreateModal,
        openEditModal,
        closeModal,
        handleSaveItem,
        handleDelete,
        handleStatusChange,
        sidebarOpen,
        setSidebarOpen,
        commandPaletteOpen,
        setCommandPaletteOpen
      }}
    >
      {children}
    </AdminContext.Provider>
  )
}

export function useAdmin() {
  const context = useContext(AdminContext)
  if (!context) {
    throw new Error('useAdmin must be used within an AdminProvider')
  }
  return context
}
