'use client'

import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  Braces,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Code2,
  Coins,
  FileCheck2,
  Globe2,
  GraduationCap,
  Layers3,
  Menu,
  MessageCircle,
  Palette,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { BrandLogo } from '@/components/BrandLogo'
import { ClientShowcaseSlider } from '@/components/ClientShowcaseSlider'
import {
  INTERNSHIP_FEE_INR,
  MOCK_PROGRAMS,
  Program,
  fetchPrograms,
  parseProgramDetails,
} from '@/lib/crm-supabase'

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// Types based on your schema
interface Project {
  id: string
  slug: string
  client_name: string
  title: string
  category: string
  hero_headline: string
  short_description: string | null
  full_description: string | null
  visit_url: string | null
  challenge: string | null
  solution: string | null
  results: string | null
  tech_stack: string[]
  is_published: boolean
  is_featured: boolean
  created_at: string
  updated_at: string
}

interface Service {
  id: string
  name: string
  description: string | null
  icon: string | null
  sort_order: number
  created_at: string
}

interface Testimonial {
  id: string
  project_id: string
  quote_text: string
  author_name: string
  author_title: string | null
  author_company: string | null
  author_image_url: string | null
  rating: number | null
  is_featured: boolean
  created_at: string
}

interface Metric {
  id: string
  project_id: string
  metrics_data: {
    metrics: Array<{
      label?: string
      value?: string | number
      prefix?: string
      suffix?: string
      description?: string
    }>
  }
  display_type: 'grid' | 'list' | 'single' | 'carousel'
  sort_order: number
  created_at: string
}

interface SiteSettings {
  id: string
  setting_key: string
  setting_value: {
    rating?: string
    headline?: string
    trusted_by?: string[]
    cta_primary?: string
    description?: string
    subheadline?: string
    review_count?: string
    cta_secondary?: string
    stats?: Array<{
      label?: string
      number?: string
    }>
    [key: string]: any
  }
  description: string | null
  is_active: boolean
  updated_at: string
}

interface TestimonialDisplay {
  quote_text: string
  author_name: string
  author_title: string | null
  author_company: string | null
  rating: number | null
}

interface ProjectDisplay {
  tag: string
  title: string
  text: string
  slug: string
  icon: any
  metrics?: Array<{ label: string; value: string | number }>
}

interface StatsDisplay {
  number: string
  label: string
}

const iconMap: Record<string, any> = {
  'Code2': Code2,
  'Bot': Bot,
  'Braces': Braces,
  'Cloud': Cloud,
  'Globe2': Globe2,
  'Layers3': Layers3,
  'Palette': Palette,
  'ShieldCheck': ShieldCheck,
  'Smartphone': Smartphone,
  'Sparkles': Sparkles,
  'BarChart3': BarChart3,
}

const categoryIconMap: Record<string, any> = {
  'FINTECH': BarChart3,
  'E-COMMERCE': Layers3,
  'ARTIFICIAL INTELLIGENCE': Sparkles,
  'SAAS': Cloud,
  'HEALTHCARE': ShieldCheck,
  'EDUCATION': Globe2,
  'REAL_ESTATE': Layers3,
  'LOGISTICS': Braces,
  'BEAUTY': Palette,
  'AUTOMOTIVE': Smartphone,
  'NON_PROFIT': Globe2,
}

// Default stats as fallback
const defaultStats: StatsDisplay[] = [
  { number: '10+', label: 'Years of Tech Expertise' },
  { number: '02', label: 'Transparent Agile Process' },
  { number: '03', label: 'Dedicated Full-Stack Teams' },
  { number: '24/7', label: 'Support & Maintenance' },
]

const internshipHighlights = [
  {
    icon: FileCheck2,
    title: 'LOR Certificate',
    subtitle: 'Official Letter of Recommendation for standout interns',
  },
  {
    icon: Award,
    title: 'LOC Certificate',
    subtitle: 'Verified Letter of Completion upon finishing deliverables',
  },
  {
    icon: GraduationCap,
    title: 'Skill Training',
    subtitle: 'Practical guided workflows (with basic training tracks)',
  },
  {
    icon: ShieldCheck,
    title: 'QR Verification',
    subtitle: 'Employer-verifiable credentials hosted on our portal',
  },
  {
    icon: Coins,
    title: 'Incentives',
    subtitle: 'Performance-linked rewards & real portfolio experience',
  },
]

