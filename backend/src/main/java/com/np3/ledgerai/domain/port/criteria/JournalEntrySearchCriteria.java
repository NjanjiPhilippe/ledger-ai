package com.np3.ledgerai.domain.port.criteria;

import com.np3.ledgerai.domain.model.JournalEntryStatus;

import java.time.Instant;
import java.util.UUID;

/**
 * Every field is optional: a null one does not filter.
 *
 * @param text      words the description contains, case ignored
 * @param accountId an account that one of the entry's lines is on
 */
public record JournalEntrySearchCriteria(JournalEntryStatus status, Instant createdFrom, Instant createdTo,
                                         String text, UUID accountId) {

    public JournalEntrySearchCriteria(JournalEntryStatus status, Instant createdFrom, Instant createdTo) {
        this(status, createdFrom, createdTo, null, null);
    }
}
