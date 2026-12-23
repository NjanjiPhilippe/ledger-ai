package com.np3.ledgerai.infrastructure.tenancy;

import com.np3.ledgerai.domain.port.TenantContext;
import com.np3.ledgerai.domain.valueobject.TenantId;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * The tenant is the company named by the {@code tenant_id} claim of the validated access token: one company per user.
 *
 * <p>There is no default. A token without a usable claim is refused (403), because falling back to some tenant
 * would show one company's books to somebody else. The claim is only as trustworthy as the attribute behind it, so
 * users must not be able to edit {@code tenant_id} in Keycloak (guarded by {@code KeycloakRealmFileTest}).
 */
@Component
public class JwtTenantContext implements TenantContext {

    static final String TENANT_CLAIM = "tenant_id";

    @Override
    public TenantId currentTenantId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof Jwt jwt)
                || !(jwt.getClaims().get(TENANT_CLAIM) instanceof String claim)) {
            throw noCompany();
        }
        try {
            return TenantId.of(UUID.fromString(claim));
        } catch (IllegalArgumentException notAUuid) {
            throw noCompany();
        }
    }

    private static AccessDeniedException noCompany() {
        return new AccessDeniedException("This user is not attached to a company");
    }
}
