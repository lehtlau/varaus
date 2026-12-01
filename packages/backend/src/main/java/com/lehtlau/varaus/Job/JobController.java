package com.lehtlau.varaus.Job;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.lehtlau.varaus.site.SiteInfo;
import com.lehtlau.varaus.site.SiteService;
import com.lehtlau.varaus.user.User;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

    @Autowired
    private JobService jobService;

    @Autowired
    private SiteService siteService;

    @GetMapping
    @PreAuthorize("hasRole('USER')")
    public List<Job> getAvailableJobs() {
        return jobService.getAvailableJobs();
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('USER')")
    public List<Job> getMyJobs(@AuthenticationPrincipal User worker) {
        return jobService.getJobsForWorker(worker);
    }

    /**
     * Sites of the jobs the worker can see (open jobs and their own), sorted by name.
     */
    @GetMapping("/sites")
    @PreAuthorize("hasRole('USER')")
    public List<SiteInfo> getJobSites(@AuthenticationPrincipal User worker) {
        Set<Long> siteIds = Stream.concat(jobService.getAvailableJobs().stream(),
                jobService.getJobsForWorker(worker).stream())
                .map(Job::getSiteId)
                .collect(Collectors.toSet());
        return siteService.getSites(siteIds).stream()
                .map(SiteInfo::from)
                .sorted(Comparator.comparing(SiteInfo::name))
                .toList();
    }

    /**
     * Site details for a job the worker can see: an open job or one they have taken.
     * Other jobs are reported as not found so their existence isn't revealed.
     */
    @GetMapping("/{jobId}/site")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<?> getJobSite(@PathVariable long jobId, @AuthenticationPrincipal User worker) {
        Optional<SiteInfo> site = jobService.getJob(jobId)
                .filter(job -> job.getWorkerId() == null || job.getWorkerId() == worker.getId())
                .flatMap(job -> siteService.getSite(job.getSiteId()))
                .map(SiteInfo::from);
        if (site.isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Job not found"), HttpStatus.NOT_FOUND);
        }
        return new ResponseEntity<>(site.get(), HttpStatus.OK);
    }

    @PostMapping("/{jobId}/take")
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<?> takeJob(@PathVariable long jobId, @AuthenticationPrincipal User worker) {
        Optional<Job> target = jobService.getJob(jobId);
        if (target.isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Job not found"), HttpStatus.NOT_FOUND);
        }
        if (target.get().getWorkerId() != null) {
            return new ResponseEntity<>(Map.of("message", "Job has already been taken"), HttpStatus.CONFLICT);
        }
        // A worker can't be in two places at once: refuse jobs that overlap one they already have
        if (!jobService.isUserAvailable(worker.getId(), target.get().getJobStartTime(),
                target.get().getJobEndTime())) {
            return new ResponseEntity<>(Map.of("message", "You already have a job during this time"),
                    HttpStatus.FORBIDDEN);
        }

        Optional<Job> job = jobService.takeJob(jobId, worker);
        if (job.isPresent()) {
            return new ResponseEntity<>(job.get(), HttpStatus.OK);
        }
        // Someone else took it between the checks above and the update
        return new ResponseEntity<>(Map.of("message", "Job has already been taken"), HttpStatus.CONFLICT);
    }
}
