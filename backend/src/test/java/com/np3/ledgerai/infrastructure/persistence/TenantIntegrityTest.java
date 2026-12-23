package com.np3.ledgerai.infrastructure.persistence;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The database itself refuses to mix two tenants (see tenant_integrity.yml). Plain SQL on purpose: it shows what
 * happens when the application's own checks are bypassed. {@link TenantIntegrityPostgresTest} runs the same tests on
 * PostgreSQL.
 */
@DataJpaTest
class TenantIntegrityTest {

    private static final UUID TENANT_A = UUID.randomUUID();
    private static final UUID TENANT_B = UUID.randomUUID();

    @Autowired
    private JdbcTemplate jdbc;

    private UUID accountOfA;
    private UUID accountOfB;
    private UUID entryOfA;

    @BeforeEach
    void twoCompanies() {
        accountOfA = account(TENANT_A);
        accountOfB = account(TENANT_B);
        entryOfA = entry(TENANT_A, null);
    }

    @Test
    void recordsOfOneTenantMayReferToEachOther() {
        line(entryOfA, TENANT_A, accountOfA);
        entry(TENANT_A, entryOfA);
        balance(TENANT_A, accountOfA);

        assertThat(jdbc.queryForObject("SELECT count(*) FROM journal_entry_line WHERE journal_entry_id = ?",
                Integer.class, entryOfA)).isEqualTo(1);
    }

    @Test
    void aLineCannotUseAnotherTenantsAccount() {
        assertRefusedBy("fk_line_account_tenant", () -> line(entryOfA, TENANT_A, accountOfB));
    }

    @Test
    void aLineCannotClaimAnotherTenantThanItsEntry() {
        assertRefusedBy("fk_line_journal_entry_tenant", () -> line(entryOfA, TENANT_B, accountOfB));
    }

    @Test
    void aLineAlwaysHasATenant() {
        // Without NOT NULL, a missing tenant would switch the composite foreign keys off.
        assertRefusedBy("tenant_id", () -> line(entryOfA, null, accountOfB));
    }

    @Test
    void anEntryCannotReverseAnotherTenantsEntry() {
        assertRefusedBy("fk_reversal_of_tenant", () -> entry(TENANT_B, entryOfA));
    }

    @Test
    void aBalanceCannotBeKeptOnAnotherTenantsAccount() {
        assertRefusedBy("fk_balance_projection_account_tenant", () -> balance(TENANT_B, accountOfA));
    }

    private static void assertRefusedBy(String rule, Runnable statement) {
        assertThatThrownBy(statement::run).isInstanceOf(DataIntegrityViolationException.class)
                .satisfies(refusal -> assertThat(refusal.getMessage()).containsIgnoringCase(rule));
    }

    private UUID account(UUID tenant) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO account (id, tenant_id, name, type, currency_code, active) "
                + "VALUES (?, ?, 'Cash', 'ASSET', 'XAF', true)", id, tenant);
        return id;
    }

    private UUID entry(UUID tenant, UUID reversalOf) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO journal_entry (id, tenant_id, description, created_at, created_by, status, "
                + "reversal_of_id) VALUES (?, ?, 'Sale', CURRENT_TIMESTAMP, ?, 'DRAFT', ?)",
                id, tenant, UUID.randomUUID(), reversalOf);
        return id;
    }

    private void line(UUID entry, UUID tenant, UUID account) {
        jdbc.update("INSERT INTO journal_entry_line (journal_entry_id, line_order, tenant_id, account_id, amount, "
                + "currency_code, entry_type) VALUES (?, 0, ?, ?, 1000, 'XAF', 'DEBIT')", entry, tenant, account);
    }

    private void balance(UUID tenant, UUID account) {
        jdbc.update("INSERT INTO balance_projection (tenant_id, account_id, total_debits, total_credits) "
                + "VALUES (?, ?, 0, 0)", tenant, account);
    }
}
