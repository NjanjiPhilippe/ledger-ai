package com.np3.ledgerai.domain.model;

import com.np3.ledgerai.domain.valueobject.TenantId;

import java.util.Objects;

/** The company behind a tenant. Its identifier is the tenant's; the name is what people read. */
public record Company(TenantId id, String name) {

    public static final int MAX_NAME_LENGTH = 120;

    public Company {
        Objects.requireNonNull(id, "id");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Company name must not be blank");
        }
        name = name.strip();
        if (name.length() > MAX_NAME_LENGTH) {
            throw new IllegalArgumentException("Company name must not exceed " + MAX_NAME_LENGTH + " characters");
        }
    }
}
