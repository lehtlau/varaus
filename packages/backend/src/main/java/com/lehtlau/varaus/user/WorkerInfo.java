package com.lehtlau.varaus.user;

/**
 * The parts of a worker an admin needs when planning jobs: no password or account internals.
 */
public record WorkerInfo(long id, String username, String name, String email) {

    public static WorkerInfo from(User user) {
        return new WorkerInfo(user.getId(), user.getUsername(), user.getName(), user.getEmail());
    }
}
