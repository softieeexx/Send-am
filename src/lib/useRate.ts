'use client'

import { useState, useEffect } from 'react'
import { NGN_RATE } from './utils'

export function useRate() {
  // null = not yet fetched; avoids SSR baking 1670 into the HTML
  const [rate, setRate] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    const fetch_ = async () => {
      try {
        const res = await fetch('/api/rate')
        const data = await res.json()
        if (!cancelled && typeof data?.rate === 'number') setRate(data.rate)
      } catch {}
    }

    fetch_()
    const t = setInterval(fetch_, 60_000)
    return () => { cancelled = true; clearInterval(t) }
  }, [])

  // callers that need a number for math fall back to NGN_RATE while loading
  return { rate: rate ?? NGN_RATE, liveRate: rate, loading: rate === null }
}
