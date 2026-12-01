package com.lehtlau.varaus.Job;

/** The worker already has a job that overlaps the one they were being assigned to. */
public class WorkerUnavailableException extends Exception {

    public WorkerUnavailableException() {
        super("The worker already has a job during this time.");
    }
}
