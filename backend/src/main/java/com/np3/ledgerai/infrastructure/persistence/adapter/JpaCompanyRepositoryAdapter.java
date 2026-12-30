package com.np3.ledgerai.infrastructure.persistence.adapter;

import com.np3.ledgerai.domain.model.Company;
import com.np3.ledgerai.domain.port.CompanyRepository;
import com.np3.ledgerai.domain.valueobject.TenantId;
import com.np3.ledgerai.infrastructure.persistence.Entity.CompanyEntity;
import com.np3.ledgerai.infrastructure.persistence.repository.CompanyJpaRepository;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class JpaCompanyRepositoryAdapter implements CompanyRepository {

    private final CompanyJpaRepository jpaRepository;

    public JpaCompanyRepositoryAdapter(CompanyJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Optional<Company> findById(TenantId id) {
        return jpaRepository.findById(id.value()).map(JpaCompanyRepositoryAdapter::toDomain);
    }

    @Override
    public Company save(Company company) {
        return toDomain(jpaRepository.save(new CompanyEntity(company.id().value(), company.name())));
    }

    private static Company toDomain(CompanyEntity entity) {
        return new Company(TenantId.of(entity.getId()), entity.getName());
    }
}
