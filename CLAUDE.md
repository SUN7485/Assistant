# CLAUDE.md — Teacher Assistant (مساعد المدرس)

## Start here (brief Shams approved, 12 Dec 2026; same text in his claude.ai memory)

**Who and why.** A tutoring-centre app in Egyptian Arabic ("مساعد المدرس"): a manager, teachers and students sign in by phone number. It covers groups, attendance (including QR codes), homework photos, grading, fees and notices (repo README). Who the centre belongs to is not written down (inferred: a client or someone he knows).

**Where things are.**
- Code: GitHub SUN7485/Assistant. **The repo is public**, so never put keys or client data in it.
- Stack: Next.js + Supabase, hosted on Vercel (repo and sessions 22 Nov to 1 Dec).
- A manager's guide was made as a page in one of those sessions.

**Sources of truth.** The repo README describes how the centre is modelled (a student can be in several groups, nothing recorded is deleted by tidying up). Read it before changing data rules.

**How it ships.** Push to `main`, Vercel builds production (1 Dec session).

**Right now (1 Dec 2026).** Last change: fixes to QR attendance and downloads after an independent review, pushed to main and waiting on the Vercel production build. Whether that build went live was not recorded.

**His rules.** His 12 standing rules (approved 11 Dec 2026) live in his claude.ai memory, in /preferences.md. They apply here; this brief does not repeat them.

**Keep this current.** Any session that changes a fact here updates this brief in both copies: his claude.ai memory and the top of the repo's CLAUDE.md.
