# LiftOS API (Phase 1 MVP)

Node.js + Fastify + Prisma REST API for LiftOS.

## Features
- JWT auth with refresh token rotation and revocation.
- Premium entitlement guard middleware.
- Onboarding intake + auto plan generation.
- Exercises catalog + custom exercises.
- Routines CRUD (soft delete).
- Workout sessions lifecycle with idempotency (`Idempotency-Key`).
- PR auto-detection on session finish.
- Analytics endpoints.
- Billing webhook endpoints for Polar/Apple/Google.
- OpenAPI docs at `/docs`.

## Quick start
1. Copy `.env.example` to `.env` and set secrets.
2. Install dependencies: `npm install`
3. Generate Prisma client: `npm run prisma:generate`
4. Run migrations: `npm run prisma:migrate`
5. Seed exercises: `npm run prisma:seed`
6. Start dev server: `npm run dev`

If Prisma reports `Environment variable not found: DATABASE_URL`, run:

```bash
cp .env.example .env
```

Then re-run your Prisma command from the `LiftOS-api` directory.

## Core routes
- `POST /v1/auth/register`
- `POST /v1/auth/login`
- `POST /v1/auth/refresh`
- `POST /v1/auth/logout`
- `POST /v1/auth/forgot-password`
- `GET /v1/me`
- `PATCH /v1/me`
- `GET /v1/me/entitlement`
- `PUT /v1/onboarding`
- `POST /v1/onboarding/generate-plan`
- `GET /v1/training-plan/current`
- `GET /v1/exercises`
- `POST /v1/exercises/custom`
- `GET /v1/routines`
- `POST /v1/routines`
- `PATCH /v1/routines/:id`
- `DELETE /v1/routines/:id`
- `POST /v1/workout-sessions`
- `PATCH /v1/workout-sessions/:id`
- `POST /v1/workout-sessions/:id/finish`
- `POST /v1/workout-sessions/:id/discard`
- `GET /v1/workout-sessions`
- `GET /v1/analytics/overview?range=week|month|3m|all`
- `GET /v1/analytics/muscle-balance`
- `GET /v1/analytics/strength-growth`
- `GET /v1/prs`
- `POST /v1/webhooks/polar`
- `POST /v1/webhooks/apple`
- `POST /v1/webhooks/google`
