package com.lehtlau.varaus.site;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.lehtlau.varaus.Job.Job;
import com.lehtlau.varaus.Job.JobCreateRequest;
import com.lehtlau.varaus.Job.JobService;
import com.lehtlau.varaus.user.User;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/sites")
public class SiteController {

    @Autowired
    private SiteService siteService;

    @Autowired
    private JobService jobService;

    @GetMapping
    @PreAuthorize("hasRole('CLIENT')")
    public List<Site> getOwnSites(@AuthenticationPrincipal User client) {
        return siteService.getOwnedSites(client);
    }

    @GetMapping("/{siteId}/jobs")
    @PreAuthorize("hasRole('CLIENT')")
    public ResponseEntity<?> getSiteJobs(@PathVariable long siteId, @AuthenticationPrincipal User client) {
        if (siteService.getOwnedSite(siteId, client).isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Site not found"), HttpStatus.NOT_FOUND);
        }
        return new ResponseEntity<>(jobService.getJobsForSite(siteId), HttpStatus.OK);
    }

    @PostMapping
    @PreAuthorize("hasRole('CLIENT')")
    public ResponseEntity<Site> createSite(@Valid @RequestBody SiteCreateRequest request,
            @AuthenticationPrincipal User client) {
        Site site = siteService.createSite(request, client);
        return new ResponseEntity<>(site, HttpStatus.CREATED);
    }

    @PostMapping("/{siteId}/jobs")
    @PreAuthorize("hasRole('CLIENT')")
    public ResponseEntity<?> createJob(@PathVariable long siteId, @Valid @RequestBody JobCreateRequest request,
            @AuthenticationPrincipal User client) {
        // Sites owned by other clients are reported as not found so their existence isn't revealed
        Optional<Site> site = siteService.getOwnedSite(siteId, client);
        if (site.isEmpty()) {
            return new ResponseEntity<>(Map.of("message", "Site not found"), HttpStatus.NOT_FOUND);
        }
        Job job = jobService.createJob(site.get(), request);
        return new ResponseEntity<>(job, HttpStatus.CREATED);
    }
}
