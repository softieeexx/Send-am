# SendAM

SendAM is a crypto-to-fiat platform built on the Arc blockchain. It lets Nigerian users sell USDC and receive Nigerian naira directly to their bank accounts within minutes, without any of the usual friction.

## What it does

When you sign up, SendAM creates an embedded Arc wallet for you. You fund that wallet with USDC from any Arc-compatible source, and from there you can sell it at the current market rate. SendAM handles the on-chain transfer and initiates the bank payout automatically. You can also send USDC directly to another user by their wallet address or email.

The whole flow is designed to feel fast and trustworthy. No seed phrases on screen by default, no confusing blockchain jargon, just an amount, a bank account, and a few seconds.

## Stack

The frontend and backend run entirely in Next.js 15 using the App Router. Authentication and embedded wallets are handled by Privy. The database is a Neon Postgres instance with migrations that run automatically on first boot. Email notifications go out through Resend. The app is deployed on Vercel.

On the blockchain side, SendAM runs on Arc testnet. Arc is an EVM-compatible chain that uses USDC as its native currency.

## Getting started locally

Clone the repository and install dependencies.

```
npm install
```

Copy the example environment file and fill in your values.

```
cp .env.local.example .env.local
```

The variables you need are:

`NEXT_PUBLIC_PRIVY_APP_ID` and `PRIVY_APP_SECRET` come from your app on the Privy dashboard.

`DATABASE_URL` is a Neon Postgres connection string. The app will create all necessary tables on first run, so you do not need to run any migrations manually.

`RESEND_API_KEY` is for email notifications. Without it the app still works, emails are just skipped silently.

`NEXT_PUBLIC_ARC_TREASURY_ADDRESS` is the Arc wallet that receives USDC from sell transactions before the NGN payout is made.

`ARC_DEPLOYER_PRIVATE_KEY` is the private key of the wallet that signs on-chain operations. Keep this secret and never commit it.

Start the dev server with:

```
npm run dev
```

The app runs on `http://localhost:3000`.

## Project structure

The `src/app/(app)` directory contains all the authenticated routes: dashboard, sell flow, transaction history, settings, and the admin panel. The `src/app/(auth)` directory contains the sign-in and sign-up pages. API routes live under `src/app/api`. Shared utilities and the database client are in `src/lib`.

## Notes

This is a testnet build. The Arc testnet uses USDC with 18 decimal places internally, not 6 like mainnet USDC. The conversion math in the deposit sync accounts for this. Before moving to mainnet, the treasury address, RPC URL, and decimal handling will need to be updated.

Email notifications respect per-user preferences. New users get all the important notifications enabled by default and can turn them off in settings whenever they want.
