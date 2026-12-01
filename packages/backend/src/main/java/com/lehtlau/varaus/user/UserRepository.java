package com.lehtlau.varaus.user;
import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {
    public Optional<User> findByUsername(String username);

    public boolean existsByUsername(String username);

    public User findByEmail(String email);

    public List<User> findByRoleOrderByNameAsc(Role role);

    /**
     * Users with the given role who have no taken job overlapping [from, to). Uses the same overlap
     * rule as JobRepository.hasJobBetween, so back-to-back jobs don't count as a conflict.
     */
    @Query("SELECT u FROM User u WHERE u.role = :role AND NOT EXISTS ("
            + "SELECT j FROM Job j WHERE j.workerId = u.id AND j.jobStartTime < :to AND j.jobEndTime > :from) "
            + "ORDER BY u.name")
    public List<User> findFreeBetween(@Param("role") Role role,
            @Param("from") Timestamp from, @Param("to") Timestamp to);

}
