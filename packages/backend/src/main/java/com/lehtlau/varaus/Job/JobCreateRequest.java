package com.lehtlau.varaus.Job;

import java.time.Instant;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class JobCreateRequest {

    @NotEmpty(message = "Type cannot be empty")
    @Size(max = 64, message = "Type cannot be larger than 64 characters")
    private String type;

    // ISO-8601 e.g. "2026-12-05T08:00:00Z"
    @NotNull(message = "jobStartTime is required")
    private Instant jobStartTime;

    @NotNull(message = "jobEndTime is required")
    private Instant jobEndTime;

    @AssertTrue(message = "jobEndTime must be after jobStartTime")
    private boolean isTimeRangeValid() {
        return jobStartTime == null || jobEndTime == null || jobEndTime.isAfter(jobStartTime);
    }
}
