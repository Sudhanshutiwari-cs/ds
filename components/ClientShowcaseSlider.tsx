'use client'

import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Pause, Play, Sparkles } from 'lucide-react'

export interface ShowcaseClient {
  name: string
  logoUrl: string
}

export const FEATURED_CLIENTS: ShowcaseClient[] = [
  {
    name: 'PARSUVI MOTORS',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112105/Webtune_Digitals_3_wssiku.png',
  },
  {
    name: 'asktsankalam',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112104/Webtune_Digitals_1_ehxmpx.png',
  },
  {
    name: 'DAKSH AUTOMOBILES',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112104/Webtune_Digitals_4_dfyafw.png',
  },
  {
    name: 'SMALL PANS',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112104/Webtune_Digitals_2_eef6vm.png',
  },
  {
    name: 'AURAFIRM',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112104/Webtune_Digitals_9_b2gl8h.png',
  },
  {
    name: 'ANJALI MAKEUP STUDIO',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112103/Webtune_Digitals_10_cvkzxz.png',
  },
  {
    name: 'BM HERO ELECTRIC',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112103/Webtune_Digitals_5_ywuoao.png',
  },
  {
    name: 'SHIVA EV',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112102/Webtune_Digitals_12_clxfwu.png',
  },
  {
    name: 'SEVA SAARTHI',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112102/Webtune_Digitals_11_uz0psx.png',
  },
  {
    name: 'SONI MAKEOVER',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112102/Webtune_Digitals_13_dzvcqb.png',
  },
  {
    name: 'ARS IMPERIAL',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112102/Webtune_Digitals_19_goqwqp.png',
  },
  {
    name: 'UNAFERIA',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112102/Webtune_Digitals_14_zfgtdy.png',
  },
  {
    name: 'SANT HARIDAS HOSPITAL',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112101/Webtune_Digitals_15_pvbfoo.png',
  },
  {
    name: 'WARIVO',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112099/Webtune_Digitals_6_trdfil.png',
  },
  {
    name: 'NUCOSMO',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112099/Webtune_Digitals_8_wa7skt.png',
  },
  {
    name: 'HITAYU CLINIC',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112098/Webtune_Digitals_7_ov0zxa.png',
  },
  {
    name: 'JK MACHINES',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112097/Webtune_Digitals_18_xjdkwp.png',
  },
  {
    name: 'ALTIGREEN',
    logoUrl: 'https://res.cloudinary.com/df01whs60/image/upload/v1793112096/Webtune_Digitals_16_ohdlzt.png',
  },
]

const PAGE_SIZE = 3
const TOTAL_PAGES = Math.ceil(FEATURED_CLIENTS.length / PAGE_SIZE)

