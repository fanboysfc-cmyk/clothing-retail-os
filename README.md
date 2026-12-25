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
