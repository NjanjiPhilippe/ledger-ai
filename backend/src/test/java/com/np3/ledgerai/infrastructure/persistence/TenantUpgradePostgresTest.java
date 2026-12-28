package com.np3.ledgerai.infrastructure.persistence;

import liquibase.Contexts;
import liquibase.LabelExpression;
import liquibase.Liquibase;
import liquibase.changelog.ChangeSet;
import liquibase.database.Database;
import liquibase.database.DatabaseFactory;
import liquibase.database.jvm.JdbcConnection;
import liquibase.resource.ClassLoaderResourceAccessor;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;

import java.sql.Connection;
import java.sql.DriverManager;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Upgrades a database that already holds the books of two companies. The other tests migrate empty tables, where the
 * UPDATE that fills {@code journal_entry_line.tenant_id} has nothing to do. PostgreSQL is provided as for
 * {@link JournalImmutabilityPostgresTest}; each test works in a schema of its own, dropped afterwards.
 */
@EnabledIfEnvironmentVariable(named = "LEDGERAI_TEST_POSTGRES_URL", matches = ".+")
class TenantUpgradePostgresTest {

    private static final String FIRST_TENANT_CHANGESET = "20261223-01-tenant-scoped-keys";
    private static final UUID TENANT_A = UUID.randomUUID();
    private static final UUID TENANT_B = UUID.randomUUID();

    private final String schema = "upgrade_" + UUID.randomUUID().toString().replace("-", "");
    private Connection connection;
    private JdbcTemplate jdbc;
    private Liquibase liquibase;

    @BeforeEach
    void aDatabaseFromBeforeTheCompanies() throws Exception {
        connection = DriverManager.getConnection(System.getenv("LEDGERAI_TEST_POSTGRES_URL"),
                System.getenv().getOrDefault("LEDGERAI_TEST_POSTGRES_USER", "ledgerai"),
                System.getenv().getOrDefault("LEDGERAI_TEST_POSTGRES_PASSWORD", "ledgerai"));
        jdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
        jdbc.execute("CREATE SCHEMA " + schema);
        connection.setSchema(schema);

        Database database = DatabaseFactory.getInstance().findCorrectDatabaseImplementation(new JdbcConnection(connection));
        database.setDefaultSchemaName(schema);
        liquibase = new Liquibase("db/master.yml", new ClassLoaderResourceAccessor(), database);
        liquibase.update(changesBefore(FIRST_TENANT_CHANGESET), new Contexts(), new LabelExpression());
        // Liquibase leaves the connection in manual commit; the test's own statements must not depend on it.
        connection.setAutoCommit(true);
    }

    @AfterEach
    void dropTheSchema() throws Exception {
        if (connection != null) {
            if (!connection.getAutoCommit()) {
                connection.rollback(); // a failed upgrade leaves its transaction open
                connection.setAutoCommit(true);
            }
            jdbc.execute("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
            connection.close();
        }
    }

    @Test
    void existingLinesTakeTheTenantOfTheirEntryAndStayAppendOnly() throws Exception {
        UUID entryOfA = entryWithTwoLines(TENANT_A);
        UUID entryOfB = entryWithTwoLines(TENANT_B);

        upgrade();

        assertThat(tenantsOfTheLinesOf(entryOfA)).containsExactly(TENANT_A, TENANT_A);
        assertThat(tenantsOfTheLinesOf(entryOfB)).containsExactly(TENANT_B, TENANT_B);
        // The migration disables this trigger to fill the column: it must be back.
        assertThatThrownBy(() -> jdbc.update("UPDATE journal_entry_line SET amount = 1"))
                .hasStackTraceContaining("journal_entry_line is append-only");
    }

    @Test
    void linesAreIndexedByEntryAndByAccount() throws Exception {
        upgrade();

        assertThat(jdbc.queryForList("SELECT indexname FROM pg_indexes WHERE schemaname = ? "
                + "AND tablename = 'journal_entry_line'", String.class, schema))
                .contains("idx_journal_entry_line_entry", "idx_journal_entry_line_account");
    }

    @Test
    void theUnusedProfileTableIsDroppedWhenItIsEmpty() throws Exception {
        assertThat(profileTableExists()).isTrue();

        upgrade();

        assertThat(profileTableExists()).isFalse();
    }

    @Test
    void theUnusedProfileTableIsKeptWhenItHoldsRows() throws Exception {
        jdbc.update("INSERT INTO app_user_profile (keycloak_subject_id) VALUES ('somebody')");

        upgrade();

        assertThat(jdbc.queryForObject("SELECT count(*) FROM app_user_profile", Integer.class)).isEqualTo(1);
    }

    private boolean profileTableExists() {
        return !jdbc.queryForList("SELECT 1 FROM pg_tables WHERE schemaname = ? AND tablename = 'app_user_profile'",
                schema).isEmpty();
    }

    private void upgrade() throws Exception {
        liquibase.update(new Contexts(), new LabelExpression());
        connection.setAutoCommit(true);
    }

    private int changesBefore(String changeSetId) throws Exception {
        List<String> pending = liquibase.listUnrunChangeSets(new Contexts(), new LabelExpression()).stream()
                .map(ChangeSet::getId).toList();
        assertThat(pending).contains(changeSetId);
        return pending.indexOf(changeSetId);
    }

    /** Written as the previous version did: a line has no tenant of its own. */
    private UUID entryWithTwoLines(UUID tenant) {
        UUID account = UUID.randomUUID();
        jdbc.update("INSERT INTO account (id, tenant_id, name, type, currency_code, active) "
                + "VALUES (?, ?, 'Cash', 'ASSET', 'XAF', true)", account, tenant);
        UUID entry = UUID.randomUUID();
        jdbc.update("INSERT INTO journal_entry (id, tenant_id, description, created_at, created_by, status) "
                + "VALUES (?, ?, 'Sale', now(), ?, 'DRAFT')", entry, tenant, UUID.randomUUID());
        for (int order = 0; order < 2; order++) {
            jdbc.update("INSERT INTO journal_entry_line (journal_entry_id, line_order, account_id, amount, "
                    + "currency_code, entry_type) VALUES (?, ?, ?, 1000, 'XAF', ?)",
                    entry, order, account, order == 0 ? "DEBIT" : "CREDIT");
        }
        return entry;
    }

    private List<UUID> tenantsOfTheLinesOf(UUID entry) {
        return jdbc.queryForList("SELECT tenant_id FROM journal_entry_line WHERE journal_entry_id = ?",
                UUID.class, entry);
    }
}
