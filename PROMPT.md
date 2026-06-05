# SendAM — Crypto-to-Fiat Offramp dApp on Arc

## Overview

**SendAM** is a crypto-to-fiat offramp dApp built on Arc. It lets users sell USDC directly from an in-app wallet into their local bank account — with no third-party exchange, no manual wallet exports, and no unclear conversion rates. The first supported country is Nigeria (NGN). The product is designed to feel like a fintech app, not a DeFi tool.

The core loop is simple:
1. User signs up, selects country (Nigeria), adds their bank account details.
2. The dApp auto-generates a non-custodial internal wallet tied to their account on Arc.
3. User funds their internal wallet.
4. User initiates a "Sell" — specifying the USDC amount.
5. The dApp pulls USDC from the user's internal wallet to the project treasury.
6. The project's corresponding country bank account (Nigerian bank account) sends the equivalent NGN to the user's registered bank account.
7. Transaction is confirmed and logged in the user's dashboard.

---

## User Flows

### 1. Sign Up
- User lands on the homepage and clicks "Get Started".
- Sign-up options:
  - Email + password (with email verification)
  - Connect wallet (Arc-compatible wallet; e.g., Petra, Martian, or any ARC wallet standard)
- After auth, user is taken to a profile setup flow (cannot skip).

### 2. Profile Setup (Required)
- **Country selection** — dropdown, starts with only Nigeria. Other countries are shown as "Coming Soon."
- **Bank account details** — bank name (dropdown of Nigerian banks), account number, account name (auto-fetched via name enquiry API).
- **Identity** — full legal name, phone number.
- Once submitted, an **internal Arc wallet** is automatically generated and assigned to the user. This wallet address is displayed in their dashboard. This step happens silently on the backend — the user sees a wallet address appear in their profile, not a ceremony.

### 3. Funding the Internal Wallet
- User navigates to their wallet page.
- They see their internal wallet address (Arc address).
- They can send USDC (Arc-native or bridged) from any external wallet to this address.
- Balance updates in real time (polling or websocket).
- No on-ramp (fiat → crypto) is offered in v1.

### 4. Sell (Offramp)
- User clicks "Sell" from the dashboard or wallet page.
- They enter the USDC amount (minimum: ₦5,000 equivalent; maximum: ₦5,000,000 per transaction in v1).
- The dApp shows:
  - USDC amount being sold
  - Estimated NGN to receive (based on live rate from a rate oracle or hardcoded spread in v1)
  - Destination bank account (editable — user can add/change accounts)
  - Platform fee (e.g., 1.5%)
  - Estimated arrival time (e.g., "Within 10 minutes")
- User confirms.
- **What happens after confirmation (backend flow):**
  1. dApp signs a transaction to transfer USDC from the user's internal wallet to the project treasury wallet on Arc.
  2. Once the on-chain transfer is confirmed, the backend marks the order as `usdc_received`.
  3. The backend triggers a payout from the project's Nigerian bank account to the user's registered Nigerian bank account via a payment processor (Flutterwave or Paystack).
  4. When the bank transfer is confirmed (webhook from processor), the order is marked `completed`.
  5. User receives an in-app notification and email confirmation.
- The user can see the transaction in their history with a live status badge: `Pending → Processing → Completed` (or `Failed` with a reason).

### 5. Transaction History
- List of all sell orders with: date, USDC sold, NGN received, status, destination bank.
- Each order is expandable to show the on-chain tx hash and the bank payout reference.

---

## Architecture

### Frontend
- **Framework**: Next.js 15 (App Router), TypeScript, Tailwind CSS v4
- **Wallet connection**: Arc wallet SDK (support email-auth session + connected wallet)
- **State**: React Query for async state; Zustand for client-only UI state
- **Forms**: React Hook Form + Zod

### Backend
- **Runtime**: Node.js (Next.js API routes or a separate Express/Fastify service)
- **Database**: PostgreSQL via Prisma — stores users, internal wallet mappings, orders, bank accounts
- **Auth**: NextAuth.js (email/password + wallet sign-in via SIWA — Sign In With Arc)
- **Job queue**: BullMQ + Redis — handles async payout triggers, order status polling, retry logic
- **Secrets**: Env vars for treasury private key, payment processor keys, Arc RPC credentials

