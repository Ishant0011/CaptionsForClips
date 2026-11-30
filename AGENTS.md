# ClipCaptions repository instructions

- Keep Antigravity's frontend work intact during Codex security integration. Make launch-hardening changes in the `security/public-launch` worktree. Keep public uploads closed during local review and leave pushes, deployments, and migration application to separately authorized work.

- The Next.js app lives in `src/app`. Shared security and Supabase helpers live in `src/lib/security` and `src/lib/supabase`. The media worker lives in `worker`. Database changes use forward migrations in `supabase/migrations`. Trace the current route, database contract, and worker callers before editing a cross-layer flow.
- Treat all browser data as untrusted. Check identity and ownership server-side, constrain request bodies before parsing, and enforce database and Storage permissions for direct access. Use server-controlled roles, quotas, and object paths. Keep privileged clients and provider keys server-only.
- Keep application security changes small and reviewable. Reuse the existing stack and dependencies. Explain why any new dependency is needed and update its lockfile. Keep unrelated UI and architectural changes out of security fixes.
- Use disposable accounts and synthetic media for integration checks. Report source review, local tests, and deployed verification separately. Keep secrets and signed URLs out of test artifacts and reports. Use the established security worktree for launch hardening.
- Run the checks relevant to your changes. Web checks are `pnpm lint`, `pnpm typecheck`, and `pnpm build`. Worker checks are `pnpm --dir worker typecheck` and `pnpm --dir worker build`. Run `pnpm security:scan` before handoff.
