# Rolling out multi-tenancy on an existing installation

For an installation that already holds books, moving from the single-tenant version to the one described in
[ADR 0004](../adr/0004-multi-tenancy.md). A new installation needs none of this.

What changes: the former version ignored who the user worked for and put every row under one fixed tenant,
`03ab4406-123e-4491-ae06-5a93a7724555`. The new one reads the company from the `tenant_id` claim of the access token, and
answers 403 without it. **Whoever can write that claim chooses whose books they open**, hence the order below.

Plan an interruption: the application is stopped from step 5 to step 6. Steps 2 to 4 are done before, while the former
version runs: it does not read `tenant_id`.

## 1. Back up

The database, once now to check that the backup works, and again in step 5 once the application is stopped. That second
one is the only way back.

```bash
pg_dump -U <user> -Fc -f ledgerai-before-tenancy.dump <database>
```

Export the Keycloak realm too, with its users.

## 2. Lock `tenant_id` in Keycloak, first

Up to now the shipped realm let users edit their own `tenant_id`. An existing realm keeps that setting: the realm file is
only imported when the realm does not exist yet.

In the Keycloak admin console, *Realm settings → User profile → `tenant_id`*:

- *Who can edit*: **admin only**. *Who can view* may keep both. Create the attribute if it is missing, not multivalued.
- Do not make it required: a user may legitimately have no company.

Lock before checking the values, not after: otherwise a user can change theirs once you have looked.

## 3. Check, then set, the value of every user

List them, from a machine that has the Keycloak tools:

```bash
kcadm.sh config credentials --server <keycloak url> --realm master --user <administrator>
kcadm.sh get users -r ledgerai --limit 1000 --format csv --fields "username,attributes(tenant_id)"
```

Raise `--limit` if you have more users.

- **Every existing user of the application needs exactly `03ab4406-123e-4491-ae06-5a93a7724555`**, because all existing
  books carry it. Another UUID opens an empty set of books; no value, or a malformed one, answers 403.
- Do not trust a value because it is there: users could write it until step 2.
- A user of a genuinely different company gets another UUID, and starts with empty books.

Then make Keycloak refuse typing mistakes: on the same attribute, add the validator `pattern` with

```text
^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$
```

Add it after correcting the values: a user whose stored value is malformed can no longer be saved.

## 4. Check that the claim reaches the access token

Each client that calls the API needs a *User Attribute* mapper, on the client itself or in one of its **default** client
scopes: user attribute `tenant_id`, token claim name `tenant_id`, claim JSON type `String`, *Add to access token* on, *Multivalued* off.

*Clients → (client) → Client scopes → Evaluate* shows the access token generated for a given user. It must contain
`"tenant_id": "03ab4406-..."`.

## 5. Stop the former version, and check the database

Stop **every** instance before the new version starts. No rolling update: the new version migrates the database when it
starts, and `journal_entry_line.tenant_id` then refuses empty values, which the former version does not fill. It could no
longer record an entry.

Take the final backup (step 1), then check two things.

**The database user of the application owns the tables.** The migration alters them and briefly disables the append-only
trigger of `journal_entry_line`; PostgreSQL only allows that to the owner. This is already so if the application has always
created its own tables.

```sql
SELECT tablename, tableowner FROM pg_tables WHERE schemaname = current_schema();
```

**All rows carry the former tenant.** Anything else would become invisible to your users.

```sql
SELECT 'account' AS source, tenant_id, count(*) FROM account GROUP BY tenant_id
UNION ALL SELECT 'journal_entry', tenant_id, count(*) FROM journal_entry GROUP BY tenant_id
UNION ALL SELECT 'balance_projection', tenant_id, count(*) FROM balance_projection GROUP BY tenant_id;
```

## 6. Start the new version

Start one instance and wait for `/actuator/health` to answer `UP`: Liquibase migrates before the application accepts
requests. It gives each journal line the tenant of its entry, adds the keys that keep companies apart, creates the
`company` table, indexes the journal lines and drops `app_user_profile`, which nothing used. If that last table holds
rows it is kept; the `prod` profile hides the log line that says so, so step 7 checks it.

Each changeset runs in its own transaction. If one fails, the application does not start: read the cause in the log. Fix it
and start again, which resumes at that changeset, or go back.

## 7. Check afterwards

In the database:

```sql
-- One line per company, with the number of lines you had before.
SELECT tenant_id, count(*) FROM journal_entry_line GROUP BY tenant_id;
-- Must be 'O' (enabled): the migration disabled this trigger for one statement.
SELECT tgenabled FROM pg_trigger WHERE tgname = 'trg_journal_entry_line_append_only';
-- Normally empty. A name means the unused table held rows and was kept: look at them, then drop it by hand.
SELECT to_regclass('app_user_profile');
```

In the application:

- An existing user signs in **again**, sees the accounts and the trial balance they had, and `GET /api/v1/me` gives
  `03ab4406-...` as `tenantId`. A token issued before step 3 keeps its old claim until it expires (5 minutes in the
  shipped realm).
- A user without `tenant_id` gets the "no company" page, and 403 from the API.
- An administrator names the company from the sidebar. Until then `companyName` is null.

## Going back

Restore the backup of step 5, then start the former version:

```bash
dropdb -U <user> <database>
createdb -U <user> <database>
pg_restore -U <user> -d <database> ledgerai-before-tenancy.dump
```

- **Everything recorded since the upgrade is lost.** Take a copy of the upgraded database first if you need to re-enter it.
- Putting the former version back on the upgraded database does not work: it stops at startup, because `app_user_profile`
  is gone, and could not record an entry anyway.
- **Disable in Keycloak the users of any other company first.** The former version shows the books of `03ab4406-...` to every
  user who can sign in, whatever their `tenant_id`.
- Leave the Keycloak changes of steps 2 to 4 in place: the former version ignores them, and you need them to try again.