export default function Page() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [testimonials, setTestimonials] = useState<TestimonialDisplay[]>([])
  const [internshipPrograms, setInternshipPrograms] = useState<Program[]>(MOCK_PROGRAMS)
  const [showAllPrograms, setShowAllPrograms] = useState(false)
  const [siteSettings, setSiteSettings] = useState<any>(null)
  const [stats, setStats] = useState<StatsDisplay[]>(defaultStats)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch all data from Supabase
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        
        // Fetch all site settings
        const { data: settingsData, error: settingsError } = await supabase
          .from('site_settings')
          .select('*')
          .eq('is_active', true)

        if (settingsError) throw settingsError

        console.log('All settings data:', settingsData) // Debug log

        if (settingsData && settingsData.length > 0) {
          // Merge all settings into one object
          const mergedSettings: any = {}
          
          settingsData.forEach((setting: SiteSettings) => {
            console.log('Processing setting:', setting.setting_key, setting.setting_value) // Debug log
            
            if (setting.setting_value) {
              // If setting_value is an array (like your stats data)
              if (Array.isArray(setting.setting_value)) {
                // Check if this is the stats/trust data
                if (setting.setting_key.toLowerCase().includes('trust') || 
                    setting.setting_key.toLowerCase().includes('stats') ||
                    setting.setting_key.toLowerCase().includes('landing')) {
                  mergedSettings.stats = setting.setting_value
                } else {
                  mergedSettings[setting.setting_key] = setting.setting_value
                }
              }
              // If setting_value is an object
              else if (typeof setting.setting_value === 'object') {
                // Check if the object itself contains stats
                if (setting.setting_value.stats) {
                  mergedSettings.stats = setting.setting_value.stats
                }
                Object.assign(mergedSettings, setting.setting_value)
              }
              // If it's a primitive value
              else {
                mergedSettings[setting.setting_key] = setting.setting_value
              }
            }
          })
          
          setSiteSettings(mergedSettings)
          
          // Set stats from settings if available
          if (mergedSettings.stats && Array.isArray(mergedSettings.stats)) {
            const formattedStats = mergedSettings.stats
              .filter((stat: any) => stat && (stat.label || stat.number))
              .map((stat: any) => ({
                number: stat.number || stat.value || '',
                label: stat.label || stat.title || '',
              }))
            
            if (formattedStats.length > 0) {
              setStats(formattedStats)
              console.log('Stats loaded from DB:', formattedStats) // Debug log
            }
          }
          
          console.log('Merged settings:', mergedSettings) // Debug log
        }

        // Fetch published projects with related data
        const { data: projectsData, error: projectsError } = await supabase
          .from('projects')
          .select(`
            *,
            metrics (*),
            testimonials (*),
            media_assets (*)
          `)
          .eq('is_published', true)
          .order('is_featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(3)

        if (projectsError) throw projectsError

        if (projectsData) {
          setProjects(projectsData)
          
          // Extract testimonials from projects
          const allTestimonials: TestimonialDisplay[] = []
          projectsData.forEach((project: any) => {
            if (project.testimonials) {
              project.testimonials.forEach((testimonial: Testimonial) => {
                allTestimonials.push({
                  quote_text: testimonial.quote_text,
                  author_name: testimonial.author_name,
                  author_title: testimonial.author_title,
                  author_company: testimonial.author_company,
                  rating: testimonial.rating,
                })
              })
            }
          })
          if (allTestimonials.length > 0) {
            setTestimonials(allTestimonials.slice(0, 3))
          }
        }

        // Fetch services
        const { data: servicesData, error: servicesError } = await supabase
          .from('services')
          .select('*')
          .order('sort_order', { ascending: true })

        if (servicesError) throw servicesError

        if (servicesData) {
          setServices(servicesData)
        }

        // Load active internship tracks cleanly (falls back gracefully to seeded catalog)
        try {
          const crmPrograms = await fetchPrograms()
          if (crmPrograms && crmPrograms.length > 0) {
            setInternshipPrograms(crmPrograms)
          }
        } catch (crmErr) {
          console.warn('Internship catalog fallback active:', crmErr)
        }

        // Fetch featured testimonials if no project testimonials found
        if (testimonials.length === 0) {
          const { data: featuredTestimonials, error: testimonialsError } = await supabase
            .from('testimonials')
            .select('*')
            .eq('is_featured', true)
            .limit(3)

          if (testimonialsError) throw testimonialsError

          if (featuredTestimonials) {
            setTestimonials(
              featuredTestimonials.map((t: Testimonial) => ({
                quote_text: t.quote_text,
                author_name: t.author_name,
                author_title: t.author_title,
                author_company: t.author_company,
                rating: t.rating,
              }))
            )
          }
        }

      } catch (err) {
        console.error('Error fetching data:', err)
        setError(err instanceof Error ? err.message : 'Failed to fetch data')
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  // Transform projects for display with metrics
  const displayProjects: ProjectDisplay[] = projects.map((project: any) => {
    const projectMetrics = project.metrics?.flatMap((m: any) => 
      m.metrics_data?.metrics || []
    ).slice(0, 3)

    return {
      tag: project.category.replace(/_/g, ' ').toUpperCase(),
      title: project.title,
      text: project.short_description || project.hero_headline,
      slug: project.slug,
      icon: categoryIconMap[project.category] || Code2,
      metrics: projectMetrics?.map((metric: any) => ({
        label: metric.label || '',
        value: metric.value || '',
      })),
    }
  })

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050506] text-[#f7f5ff]">
        <div className="text-center">
          <div className="mb-4 flex justify-center">
            <BrandLogo size="lg" priority />
          </div>
          <p className="text-[#aaa6b5]">Loading...</p>
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#050506] text-[#f7f5ff]">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Error Loading Data</h1>
          <p className="text-[#aaa6b5]">{error}</p>
        </div>
      </main>
    )
  }

  // Get values from your actual data structure
  const headline = siteSettings?.headline || 'Digital products. Real growth.'
  const subheadline = siteSettings?.subheadline || 'Innovating Tomorrow. Building Today.'
  const description = siteSettings?.description || ''
  const ctaPrimary = siteSettings?.cta_primary || 'Get a Free Consultation'
  const ctaSecondary = siteSettings?.cta_secondary || 'See Our Work'
  const rating = siteSettings?.rating || '4.9/5'
  const reviewCount = siteSettings?.review_count || '1,200+'
  const trustedBy = siteSettings?.trusted_by || []

  // Split subheadline for display if needed
  const subheadlineParts = subheadline.split('.')
  const heroHeadline = (subheadlineParts[0] || 'Innovating Tomorrow').trim()
  const rawSecond = (subheadlineParts[1] || 'Today').trim().replace(/^Building\s+/i, '')
  const heroSubheadline = rawSecond || 'Today'
  const visiblePrograms = showAllPrograms ? internshipPrograms : internshipPrograms.slice(0, 6)

  return (
    <div className="min-h-screen overflow-hidden bg-[#050506] font-sans text-[#f7f5ff] selection:bg-[#7428ff] selection:text-[#f7f5ff]">
      <style jsx global>{`
        html { scroll-behavior: smooth; background: #050506; }
        body { margin: 0; background: #050506; }
        @keyframes rise { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes halo-breathe { 0%, 100% { transform: scale(.98); filter: blur(1px); opacity: .88; } 50% { transform: scale(1.025); filter: blur(3px); opacity: 1; } }
        @keyframes halo-drift { 0%, 100% { background-position: 50% 50%; } 50% { background-position: 58% 44%; } }
        @keyframes shimmer { 0% { background-position: 200% center; } 100% { background-position: -200% center; } }
        @keyframes hero-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-12px); } }
        @keyframes button-pulse { 0%, 100% { box-shadow: 0 0 20px #6417ed66; } 50% { box-shadow: 0 0 42px #8b4cffaa; } }
        @keyframes panel-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
        .hero-halo { translate: -50% 0; transform-origin: center; animation: halo-breathe 4s ease-in-out infinite, halo-drift 7s ease-in-out infinite; background-size: 130% 130%; }
        .hero-copy { animation: hero-float 5s ease-in-out 1.3s infinite; }
        .hero-primary-button { animation: button-pulse 2.5s ease-in-out infinite; }
        .hero-panel { animation: panel-float 4s ease-in-out 1.5s infinite; }
        .hero-reveal { animation: rise .9s cubic-bezier(.2,.8,.2,1) both; }
        .hero-panel.hero-reveal { animation: rise .9s cubic-bezier(.2,.8,.2,1) .55s both, panel-float 4s ease-in-out 1.5s infinite; }
        .hero-delay-1 { animation-delay: .12s; }
        .hero-delay-2 { animation-delay: .26s; }
        .hero-delay-3 { animation-delay: .4s; }
        .hero-delay-4 { animation-delay: .55s; }
        .hero-gradient-text { color: transparent; background: linear-gradient(90deg,#a77aff 0%,#f7f5ff 45%,#7727ff 75%,#a77aff 100%); background-size: 200% auto; background-clip: text; -webkit-background-clip: text; animation: shimmer 5s linear infinite; }
        .deferred-section { content-visibility: auto; contain-intrinsic-size: auto none auto 900px; }
        .visually-hidden:where(:not(:focus-within, :active)) { position: absolute !important; clip-path: inset(50%) !important; overflow: hidden !important; width: 1px !important; height: 1px !important; margin: -1px !important; padding: 0 !important; border: 0 !important; white-space: nowrap !important; }
        :where(a:any-link, button):focus-visible { outline: 2px solid #b58cff; outline-offset: 3px; }
        @media (prefers-reduced-motion: reduce) { .hero-halo, .hero-copy, .hero-primary-button, .hero-panel, .hero-reveal, .hero-gradient-text { animation: none; } .hero-reveal { opacity: 1; transform: none; } }
      `}</style>

      <a
        href="#main-content"
        className="visually-hidden fixed left-4 top-4 z-[60] rounded-lg bg-[#6417ed] px-4 py-2 text-sm font-bold text-white shadow-xl"
      >
        Skip to main content
      </a>

      <header className="absolute inset-x-0 top-0 z-50 mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:h-24 sm:px-6 lg:px-8">
        <a href="#home" aria-label="DS Softwares home" className="shrink-0">
          <BrandLogo size="sm" priority />
        </a>
        <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-[#aaa6b5] lg:flex">
          <a
            aria-current="page"
            className="border-b-2 border-[#7727ff] pb-0.5 text-[#f7f5ff] transition-colors"
            href="#home"
          >
            Home
          </a>
          <a className="transition-colors hover:text-[#f7f5ff]" href="/services">Services</a>
          <a className="transition-colors hover:text-[#f7f5ff]" href="#clients">Clients</a>
          <a className="transition-colors hover:text-[#f7f5ff]" href="#work">Work</a>
          <a className="inline-flex items-center gap-1.5 text-emerald-300 transition-colors hover:text-emerald-200" href="#internships">
            Internships
          </a>
          {testimonials.length > 0 && (
            <a className="transition-colors hover:text-[#f7f5ff]" href="#testimonials">Testimonials</a>
          )}
          <a className="transition-colors hover:text-[#f7f5ff]" href="/about">About</a>
        </nav>
        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <a href="/apply" className="rounded-lg border border-emerald-500/45 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300 transition-colors hover:border-emerald-400 hover:bg-emerald-500/20">
            Apply Internship
          </a>
          <a href="/contact" className="rounded-lg bg-[#6417ed] px-6 py-3 text-sm font-semibold transition-colors hover:bg-[#7727ff]">Get Started</a>
        </div>
        <button type="button" onClick={() => setMenuOpen(!menuOpen)} className="rounded-lg border border-[#6d6877] p-2.5 lg:hidden" aria-expanded={menuOpen} aria-label="Toggle navigation">
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
        {menuOpen && (
          <nav aria-label="Mobile" className="absolute left-4 right-4 top-16 flex flex-col gap-1 rounded-xl border border-[#3f3b49] bg-[#111013] p-3 text-sm shadow-2xl sm:left-6 sm:right-6 sm:top-20 lg:hidden">
            <a className="rounded-lg px-3 py-2.5 hover:bg-[#1a1822]" href="/services" onClick={() => setMenuOpen(false)}>Services</a>
            <a className="rounded-lg px-3 py-2.5 hover:bg-[#1a1822]" href="#clients" onClick={() => setMenuOpen(false)}>Clients</a>
            <a className="rounded-lg px-3 py-2.5 hover:bg-[#1a1822]" href="#work" onClick={() => setMenuOpen(false)}>Work</a>
            <a className="rounded-lg px-3 py-2.5 font-semibold text-emerald-300 hover:bg-[#1a1822]" href="#internships" onClick={() => setMenuOpen(false)}>Internships · ₹{INTERNSHIP_FEE_INR}</a>
            {testimonials.length > 0 && (
              <a className="rounded-lg px-3 py-2.5 hover:bg-[#1a1822]" href="#testimonials" onClick={() => setMenuOpen(false)}>Testimonials</a>
            )}
            <a className="rounded-lg px-3 py-2.5 hover:bg-[#1a1822]" href="/about" onClick={() => setMenuOpen(false)}>About</a>
            <a href="/apply" onClick={() => setMenuOpen(false)} className="rounded-lg bg-emerald-500/10 px-3 py-2.5 font-bold text-emerald-300">Apply for Internship</a>
            <a href="/contact" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 font-bold text-[#9a5cff]">Start a project</a>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1}>
      <section id="home" className="relative flex min-h-[820px] flex-col items-center justify-between px-4 pb-10 pt-32 text-center min-[380px]:pt-36 sm:px-6 sm:pb-12 sm:pt-44 lg:min-h-[860px] lg:pb-14 lg:pt-48">
        <div aria-hidden="true" className="hero-halo pointer-events-none absolute left-1/2 top-28 h-[500px] w-[760px] rounded-[50%] border-[16px] border-[#efe9ff] bg-[radial-gradient(ellipse_at_center,#6d1fff_0%,#251047_46%,#09080b_70%)] shadow-[0_0_65px_20px_#7727ff,0_0_26px_8px_#f1e9ff] sm:top-32 sm:h-[570px] sm:w-[1000px] sm:border-[20px] lg:top-36 lg:h-[610px] lg:w-[1180px] lg:border-[24px]" />
        <div className="hero-copy relative z-10 max-w-4xl">
          <a
            href="#internships"
            className="hero-reveal mb-5 inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-emerald-400/35 bg-[#12101a]/90 px-4 py-1.5 text-xs font-semibold text-emerald-300 shadow-[0_0_24px_#10b98126] transition-colors hover:border-emerald-300"
          >
            <GraduationCap size={14} aria-hidden="true" />
            <span>2026 Internships Open ({internshipPrograms.length} Tracks · ₹{INTERNSHIP_FEE_INR} INR)</span>
            <ArrowRight size={13} aria-hidden="true" />
          </a>
          <p className="hero-reveal mb-4 text-sm font-bold uppercase tracking-[0.22em] text-[#a77aff]">{headline}</p>
          <h1 className="hero-reveal hero-delay-1 text-balance text-4xl font-black leading-[1.08] tracking-[-0.045em] min-[380px]:text-5xl sm:text-6xl lg:text-7xl">
            {heroHeadline}.<br />Building <span className="hero-gradient-text whitespace-nowrap">{heroSubheadline}.</span>
          </h1>
          <p className="hero-reveal hero-delay-2 mx-auto mt-7 max-w-2xl text-pretty text-base leading-relaxed text-[#c2becb] sm:text-lg">
            {description}
          </p>
          <div className="hero-reveal hero-delay-3 mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <a href="/contact" className="hero-primary-button rounded-lg bg-[#6417ed] px-7 py-4 text-sm font-bold transition-transform hover:-translate-y-0.5">{ctaPrimary}</a>
            <a href="#internships" className="rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-7 py-4 text-sm font-bold text-emerald-200 transition-colors hover:border-emerald-400 hover:bg-emerald-500/25">Explore Internships</a>
            <a href="#work" className="rounded-lg border border-[#817b89] bg-[#111013]/70 px-7 py-4 text-sm font-bold transition-colors hover:border-[#f7f5ff]">{ctaSecondary}</a>
          </div>
        </div>
        <div className="hero-panel hero-reveal hero-delay-4 relative z-20 mt-14 grid w-full max-w-5xl grid-cols-2 items-center gap-4 rounded-2xl border border-[#716d78] bg-[#111013]/95 px-4 py-5 text-left shadow-2xl sm:mt-16 sm:grid-cols-4 sm:gap-6 sm:px-7 sm:py-6 lg:grid-cols-5">
          <div className="col-span-2 flex items-center gap-5 border-[#5b5662] lg:col-span-1 lg:border-r">
            <div>
              <div className="flex text-[#f6ce46]">{[1,2,3,4,5].map(n => <Star key={n} size={11} fill="currentColor" />)}</div>
              <p className="mt-1 text-xs text-[#aaa6b5]">Rated {rating} by</p>
              <strong className="text-3xl">{reviewCount}</strong>
            </div>
          </div>
          {trustedBy.map((name: string) => (
            <div key={name} className="flex items-center gap-2 text-lg font-bold text-[#d7d3de]">{name}</div>
          ))}
        </div>
      </section>

      {/* Featured Clients Logo Slider */}
      <ClientShowcaseSlider />

      {/* Services Section */}
      <section id="services" className="relative px-4 py-20 sm:px-6 sm:py-24 lg:py-28">
        <div aria-hidden="true" className="absolute -left-52 top-0 h-full w-96 bg-[#3b0c85] opacity-30 blur-3xl" />
        <div className="relative mx-auto max-w-7xl">
          <div className="text-center px-4 sm:px-6">
            <h2 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Everything your brand needs. <span className="text-[#7727ff]">One team.</span></h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm sm:text-base text-[#aaa6b5]">From the first idea to launch and ongoing growth, we handle your complete digital journey.</p>
          </div>
          <div className="mt-14 grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => {
              const ServiceIcon = service.icon && iconMap[service.icon] ? iconMap[service.icon] : Code2
              return (
                <article key={service.id} className={`group flex min-h-52 flex-col justify-between rounded-2xl border p-6 sm:p-7 transition-transform hover:-translate-y-1 ${index === 1 ? 'border-[#8b4cff] bg-[linear-gradient(135deg,#4c0bc7,#7a18f5)] shadow-[0_18px_60px_#6417ed35]' : 'border-[#514d57] bg-[#111013]'}`}>
                  <div className="flex items-start justify-between">
                    <ServiceIcon size={32} strokeWidth={1.8} className={index === 1 ? 'text-[#f7f5ff]' : 'text-[#7727ff]'} />
                  </div>
                  <div>
                    <h3 className="max-w-full sm:max-w-52 text-lg font-bold leading-tight">{service.name}</h3>
                    <p className={`mt-3 text-sm leading-relaxed ${index === 1 ? 'text-[#e7dcff]' : 'text-[#aaa6b5]'}`}>
                      {service.description || `${service.name} services tailored to your needs.`}
                    </p>
                  </div>
                </article>
              )
            })}
          </div>
          <div className="mt-12 text-center">
            <a
              href="/services"
              className="inline-flex items-center gap-2 rounded-lg bg-[#6417ed] px-6 sm:px-8 py-3 sm:py-4 text-sm font-bold transition-colors hover:bg-[#7727ff]"
            >
              Explore All Services & Capabilities <ArrowUpRight size={17} />
            </a>
          </div>
        </div>
      </section>

      {/* About Section - Dynamic Stats from Database */}
      <section id="about" className="bg-[linear-gradient(110deg,#1f075c,#40109a)] px-4 py-20 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-7xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Built on Trust. Driven by Results.</h2>
          <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-[#c9bee1]">We don&apos;t just deliver work — we build long-term partnerships grounded in speed, clarity, and outcomes.</p>
          <div className="mt-12 grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((stat, index) => (
              <article key={index} className="min-h-48 rounded-2xl border border-[#8970bd] bg-[#2d0c75]/45 p-5 sm:p-6 text-left">
                <div className="flex items-start justify-between">
                  <span className="text-3xl sm:text-4xl lg:text-5xl font-extrabold">{stat.number}</span>
                </div>
                <h3 className="mt-6 sm:mt-8 text-base sm:text-lg lg:text-xl font-bold leading-snug">{stat.label}</h3>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Work Section */}
      <section id="work" className="relative px-4 py-20 sm:px-6 sm:py-24 lg:py-28">
        <div aria-hidden="true" className="absolute -right-44 inset-y-0 w-96 bg-[#3b0c85] opacity-25 blur-3xl" />
        <div className="relative mx-auto max-w-7xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Real Impact. <span className="text-[#7727ff]">Proven Results.</span></h2>
          <p className="mx-auto mt-4 max-w-xl text-sm sm:text-base text-[#aaa6b5]">Explore how we&apos;ve helped startups and established businesses launch, scale, and stand out.</p>
          <div className="mt-14 grid gap-4 sm:gap-6 text-left grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {displayProjects.map(({ tag, title, text, slug, icon: Icon, metrics }) => (
              <a 
                aria-label={`View ${title} case study`} 
                href={`/projects/${slug}`} 
                key={slug} 
                className="group rounded-2xl border border-[#514d57] bg-[#111013] p-5 sm:p-7 transition-all hover:-translate-y-1 hover:border-[#7727ff] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9a5cff]"
              >
                <div className="mb-8 sm:mb-10 flex items-start justify-between">
                  <Icon size={24} className="text-[#7727ff]" />
                  <ArrowUpRight size={20} className="text-[#716d78] transition-colors group-hover:text-[#9a5cff]" />
                </div>
                <p className="text-xs font-bold tracking-[0.18em] text-[#7727ff]">{tag}</p>
                <h3 className="mt-4 sm:mt-5 text-lg sm:text-xl font-bold">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#aaa6b5]">{text}</p>
                
                {metrics && metrics.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {metrics.map((metric, index) => (
                      <span key={index} className="inline-flex items-center gap-1 rounded-full bg-[#6417ed20] px-3 py-1 text-xs font-semibold text-[#a77aff]">
                        <strong>{metric.value}</strong> {metric.label}
                      </span>
                    ))}
                  </div>
                )}
                
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#d7d3de]">
                  View case study 
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                </span>
              </a>
            ))}
          </div>
          <a href="/projects" className="mt-12 inline-flex items-center gap-2 rounded-lg bg-[#6417ed] px-6 sm:px-8 py-3 sm:py-4 text-sm font-bold transition-colors hover:bg-[#7727ff]">
            Explore Case Studies <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Internship Program Section */}
      <section id="internships" className="deferred-section relative border-y border-[#241f31] bg-[radial-gradient(ellipse_at_top,#1d0d3d_0%,#09080d_55%,#050506_100%)] px-4 py-20 sm:px-6 sm:py-24 lg:py-28">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-72 w-3/4 -translate-x-1/2 bg-[#7727ff]/15 blur-3xl" />
        <div className="relative mx-auto max-w-7xl">
          <div className="text-center">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7727ff]/40 bg-[#7727ff]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-[#c8b4ff]">
                <GraduationCap size={14} aria-hidden="true" /> DS Softwares Internship 2026
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-emerald-300">
                Flat Fee: ₹{INTERNSHIP_FEE_INR} INR · All Tracks
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-200">
                <MessageCircle size={13} aria-hidden="true" /> Instant Portal ID on WhatsApp
              </span>
            </div>

            <h2 className="mt-5 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              Learn Real Skills. <span className="text-[#a77aff]">Launch Your Career.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#c2becb] sm:text-base">
              Open to college students and freshers from all courses. Get guided practical training, official internship documentation, verifiable QR credentials, and instant portal login on your WhatsApp.
            </p>
          </div>

          {/* 5 Program Benefits */}
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {internshipHighlights.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#322c42] bg-[#111017]/95 p-4 flex flex-col gap-2"
                >
                  <div className="flex size-9 items-center justify-center rounded-xl border border-[#7727ff]/35 bg-[#7727ff]/15 text-[#b58cff]">
                    <Icon size={17} aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-[#aaa6b5]">{item.subtitle}</p>
                </div>
              )
            })}
          </div>

          {/* Live Tracks Catalog Grid */}
          <div className="mt-12">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-bold text-white sm:text-xl">
                  Available Internship Programs ({internshipPrograms.length} Tracks)
                </h3>
                <p className="text-xs text-[#aaa6b5]">
                  Select any specialization below to go straight to registration for ₹{INTERNSHIP_FEE_INR} INR.
                </p>
              </div>
              <a
                href="/verify"
                className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-[#c8b4ff] transition-colors hover:text-white"
              >
                <CheckCircle2 size={14} className="text-emerald-400" aria-hidden="true" />
                Verify an existing certificate →
              </a>
            </div>

            <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {visiblePrograms.map((prog) => {
                const { eligibility, summary } = parseProgramDetails(prog.description)
                const hasBasicTraining = eligibility.toLowerCase().includes('basic training')

                return (
                  <article
                    key={prog.id}
                    className="group flex flex-col justify-between rounded-2xl border border-[#3a3449] bg-[#111015]/95 p-5 sm:p-6 transition-all hover:-translate-y-1 hover:border-[#7727ff]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#a77aff]">
                          {prog.department || 'Internship'}
                        </span>
                        <span className="shrink-0 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-black text-emerald-300">
                          ₹{INTERNSHIP_FEE_INR} INR
                        </span>
                      </div>

                      <h4 className="mt-2 text-lg font-bold leading-snug text-white">{prog.title}</h4>

                      {summary && (
                        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#aaa6b5]">
                          {summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#262233] pt-4">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-semibold ${
                          hasBasicTraining
                            ? 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
                            : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        }`}
                      >
                        {eligibility}
                      </span>

                      <a
                        href={`/apply?programId=${prog.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-white transition-colors group-hover:text-[#b58cff]"
                      >
                        <span>Apply Now</span>
                        <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                )
              })}
            </div>

            {internshipPrograms.length > 6 && (
              <div className="mt-7 text-center">
                <button
                  type="button"
                  aria-expanded={showAllPrograms}
                  onClick={() => setShowAllPrograms((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#4a435c] bg-[#16141f] px-5 py-2.5 text-xs font-bold text-[#d7d3de] transition-colors hover:border-[#8b4cff] hover:text-white"
                >
                  {showAllPrograms ? (
                    <>
                      <span>Show Featured Tracks</span>
                      <ChevronUp size={15} aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>View All {internshipPrograms.length} Internship Tracks</span>
                      <ChevronDown size={15} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Primary Internship CTAs */}
          <div className="mt-12 flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#3a334a] bg-[#12101a]/90 p-6 text-center sm:flex-row sm:justify-between sm:text-left">
            <div>
              <h3 className="text-base font-bold text-white sm:text-lg">
                Ready to start your internship journey?
              </h3>
              <p className="mt-1 text-xs text-[#aaa6b5] sm:text-sm">
                Fill your details, scan UPI QR (₹{INTERNSHIP_FEE_INR} INR), and get instant Mobile ID &amp; Password on WhatsApp.
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center justify-center gap-3 sm:w-auto sm:justify-end">
              <a
                href="/portal"
                className="inline-flex items-center gap-2 rounded-lg border border-[#6d6877] bg-[#191624] px-5 py-3 text-sm font-bold text-white transition-colors hover:border-[#f7f5ff]"
              >
                Intern Portal Login
              </a>
              <a
                href="/apply"
                className="inline-flex items-center gap-2 rounded-lg bg-[#6417ed] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#6417ed]/30 transition-colors hover:bg-[#7727ff]"
              >
                Apply Now · ₹{INTERNSHIP_FEE_INR} <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      {testimonials.length > 0 && (
        <section id="testimonials" className="px-4 py-20 sm:px-6 sm:py-24 bg-[#111013]">
          <div className="mx-auto max-w-7xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">What Our <span className="text-[#7727ff]">Clients Say</span></h2>
            <div className="mt-12 grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((testimonial, index) => (
                <article key={index} className="rounded-2xl border border-[#514d57] bg-[#1a191d] p-5 sm:p-7 text-left">
                  {testimonial.rating && (
                    <div className="mb-4 flex text-[#f6ce46]">
                      {[1,2,3,4,5].map(n => (
                        <Star key={n} size={16} fill={n <= testimonial.rating! ? "currentColor" : "none"} />
                      ))}
                    </div>
                  )}
                  <p className="text-sm leading-relaxed text-[#c2becb]">"{testimonial.quote_text}"</p>
                  <div className="mt-6">
                    <p className="font-bold">{testimonial.author_name}</p>
                    {(testimonial.author_title || testimonial.author_company) && (
                      <p className="text-sm text-[#aaa6b5]">
                        {testimonial.author_title}
                        {testimonial.author_title && testimonial.author_company && ' · '}
                        {testimonial.author_company}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact Section */}
      <section id="contact" className="px-4 py-20 sm:px-6 sm:py-24 lg:py-28 text-center">
        <Globe2 className="mx-auto text-[#7727ff]" size={32} aria-hidden="true" />
        <h2 className="mx-auto mt-6 max-w-3xl text-balance text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
          Have an idea? Let&apos;s make it impossible to ignore.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-sm sm:text-base text-[#aaa6b5]">
          Tell us what you&apos;re building. We&apos;ll bring the strategy, design, development, and growth expertise.
        </p>
        <a href="/contact" className="mt-9 inline-flex items-center gap-2 rounded-lg bg-[#6417ed] px-6 sm:px-8 py-3 sm:py-4 font-bold hover:bg-[#7727ff]">
          Start a Project
        </a>
      </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#211d27] bg-[#09080b] px-4 py-12 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-8 border-b border-[#211d27] pb-10 sm:gap-10 sm:pb-12 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <a href="/" aria-label="DS Softwares home" className="inline-flex">
                <BrandLogo size="md" />
              </a>
              <h2 className="mt-5 text-balance text-2xl font-black tracking-tight min-[380px]:text-3xl sm:mt-6 sm:text-4xl">
                Digital work that earns attention and drives growth.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-[#aaa6b5]">
                {description}
              </p>
            </div>
            <a href="/contact" className="inline-flex w-full items-center justify-center rounded-lg bg-[#6417ed] px-7 py-4 text-sm font-bold transition-colors hover:bg-[#7727ff] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9a5cff] sm:w-fit">
              Start a project →
            </a>
          </div>
          <div className="grid gap-8 sm:gap-10 py-12 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9a5cff]">Services</p>
              <div className="mt-5 flex flex-col gap-3 text-sm text-[#aaa6b5]">
                <a className="hover:text-[#f7f5ff]" href="/services#custom-software">Custom software</a>
                <a className="hover:text-[#f7f5ff]" href="/services#ai-automation">AI & Automation</a>
                <a className="hover:text-[#f7f5ff]" href="/services#cloud-devops">Cloud & DevOps</a>
                <a className="hover:text-[#f7f5ff]" href="/services#branding-uiux">Branding & UI/UX</a>
                <a className="hover:text-[#f7f5ff]" href="/services#web-mobile-apps">Web & Mobile Apps</a>
                <a className="hover:text-[#f7f5ff]" href="/services#social-media-growth">Social media</a>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9a5cff]">Company</p>
              <div className="mt-5 flex flex-col gap-3 text-sm text-[#aaa6b5]">
                <a className="hover:text-[#f7f5ff]" href="/about">About us</a>
                <a className="hover:text-[#f7f5ff]" href="/#work">Our work</a>
                <a className="hover:text-[#f7f5ff]" href="/apply">Careers & Internships</a>
                <a className="hover:text-[#f7f5ff]" href="/portal">Intern Portal</a>
                <a className="hover:text-[#f7f5ff]" href="/contact">Contact us</a>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9a5cff]">Legal</p>
              <div className="mt-5 flex flex-col gap-3 text-sm text-[#aaa6b5]">
                <a className="hover:text-[#f7f5ff]" href="/privacy-policy">Privacy policy</a>
                <a className="hover:text-[#f7f5ff]" href="/terms-and-conditions">Terms & conditions</a>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#9a5cff]">Get in touch</p>
              <div className="mt-5 flex flex-col gap-3 text-sm text-[#aaa6b5]">
                <a className="break-all hover:text-[#f7f5ff]" href="mailto:hello@dssoftwares.in">hello@dssoftwares.in</a>
                <a className="hover:text-[#f7f5ff]" href="tel:+919956688553">+91 99566 88553</a>
                <p>Available worldwide</p>
                <p>Mon–Fri · 9:00–18:00</p>
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-between gap-3 border-t border-[#211d27] pt-7 text-xs text-[#77727f] sm:flex-row">
            <p>© 2026 DS Softwares. All rights reserved.</p>
            <p>Websites · Software · Social Media · Branding</p>
          </div>
        </div>
      </footer>
    </div>
  )
}