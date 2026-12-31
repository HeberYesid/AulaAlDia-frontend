# AulaAlDia · Frontend

React school portal for students, guardians, teachers and administrators. The application presents schedules, grades, attendance, reports and messages through role-specific screens.

[Español and architecture diagram](README.md#recorrido-para-revisar-el-proyecto) · [Django backend](https://github.com/HeberYesid/AulaAlDia-backend-public) · [Design guide](DESIGN.md)

## Recorded local demo

The walkthrough shows the teacher dashboard, subjects and messages. Playwright recorded the app against Django and a local SQLite database with synthetic data.

[Watch the video (WebM)](docs/demo/walkthrough.webm) · [View subjects](docs/demo/subjects.png) · [View messages](docs/demo/messages.png) · [Set up demo data](https://github.com/HeberYesid/AulaAlDia-backend-public/blob/main/README.en.md#run-a-local-demo)

![AulaAlDia teacher dashboard with synthetic data](docs/demo/dashboard.png)

## Try the public pages

Open the [public homepage](https://aula-al-dia-frontend.vercel.app/home) and [sign-in page](https://aula-al-dia-frontend.vercel.app/login). Dashboards require an account with the right institution permissions. On December 31, 2026, the API used by Vercel returned HTTP 503 from its health endpoint. Run the API and frontend locally to try sign-in and the dashboards. The [Playwright walkthrough](docs/04-quality/e2e-api-real.md) uses synthetic accounts against a disposable backend to exercise sign-in, sign-out and course isolation across two institutions. Its isolation scenario does not verify session persistence under rapid reloads.

## What to review

| Design decision | Code and evidence |
| --- | --- |
| Make role and institution requirements visible in the route table. The API enforces access to the underlying data. | [Routes](src/App.jsx) · [ProtectedRoute](src/components/ProtectedRoute.jsx) |
| Centralize session refresh and institution headers in one HTTP client. | [Axios client](src/api/axios.js) · [Session refresh ADR](docs/05-adr/0003-silent-token-refresh.md) |
| Use context for shared session state and CSS variables for institution branding. | [State](src/state) · [Context ADR](docs/05-adr/0001-react-context-for-state.md) · [Branding ADR](docs/05-adr/0004-css-vars-tenant-branding.md) |

## Run locally

Use Node.js 20.19+ on the 20.x line or 22.12+, and pnpm 10.24.0. Start the [backend](https://github.com/HeberYesid/AulaAlDia-backend-public#ejecutar-en-local) at `http://127.0.0.1:8000` for API-backed features.

```bash
pnpm install --frozen-lockfile
cp .env.example .env
pnpm dev
```

In PowerShell, use `Copy-Item .env.example .env`. Open [localhost:5173](http://localhost:5173). Vite exposes `VITE_*` settings to the browser. Keep secrets on the server. See the [Spanish setup guide](README.md#variables-de-entorno) for optional Google OAuth and Turnstile settings.

## Tests and CI

```bash
pnpm lint
pnpm build
pnpm test:integration
pnpm test:coverage
```

[Frontend CI](https://github.com/HeberYesid/AulaAlDia-frontend/actions/workflows/ci.yml) runs these checks. For browser coverage against the real API, follow the [E2E guide](docs/04-quality/e2e-api-real.md) or inspect the [backend's manual E2E workflow](https://github.com/HeberYesid/AulaAlDia-backend-public/actions/workflows/aula-e2e.yml). GitHub Actions is disabled in the public backend repository. Use the local guide to reproduce the tests. Vite embeds environment values at build time, so production settings must be available before the build.
