package com.np3.ledgerai.domain.model;

import com.np3.ledgerai.domain.valueobject.TenantId;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

class CompanyTest {

    private static final TenantId ID = TenantId.of(UUID.randomUUID());

    @Test
    void theNameIsStripped() {
        assertThat(new Company(ID, "  Acme SARL ").name()).isEqualTo("Acme SARL");
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void aCompanyHasAName(String name) {
        assertThatIllegalArgumentException().isThrownBy(() -> new Company(ID, name));
    }

    @Test
    void aNameThatDoesNotFitIsRefused() {
        assertThat(new Company(ID, "a".repeat(120)).name()).hasSize(120);
        assertThatIllegalArgumentException().isThrownBy(() -> new Company(ID, "a".repeat(121)));
    }
}
