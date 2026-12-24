package com.np3.ledgerai.application.company.command.useCase;

import com.np3.ledgerai.domain.model.Company;
import com.np3.ledgerai.domain.port.CompanyRepository;
import com.np3.ledgerai.domain.port.TenantContext;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Names the administrator's own company, for the first time or again. It takes no identifier: the company is always
 * the one of the access token, so there is no way to ask for another one.
 */
@Service
public class NameCompanyUseCase {

    private final CompanyRepository companyRepository;
    private final TenantContext tenantContext;

    public NameCompanyUseCase(CompanyRepository companyRepository, TenantContext tenantContext) {
        this.companyRepository = companyRepository;
        this.tenantContext = tenantContext;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public Company execute(String name) {
        return companyRepository.save(new Company(tenantContext.currentTenantId(), name));
    }
}
