export const NGN_RATE = 1670 // fallback rate used before live fetch resolves
export const PLATFORM_FEE = 0.015 // 1.5%

export function formatUSDC(amount: number): string {
  // Truncate (floor) to 2 decimal places — never round up or overstate the balance
  const truncated = Math.floor(amount * 100) / 100
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(truncated)
}

export function formatNGN(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export function usdcToNgn(usdc: number, rate = NGN_RATE): number {
  return usdc * rate
}

export function calcFee(usdc: number, rate = NGN_RATE): number {
  return usdc * rate * PLATFORM_FEE
}

export function calcNetNgn(usdc: number, rate = NGN_RATE): number {
  return usdcToNgn(usdc, rate) - calcFee(usdc, rate)
}

export function truncateAddress(address: string, chars = 6): string {
  if (address.length <= chars * 2 + 3) return address
  return `${address.slice(0, chars)}...${address.slice(-chars)}`
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-NG', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

// Mock transaction data
export const MOCK_TRANSACTIONS = [
  {
    id: 'tx_001',
    usdcAmount: 500,
    ngnAmount: 822975,
    status: 'completed' as const,
    bank: 'GTBank',
    accountTail: '4521',
    createdAt: '2026-06-04T14:22:00Z',
    txHash: '0xabc123def456',
    payoutRef: 'FLW-TRF-001234',
  },
  {
    id: 'tx_002',
    usdcAmount: 200,
    ngnAmount: 329190,
    status: 'processing' as const,
    bank: 'Access Bank',
    accountTail: '9911',
    createdAt: '2026-06-05T08:05:00Z',
    txHash: '0xdef789ghi012',
    payoutRef: 'FLW-TRF-001289',
  },
  {
    id: 'tx_003',
    usdcAmount: 1000,
    ngnAmount: 1645950,
    status: 'completed' as const,
    bank: 'Zenith Bank',
    accountTail: '0032',
    createdAt: '2026-06-01T10:11:00Z',
    txHash: '0xjkl345mno678',
    payoutRef: 'FLW-TRF-001100',
  },
  {
    id: 'tx_004',
    usdcAmount: 75,
    ngnAmount: 0,
    status: 'failed' as const,
    bank: 'GTBank',
    accountTail: '4521',
    createdAt: '2026-05-28T19:44:00Z',
    txHash: '0xpqr901stu234',
    payoutRef: '',
  },
  {
    id: 'tx_005',
    usdcAmount: 350,
    ngnAmount: 576082.5,
    status: 'completed' as const,
    bank: 'Access Bank',
    accountTail: '9911',
    createdAt: '2026-05-20T12:30:00Z',
    txHash: '0xvwx567yza890',
    payoutRef: 'FLW-TRF-000921',
  },
]

export const MOCK_WALLET_ADDRESS = '0x4a3b...c7f2d1e9'
export const MOCK_BALANCE_USDC = 1250.0

export const NIGERIAN_BANKS = [
  { code: '058', name: 'GTBank' },
  { code: '044', name: 'Access Bank' },
  { code: '057', name: 'Zenith Bank' },
  { code: '011', name: 'First Bank' },
  { code: '033', name: 'UBA' },
  { code: '050', name: 'Ecobank' },
  { code: '215', name: 'Stanbic IBTC' },
  { code: '035', name: 'Wema Bank' },
  { code: '030', name: 'Heritage Bank' },
  { code: '101', name: 'ProvidusBank' },
  { code: '090175', name: 'Kuda Bank' },
  { code: '090267', name: 'Opay' },
  { code: '090405', name: 'Moniepoint' },
]

export const MOCK_BANK_ACCOUNTS = [
  { id: 'ba_1', bankName: 'GTBank', bankCode: '058', accountNumber: '0061234521', accountName: 'ADEWALE JAMES SMITH', isPrimary: true },
  { id: 'ba_2', bankName: 'Access Bank', bankCode: '044', accountNumber: '0789239911', accountName: 'ADEWALE JAMES SMITH', isPrimary: false },
]
