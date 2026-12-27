# Supabase migration operations

This repository's Supabase migrations are being brought under version control after the remote projects already had migration history and baseline schema changes.

**Do not run `supabase db push` against Test or Production from this repository yet.** The original remote baseline migration files are not all present in this repository, and the Test project's migration history includes environment-specific baseline snapshots. A full baseline export and migration-history reconciliation is required before CLI-driven deployment is safe.

For the current rollout:
- Feature migrations are reviewed in GitHub pull requests.
- Test-only migrations are applied to the isolated project `snrfrfnrkkjvbwqkglcr` and verified there.
- Production project `ymrlguswnioenmkbcbdj` is not changed unless a separate rollout is explicitly approved.
- Never commit `.env`, service-role keys, Zarinpal merchant secrets, or SMS credentials.
