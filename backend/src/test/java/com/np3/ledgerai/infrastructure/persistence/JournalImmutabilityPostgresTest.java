package com.np3.ledgerai.infrastructure.persistence;

import com.np3.ledgerai.domain.model.JournalEntry;
import com.np3.ledgerai.domain.model.JournalEntryStatus;
import com.np3.ledgerai.domain.valueobject.AccountId;
import com.np3.ledgerai.domain.valueobject.AccountType;
import com.np3.ledgerai.domain.valueobject.EntryType;
import com.np3.ledgerai.domain.valueobject.JournalEntryId;
import com.np3.ledgerai.domain.valueobject.Money;
import com.np3.ledgerai.domain.valueobject.TenantId;
import com.np3.ledgerai.domain.valueobject.TransactionLine;
import com.np3.ledgerai.domain.valueobject.UserId;
import com.np3.ledgerai.infrastructure.persistence.Entity.AccountEntity;
import com.np3.ledgerai.infrastructure.persistence.adapter.JpaJournalEntryRepositoryAdapter;
import com.np3.ledgerai.infrastructure.persistence.repository.AccountJpaRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Currency;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Proves on a real PostgreSQL that the ledger cannot be rewritten from SQL (see the changesets in
 * journal_immutability.yml), and that the application's own flows (post, reverse) still run under those triggers.
 * <p>
 * H2 has no PL/pgSQL, so this test only runs when a PostgreSQL is provided through the environment:
 * <pre>
 * LEDGERAI_TEST_POSTGRES_URL=jdbc:postgresql://localhost:5432/ledgerai_test
 * LEDGERAI_TEST_POSTGRES_USER=ledgerai        (default: ledgerai)
 * LEDGERAI_TEST_POSTGRES_PASSWORD=ledgerai    (default: ledgerai)
 * </pre>
 * The database must exist and may be empty: Liquibase builds the schema. Every test runs in a transaction that is
 * rolled back, so the database stays clean. CI starts a PostgreSQL service container (see .github/workflows/ci.yml).
 * Locally: {@code docker compose up -d postgres}, then
 * {@code docker exec ledgerai-postgres createdb -U ledgerai ledgerai_test}.
 */
@DataJpaTest(properties = {
        "spring.test.database.replace=none",
        "spring.datasource.url=${LEDGERAI_TEST_POSTGRES_URL}",
        "spring.datasource.username=${LEDGERAI_TEST_POSTGRES_USER:ledgerai}",
        "spring.datasource.password=${LEDGERAI_TEST_POSTGRES_PASSWORD:ledgerai}"})
@EnabledIfEnvironmentVariable(named = "LEDGERAI_TEST_POSTGRES_URL", matches = ".+")
@Import(JpaJournalEntryRepositoryAdapter.class)
class JournalImmutabilityPostgresTest {

    private static final TenantId TENANT = TenantId.of(UUID.randomUUID());
    private static final UserId USER = UserId.of(UUID.randomUUID());
    private static final Currency XAF = Currency.getInstance("XAF");
    private static final Instant T0 = Instant.parse("2026-01-01T00:00:00Z");
    private static final Instant T1 = Instant.parse("2026-01-02T00:00:00Z");
    private static final Instant T2 = Instant.parse("2026-01-03T00:00:00Z");

    @Autowired
    private JpaJournalEntryRepositoryAdapter journalEntries;
    @Autowired
    private AccountJpaRepository accounts;
    @Autowired
    private EntityManager entityManager;

    private AccountId cash;
    private AccountId sales;

    @BeforeEach
    void openAccounts() {
        cash = openAccount("Cash", AccountType.ASSET);
        sales = openAccount("Sales", AccountType.REVENUE);
        entityManager.flush();
    }

    // ---- the application's own flows must keep working under the triggers

    @Test
    void postingThenReversingThroughTheAdapterStillWorks() {
        JournalEntry original = journalEntries.save(draft(50_000));
        flushAndClear(); // INSERT of the entry and its lines

        JournalEntry toPost = load(original.id());
        toPost.post(T1);
        journalEntries.save(toPost);
        flushAndClear(); // UPDATE journal_entry only: Hibernate must not rewrite the line rows

        JournalEntry toReverse = load(original.id());
        toReverse.markReversed();
        journalEntries.save(toReverse);
        JournalEntry reversal = JournalEntry.draftReversal(TENANT, original.id(), oppositeLinesOf(toReverse),
                "Reversal of: " + toReverse.description(), T1, USER);
        reversal.post(T2);
        journalEntries.save(reversal);
        flushAndClear();

        assertThat(load(original.id()).status()).isEqualTo(JournalEntryStatus.REVERSED);
        JournalEntry savedReversal = load(reversal.id());
        assertThat(savedReversal.status()).isEqualTo(JournalEntryStatus.POSTED);
        assertThat(savedReversal.reversalOfId()).isEqualTo(original.id());
        assertThat(savedReversal.lines()).hasSize(2);
    }