### Arc / On-Chain
- **Internal wallet generation**: On signup, the backend generates a fresh Arc keypair (private key stored encrypted in the database, or managed via a KMS). The public address is shown to the user.
- **USDC contract**: Use Arc's native USDC or the canonical bridged USDC on Arc.
- **Treasury wallet**: A single project-controlled Arc wallet that receives USDC from all user wallets on sell.
- **Signing**: Backend signs and broadcasts the USDC transfer transaction from the user's internal wallet to treasury when a sell order is initiated.
- **Confirmation**: Monitor tx hash via Arc RPC until confirmed; then trigger fiat payout.

### Fiat Payout Layer (Nigeria v1)
- **Payment processor**: Flutterwave (or Paystack — Flutterwave preferred for transfer reliability and webhook support in Nigeria)
- **Flow**: 
  1. Project holds a funded Nigerian bank account (or Flutterwave balance).
  2. When an order is `usdc_received`, call Flutterwave's Transfer API with the user's bank details and NGN amount.
  3. Register a webhook to receive transfer status updates.
  4. Update order status on webhook receipt.
- **Rate**: In v1, use a fixed internal rate (e.g., fetched once per minute from a rate source like Binance P2P median or a rate feed) with a 1.5% spread baked in. This rate is shown to the user at the time of transaction and is locked for 3 minutes.

### Rate Oracle (v1 Simplified)
- Cron job (every 60 seconds) fetches the USDC/NGN rate from a public source (Binance P2P API, Bybit P2P, or a rate aggregator).
- Rate is cached in Redis with a TTL.
- When a user previews a sell, the locked-in rate is stored against the order. If they don't confirm within 3 minutes, the quote expires.

---

## Data Models (Simplified)

```
User
  id, email, fullName, phone, country, createdAt
  walletAddress (Arc internal wallet public key)
  encryptedPrivateKey (AES-256, key from KMS/env)

BankAccount
  id, userId, bankName, bankCode, accountNumber, accountName, isPrimary

Order
  id, userId, usdcAmount, ngnAmount, rateSnapshot, fee
  status: PENDING | USDC_RECEIVED | PAYOUT_INITIATED | COMPLETED | FAILED
  onChainTxHash, payoutReference, failureReason
  destinationBankAccountId
  createdAt, updatedAt

RateSnapshot
  id, usdcToNgn, source, capturedAt
```

---

## Security Considerations

- Internal wallet private keys must never be exposed to the frontend. All signing happens server-side.
- Keys stored encrypted (AES-256-GCM) in the database; encryption key from environment (rotate via KMS in production).
- Rate is locked at order creation — prevents front-running or rate drift during processing.
- Minimum/maximum sell limits enforced both client- and server-side.
- Payout is only triggered after on-chain USDC receipt is confirmed (not just submitted).
- All bank account details are stored server-side only — never returned in full to the frontend after initial save (mask account number in UI).
- CSRF protection on all mutations.
- Idempotency keys on Flutterwave transfer calls — prevents double payouts on retry.

---

## Compliance Notes (Nigeria)

- Nigeria's CBN requires that crypto-to-fiat services operate under appropriate licensing or partner with a licensed entity.
- For v1 (private/beta), this can operate as an invite-only service with manual KYC review.
- Before public launch, explore partnership with a licensed Virtual Asset Service Provider (VASP) in Nigeria or register under the SEC Nigeria digital assets framework.
- User's bank account name must match their registered full name on the platform — enforce this via name enquiry at account setup time.

---

## v1 Scope (MVP)

**In:**
- Email + wallet signup
- Auto-generated Arc internal wallet
- USDC sell → NGN bank transfer (Nigeria only)
- Live rate preview with 3-minute lock
- Transaction history
- Email notifications (order created, completed, failed)
- Basic admin view: see all orders, manual retry for failed payouts

**Out (post-v1):**
- On-ramp (fiat → crypto)
- Multiple countries
- Multiple tokens (ETH, BTC, etc.)
- Recurring/scheduled sells
- Mobile app
- Public API

---

## Stack Summary

| Layer | Choice |
|---|---|
| Blockchain | Arc |
| Token | USDC (Arc native / bridged) |
| Frontend | Next.js 15 + Tailwind v4 + TypeScript |
| Auth | NextAuth.js (email + SIWA) |
| Database | PostgreSQL + Prisma |
| Queue | BullMQ + Redis |
| Fiat payout | Flutterwave Transfers API |
| Rate feed | Binance P2P / Bybit P2P (cron) |
| Wallet signing | Server-side Arc SDK |
| Key storage | AES-256 encrypted in DB (KMS in prod) |
| Deployment | Vercel (frontend) + Railway or Render (backend/worker) |

---

## Name

**SendAM** — "Send" (transfer money) + "AM" (shorthand for the Arc/African market angle). Reads naturally as "send them."
