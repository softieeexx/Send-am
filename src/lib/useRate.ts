'use client'

import { useState, useEffect } from 'react'
import { NGN_RATE } from './utils'

export function useRate() {
  const [rate, setRate] = useState(NGN_RATE)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const fetch_ = async () => {
      try {
        const res = await fetch('/api/rate')
        const data = await res.json()
        if (!cancelled && typeof data?.rate === 'number') setRate(data.rate)
      } catch {}
      if (!cancelled) setLoading(false)
    }

    fetch_()
    const t = setInterval(fetch_, 60_000)
    return () => { cancelled = true; clearInterval(t) }
  }, [])

  return { rate, loading }
}
