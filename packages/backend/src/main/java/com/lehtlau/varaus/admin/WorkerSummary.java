package com.lehtlau.varaus.admin;

import com.lehtlau.varaus.user.User;

/**
 * A worker with the hours they worked in the previous calendar week and month.
 */
public record WorkerSummary(long id, String username, String name, String email,
        double hoursLastWeek, double hoursLastMonth) {

    public static WorkerSummary from(User user, double hoursLastWeek, double hoursLastMonth) {
        return new WorkerSummary(user.getId(), user.getUsername(), user.getName(), user.getEmail(),
                hoursLastWeek, hoursLastMonth);
    }
}
