package com.np3.ledgerai.infrastructure.tenancy;

import com.np3.ledgerai.domain.valueobject.TenantId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTenantContextTest {

    private final JwtTenantContext context = new JwtTenantContext();

    @AfterEach
    void signOut() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void theTenantIsTheOneNamedByTheToken() {
        UUID company = UUID.randomUUID();
        signInWithClaim(company.toString());

        assertThat(context.currentTenantId()).isEqualTo(TenantId.of(company));
    }

    @Test
    void aTokenWithoutACompanyIsRefused() {
        signInWithClaim(null);
        assertRefused();
    }

    @Test
    void aCompanyThatIsNotAnIdentifierIsRefused() {
        signInWithClaim("not-a-uuid");
        assertRefused();
    }

    @Test
    void severalCompaniesAreRefusedRatherThanPickingOne() {
        signInWithClaim(List.of(UUID.randomUUID().toString(), UUID.randomUUID().toString()));
        assertRefused();
    }

    @Test
    void nobodySignedInMeansNoTenant() {
        assertRefused();
    }

    private void assertRefused() {
        assertThatThrownBy(context::currentTenantId).isInstanceOf(AccessDeniedException.class);
    }

    private static void signInWithClaim(Object tenant) {
        Jwt.Builder jwt = Jwt.withTokenValue("token").header("alg", "none").subject(UUID.randomUUID().toString());
        if (tenant != null) {
            jwt.claim(JwtTenantContext.TENANT_CLAIM, tenant);
        }
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt.build()));
    }
}
