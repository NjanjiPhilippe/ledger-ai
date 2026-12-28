# ADR 0004: Multi-tenancy

- Status: accepted; creating companies from the application is decided but not built (see "Direction")
- Date: 2026-12-24

## Context

LedgerAI keeps the books of several companies in one application and one database. Showing one company's books to
another is the worst failure this product can have. The first version had a single hard-coded tenant behind the
`TenantContext` port, so every ledger table and repository already carried a `tenant_id`.

## Decision

1. **A tenant is a company, and a user belongs to exactly one.** `company.id` is the tenant id. A token naming several
   companies is refused rather than one being picked.
2. **The company comes from the access token, never from the request.** `JwtTenantContext` reads the `tenant_id` claim
   of the validated token. No endpoint takes a company identifier, so there is no way to ask for another one.
3. **There is no default company.** Without a usable claim, `TenantContext` answers 403.
4. **Keycloak holds the link between a user and a company**, as the user attribute `tenant_id`. Only a Keycloak
   administrator may edit it: a user able to change it could open another company's books.
5. **One schema, shared tables, a `tenant_id` column.** Repository ports take the `TenantId` explicitly. What belongs to
   another company answers 404, like what does not exist.
6. **The database refuses references between two companies.** Journal lines repeat the tenant of their entry, and foreign
   keys are composite (`(account_id, tenant_id)` to `(id, tenant_id)`).
7. **The `company` table only holds what people read, the name.** The row is created when an administrator first names the
   company. Ledger tables have no foreign key to it, because a company may keep books before it is named.

`TenantIsolationTest` (whole application), `TenantIntegrityTest` (database, H2 and PostgreSQL), `JwtTenantContextTest` and
`KeycloakRealmFileTest` check these rules.

## How a company and its users are created today

1. A **Keycloak administrator**, who is not the application's `admin` role, chooses a new UUID for the company.
2. They create the first user in Keycloak, set `tenant_id` to that UUID and give the user the `admin` role.
3. That user signs in and names the company (`PUT /api/v1/company`).
4. For every other user, the Keycloak administrator repeats step 2 with the **same** UUID and the right role.

There is no self-registration, and the application's `admin` cannot create users: the Users page says so.

A user created without `tenant_id` can sign in to Keycloak but not use the application: they get the `/no-company` page.
This is a safety net for a mistake, not a step of the flow.

## Direction: a superadmin in the application (not built yet)

Creating each company by hand in Keycloak is slow and easy to get wrong. The application will get a **superadmin**, who
runs the platform and is not a member of any company:

1. The superadmin creates a company and its first administrator in one action. The application generates the tenant id
   and sets it on the user, so nobody types a UUID and no user is created without a company.
2. A company administrator adds users to their own company only, from the Users page.

Still to settle when it is built: how the backend gets the right to create Keycloak users, how a first password is given,
and what happens when Keycloak succeeds but the database does not. A superadmin has no company, so rule 3 must let them
reach the company management endpoints, and those only: they do not read any company's books.

## Alternatives considered

- **One schema or one database per company**: stronger separation, but migrations and connections multiply with the
  number of companies.
- **PostgreSQL row-level security**: would also protect reads from a forgotten filter. Not used for now: it needs the
  tenant set on every connection, and H2, used by most persistence tests, does not support it.
- **The company in a header or in the URL**: the server would have to check it against the user on every request.

## Consequences

- Composite foreign keys stop writes that mix companies, not reads: a query that forgets the tenant filter would still
  leak. Repository signatures and `TenantIsolationTest` are what guard reads.
- A user moved to another company keeps the old one until their access token expires (5 minutes in the shipped realm).
- A mistyped but valid UUID opens a new, empty set of books instead of failing.
- An accountant working for several companies needs one user per company.
- Existing deployments must lock `tenant_id` in Keycloak and check its values **before** this version is deployed: see the
  [rollout guide](../deployment/multi-tenancy-rollout.md).
