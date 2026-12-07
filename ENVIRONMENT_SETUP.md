# PennyWise Student — Environment & Integrations Setup Guide

This guide explains how to configure **Resend** (transactional emails), **OCR.space** (receipt OCR scanning), **Supabase** (PostgreSQL + RLS + Auth), and optional **AI LLM providers** cleanly across local development and Vercel / Netlify production deployments.

> **Security Rule:** Never commit `.env.local` or real API keys to GitHub. Only placeholder values belong in `.env.example`.

---

## 1. Environment Variables Reference

| Variable | Scope | Purpose |
|---|---|---|
| `RESEND_API_KEY` | Server-only | Resend SDK key for welcome emails, budget alerts, reports, and reminders |
| `RESEND_FROM_EMAIL` | Server-only | Verified sender address (e.g. `PennyWise <noreply@yourdomain.com>`, defaults to `onboarding@resend.dev` for sandbox testing) |
| `OCR_SPACE_API_KEY` | Server-only | OCR.space API key for receipt & PDF bill extraction (`/api/ai/scan-receipt`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Client + Server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + Server | Supabase public anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Admin service key for scheduled background jobs (`automation-cron`) |
| `GEMINI_API_KEY` / `CLAUDE_API_KEY` / `OPENAI_API_KEY` | Server-only (Optional) | Optional LLM classification & coaching; deterministic engine remains active without keys |
| `CRON_SECRET` | Server-only | Bearer token guarding `/api/automation/run` and `/api/recurring/process` |
| `NEXT_PUBLIC_APP_URL` | Client + Server | Public base URL (e.g. `https://pennywise-student.vercel.app`) |

---

## 2. Resend Email Setup

1. Create or open your account at [https://resend.com](https://resend.com).
2. Generate an API key under **API Keys** and store it in `.env.local` as `RESEND_API_KEY`.
3. **Production Domain Verification (Important):**
   - While using Resend's default `onboarding@resend.dev`, emails can only be delivered to your own Resend account email.
   - To send welcome emails, weekly/monthly reports, and budget alerts to student email addresses, add and verify your sending domain (`SPF` & `DKIM` DNS records) in **Resend Dashboard → Domains**, then set:
     ```env
     RESEND_FROM_EMAIL=PennyWise Student <notifications@yourdomain.com>
     ```

---

## 3. OCR.space API Setup

1. Obtain or verify your API key at [https://ocr.space/ocrapi](https://ocr.space/ocrapi).
2. Set `OCR_SPACE_API_KEY` in `.env.local`.
3. Free-tier OCR.space plans enforce a **1 MB image/PDF upload limit** (paid plans allow up to 5 MB) and **25,000 requests/month** with rate/quota enforcement.
4. Uploaded receipts are processed strictly in volatile server memory and discarded immediately after OCR extraction (never stored in temporary disk files).

---

## 4. Supabase Database Migrations

Execute the three SQL migration files in order inside **Supabase SQL Editor**:
1. `supabase/migrations/20261119_initial_schema.sql`
2. `supabase/seed.sql`
3. `supabase/migrations/20261207_ai_automation_upgrade.sql`
4. `supabase/migrations/20261207_resend_ocr_integrations.sql`

---

## 5. Production Deployment (Vercel / Netlify)

### Vercel Deployment Steps
1. Open **Vercel Dashboard → Project Settings → Environment Variables**.
2. Add all server-only secrets (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `OCR_SPACE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, and optional LLM keys) for **Production** and **Preview**.
3. Ensure NO secret key starts with `NEXT_PUBLIC_`.
4. Trigger a fresh **Redeploy** so runtime environment variables take effect.

### Netlify Deployment Steps
1. Open **Netlify Project Configuration → Environment variables** and scope secrets to **Functions** and **Builds**.
2. Deploy from CLI or Git continuous deployment to publish Next.js API routes and scheduled cron functions (`netlify/functions/automation-cron.mts`).

---

## 6. Independent Verification After Configuration

1. Open **Settings → Connected Services** inside PennyWise Student to verify live configuration status for both **Resend** and **OCR.space**.
2. Click **Send Test Welcome Email** in Connected Services (or check `GET /api/integrations/status` & `POST /api/email/send`) to confirm Resend API delivery & domain status.
3. Upload a clear receipt image on **Receipt Scanner** (`/scanner`) to confirm OCR.space extracts merchant, total, date, and line items before manual confirmation.
