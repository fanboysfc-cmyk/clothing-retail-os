# RetailOS

RetailOS is a clothing-retail operations platform foundation for NYNSA TECH. The initial release is a responsive, static HTML/CSS/JavaScript frontend preview designed for Vercel. It is not connected to a business backend.

## Preview safely

```sh
npm test
npm run serve
```

Open `http://localhost:8000`. All dashboard metrics, chart values, product rows, receipts, contacts, purchase orders, and activity shown by the preview are illustrative examples, not live or verified business data. Do not enter real customer, payment, or shop information. Sales and AI interactions are intentionally unavailable until their secure server-side services exist.

## Architecture decision

| Area | Decision |
| --- | --- |
| Frontend | Semantic HTML, CSS, and JavaScript modules; deployed as a static site on Vercel |
| Backend | Python FastAPI on Render; versioned API for authentication/permissions, sales, inventory, receipts, reports, and AI orchestration |
| Data and identity | Supabase Auth and PostgreSQL, with business/branch-scoped authorization and reviewed, version-controlled migrations |
| Files and live updates | Private Supabase Storage access and authorized Realtime subscriptions |
| AI | GroqCloud called only by the backend; minimize prompts and never send credentials or payment data |
| Transactions | Server-confirmed sales and stock movements; append-only inventory ledger; idempotency keys for sale submission |
| Environments | Separate development, staging, and production configuration and data; never use production data casually in development |

The browser must never receive the Groq API key, database service-role key, or other backend secrets. Frontend API integration, Supabase policies, FastAPI services, migration scripts, and production operations are not implemented yet. Do not treat this preview as production-ready.

## Interface foundation

- Supplied brand tokens: `#174F00`, `#087C49`, `#102D25`, `#F4F2EC`, `#FFFFFF`, `#202824`; functional colors use the supplied success, warning, error, and information values.
- DM Serif Display is reserved for editorial brand use; Inter is used for the operational interface and tabular figures; JetBrains Mono is used for technical identifiers.
- Desktop navigation, collapsed sidebar persistence, mobile bottom navigation and dismissible page sheet, page search (`⌘K` / `Ctrl+K`), responsive tables, and reduced-motion support are included.
- Preview metrics and records are always marked illustrative. No financial sale or inventory adjustment is optimistically reported as complete.

## Release and compliance status

This repository is an early frontend foundation, not an approved release. Authentication/RBAC/RLS, the inventory ledger, purchase receiving, refunds, audit logs, privacy and retention documents, monitoring, backups and restore drills, deployment rollback, staging, and business workflow tests remain release blockers. Ghana-specific obligations under the Data Protection Act, 2012 (Act 843), Electronic Transactions Act, 2008 (Act 772), applicable GRA invoicing/tax rules, and payment/consumer rules need qualified review before launch; this project does not make legal-compliance claims.

The required cashier, manager, and owner acceptance scenarios—including duplicate sale prevention, no overselling, last-item sales, refunds, partial receiving, offline reconciliation, permissions, and real-device testing—must pass before production use. Availability and recovery targets are objectives, not provider guarantees.

## Supabase foundation

A dedicated hosted project has been created for this repository:

- Project name: `Clothing Retail OS`
- Project reference: `nhiqjhskepffduwmrggs`
- Region: `eu-west-1`
- Database migrations: `supabase/migrations/`

The schema includes businesses, branches, memberships and roles, product variants, append-only inventory movements, purchase receiving, sales, payments, receipts, expenses and audit logs. RLS is enabled on operational tables. Critical sale completion is a PostgreSQL function that performs stock reservation, payment reconciliation, receipt issuance and audit logging atomically and rejects duplicate idempotency keys. Direct authenticated writes to financial, inventory and receipt tables are revoked.

The private `product-images` storage bucket is created without public access.

## Environment setup

Copy `.env.example` to `.env` and supply values in the deployment environment only:

```sh
cp .env.example .env
python -m pip install -r backend/requirements.txt
npm test
npm run serve
npm run backend
```

Set `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in Render environment variables. Never put the service-role key in Vercel or browser code. Set `GROQ_API_KEY` only in the backend environment. Set `RETAILOS_WEB_ORIGIN` to the exact Vercel origin.

Do not use the database password or service-role key stored outside the repository. Database deployment credentials must rotate whenever staff or deployment configuration changes.

## Deployment status

Live deployment surfaces:

- Frontend: https://clothing-retail-os.vercel.app
- Backend API: https://clothing-retail-os-api.onrender.com
- Backend health: https://clothing-retail-os-api.onrender.com/health
- API documentation: https://clothing-retail-os-api.onrender.com/docs

This foundation is not release-ready. The remaining blockers are end-to-end UI/API integration, live authentication enrollment, business onboarding, payment reconciliation, Groq orchestration, automated test coverage, environment-specific CI/CD, backups and restore verification, monitoring and rollout/rollback procedures.
