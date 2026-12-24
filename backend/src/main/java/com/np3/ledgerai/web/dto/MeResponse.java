package com.np3.ledgerai.web.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.UUID;

/**
 * The response that the frontend gets when asking for the current user.
 * Plain identifiers, not the domain value objects, so the JSON is { "userId": "…", "tenantId": "…", … }.
 */
public record MeResponse(UUID userId, UUID tenantId,
                         @Schema(types = {"string", "null"}, description = "Null until an administrator has named the company")
                         String companyName) {
}
