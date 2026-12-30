package com.np3.ledgerai.infrastructure.persistence.repository.specifications;

import com.np3.ledgerai.domain.model.JournalEntryStatus;
import com.np3.ledgerai.domain.valueobject.AccountType;
import com.np3.ledgerai.domain.valueobject.EntryType;
import com.np3.ledgerai.infrastructure.persistence.Entity.AccountEntity;
import com.np3.ledgerai.infrastructure.persistence.Entity.JournalEntryEntity;
import com.np3.ledgerai.infrastructure.persistence.Entity.JournalEntryLineEmbeddable;
import com.np3.ledgerai.infrastructure.persistence.repository.AccountJpaRepository;
import com.np3.ledgerai.infrastructure.persistence.repository.JournalEntryJpaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static com.np3.ledgerai.infrastructure.persistence.repository.specifications.JournalEntrySpecifications.createdFrom;
import static com.np3.ledgerai.infrastructure.persistence.repository.specifications.JournalEntrySpecifications.createdTo;
import static com.np3.ledgerai.infrastructure.persistence.repository.specifications.JournalEntrySpecifications.descriptionContains;
import static com.np3.ledgerai.infrastructure.persistence.repository.specifications.JournalEntrySpecifications.hasLineOnAccount;
import static com.np3.ledgerai.infrastructure.persistence.repository.specifications.JournalEntrySpecifications.hasStatus;
import static com.np3.ledgerai.infrastructure.persistence.repository.specifications.JournalEntrySpecifications.hasTenant;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * @DataJpaTest runs your real Liquibase migrations against the replaced H2 database
 * (spring-boot-starter-liquibase-test), so FK_LINE_ACCOUNT is genuinely enforced here --
 * every journal entry line below references an account that's actually persisted first.
 */
@DataJpaTest
class JournalEntrySpecificationsTest {

    @Autowired
    private JournalEntryJpaRepository repository;

    @Autowired
    private AccountJpaRepository accountRepository;

    private UUID tenantA;
    private UUID accountForTenantA;
    private Instant day1;
    private Instant day2;
    private Instant day3;

    @BeforeEach
    void setUp() {
        tenantA = UUID.randomUUID();
        accountForTenantA = persistAccount(tenantA);
        day1 = Instant.parse("2026-01-01T00:00:00Z");
        day2 = Instant.parse("2026-01-05T00:00:00Z");
        day3 = Instant.parse("2026-01-10T00:00:00Z");

        repository.save(entry(tenantA, accountForTenantA, JournalEntryStatus.DRAFT, day1));
        repository.save(entry(tenantA, accountForTenantA, JournalEntryStatus.POSTED, day2));
        repository.save(entry(tenantA, accountForTenantA, JournalEntryStatus.REVERSED, day3));

        UUID tenantB = UUID.randomUUID();
        UUID accountForTenantB = persistAccount(tenantB);
        repository.save(entry(tenantB, accountForTenantB, JournalEntryStatus.POSTED, day2)); // different tenant
    }

    @Test
    void hasTenantScopesToOneTenant() {
        List<JournalEntryEntity> results = repository.findAll(hasTenant(tenantA));

        assertThat(results).hasSize(3);
    }

    @Test
    void hasStatusFiltersByStatus() {
        List<JournalEntryEntity> results =
                repository.findAll(hasTenant(tenantA).and(hasStatus(JournalEntryStatus.POSTED)));

        assertThat(results).hasSize(1).allMatch(e -> e.getStatus() == JournalEntryStatus.POSTED);
    }

    @Test
    void hasStatusWithNullIsANoOpFilter() {
        List<JournalEntryEntity> results = repository.findAll(hasTenant(tenantA).and(hasStatus(null)));

        assertThat(results).hasSize(3);
    }

    @Test
    void createdFromAndCreatedToNarrowTheDateRange() {
        List<JournalEntryEntity> results = repository.findAll(
                hasTenant(tenantA).and(createdFrom(day2)).and(createdTo(day2)));

        assertThat(results).hasSize(1).allMatch(e -> e.getCreatedAt().equals(day2));
    }

    @Test
    void createdFromAloneIsAnOpenEndedLowerBound() {
        List<JournalEntryEntity> results = repository.findAll(hasTenant(tenantA).and(createdFrom(day2)));

        assertThat(results).hasSize(2); // day2 and day3
    }

    @Test
    void descriptionContainsIgnoresCaseAndMatchesWildcardsLiterally() {
        JournalEntryEntity rent = entry(tenantA, accountForTenantA, JournalEntryStatus.DRAFT, day1);
        rent.setDescription("Office RENT, 100% paid");
        repository.save(rent);

        assertThat(repository.findAll(hasTenant(tenantA).and(descriptionContains("rent")))).hasSize(1);
        assertThat(repository.findAll(hasTenant(tenantA).and(descriptionContains("100%")))).hasSize(1);
        assertThat(repository.findAll(hasTenant(tenantA).and(descriptionContains("%")))).hasSize(1);
        assertThat(repository.findAll(hasTenant(tenantA).and(descriptionContains("  ")))).hasSize(4);
    }

