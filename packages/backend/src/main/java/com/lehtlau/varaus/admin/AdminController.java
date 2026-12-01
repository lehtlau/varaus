package com.lehtlau.varaus.admin;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.lehtlau.varaus.Job.ClientJobCounts;
import com.lehtlau.varaus.Job.Job;
import com.lehtlau.varaus.Job.JobService;
import com.lehtlau.varaus.Job.WorkerUnavailableException;
import com.lehtlau.varaus.site.Site;
import com.lehtlau.varaus.site.SiteService;
import com.lehtlau.varaus.user.UserService;
import com.lehtlau.varaus.user.WorkerInfo;

import jakarta.validation.Valid;

/**
 * Admin access to all work: every job, site, worker and client, which workers are free for a job, and
 * assigning or removing the worker of a job.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private static final ZoneId ZONE = ZoneId.of("Europe/Helsinki");

    @Autowired
    private JobService jobService;

    @Autowired
    private SiteService siteService;

    @Autowired
    private UserService userService;

    @GetMapping("/jobs")
    public List<Job> getAllJobs() {
        return jobService.getAllJobs();
    }

    @GetMapping("/sites")
    /** Every site with its owning client, sorted by name. */
    public List<Site> getAllSites() {
        return siteService.getAllSites().stream()
                .sorted(Comparator.comparing(Site::getName))
                .toList();
    }

    /** All clients with how many sites and jobs they have with us, and how many jobs are open. */
    @GetMapping("/clients")
    public List<ClientSummary> getClients() {
        Map<Long, Long> sites = siteService.getAllSites().stream()
                .collect(Collectors.groupingBy(Site::getClientId, Collectors.counting()));
        Map<Long, ClientJobCounts> jobs = jobService.countJobsByClient();

        return userService.getClients().stream().map(u -> {
            ClientJobCounts c = jobs.get(u.getId());
            return ClientSummary.from(u, sites.getOrDefault(u.getId(), 0L),
                    c != null ? c.total() : 0, c != null ? c.open() : 0);
        }).toList();
    }

    /**
     * All workers with the hours they worked last week (previous Monday to Sunday) and last month
     * (the previous calendar month), in Finnish time. Both periods have fully ended, so every taken
     * job in them counts as worked.
     */
    @GetMapping("/workers")
    public List<WorkerSummary> getWorkers() {
        LocalDate today = LocalDate.now(ZONE);
        LocalDate thisWeek = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate thisMonth = today.withDayOfMonth(1);
        Map<Long, Double> week = jobService.hoursByWorker(startOf(thisWeek.minusWeeks(1)), startOf(thisWeek));
        Map<Long, Double> month = jobService.hoursByWorker(startOf(thisMonth.minusMonths(1)), startOf(thisMonth));

        return userService.getWorkers().stream()
                .map(u -> WorkerSummary.from(u, week.getOrDefault(u.getId(), 0.0),
                        month.getOrDefault(u.getId(), 0.0)))
                .toList();
    }

    private static Instant startOf(LocalDate day) {
        return day.atStartOfDay(ZONE).toInstant();
    }

    /**
     * Workers who have no taken job overlapping the given job's time, i.e. who could be assigned
     * to it. For a taken job the current worker is left out, since the job itself overlaps.
     */
    @GetMapping("/jobs/{jobId}/available-workers")
    public ResponseEntity<?> getAvailableWorkers(@PathVariable long jobId) {
        Optional<Job> job = jobService.getJob(jobId);
        if (job.isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Job not found"), HttpStatus.NOT_FOUND);
        }
        List<WorkerInfo> workers = userService
                .getAvailableWorkers(job.get().getJobStartTime(), job.get().getJobEndTime())
                .stream().map(WorkerInfo::from).toList();
        return new ResponseEntity<>(workers, HttpStatus.OK);
    }

    /**
     * Assigns the job to a worker, replacing the current one if it's taken.
     * 404 if the job or worker doesn't exist, 409 if the worker has an overlapping job.
     */
    @PutMapping("/jobs/{jobId}/worker")
    public ResponseEntity<?> assignWorker(@PathVariable long jobId, @Valid @RequestBody AssignWorkerRequest request) {
        if (userService.getWorker(request.workerId()).isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Worker not found"), HttpStatus.NOT_FOUND);
        }
        try {
            Optional<Job> job = jobService.assignWorker(jobId, request.workerId());
            if (job.isEmpty()) {
                return new ResponseEntity<>(Map.of("message", "Job not found"), HttpStatus.NOT_FOUND);
            }
            return new ResponseEntity<>(job.get(), HttpStatus.OK);
        } catch (WorkerUnavailableException e) {
            return new ResponseEntity<>(Map.of("message", e.getMessage()), HttpStatus.CONFLICT);
        }
    }

    /** Removes the worker from the job so it's open again. 404 if the job doesn't exist. */
    @DeleteMapping("/jobs/{jobId}/worker")
    public ResponseEntity<?> removeWorker(@PathVariable long jobId) {
        Optional<Job> job = jobService.removeWorker(jobId);
        if (job.isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Job not found"), HttpStatus.NOT_FOUND);
        }
        return new ResponseEntity<>(job.get(), HttpStatus.OK);
    }
}
