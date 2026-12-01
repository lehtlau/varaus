package com.lehtlau.varaus.site;

import java.time.Instant;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class SiteCreateRequest {

    @NotEmpty(message = "Name cannot be empty")
    @Size(max = 128, message = "Name cannot be larger than 128 characters")
    private String name;

    @NotEmpty(message = "Address cannot be empty")
    @Size(max = 255, message = "Address cannot be larger than 255 characters")
    private String address;

    // Optional, ISO-8601 e.g. "2026-12-05T08:00:00Z"
    private Instant jobStartTime;
    private Instant jobEndTime;

    @AssertTrue(message = "jobEndTime must be after jobStartTime")
    private boolean isTimeRangeValid() {
        return jobStartTime == null || jobEndTime == null || jobEndTime.isAfter(jobStartTime);
    }
}
