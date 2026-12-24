package com.np3.ledgerai.web.dto.company;

import com.np3.ledgerai.domain.model.Company;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record NameCompanyRequest(
        @NotBlank(message = "Name is required")
        @Size(max = Company.MAX_NAME_LENGTH, message = "Name is too long")
        String name) {
}