    // ---- lines are insert-only

    @ParameterizedTest
    @EnumSource(JournalEntryStatus.class)
    void aLineCannotBeUpdated(JournalEntryStatus status) {
        UUID entryId = entryIn(status);

        assertRefused("UPDATE journal_entry_line SET amount = 1 WHERE journal_entry_id = ?1",
                "journal_entry_line is append-only", entryId);
    }

    @ParameterizedTest
    @EnumSource(JournalEntryStatus.class)
    void aLineCannotBeDeleted(JournalEntryStatus status) {
        UUID entryId = entryIn(status);

        assertRefused("DELETE FROM journal_entry_line WHERE journal_entry_id = ?1",
                "journal_entry_line is append-only", entryId);
    }

    // ---- entries are never deleted, and their content is frozen

    @ParameterizedTest
    @EnumSource(JournalEntryStatus.class)
    void anEntryCannotBeDeleted(JournalEntryStatus status) {
        UUID entryId = entryIn(status);

        assertRefused("DELETE FROM journal_entry WHERE id = ?1", "journal_entry is never deleted", entryId);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "description = 'edited'",
            "tenant_id = gen_random_uuid()",
            "created_by = gen_random_uuid()",
            "reversal_of_id = id"})
    void thePostedContentCannotBeEdited(String assignment) {
        UUID entryId = entryIn(JournalEntryStatus.POSTED);

        assertRefused("UPDATE journal_entry SET " + assignment + " WHERE id = ?1",
                "journal_entry content is immutable", entryId);
    }

    // ---- the lifecycle only moves DRAFT -> POSTED -> REVERSED

    @ParameterizedTest(name = "{0} -> {1} is refused")
    @CsvSource({
            "POSTED, DRAFT",
            "REVERSED, POSTED",
            "REVERSED, DRAFT",
            "DRAFT, REVERSED",
            // DRAFT -> POSTED is the legal move, but only together with posted_at: this statement omits it.
            "DRAFT, POSTED"})
    void aStatusTransitionOutsideTheLifecycleIsRefused(JournalEntryStatus from, JournalEntryStatus to) {
        UUID entryId = entryIn(from);

        assertRefused("UPDATE journal_entry SET status = ?1 WHERE id = ?2", "status transition", to.name(), entryId);
    }

    @Test
    void postedAtCannotBeRewrittenWithoutATransition() {
        UUID entryId = entryIn(JournalEntryStatus.POSTED);

        assertRefused("UPDATE journal_entry SET posted_at = now() WHERE id = ?1",
                "posted_at cannot change", entryId);
    }

    // ---- helpers

    private AccountId openAccount(String name, AccountType type) {
        AccountEntity entity = new AccountEntity();
        entity.setId(UUID.randomUUID());
        entity.setTenantId(TENANT.value());
        entity.setName(name);
        entity.setType(type);
        entity.setCurrencyCode("XAF");
        entity.setActive(true);
        return AccountId.of(accounts.save(entity).getId());
    }

    private JournalEntry draft(long amount) {
        return JournalEntry.draft(TENANT, List.of(
                new TransactionLine(cash, Money.of(BigDecimal.valueOf(amount), XAF), EntryType.DEBIT),
                new TransactionLine(sales, Money.of(BigDecimal.valueOf(amount), XAF), EntryType.CREDIT)),
                "sale", T0, USER);
    }

    /** Persists an entry directly in the given status, so that each refusal test starts from that state. */
    private UUID entryIn(JournalEntryStatus status) {
        JournalEntry entry = draft(50_000);
        if (status != JournalEntryStatus.DRAFT) {
            entry.post(T1);
        }
        if (status == JournalEntryStatus.REVERSED) {
            entry.markReversed();
        }
        journalEntries.save(entry);
        flushAndClear();
        return entry.id().value();
    }

    private JournalEntry load(JournalEntryId id) {
        return journalEntries.findById(TENANT, id).orElseThrow();
    }

    private static List<TransactionLine> oppositeLinesOf(JournalEntry entry) {
        return entry.lines().stream()
                .map(line -> new TransactionLine(line.accountId(), line.amount(),
                        line.isDebit() ? EntryType.CREDIT : EntryType.DEBIT))
                .toList();
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    /**
     * Runs the statement and expects PostgreSQL to refuse it. The assertion looks at the whole stack trace because
     * Hibernate and Spring wrap the server message differently depending on the exception type.
     */
    private void assertRefused(String nativeSql, String expectedMessage, Object... parameters) {
        assertThatThrownBy(() -> {
            Query query = entityManager.createNativeQuery(nativeSql);
            for (int i = 0; i < parameters.length; i++) {
                query.setParameter(i + 1, parameters[i]);
            }
            query.executeUpdate();
        }).hasStackTraceContaining(expectedMessage);
    }
}
