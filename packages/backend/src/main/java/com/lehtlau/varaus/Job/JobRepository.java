package com.lehtlau.varaus.Job;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface JobRepository extends JpaRepository<Job, Long> {

    public List<Job> findAllByOrderByJobStartTimeAsc();

    public List<Job> findByWorkerIdIsNullOrderByJobStartTimeAsc();

    public List<Job> findByWorkerIdOrderByJobStartTimeAsc(long workerId);

    public List<Job> findBySiteIdOrderByJobStartTimeAsc(long siteId);

    /**
     * Loads the job and locks its row until the transaction ends, so concurrent changes to the
     * same job (an admin assigning, a worker taking it) wait for each other instead of interleaving.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT j FROM Job j WHERE j.id = :id")
    public Optional<Job> findByIdForUpdate(@Param("id") long id);

    /** Job totals per client (via the owning site). Clients with no jobs are not included. */
    @Query("SELECT new com.lehtlau.varaus.Job.ClientJobCounts(s.clientId, COUNT(j), "
            + "SUM(CASE WHEN j.workerId IS NULL THEN 1L ELSE 0L END)) "
            + "FROM Job j JOIN Site s ON s.id = j.siteId GROUP BY s.clientId")
    public List<ClientJobCounts> countByClient();

    /** Taken jobs that overlap [from, to), including ones only partly inside it. */
    @Query("SELECT j FROM Job j WHERE j.workerId IS NOT NULL "
            + "AND j.jobStartTime < :to AND j.jobEndTime > :from")
    public List<Job> findTakenBetween(@Param("from") Timestamp from, @Param("to") Timestamp to);

    /**
     * Whether the worker has taken any job that overlaps the range [from, to). A job that ends
     * exactly when the range starts (or starts exactly when it ends) does not count as overlapping.
     */
    @Query("SELECT COUNT(j) > 0 FROM Job j WHERE j.workerId = :workerId "
            + "AND j.jobStartTime < :to AND j.jobEndTime > :from")
    public boolean hasJobBetween(@Param("workerId") long workerId,
            @Param("from") Timestamp from, @Param("to") Timestamp to);

    /**
     * Assigns the job to the worker only if nobody has taken it yet. Done as a single conditional
     * UPDATE so that concurrent requests can't both succeed: the database lets exactly one through.
     *
     * @return 1 if the job was taken, 0 if it doesn't exist or was already taken
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Job j SET j.workerId = :workerId, j.status = '" + Job.STATUS_TAKEN + "' "
            + "WHERE j.id = :jobId AND j.workerId IS NULL")
    public int takeIfAvailable(@Param("jobId") long jobId, @Param("workerId") long workerId);

}
