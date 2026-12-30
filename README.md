# LedgerAI

A double-entry accounting ledger with an AI financial advisor, built in public as a deep dive into
**Hexagonal Architecture**, CQRS and event-driven projections on a real accounting domain.

> **Status: work in progress, shipped in small episodes.** The backend core works; the frontend has its first
> slice (sign-in, the current user and the accounts list). This README says what is done, what is being worked on, and what is known to be missing.

## Repository layout

A monorepo: the application code is split by deliverable, the infrastructure stays at the root.

```
ledger-ai/
├── backend/            Spring Boot API (Java 21, Maven wrapper, tests)
├── frontend/           Angular app (sign-in, accounts list; more to come)
├── keycloak/           Realm imported by docker compose + custom login theme (themes/ledgerai)
├── docs/adr/           Architecture decision records
├── docker-compose.yml  Local infrastructure: PostgreSQL + Keycloak
└── .github/workflows/  CI
```

Run the backend commands from `backend/`, and `docker compose` from the repository root. Why it is organised this way:
[ADR 0002](docs/adr/0002-monorepo-layout.md).

## Status

| Area | State | Notes |
|---|---|---|
| Accounts (create, rename, activate/deactivate, search) | ✅ | |
| Journal entries (draft → posted → reversed, balanced-entry invariant) | ✅ | Accounts must exist, be active and match the currency; reversal creates an offsetting entry |
| Balance projection updated by domain events, atomically with the posting | ✅ | Admin rebuild from the journal detects and repairs drift |
| Trial balance report | ✅ | `GET /api/v1/reports/trial-balance` |
| AI advisor (Anthropic or OpenAI behind a port) | ✅ | Works on the trial balance, or on a caller-supplied snapshot |
| Keycloak resource server, role hierarchy | ✅ | `viewer` < `accountant` < `admin` |
| Liquibase migrations, OpenAPI/Swagger | ✅ | |
| Architecture rules enforced by tests (ArchUnit) | ✅ | [ADR 0001](docs/adr/0001-hexagonal-conventions.md) |
| Multi-tenancy | ✅ | One company per user, read from the `tenant_id` claim of the access token; no company, no access (403). Isolation is proven by `TenantIsolationTest`, and the database refuses references between two companies (`TenantIntegrityTest`). An admin names the company from the sidebar. Attaching a user to a company is done in Keycloak. [ADR 0004](docs/adr/0004-multi-tenancy.md) |
| AI advisor hardening | 🚧 | Timeouts, structured output, ratios computed in the domain |
| Chart of accounts, general ledger (account statement) | 📅 | |
| Balance sheet, income statement, reports as of a date | 📅 | |
| Accounting periods and closing, audit trail | 📅 | |
| CI pipeline, Dockerfile | 📅 | |
| Angular frontend: sign-in (PKCE), dashboard (key figures, trial balance, recent entries), accounts (search, create, edit), journal entries (list, detail, post, reverse), new journal entry form, trial balance (grouped, CSV export), AI advisor, sidebar layout, English/French, error toasts, loading bar | 🚧 | First slice, tested with a simulated identity provider; not yet validated against the real Keycloak. [ADR 0003](docs/adr/0003-frontend-architecture.md) |
| Frontend: record, post and reverse entries, trial balance, advisor | 📅 | |

Legend: ✅ done · 🚧 in progress · 📅 planned

## Architecture

Ports & Adapters, with CQRS-style use cases and a balance projection fed by domain events.

```mermaid
flowchart LR
    subgraph Web["web (driving adapters)"]
        C[Controllers + DTOs]
    end
    subgraph App["application"]
        UC[Use cases<br/>commands and queries]
    end
    subgraph Domain["domain"]
        M[Model + value objects<br/>domain services]
        P[Ports<br/>repositories, AI advisor,<br/>tenant, current user]
    end
    subgraph Infra["infrastructure (driven adapters)"]
        J[JPA adapters]
        A[Anthropic / OpenAI adapters]
        S[Security, tenancy, projection updater]
    end
    C --> UC --> M
    UC --> P
    J -. implements .-> P
    A -. implements .-> P
    S -. implements .-> P
```

