package com.np3.ledgerai.infrastructure.persistence.repository.specifications;

import com.np3.ledgerai.domain.model.JournalEntryStatus;
import com.np3.ledgerai.infrastructure.persistence.Entity.JournalEntryEntity;
import com.np3.ledgerai.infrastructure.persistence.Entity.JournalEntryLineEmbeddable;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

public final class JournalEntrySpecifications {

    private JournalEntrySpecifications() {
    }

    public static Specification<JournalEntryEntity> hasTenant(UUID tenantId) {
        return (root, query, cb) -> cb.equal(root.get("tenantId"), tenantId);
    }

    public static Specification<JournalEntryEntity> hasStatus(JournalEntryStatus status) {
        return (root, query, cb) -> status == null ? null : cb.equal(root.get("status"), status);
    }

    public static Specification<JournalEntryEntity> createdFrom(Instant from) {
        return (root, query, cb) -> from == null ? null : cb.greaterThanOrEqualTo(root.get("createdAt"), from);
    }

    public static Specification<JournalEntryEntity> createdTo(Instant to) {
        return (root, query, cb) -> to == null ? null : cb.lessThanOrEqualTo(root.get("createdAt"), to);
    }

    /** Case-insensitive; the LIKE wildcards typed by the user are matched literally. */
    public static Specification<JournalEntryEntity> descriptionContains(String text) {
        return (root, query, cb) -> {
            if (text == null || text.isBlank()) {
                return null;
            }
            String escaped = text.strip().toLowerCase(Locale.ROOT)
                    .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
            return cb.like(cb.lower(root.get("description")), "%" + escaped + "%", '\\');
        };
    }

    /** Entries with at least one line on the account. A subquery, so an entry is never listed twice. */
    public static Specification<JournalEntryEntity> hasLineOnAccount(UUID accountId) {
        return (root, query, cb) -> {
            if (accountId == null) {
                return null;
            }
            Subquery<UUID> withLine = query.subquery(UUID.class);
            Root<JournalEntryEntity> entry = withLine.from(JournalEntryEntity.class);
            Join<JournalEntryEntity, JournalEntryLineEmbeddable> line = entry.join("lines");
            withLine.select(entry.get("id"))
                    .where(cb.equal(entry.get("id"), root.get("id")), cb.equal(line.get("accountId"), accountId));
            return cb.exists(withLine);
        };
    }
}
