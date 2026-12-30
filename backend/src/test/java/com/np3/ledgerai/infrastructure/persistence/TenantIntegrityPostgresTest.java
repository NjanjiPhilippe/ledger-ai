package com.np3.ledgerai.infrastructure.persistence;

import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.test.context.TestPropertySource;

/** {@link TenantIntegrityTest} on a real PostgreSQL, provided as for {@link JournalImmutabilityPostgresTest}. */
@TestPropertySource(properties = {
        "spring.test.database.replace=none",
        "spring.datasource.url=${LEDGERAI_TEST_POSTGRES_URL}",
        "spring.datasource.username=${LEDGERAI_TEST_POSTGRES_USER:ledgerai}",
        "spring.datasource.password=${LEDGERAI_TEST_POSTGRES_PASSWORD:ledgerai}"})
@EnabledIfEnvironmentVariable(named = "LEDGERAI_TEST_POSTGRES_URL", matches = ".+")
class TenantIntegrityPostgresTest extends TenantIntegrityTest {
}
