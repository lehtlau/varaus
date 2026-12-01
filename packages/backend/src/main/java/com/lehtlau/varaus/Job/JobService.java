package com.lehtlau.varaus.Job;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.lehtlau.varaus.site.Site;
import com.lehtlau.varaus.user.User;

@Service
public class JobService {

    @Autowired
    private JobRepository jobRepository;

    /**
     * Creates a job for the given site. Ownership of the site must be checked by the caller.
     */
    public Job createJob(Site site, JobCreateRequest request) {
        Job job = new Job(request.getType(), site.getId(),
                Timestamp.from(request.getJobStartTime()), Timestamp.from(request.getJobEndTime()));
        return jobRepository.save(job);
    }

    /**
     * Hours each worker has jobs for within [from, to), keyed by worker id. A job that crosses a
     * boundary only counts for the part inside the range. Workers with no hours are left out.
     */
    public Map<Long, Double> hoursByWorker(Instant from, Instant to) {
        Map<Long, Double> hours = new HashMap<>();
        for (Job job : jobRepository.findTakenBetween(Timestamp.from(from), Timestamp.from(to))) {
            Instant start = max(job.getJobStartTime().toInstant(), from);
            Instant end = min(job.getJobEndTime().toInstant(), to);
            double h = Duration.between(start, end).toMinutes() / 60.0;
            hours.merge(job.getWorkerId(), h, Double::sum);
        }
        return hours;
    }

    private static Instant max(Instant a, Instant b) {
        return a.isAfter(b) ? a : b;
    }

    private static Instant min(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }

    /** Total and open job counts per client id. Clients with no jobs are left out. */
    public Map<Long, ClientJobCounts> countJobsByClient() {
        Map<Long, ClientJobCounts> counts = new HashMap<>();
        for (ClientJobCounts c : jobRepository.countByClient()) {
            counts.put(c.clientId(), c);
        }
        return counts;
    }

    public List<Job> getAllJobs() {
        return jobRepository.findAllByOrderByJobStartTimeAsc();
    }

    public List<Job> getAvailableJobs() {
        return jobRepository.findByWorkerIdIsNullOrderByJobStartTimeAsc();
    }

    public List<Job> getJobsForWorker(User worker) {
        return jobRepository.findByWorkerIdOrderByJobStartTimeAsc(worker.getId());
    }

    public List<Job> getJobsForSite(long siteId) {
        return jobRepository.findBySiteIdOrderByJobStartTimeAsc(siteId);
    }

    /**
     * Checks whether the user is free during [from, to), meaning none of the jobs they have taken
     * overlap that range. Back-to-back jobs are allowed: a job ending at {@code from} doesn't block.
     *
     * @throws IllegalArgumentException if from is not before to
     */
    public boolean isUserAvailable(long userId, Timestamp from, Timestamp to) {
        if (!from.before(to)) {
            throw new IllegalArgumentException("Start of the time range must be before its end.");
        }
        return !jobRepository.hasJobBetween(userId, from, to);
    }

    /**
     * Assigns the job to the worker, replacing any current worker. Whether the user is a worker
     * must be checked by the caller.
     *
     * @return the updated job, or empty if the job doesn't exist
     * @throws WorkerUnavailableException if the worker has another job overlapping this one
     */
    @Transactional
    public Optional<Job> assignWorker(long jobId, long workerId) throws WorkerUnavailableException {
        Optional<Job> found = jobRepository.findByIdForUpdate(jobId);
        if (found.isEmpty()) {
            return found;
        }
        Job job = found.get();
        if (job.getWorkerId() != null && job.getWorkerId() == workerId) {
            return found;
        }
        // The job isn't the worker's yet, so any overlap found is with one of their other jobs
        if (!isUserAvailable(workerId, job.getJobStartTime(), job.getJobEndTime())) {
            throw new WorkerUnavailableException();
        }
        job.setWorkerId(workerId);
        job.setStatus(Job.STATUS_TAKEN);
        return Optional.of(jobRepository.save(job));
    }

    /**
     * Removes the worker from the job and opens it for taking again. Does nothing if it's already open.
     *
     * @return the updated job, or empty if the job doesn't exist
     */
    @Transactional
    public Optional<Job> removeWorker(long jobId) {
        return jobRepository.findByIdForUpdate(jobId).map(job -> {
            job.setWorkerId(null);
            job.setStatus(Job.STATUS_AVAILABLE);
            return jobRepository.save(job);
        });
    }

    public Optional<Job> getJob(long jobId) {
        return jobRepository.findById(jobId);
    }

    public boolean jobExists(long jobId) {
        return jobRepository.existsById(jobId);
    }

    /**
     * Atomically assigns the job to the worker.
     *
     * @return the updated job, or empty if the job doesn't exist or has already been taken
     */
    @Transactional
    public Optional<Job> takeJob(long jobId, User worker) {
        if (jobRepository.takeIfAvailable(jobId, worker.getId()) == 0) {
            return Optional.empty();
        }
        return jobRepository.findById(jobId);
    }
}
