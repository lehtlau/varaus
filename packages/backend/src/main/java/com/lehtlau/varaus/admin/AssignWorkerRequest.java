package com.lehtlau.varaus.admin;

import jakarta.validation.constraints.NotNull;

public record AssignWorkerRequest(@NotNull(message = "workerId is required") Long workerId) {
}
