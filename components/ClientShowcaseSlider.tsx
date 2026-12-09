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

function ClientSlideCard({
  client,
  index,
  isDuplicate = false,
}: {
  client: ShowcaseClient
  index: number
  isDuplicate?: boolean
}) {
  return (
    <div
      role={isDuplicate ? undefined : 'group'}
      aria-roledescription={isDuplicate ? undefined : 'slide'}
      aria-label={isDuplicate ? undefined : `${index + 1} of ${FEATURED_CLIENTS.length}: ${client.name}`}
      className="group w-[168px] shrink-0 select-none sm:w-[220px] md:w-[235px]"
    >
      <article className="flex h-full flex-col justify-between rounded-2xl border border-[#2d283b] bg-[#111017]/95 p-3 sm:p-3.5 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:border-[#7727ff]/75 hover:shadow-[0_10px_30px_#6417ed26]">
        <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-[#242031] bg-[#0b0a10] p-1.5 sm:h-32">
          <img
            src={client.logoUrl}
            alt={isDuplicate ? '' : `${client.name} logo`}
            loading="eager"
            decoding="async"
            draggable={false}
            className="max-h-full max-w-full object-contain scale-[1.06] pointer-events-none transition-transform duration-300 group-hover:scale-[1.11]"
          />
        </div>
        <p className="mt-2.5 sm:mt-3 truncate text-center text-[11px] sm:text-xs font-bold tracking-wide text-[#ebe7f7]">
          {client.name}
        </p>
      </article>
    </div>
  )
}

export function ClientShowcaseSlider() {
  const headingId = useId()
  const stripRef = useRef<HTMLDivElement | null>(null)
  const firstSetRef = useRef<HTMLDivElement | null>(null)

  const offsetRef = useRef(0)
  const pendingDeltaRef = useRef(0)
  const halfWidthRef = useRef(0)
  const draggingRef = useRef(false)
  const pointerDownRef = useRef(false)
  const dragStartXRef = useRef(0)
  const dragStartYRef = useRef(0)
  const dragStartOffsetRef = useRef(0)

  const [activeIndex, setActiveIndex] = useState(0)
  const [liveStatus, setLiveStatus] = useState('')
  const [isPaused, setIsPaused] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  const isPausedRef = useRef(isPaused)
  const isHoveredRef = useRef(isHovered)
  const prefersReducedRef = useRef(prefersReducedMotion)

  useEffect(() => {
    isPausedRef.current = isPaused
  }, [isPaused])

  useEffect(() => {
    isHoveredRef.current = isHovered
  }, [isHovered])

  useEffect(() => {
    prefersReducedRef.current = prefersReducedMotion
  }, [prefersReducedMotion])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const measureHalfWidth = useCallback(() => {
    const firstWidth = firstSetRef.current?.getBoundingClientRect().width || 0
    if (firstWidth > 0) {
      halfWidthRef.current = firstWidth
    }
    return firstWidth
  }, [])

  const applyTransform = useCallback((nextOffset: number) => {
    const strip = stripRef.current
    const half = halfWidthRef.current || measureHalfWidth()
    if (!strip || half <= 0) return

    let wrapped = nextOffset % half
    if (wrapped < 0) wrapped += half
    offsetRef.current = wrapped

    strip.style.transform = `translate3d(${-wrapped}px, 0, 0)`

    const approxIdx = Math.floor((wrapped / half) * FEATURED_CLIENTS.length) % FEATURED_CLIENTS.length
    setActiveIndex((prev) => (prev !== approxIdx ? approxIdx : prev))
  }, [measureHalfWidth])

  useEffect(() => {
    measureHalfWidth()
    const onResize = () => {
      measureHalfWidth()
      applyTransform(offsetRef.current)
    }
    window.addEventListener('resize', onResize, { passive: true })

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(500, Math.max(0, now - lastTime))
      lastTime = now

      const half = halfWidthRef.current || measureHalfWidth()
      if (half > 0) {
        let next = offsetRef.current

        // Smooth easing for button/dot jumps
        if (Math.abs(pendingDeltaRef.current) > 0.25) {
          const step = pendingDeltaRef.current * Math.min(1, dt * 0.012)
          pendingDeltaRef.current -= step
          next += step
        } else {
          pendingDeltaRef.current = 0
        }

        // Continuous automatic glide (keeps calm clear speed even if OS reduced-motion is set)
        if (!isPausedRef.current && !isHoveredRef.current && !draggingRef.current) {
          const speedPxPerSec = prefersReducedRef.current ? 56 : 85
          next += (speedPxPerSec * dt) / 1000
        }

        applyTransform(next)
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.removeEventListener('resize', onResize)
      window.cancelAnimationFrame(rafId)
    }
  }, [applyTransform, measureHalfWidth])

  const nudgeSlides = (deltaCount: number) => {
    const half = halfWidthRef.current || measureHalfWidth()
    if (half <= 0) return
    const cardStep = half / FEATURED_CLIENTS.length
    pendingDeltaRef.current += deltaCount * cardStep

    const targetIdx =
      (((activeIndex + deltaCount) % FEATURED_CLIENTS.length) + FEATURED_CLIENTS.length) %
      FEATURED_CLIENTS.length
    const targetClient = FEATURED_CLIENTS[targetIdx]
    if (targetClient) {
      setLiveStatus(`Showing client ${targetIdx + 1} of ${FEATURED_CLIENTS.length}: ${targetClient.name}`)
    }
  }

  const jumpToClientIndex = (targetIdx: number) => {
    const half = halfWidthRef.current || measureHalfWidth()
    if (half <= 0) return
    const desiredOffset = (targetIdx / FEATURED_CLIENTS.length) * half
    let delta = desiredOffset - offsetRef.current
    if (delta > half / 2) delta -= half
    if (delta < -half / 2) delta += half
    pendingDeltaRef.current = delta

    const client = FEATURED_CLIENTS[targetIdx]
    if (client) {
      setLiveStatus(`Jumped to client ${targetIdx + 1} of ${FEATURED_CLIENTS.length}: ${client.name}`)
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    pointerDownRef.current = true
    draggingRef.current = e.pointerType === 'mouse'
    pendingDeltaRef.current = 0
    dragStartXRef.current = e.clientX
    dragStartYRef.current = e.clientY
    dragStartOffsetRef.current = offsetRef.current
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return
    const dx = dragStartXRef.current - e.clientX
    const dy = dragStartYRef.current - e.clientY
    if (!draggingRef.current) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        pointerDownRef.current = false
        return
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        draggingRef.current = true
      } else {
        return
      }
    }
    applyTransform(dragStartOffsetRef.current + dx)
  }

  const handlePointerUp = () => {
    pointerDownRef.current = false
    draggingRef.current = false
  }

  const activePage = Math.min(TOTAL_PAGES - 1, Math.floor(activeIndex / PAGE_SIZE))

  return (
    <section
      id="clients"
      aria-roledescription="carousel"
      aria-labelledby={headingId}
      className="relative border-y border-[#1e1a29] bg-[#08070c] px-4 py-14 sm:px-6 sm:py-16"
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
              onClick={() => nudgeSlides(-2)}
              aria-label="Previous client slide"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-[#3a3449] bg-[#14121c] text-[#e2ddf0] transition-colors hover:border-[#8b4cff] hover:bg-[#1e192c] hover:text-white"
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => nudgeSlides(2)}
              aria-label="Next client slide"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-[#3a3449] bg-[#14121c] text-[#e2ddf0] transition-colors hover:border-[#8b4cff] hover:bg-[#1e192c] hover:text-white"
            >
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Smooth Auto-Gliding Marquee Slider Viewport */}
        <div
          className="relative mt-8 overflow-hidden rounded-2xl touch-pan-y cursor-grab active:cursor-grabbing"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => {
            setIsHovered(false)
            pointerDownRef.current = false
            draggingRef.current = false
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Soft Edge Gradient Vignettes */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[#08070c] to-transparent sm:w-14"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[#08070c] to-transparent sm:w-14"
          />

          <div
            ref={stripRef}
            role="group"
            aria-label="Client brand logos"
            className="flex w-max will-change-transform py-1"
          >
            {/* Primary Accessible Set of 18 Clients */}
            <div ref={firstSetRef} className="flex gap-3 pr-3 sm:gap-4 sm:pr-4">
              {FEATURED_CLIENTS.map((client, idx) => (
                <ClientSlideCard key={client.name} client={client} index={idx} />
              ))}
            </div>

            {/* Seamless Visual Loop Copy (hidden from screen readers) */}
            <div aria-hidden="true" className="flex gap-3 pr-3 sm:gap-4 sm:pr-4">
              {FEATURED_CLIENTS.map((client, idx) => (
                <ClientSlideCard key={`${client.name}-loop`} client={client} index={idx} isDuplicate />
              ))}
            </div>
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
                onClick={() => jumpToClientIndex(targetIdx)}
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
