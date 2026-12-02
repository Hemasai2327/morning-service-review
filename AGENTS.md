# AGENTS.md — Morning Service Review

## Purpose

A triage page for an operations lead: which services need attention,
how bad it is, and since when. Reviewers read every line.

## Hard rules

- Error rate = sum(errors) / sum(requests). Never average percentages.
- Never edit data/service-usage.json. Fixes live in core/clean.ts and are
  returned as Fix records with evidence.
- core/ is pure: no fs, http, Date.now(), Math.random().
- No hard-coded dates, service names, numbers or data notes in UI text.
  Everything comes from the API.
- Baseline = days before the analysis window. Never the previous 7 days.
- Only the dependencies listed in the spec. Ask before adding any.
- Descriptive names. No comma-chained declarations. No dead code.
- Tests first or alongside. Never delete or weaken a test to make it pass.

## Definition of done for any task

1. `npm test` passes; paste the summary line.
2. `npm run build` passes with zero TypeScript errors.
3. `npx prettier --check .` passes.
4. The diff touches only files the task names.
5. One concern per commit; imperative commit message.

## Commands

- npm start # installs if needed, builds, serves on 127.0.0.1:4173
- npm test # unit + API tests
- npm run test:e2e

## When unsure

Stop and ask. Do not guess at data fixes or thresholds.