Dependencies point inward only. The rules (and the reasoning behind them, such as "interfaces are outbound
ports only; a use case is a concrete class") are in [ADR 0001](docs/adr/0001-hexagonal-conventions.md) and are
checked on every build by `HexagonalArchitectureTest`.

**How a posted entry reaches the reports**

1. `POST /journal-entries` creates a **draft** (balanced debits and credits are enforced by the aggregate).
2. `POST /journal-entries/{id}/post` posts it and publishes `JournalEntryPostedEvent`.
3. `BalanceProjectionUpdater` updates `balance_projection` after the transaction commits.
4. Reports and the advisor read the projection, never the journal lines.

The projection is updated in the same transaction as the posting (row locks, taken in account order), so an entry
is posted if and only if the projection is updated. The journal stays the source of truth: an admin can rebuild
the projection from it, and the rebuild reports how many accounts had drifted.

## Run it locally

Requirements: Java 21, Docker.

Two separate commands. First the infrastructure (PostgreSQL + Keycloak, realm imported):

```bash
docker compose up -d
```

Then, from `backend/`, the API on http://localhost:8085 with the `local` profile (port 8085 is set in
`backend/src/main/resources/application-local.yml`):

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

> **Windows PowerShell:** quote the option, otherwise PowerShell splits it at the first dot and Maven fails with
> `Unknown lifecycle phase ".run.profiles=local"`:
> `./mvnw spring-boot:run "-Dspring-boot.run.profiles=local"`
> (or run it from your IDE with the `local` profile active).

| Service | Port |
|---|---|
| API (profile `local`) | 8085 |
| Keycloak | 8180 |
| PostgreSQL | 5433 (host side; 5432 inside the container) |
| Angular frontend (`ng serve`) | 4200 |

### Everything in containers

PostgreSQL, Keycloak, the API (profile `docker`) and the frontend (nginx), all built from this repository:

```bash
docker compose --profile app up -d --build
```

Then open http://localhost:4200 (users: `viewer` / `accountant` / `admin`, password = username). The API is on
http://localhost:8085. Without `--profile app`, `docker compose up -d` still starts only PostgreSQL and Keycloak, for
development with `./mvnw spring-boot:run` and `ng serve`. Do not run the API both ways at once: both use port 8085.

### Jenkins (local)

```bash
docker compose -f docker-compose.jenkins.yml up -d --build
```

Open http://localhost:8090 (first admin password: `docker logs ledgerai-jenkins`), then create a *Pipeline* job from
SCM pointing at this repository: the `Jenkinsfile` runs the backend and frontend checks, then builds both images.
Jenkins uses the host's Docker through its socket and runs as root: local use only.

- Swagger UI: http://localhost:8085/swagger-ui.html
- Health: http://localhost:8085/actuator/health
- Keycloak admin: http://localhost:8180 (`admin` / `admin`)

**Local users** (realm `ledgerai`, password = username, local development only):

| User | Role | Can |
|---|---|---|
| `viewer` | viewer | read accounts, entries, reports, ask the advisor |
| `accountant` | accountant | + create accounts, record and post entries |
| `admin` | admin | + rename/deactivate accounts, reverse entries |
| `admin-b` | admin | the same, in a **second company**: sees none of the first one's books |

The company of a user is the `tenant_id` attribute in Keycloak, which only a Keycloak administrator can edit.

**Get a token and call the API** (the `ledgerai-dev` client is a local-only shortcut for curl/Postman; the
frontend client uses Authorization Code + PKCE):

