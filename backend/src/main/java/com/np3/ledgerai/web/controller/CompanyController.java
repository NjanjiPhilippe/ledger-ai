package com.np3.ledgerai.web.controller;

import com.np3.ledgerai.application.company.command.useCase.NameCompanyUseCase;
import com.np3.ledgerai.web.dto.company.CompanyResponse;
import com.np3.ledgerai.web.dto.company.NameCompanyRequest;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/company")
@RequiredArgsConstructor
public class CompanyController {

    private final NameCompanyUseCase nameCompanyUseCase;

    @Operation(summary = "Name the signed-in administrator's company",
            description = "The company is the one of the access token. Its name is read from GET /api/v1/me.")
    @PutMapping
    public CompanyResponse name(@Valid @RequestBody NameCompanyRequest request) {
        var company = nameCompanyUseCase.execute(request.name());
        return new CompanyResponse(company.id().value(), company.name());
    }
}
