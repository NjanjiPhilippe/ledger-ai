package com.np3.ledgerai.domain.port;

import com.np3.ledgerai.domain.model.Company;
import com.np3.ledgerai.domain.valueobject.TenantId;

import java.util.Optional;

public interface CompanyRepository {

    Optional<Company> findById(TenantId id);

    /** Creates the company, or replaces its name. */
    Company save(Company company);
}