```bash
TOKEN=$(curl -s http://localhost:8180/realms/ledgerai/protocol/openid-connect/token \
  -d grant_type=password -d client_id=ledgerai-dev \
  -d username=accountant -d password=accountant | jq -r .access_token)

# create two accounts
CASH=$(curl -s -X POST localhost:8085/api/v1/accounts -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"name":"Cash","type":"ASSET","currencyCode":"XAF"}' | jq -r .id)
SALES=$(curl -s -X POST localhost:8085/api/v1/accounts -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"name":"Sales","type":"REVENUE","currencyCode":"XAF"}' | jq -r .id)

# record, then post, a balanced entry
ENTRY=$(curl -s -X POST localhost:8085/api/v1/journal-entries -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d "{\"description\":\"First sale\",\"currencyCode\":\"XAF\",\"lines\":[
    {\"accountId\":\"$CASH\",\"amount\":100000,\"entryType\":\"DEBIT\"},
    {\"accountId\":\"$SALES\",\"amount\":100000,\"entryType\":\"CREDIT\"}]}" | jq -r .id)
curl -s -X POST localhost:8085/api/v1/journal-entries/$ENTRY/post -H "Authorization: Bearer $TOKEN"

curl -s localhost:8085/api/v1/reports/trial-balance -H "Authorization: Bearer $TOKEN" | jq
```

### Run the frontend

Requirements: Node.js 22.22.3+ or 24.15+ (Angular 22), and the API running as above.

```bash
cd frontend
npm ci
npm start            # http://localhost:4200
```

Sign in with one of the local users (`viewer`, `accountant`, `admin`). The API and Keycloak URLs are read at startup
from `frontend/public/config.json`. Other commands: `npm test`, `npm run lint`, `npm run build`, and
`npm run api:generate` to regenerate the API types after the backend contract (`docs/api/openapi.json`) changes.

The sign-in page is a custom Keycloak theme in `keycloak/themes/ledgerai/login/` (extends the stock `keycloak` theme, so
all flows keep working; only `css/login.css` and a few messages are ours). It is mounted by docker compose and the theme
cache is off in `start-dev`, so CSS edits show up on a browser refresh. The realm import must be redone once
(`docker compose down && docker compose up -d`) to pick up `loginTheme`.

### The AI advisor: with a provider, or without a key

The advisor reads the trial balance (posted entries only) and comments it. Pick a provider with
`LEDGERAI_ADVISOR_PROVIDER`:

| Provider | How | Notes |
|---|---|---|
| `anthropic` (default) | `LEDGERAI_ADVISOR_ANTHROPIC_APIKEY=...`, optionally `LEDGERAI_ADVISOR_ANTHROPIC_MODEL=...` | The key comes from the Anthropic API console and needs credit; it is separate from a Claude subscription. |
| `openai` | `LEDGERAI_ADVISOR_PROVIDER=openai` and `LEDGERAI_ADVISOR_OPENAI_APIKEY=...` | |
| `stub` | `LEDGERAI_ADVISOR_PROVIDER=stub` | No key, no network. Fixed rules over the balance (negative result, thin margin, debts above assets, one revenue account dominating, accounts against their nature). It is **not an AI**, and says so in its last recommendation. For demos, development and tests. |

```powershell
# PowerShell, a real provider
$env:LEDGERAI_ADVISOR_ANTHROPIC_APIKEY="sk-ant-..."
# PowerShell, no key at all
$env:LEDGERAI_ADVISOR_PROVIDER="stub"
```

Without a key and without the stub, the application starts normally and only the advisor calls fail (HTTP 502; the
cause is in the API log). With a real provider, note that the account names and balances of the ledger are sent to it.

```bash
curl -s -X POST localhost:8085/api/v1/advisor/analyze-ledger -H "Authorization: Bearer $TOKEN" | jq
```

## API overview

| Endpoint | Role |
|---|---|
| `POST /api/v1/accounts` | accountant |
| `PUT /api/v1/accounts/{id}` | admin |
| `GET /api/v1/accounts`, `/{id}`, `/{id}/balance` | viewer |
| `POST /api/v1/journal-entries` | accountant |
| `POST /api/v1/journal-entries/{id}/post` | accountant |
| `POST /api/v1/journal-entries/{id}/reverse` | admin |
| `GET /api/v1/journal-entries`, `/{id}` | viewer |
| `GET /api/v1/reports/trial-balance` | viewer |
| `POST /api/v1/advisor/analyze-ledger`, `/analyze` | viewer |
| `POST /api/v1/admin/projections/balances/rebuild` | admin |
| `GET /api/v1/me` | authenticated |
| `PUT /api/v1/company` | admin |

