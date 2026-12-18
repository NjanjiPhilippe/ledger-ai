package com.np3.ledgerai.web.controller;

import com.np3.ledgerai.application.reporting.query.GetTrialBalanceQuery;
import com.np3.ledgerai.web.dto.reporting.TrialBalanceResponse;
import com.np3.ledgerai.web.mapper.TrialBalanceWebMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/reports")
@RequiredArgsConstructor
@Tag(name = "Reports", description = "Financial reports derived from the balance projection")
public class ReportingController {

    private final GetTrialBalanceQuery getTrialBalanceQuery;

    @Operation(summary = "Trial balance",
            description = "Debits, credits and normal-side balance per account. `balanced` must be true if the ledger "
                    + "is consistent. `from` and `to` (both inclusive, optional) keep the entries posted in that "
                    + "period; `to` alone gives the position as of that instant.")
    @GetMapping("/trial-balance")
    public ResponseEntity<TrialBalanceResponse> trialBalance(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to) {
        var trialBalance = getTrialBalanceQuery.execute(from, to);
        return ResponseEntity.ok(TrialBalanceWebMapper.toResponse(trialBalance));
    }
}