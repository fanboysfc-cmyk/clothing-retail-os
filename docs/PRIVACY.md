# RetailOS privacy and retention policy draft

This document is a launch-preparation record, not legal advice. It must be reviewed by qualified Ghanaian counsel before production use.

## Data collected

RetailOS may collect employee identity and role information, business and branch configuration, customer contact and purchase records, supplier records, transaction and payment metadata, inventory movements, uploaded product images and audit events.

Payment credentials must not be stored in RetailOS. Collection of customer data must be limited to purposes disclosed to the customer.

## Processors

- Supabase: authentication, PostgreSQL, private file storage and realtime infrastructure.
- Render: FastAPI application hosting.
- Vercel: static frontend hosting.
- GroqCloud: backend-only AI processing.

Relevant terms and data-processing arrangements must be recorded and reviewed before enabling each processor.

## AI use

Groq API calls must originate from the backend. The Groq key must never be placed in frontend code or repository files. Prompts must exclude passwords, payment credentials and unnecessary personal data. AI responses must not invent sales, stock or payment status. AI tools must use the same business and role permissions as human users.

## Storage and retention

- Authentication and account data: retain only while an employee or customer relationship is active and for any legally required period.
- Sales, payment metadata and inventory movements: retain according to applicable accounting and tax requirements.
- Audit logs: retain for incident and accountability review according to approved retention periods.
- Product images: retain only while the product exists or deletion is approved.
- AI conversations: do not retain unnecessary conversation content; define a minimum retention period before launch.
- Customer deletion: a verified request must remove or anonymize personal data unless an exception requires retention.

## Access and deletion

Only authorized roles may access business data. Product images and customer data must not be publicly accessible. Requests for access, correction or deletion must be handled through a documented identity-verification process.
