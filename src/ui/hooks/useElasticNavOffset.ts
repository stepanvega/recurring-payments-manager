import { useEffect, useState } from 'react'

const DESKTOP_QUERY = '(min-width: 1024px)'
const MAX_OFFSET = 32
const SCROLL_FACTOR = 0.06
const LERP = 0.12

export function useElasticNavOffset(enabled = true): number {
  const [offset, setOffset] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setOffset(0)
      return
    }

    const media = window.matchMedia(DESKTOP_QUERY)
    let current = 0
    let target = 0
    let rafId = 0
    let active = media.matches

    const tick = () => {
      current += (target - current) * LERP
      if (Math.abs(target - current) < 0.05) current = target
      setOffset(current)
      if (Math.abs(target - current) >= 0.05) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = 0
      }
    }

    const scheduleTick = () => {
      if (rafId === 0) rafId = window.requestAnimationFrame(tick)
    }

    const onScroll = () => {
      if (!active) return
      target = Math.min(window.scrollY * SCROLL_FACTOR, MAX_OFFSET)
      scheduleTick()
    }

    const onMediaChange = (event: MediaQueryListEvent) => {
      active = event.matches
      if (!active) {
        target = 0
        current = 0
        setOffset(0)
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        return
      }
      onScroll()
    }

    if (active) onScroll()

    window.addEventListener('scroll', onScroll, { passive: true })
    media.addEventListener('change', onMediaChange)

    return () => {
      window.removeEventListener('scroll', onScroll)
      media.removeEventListener('change', onMediaChange)
      if (rafId !== 0) window.cancelAnimationFrame(rafId)
    }
  }, [enabled])

  return offset
}
