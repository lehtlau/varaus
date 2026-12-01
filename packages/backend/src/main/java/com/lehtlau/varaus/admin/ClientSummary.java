package com.lehtlau.varaus.admin;

import com.lehtlau.varaus.user.User;

/**
 * A client with their number of sites, all jobs ever posted for those sites, and the jobs still
 * open (no worker yet).
 */
public record ClientSummary(long id, String username, String name, String email,
        long sites, long totalJobs, long openJobs) {

    public static ClientSummary from(User user, long sites, long totalJobs, long openJobs) {
        return new ClientSummary(user.getId(), user.getUsername(), user.getName(), user.getEmail(),
                sites, totalJobs, openJobs);
    }
}
