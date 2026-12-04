'use client'

import React, { useId } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  LogIn,
  AlertCircle,
  Loader2,
  Command,
  ShieldCheck,
  ShieldAlert,
  ArrowLeft,
  LogOut,
  CheckCircle2
} from 'lucide-react'
import { useAdmin } from './AdminContext'
import AdminSidebar from './AdminSidebar'
import AdminHeader from './AdminHeader'
import AdminModal from './AdminModal'
import CommandPalette from './CommandPalette'
import { navigationSections } from './types'
import { getRequiredRolesLabel } from '@/lib/rbac'

export default function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const {
    isAuthenticated,
    adminName,
    roleInfo,
    canAccessRoute,
    hasPermission,
    handleLogout,
    loginEmail,
    setLoginEmail,
    loginPassword,
    setLoginPassword,
    showPassword,
    setShowPassword,
    loginError,
    isLoggingIn,
    handleLogin,
    success
  } = useAdmin()
  const emailInputId = useId()
  const passwordInputId = useId()

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] text-white flex items-center justify-center p-4 relative overflow-hidden">
        {/* Background glow halos */}
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-[#7727ff]/15 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-[#6417ed]/15 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative w-full max-w-md">
          {/* Brand Card */}
          <div className="bg-[#131318]/90 backdrop-blur-xl border border-[#2a2a35] rounded-3xl p-8 shadow-2xl">
            <div className="text-center mb-8">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#7727ff] to-[#6417ed] flex items-center justify-center mx-auto mb-4 shadow-xl shadow-purple-500/25">
                <Command size={28} className="text-white" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                <span className="text-[#a77aff]">DS</span> Softwares
              </h1>
              <p className="text-xs text-[#a0a0b0] mt-1">Agency Management & Control Suite</p>
            </div>

            {/* Error Message */}
            {loginError && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-3"
              >
                <AlertCircle size={16} className="shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            {/* Success Message */}
            {success && (
              <div
                role="status"
                aria-live="polite"
                className="mb-6 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-xs flex items-center gap-3"
              >
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <form onSubmit={handleLogin} method="POST" className="space-y-4">
              <div>
                <label htmlFor={emailInputId} className="block text-xs font-semibold text-[#a0a0b0] mb-2">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#808090]" />
                  <input
                    id={emailInputId}
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@dssoftwares.in"
                    className="w-full pl-10 pr-4 py-3 bg-[#1a1a24] border border-[#2a2a35] rounded-xl text-base sm:text-sm text-white focus:outline-none focus:border-[#7727ff] transition-colors placeholder-[#505060]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor={passwordInputId} className="block text-xs font-semibold text-[#a0a0b0] mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#808090]" />
                  <input
                    id={passwordInputId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    enterKeyHint="done"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-10 pr-10 py-3 bg-[#1a1a24] border border-[#2a2a35] rounded-xl text-base sm:text-sm text-white focus:outline-none focus:border-[#7727ff] transition-colors placeholder-[#505060]"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#808090] hover:text-white transition-colors"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#7727ff] to-[#6417ed] hover:shadow-lg hover:shadow-purple-500/25 text-sm font-semibold text-white transition-all disabled:opacity-50 mt-2"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <LogIn size={16} />
                    <span>Sign In to Admin</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t border-[#2a2a35]/60 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1a1a24] border border-[#2a2a35] text-[11px] text-[#a0a0b0]">
                <ShieldCheck size={13} className="text-emerald-400" />
                <span>Protected Enterprise Session</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const isAuthorizedForRoute = canAccessRoute(pathname)
  const permittedNavItems = navigationSections
    .flatMap((section) => section.items)
    .filter((item) => item.href !== '/admin' && canAccessRoute(item.href))

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      {/* Dedicated Modular Sidebar */}
      <AdminSidebar />

      {/* Main Admin Content Container */}
      <div className="lg:pl-72 flex flex-col min-h-screen">
        {/* Dedicated Modular Header */}
        <AdminHeader />

        {/* Dynamic Route Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {isAuthorizedForRoute ? (
            children
          ) : (
            <div className="mx-auto max-w-2xl py-12">
              <div className="rounded-3xl border border-rose-500/30 bg-[#131318] p-8 shadow-2xl">
                <div className="flex items-start gap-4">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/15 text-rose-400">
                    <ShieldAlert size={24} />
                  </div>
                  <div className="flex-1">
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleInfo.badgeClass}`}>
                      {roleInfo.shortLabel} Clearance
                    </span>
                    <h2 className="mt-2 text-2xl font-black text-white">Access Restricted (403)</h2>
                    <p className="mt-1.5 text-sm text-[#a0a0b0]">
                      Your account (<strong className="text-white">{adminName}</strong>) does not have permission to access{' '}
                      <code className="rounded bg-[#1a1a24] px-1.5 py-0.5 text-xs text-rose-300">{pathname}</code>.
                    </p>
                    <p className="mt-2 text-xs text-[#808095]">
                      Required permission: <strong className="text-[#d7d3de]">{getRequiredRolesLabel(pathname)}</strong>
                    </p>
                  </div>
                </div>

                {permittedNavItems.length > 0 && (
                  <div className="mt-6 border-t border-[#2a2a35] pt-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#808095] mb-3">
                      Modules Permitted for Your Role ({roleInfo.shortLabel})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {permittedNavItems.map((item) => {
                        const Icon = item.icon
                        return (
                          <Link
                            key={item.id}
                            href={item.href}
                            className="flex items-center gap-2.5 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-3.5 py-2.5 text-xs font-semibold text-[#d7d3de] transition-colors hover:border-[#7727ff]/50 hover:text-white"
                          >
                            <Icon size={15} className="text-[#a77aff]" />
                            <span>{item.label}</span>
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#6417ed] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#7727ff]"
                  >
                    <ArrowLeft size={14} /> Return to Role Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#2a2a35] bg-[#1a1a24] px-4 py-2.5 text-xs font-semibold text-[#a0a0b0] transition-colors hover:text-white"
                  >
                    <LogOut size={14} /> Switch Account
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Unified Multi-Entity Modal (Super Admin CMS only) */}
      {hasPermission('cms:manage') && <AdminModal />}

      {/* Global Command Palette */}
      <CommandPalette />
    </div>
  )
}
