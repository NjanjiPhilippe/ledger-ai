package com.np3.ledgerai.infrastructure.persistence.mappers;

import com.np3.ledgerai.domain.model.JournalEntry;
import com.np3.ledgerai.domain.valueobject.AccountId;
import com.np3.ledgerai.domain.valueobject.JournalEntryId;
import com.np3.ledgerai.domain.valueobject.Money;
import com.np3.ledgerai.domain.valueobject.TenantId;
import com.np3.ledgerai.domain.valueobject.TransactionLine;
import com.np3.ledgerai.domain.valueobject.UserId;
import com.np3.ledgerai.infrastructure.persistence.Entity.JournalEntryEntity;
import com.np3.ledgerai.infrastructure.persistence.Entity.JournalEntryLineEmbeddable;

import java.util.Currency;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

public final class JournalEntryMapper {
    private JournalEntryMapper() {
    }

    public static JournalEntry toDomain(JournalEntryEntity entity) {
        List<TransactionLine> lines = entity.getLines().stream()
                .map(JournalEntryMapper::toDomainLine)
                .collect(Collectors.toList());

        JournalEntryId reversalOfId = entity.getReversalOfId() == null
                ? null
                : JournalEntryId.of(entity.getReversalOfId());

        return JournalEntry.reconstitute(
                JournalEntryId.of(entity.getId()),
                TenantId.of(entity.getTenantId()),
                lines,
                entity.getDescription(),
                entity.getCreatedAt(),
                UserId.of(entity.getCreatedBy()),
                reversalOfId,
                entity.getStatus(),
                entity.getPostedAt());
    }

    public static JournalEntryEntity toEntity(JournalEntry journalEntry) {
        List<JournalEntryLineEmbeddable> lines = journalEntry.lines().stream()
                .map(line -> toEmbeddableLine(journalEntry.tenantId(), line))
                .collect(Collectors.toList());

        UUID reversalOfId = journalEntry.reversalOfId() == null ? null : journalEntry.reversalOfId().value();

        return new JournalEntryEntity(
                journalEntry.id().value(),
                journalEntry.tenantId().value(),
                lines,
                journalEntry.description(),
                journalEntry.createdAt(),
                journalEntry.createdBy().value(),
                journalEntry.status(),
                journalEntry.postedAt(),
                reversalOfId);
    }

    private static TransactionLine toDomainLine(JournalEntryLineEmbeddable line) {
        Currency currency = Currency.getInstance(line.getCurrencyCode());
        Money amount = Money.of(line.getAmount(), currency);
        return new TransactionLine(AccountId.of(line.getAccountId()), amount, line.getEntryType());
    }

    private static JournalEntryLineEmbeddable toEmbeddableLine(TenantId tenantId, TransactionLine line) {
        return new JournalEntryLineEmbeddable(
                tenantId.value(),
                line.accountId().value(),
                line.amount().amount(),
                line.amount().currency().getCurrencyCode(),
                line.entryType());
    }
}
