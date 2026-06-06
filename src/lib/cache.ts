const PREFIX = 'sendAM_v1:'

export function cacheGet<T>(key: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(PREFIX + key)
    if (!raw) return null
    const { value, expiresAt } = JSON.parse(raw) as { value: T; expiresAt: number }
    if (Date.now() > expiresAt) {
      localStorage.removeItem(PREFIX + key)
      return null
    }
    return value
  } catch {
    return null
  }
}

export function cacheSet<T>(key: string, value: T, ttlMs = 5 * 60_000): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ value, expiresAt: Date.now() + ttlMs }))
  } catch {
    // quota exceeded or private browsing — ignore
  }
}

export function cacheDel(key: string): void {
  if (typeof window === 'undefined') return
  try { localStorage.removeItem(PREFIX + key) } catch {}
}

export function cacheClearByPrefix(prefix: string): void {
  if (typeof window === 'undefined') return
  try {
    const full = PREFIX + prefix
    const toDelete: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(full)) toDelete.push(k)
    }
    toDelete.forEach(k => localStorage.removeItem(k))
  } catch {}
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}
