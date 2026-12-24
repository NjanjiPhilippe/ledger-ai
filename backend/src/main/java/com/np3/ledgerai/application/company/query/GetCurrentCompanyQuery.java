package com.np3.ledgerai.application.company.query;

import com.np3.ledgerai.domain.model.Company;
import com.np3.ledgerai.domain.port.CompanyRepository;
import com.np3.ledgerai.domain.port.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/** The signed-in user's own company; empty until an administrator has named it. */
@Service
public class GetCurrentCompanyQuery {

    private final CompanyRepository companyRepository;
    private final TenantContext tenantContext;

    public GetCurrentCompanyQuery(CompanyRepository companyRepository, TenantContext tenantContext) {
        this.companyRepository = companyRepository;
        this.tenantContext = tenantContext;
    }

    @Transactional(readOnly = true)
    public Optional<Company> execute() {
        return companyRepository.findById(tenantContext.currentTenantId());
    }
}
