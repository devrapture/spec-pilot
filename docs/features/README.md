# Feature docs

Each file in this folder describes one feature as it behaves today: what it
does, how it fails, and how to check it by hand. Code shows how a feature is
built. These docs record what it is meant to do.

| Feature | Workspace | Doc |
| --- | --- | --- |
| API health endpoint | `apps/api` | [api-health.md](api-health.md) |
| API status page | `apps/web` | [api-status-page.md](api-status-page.md) |
| API configuration | `apps/api` | [api-configuration.md](api-configuration.md) |
| API database access | `apps/api` | [api-database.md](api-database.md) |
| API request logging | `apps/api` | [api-request-logging.md](api-request-logging.md) |

## When to write or update one

A pull request that adds or changes behavior updates the matching doc in the
same pull request. The PR check enforces this: when a pull request changes
files under `apps/*/src/`, it must also change a file in `docs/features/`, or
tick the box in the PR template that says no doc change is needed and give the
reason. A refactor, a style-only change or a dependency bump usually needs no
doc change.

When you add a feature, copy [_template.md](_template.md), name the file after
the feature in kebab case, and add a row to the table above.

## Writing style

- Describe current behavior, not plans. Put plans in an issue.
- Name real routes, environment variables and files, so a reader can find
  them.
- Keep the verification steps runnable by someone new to the project.