export function ClientShowcaseSlider() {
  const headingId = useId()
  const trackRef = useRef<HTMLDivElement | null>(null)
  const slideRefs = useRef<Array<HTMLDivElement | null>>([])
  const pendingIndexRef = useRef<number | null>(null)
  const settledIndexRef = useRef(0)
  const userInteractedRef = useRef(false)
  const rafIdRef = useRef<number | null>(null)
  const scrollDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [activeIndex, setActiveIndex] = useState(0)
  const [liveStatus, setLiveStatus] = useState('')
  const [isPaused, setIsPaused] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [isFocusWithin, setIsFocusWithin] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const getNearestIndex = useCallback(() => {
    const track = trackRef.current
    if (!track) return 0
    const maxScroll = track.scrollWidth - track.clientWidth
    if (maxScroll > 0 && track.scrollLeft >= maxScroll - 8) {
      return FEATURED_CLIENTS.length - 1
    }

    let closestIdx = 0
    let smallestDist = Infinity
    const trackLeft = track.scrollLeft

    slideRefs.current.forEach((el, idx) => {
      if (!el) return
      const dist = Math.abs(el.offsetLeft - track.offsetLeft - trackLeft)
      if (dist < smallestDist) {
        smallestDist = dist
        closestIdx = idx
      }
    })

    return closestIdx
  }, [])

  const scrollToSlideIndex = useCallback(
    (targetIdx: number, userTriggered: boolean) => {
      const track = trackRef.current
      if (!track) return

      const clamped =
        ((targetIdx % FEATURED_CLIENTS.length) + FEATURED_CLIENTS.length) %
        FEATURED_CLIENTS.length
      const targetEl = slideRefs.current[clamped]
      if (!targetEl) return

      if (userTriggered) {
        userInteractedRef.current = true
      }

      pendingIndexRef.current = clamped
      setActiveIndex(clamped)

      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
      const desiredLeft = Math.min(maxScroll, Math.max(0, targetEl.offsetLeft - track.offsetLeft))

      track.scrollTo({
        left: desiredLeft,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      })
    },
    [prefersReducedMotion]
  )

  const handleStep = (delta: number) => {
    const base = pendingIndexRef.current ?? activeIndex
    scrollToSlideIndex(base + delta, true)
  }

  const handleSettle = useCallback(() => {
    const settled = pendingIndexRef.current ?? getNearestIndex()
    pendingIndexRef.current = null
    setActiveIndex(settled)

    if (userInteractedRef.current && settled !== settledIndexRef.current) {
      const client = FEATURED_CLIENTS[settled]
      if (client) {
        setLiveStatus(`Showing client ${settled + 1} of ${FEATURED_CLIENTS.length}: ${client.name}`)
      }
    }
    settledIndexRef.current = settled
  }, [getNearestIndex])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const onScroll = () => {
      if (pendingIndexRef.current === null && rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null
          const nearest = getNearestIndex()
          setActiveIndex((prev) => (prev !== nearest ? nearest : prev))
        })
      }

      if (!('onscrollend' in window)) {
        if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current)
        scrollDebounceRef.current = setTimeout(() => {
          handleSettle()
        }, 160)
      }
    }

    const onScrollEnd = () => {
      handleSettle()
    }

    track.addEventListener('scroll', onScroll, { passive: true })
    if ('onscrollend' in window) {
      track.addEventListener('scrollend', onScrollEnd)
    }

    return () => {
      track.removeEventListener('scroll', onScroll)
      if ('onscrollend' in window) {
        track.removeEventListener('scrollend', onScrollEnd)
      }
      if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current)
      if (scrollDebounceRef.current) clearTimeout(scrollDebounceRef.current)
    }
  }, [getNearestIndex, handleSettle])

  useEffect(() => {
    if (prefersReducedMotion || isPaused || isHovered || isFocusWithin) {
      return
    }

    const advance = () => {
      const track = trackRef.current
      if (!track) return
      const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 16
      const nextIndex = atEnd ? 0 : (pendingIndexRef.current ?? getNearestIndex()) + 1
      scrollToSlideIndex(nextIndex, false)
    }

    const initialTimer = window.setTimeout(advance, 1200)
    const intervalId = window.setInterval(advance, 2400)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(intervalId)
    }
  }, [prefersReducedMotion, isPaused, isHovered, isFocusWithin, getNearestIndex, scrollToSlideIndex])

  const activePage = Math.min(TOTAL_PAGES - 1, Math.floor(activeIndex / PAGE_SIZE))

  return (
    <section
      id="clients"
      aria-roledescription="carousel"
      aria-labelledby={headingId}
      className="relative border-y border-[#1e1a29] bg-[#08070c] px-4 py-14 sm:px-6 sm:py-16"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocusWithin(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocusWithin(false)
        }
      }}
    >
      <div className="mx-auto max-w-7xl">
        {/* Section Header + Carousel Controls */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7727ff]/35 bg-[#7727ff]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[#c8b4ff]">
              <Sparkles size={12} aria-hidden="true" /> Trusted Client Partners ({FEATURED_CLIENTS.length}+)
            </span>
            <h2
              id={headingId}
              className="mt-3 text-balance text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
            >
              Brands That Trust <span className="text-[#a77aff]">DS Softwares.</span>
            </h2>
            <p className="mt-1.5 max-w-2xl text-xs sm:text-sm text-[#aaa6b5]">
              Automotive, healthcare, EV mobility, beauty, hospitality, and SaaS businesses scaling with our digital products &amp; growth engines.
            </p>
          </div>

          {/* Controls kept before track in DOM order */}
          <div className="flex items-center gap-2 self-start sm:self-end">
            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-label={isPaused ? 'Play client slider' : 'Pause client slider'}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#3a3449] bg-[#14121c] px-3.5 py-2 text-xs font-semibold text-[#e2ddf0] transition-colors hover:border-[#8b4cff] hover:text-white"
            >
              {isPaused ? (
                <>
                  <Play size={13} aria-hidden="true" /> Play
                </>
              ) : (
                <>
                  <Pause size={13} aria-hidden="true" /> Pause
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleStep(-2)}
              aria-label="Previous client slide"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-[#3a3449] bg-[#14121c] text-[#e2ddf0] transition-colors hover:border-[#8b4cff] hover:bg-[#1e192c] hover:text-white"
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleStep(2)}
              aria-label="Next client slide"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-[#3a3449] bg-[#14121c] text-[#e2ddf0] transition-colors hover:border-[#8b4cff] hover:bg-[#1e192c] hover:text-white"
            >
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Slider Track */}
        <div className="relative mt-8">
          <div
            ref={trackRef}
            tabIndex={0}
            role="group"
            aria-label="Client brand logos"
            onPointerDown={() => {
              userInteractedRef.current = true
            }}
            className="client-slider-track flex gap-4 overflow-x-auto pb-3 pt-1 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b58cff]"
          >
            {FEATURED_CLIENTS.map((client, idx) => (
              <div
                key={client.name}
                ref={(el) => {
                  slideRefs.current[idx] = el
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${FEATURED_CLIENTS.length}: ${client.name}`}
                className="group w-[195px] shrink-0 snap-start sm:w-[220px] md:w-[235px]"
              >
                <article className="flex h-full flex-col justify-between rounded-2xl border border-[#2d283b] bg-[#111017]/95 p-3.5 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7727ff]/75 hover:shadow-[0_10px_30px_#6417ed26]">
                  <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-xl border border-[#242031] bg-[#0b0a10] p-1.5 sm:h-32">
                    <img
                      src={client.logoUrl}
                      alt={`${client.name} logo`}
                      loading="lazy"
                      decoding="async"
                      className="max-h-full max-w-full object-contain scale-[1.06] transition-transform duration-300 group-hover:scale-[1.11]"
                    />
                  </div>
                  <p className="mt-3 truncate text-center text-xs font-bold tracking-wide text-[#ebe7f7]">
                    {client.name}
                  </p>
                </article>
              </div>
            ))}
          </div>
        </div>

        {/* Visually Hidden Live Slide Announcement */}
        <p className="visually-hidden" role="status" aria-live="polite">
          {liveStatus}
        </p>

        {/* Pagination Marker Controls */}
        <nav aria-label="Choose a client group" className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {Array.from({ length: TOTAL_PAGES }).map((_, pageIdx) => {
            const targetIdx = pageIdx * PAGE_SIZE
            const isCurrent = activePage === pageIdx
            const rangeEnd = Math.min(FEATURED_CLIENTS.length, targetIdx + PAGE_SIZE)
            return (
              <button
                key={pageIdx}
                type="button"
                aria-current={isCurrent ? 'true' : undefined}
                aria-label={`Show clients ${targetIdx + 1} to ${rangeEnd}`}
                onClick={() => scrollToSlideIndex(targetIdx, true)}
                className="flex min-h-6 min-w-6 items-center justify-center px-1 py-1 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className={`block rounded-full transition-all ${
                    isCurrent
                      ? 'h-2.5 w-8 border border-[#d6c2ff] bg-[#8b4cff]'
                      : 'h-2 w-2.5 bg-[#3b3648] hover:bg-[#6a5e85]'
                  }`}
                />
              </button>
            )
          })}
        </nav>
      </div>
    </section>
  )
}
