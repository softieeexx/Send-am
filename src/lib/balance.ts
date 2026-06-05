export async function fetchArcUsdcBalance(address: string): Promise<number> {
  if (!address) return 0
  try {
    const res = await fetch(`/api/balance?address=${encodeURIComponent(address)}`)
    if (!res.ok) return 0
    const data = await res.json()
    return typeof data.balance === 'number' ? data.balance : 0
  } catch {
    return 0
  }
}
