package com.lehtlau.varaus.Job;

/** How many jobs a client has across all their sites, and how many of those are still open. */
public record ClientJobCounts(Long clientId, Long total, Long open) {
}
