# Contributing

Thanks for helping improve Notion Multi Workspace. Bug fixes, documentation improvements, tests, and focused feature proposals are welcome.

## Before you start

- Search existing issues and pull requests before opening a duplicate.
- Open an issue before starting a large feature or architecture change.
- Never post Notion page content, OAuth credentials, integration secrets, Cloudflare secrets, or `.dev.vars` values.

## Local setup

Requirements:

- Node.js 22 or newer
- npm

Create a fork, then clone it and add this repository as `upstream`:

```bash
git clone https://github.com/YOUR-USERNAME/notion-multi-workspace.git
cd notion-multi-workspace
git remote add upstream https://github.com/psh4607/notion-multi-workspace.git
npm ci
npm run cf-typegen
npm run check
```

The automated test suite does not require real Notion tokens or access to a deployed Cloudflare Worker. Copy `.dev.vars.example` only when you intentionally need local integration testing, and keep the resulting `.dev.vars` file private.

## Making a change

1. Synchronize your fork with `upstream/main`.
2. Create a focused branch such as `feat/connection-labels`, `fix/oauth-state`, or `docs/self-hosting`.
3. Add or update tests for behavior changes.
4. Run `npm run cf-typegen` and `npm run check`.
5. Open a pull request against `psh4607/notion-multi-workspace:main`.

Keep pull requests small enough to review independently. Explain the user-facing impact and call out changes to OAuth, token storage, permissions, or Cloudflare resources explicitly.

## Pull request checklist

- The change has a clear purpose and no unrelated edits.
- Tests cover new or changed behavior.
- `npm run cf-typegen` and `npm run check` pass locally.
- Documentation reflects user-visible changes.
- No secrets or private Notion content are included.

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](./LICENSE).