    @Test
    void hasLineOnAccountKeepsTheEntriesThatTouchTheAccountOnce() {
        UUID otherAccount = persistAccount(tenantA);
        repository.save(entry(tenantA, otherAccount, JournalEntryStatus.POSTED, day1));

        List<JournalEntryEntity> results = repository.findAll(hasTenant(tenantA).and(hasLineOnAccount(otherAccount)));

        // Both lines of that entry are on the account: the entry is still listed once.
        assertThat(results).hasSize(1);
        assertThat(repository.findAll(hasTenant(tenantA).and(hasLineOnAccount(accountForTenantA)))).hasSize(3);
    }

    @Test
    void periodTotalsKeepOnlyTheEntriesPostedWithinTheBounds() {
        UUID tenant = UUID.randomUUID();
        UUID account = persistAccount(tenant);
        repository.save(posted(tenant, account, day1));
        repository.save(posted(tenant, account, day2));
        repository.save(posted(tenant, account, day3));

        var rows = repository.sumPostedLinesGroupedByAccountAndEntryTypeBetween(tenant, day2, day3);

        assertThat(rows).hasSize(2).allSatisfy(row ->
                assertThat(row.getTotal()).isEqualByComparingTo(BigDecimal.valueOf(200)));
    }

    /**
     * The bounds the frontend sends for whole days (period.ts): the last microsecond of a day, then the next midnight.
     * The last entry is finer than the column: it is stored rounded, and must be found once all the same.
     */
    @ParameterizedTest
    @CsvSource({
            "2026-09-30T23:59:59Z,           1, 0",
            "2026-09-30T23:59:59.500Z,       1, 0",
            "2026-09-30T23:59:59.999999Z,    1, 0",
            "2026-10-01T00:00:00Z,           0, 1",
            "2026-09-30T23:59:59.999999700Z, 0, 1"})
    void anEntryAroundMidnightIsInExactlyOneOfTwoConsecutivePeriods(Instant at, int inSeptember, int inOctober) {
        Instant septemberStart = Instant.parse("2026-09-01T00:00:00Z");
        Instant septemberEnd = Instant.parse("2026-09-30T23:59:59.999999Z");
        Instant octoberStart = Instant.parse("2026-10-01T00:00:00Z");
        Instant octoberEnd = Instant.parse("2026-10-31T23:59:59.999999Z");
        UUID tenant = UUID.randomUUID();
        repository.saveAndFlush(posted(tenant, persistAccount(tenant), at));

        // Trial balance, by posting date: one row per side of the entry.
        assertThat(repository.sumPostedLinesGroupedByAccountAndEntryTypeBetween(tenant, septemberStart, septemberEnd))
                .hasSize(2 * inSeptember);
        assertThat(repository.sumPostedLinesGroupedByAccountAndEntryTypeBetween(tenant, octoberStart, octoberEnd))
                .hasSize(2 * inOctober);
        // Entries list, by creation date.
        assertThat(repository.findAll(
                hasTenant(tenant).and(createdFrom(septemberStart)).and(createdTo(septemberEnd)))).hasSize(inSeptember);
        assertThat(repository.findAll(
                hasTenant(tenant).and(createdFrom(octoberStart)).and(createdTo(octoberEnd)))).hasSize(inOctober);
    }

    private static JournalEntryEntity posted(UUID tenantId, UUID accountId, Instant postedAt) {
        JournalEntryEntity entity = entry(tenantId, accountId, JournalEntryStatus.POSTED, postedAt);
        entity.setPostedAt(postedAt);
        return entity;
    }

    private UUID persistAccount(UUID tenantId) {
        AccountEntity account = new AccountEntity();
        account.setId(UUID.randomUUID());
        account.setTenantId(tenantId);
        account.setName("Test account");
        account.setType(AccountType.ASSET);
        account.setCurrencyCode("XAF");
        account.setActive(true);
        return accountRepository.save(account).getId();
    }

    private static JournalEntryEntity entry(UUID tenantId, UUID accountId, JournalEntryStatus status, Instant createdAt) {
        JournalEntryEntity entity = new JournalEntryEntity();
        entity.setId(UUID.randomUUID());
        entity.setTenantId(tenantId);
        entity.setLines(List.of(line(tenantId, accountId, BigDecimal.valueOf(100), EntryType.DEBIT),
                line(tenantId, accountId, BigDecimal.valueOf(100), EntryType.CREDIT)));
        entity.setDescription("Test entry");
        entity.setCreatedAt(createdAt);
        entity.setCreatedBy(UUID.randomUUID());
        entity.setStatus(status);
        return entity;
    }

    private static JournalEntryLineEmbeddable line(UUID tenantId, UUID accountId, BigDecimal amount, EntryType entryType) {
        JournalEntryLineEmbeddable line = new JournalEntryLineEmbeddable();
        line.setTenantId(tenantId);
        line.setAccountId(accountId);
        line.setAmount(amount);
        line.setCurrencyCode("XAF");
        line.setEntryType(entryType);
        return line;
    }
}