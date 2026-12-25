# RetailOS operations runbook

## Environments

- Development: local engineering only; never use production data.
- Staging: production-shaped data or safe test datasets only.
- Production: authenticated shop operations only.

## Release gate

No production release may occur until migrations, unit tests, integration tests, end-to-end tests, duplicate-sale tests, no-overselling tests, refund tests, partial receiving tests, RLS tests and real-device tests pass. Deployment requires a named release owner and rollback readiness.

## Database changes

Create a versioned Supabase migration for every database change. Review migrations, apply to staging, run acceptance tests, back up production, then apply to production. No direct live dashboard edits are allowed.

## Backups and recovery

Enable Supabase automated backup retention appropriate to the selected plan. Record the last successful backup and perform restoration drills at least quarterly. Target RPO is 24 hours and target RTO is 4 hours. A restore drill is incomplete until application integrity is checked.

## Monitoring

Before launch, configure uptime and API health monitoring, database error alerting, authentication alerts, transaction failure alerts and application exception tracking. Alert ownership and escalation must be documented.

## Rollback

Application deployments must be reverted through Vercel or Render release controls. Database rollbacks must use backward-compatible migrations or a documented restore; never silently drop or rewrite successful transactions.

## Incident response

For suspected key exposure or unauthorized access, disable or rotate the affected credential, review audit logs and payment/stock discrepancies, notify the responsible owner, and preserve evidence for investigation.