Authoritative documentation: the OpenAPI spec served by the application.

## Tests

```bash
cd backend
./mvnw test
```

Unit tests per layer (domain, use cases, adapters, mappers, controllers), a framework-free scenario test
(post then reverse nets every account to zero), architecture rules (ArchUnit) and a consistency test for the
shipped Keycloak realm. Persistence tests use H2, except `TenantIntegrityPostgresTest` (no reference between two companies),
`TenantUpgradePostgresTest` (existing books get their company), `JournalEntrySpecificationsPostgresTest` (period bounds, to
the microsecond) and `JournalImmutabilityPostgresTest`: it proves on a real PostgreSQL that the ledger cannot be rewritten
from SQL (triggers in `journal_immutability.yml`). All four are skipped unless
`LEDGERAI_TEST_POSTGRES_URL` is set. CI and Jenkins provide a PostgreSQL for them. Locally:

```bash
docker compose up -d postgres
docker exec ledgerai-postgres createdb -U ledgerai ledgerai_test
cd backend
LEDGERAI_TEST_POSTGRES_URL=jdbc:postgresql://localhost:5433/ledgerai_test ./mvnw test
# PowerShell: $env:LEDGERAI_TEST_POSTGRES_URL = "jdbc:postgresql://localhost:5433/ledgerai_test"; ./mvnw test
```

## Troubleshooting

- **`release version 21 not supported`**: Maven runs on an older JDK. Check with `./mvnw -v` (from `backend/`) and point
  `JAVA_HOME` to a JDK 21.
- **`Unknown lifecycle phase ".run.profiles=local"`** (PowerShell): quote the option, see above.
- **401 with `Signed JWT rejected: ... no matching key(s) found`**: the API is not validating tokens against the
  issuer's keys. Check which `JwtDecoder` is active: start the API with `-Ddebug` and read the *Conditions
  Evaluation Report*, and check `./mvnw dependency:tree` (from `backend/`) for an unexpected `oauth2-authorization-server`
  starter. `ResourceServerJwtValidationTest` guards this.
- **After recreating the Keycloak container**: the realm's signing keys are regenerated on every import, so
  restart the API and request a new token.
- **403 "This user is not attached to a company"**: the token has no `tenant_id`. The realm file is only imported into
  a new Keycloak container, so after pulling a realm change run `docker compose up -d --force-recreate keycloak`.
- **Which token to use**: `ledgerai-dev` (password grant) is for curl/Postman only; the frontend uses
  `ledgerai-frontend` with Authorization Code + PKCE.

## Known limitations

Documented rather than hidden, and the source of the next episodes:

- **First posting on a brand-new account.** The balance projection is updated inside the posting transaction
  with row locks, so postings never lose an update. Two simultaneous *first* postings on an account that has
  no projection row yet can collide on the primary key: one fails cleanly and can be retried.
- **Single currency per ledger in reports.** The trial balance takes its currency from the first account.
- **AI advisor**: no HTTP timeouts or retries, the model computes figures itself, and results are not stored.
- **Tests**: persistence tests (including the concurrency test) run on H2 while production uses PostgreSQL; only
  the database immutability, tenant integrity and tenant upgrade tests run on a real PostgreSQL (see Tests). Testcontainers is planned.
- **Database guard.** PostgreSQL refuses any UPDATE or DELETE on journal lines, any DELETE on journal entries, and
  any change to an entry other than the DRAFT → POSTED → REVERSED status moves. It does not yet refuse an INSERT
  of an extra line into an already posted entry (a deferred check that debits equal credits per entry would close
  that), nor a TRUNCATE, and the table owner can still disable the triggers. Separate database roles are the
  stronger next step.

## Tech stack

Java 21 · Spring Boot 4 · Spring Security (OAuth2 resource server) · Spring Data JPA · PostgreSQL ·
Liquibase · Keycloak · springdoc-openapi · JUnit 5, Mockito, ArchUnit.

Frontend: Angular 22 (standalone components, signals) · Tailwind CSS · Transloco (English/French) ·
angular-oauth2-oidc · Vitest · ESLint with architecture boundaries.

## License

TBD
