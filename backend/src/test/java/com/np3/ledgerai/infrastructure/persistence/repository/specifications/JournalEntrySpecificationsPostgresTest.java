package com.np3.ledgerai.infrastructure.persistence.repository.specifications;

import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;

/**
 * The same filters on a real PostgreSQL: how an instant is rounded to the column's microseconds, which decides the
 * period of an entry posted around midnight, is up to the database and its driver. Runs under the same condition as
 * JournalImmutabilityPostgresTest, which says how to provide the database.
 */
@DataJpaTest(properties = {
        "spring.test.database.replace=none",
        "spring.datasource.url=${LEDGERAI_TEST_POSTGRES_URL}",
        "spring.datasource.username=${LEDGERAI_TEST_POSTGRES_USER:ledgerai}",
        "spring.datasource.password=${LEDGERAI_TEST_POSTGRES_PASSWORD:ledgerai}"})
@EnabledIfEnvironmentVariable(named = "LEDGERAI_TEST_POSTGRES_URL", matches = ".+")
class JournalEntrySpecificationsPostgresTest extends JournalEntrySpecificationsTest {
}
