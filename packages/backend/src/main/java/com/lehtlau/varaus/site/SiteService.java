package com.lehtlau.varaus.site;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.lehtlau.varaus.user.User;

@Service
public class SiteService {

    @Autowired
    private SiteRepository siteRepository;

    public Site createSite(SiteCreateRequest request, User client) {
        Site site = new Site(request.getName(), client.getId(), request.getAddress(),
                toTimestamp(request.getJobStartTime()), toTimestamp(request.getJobEndTime()));
        return siteRepository.save(site);
    }

    /**
     * Returns the site only if it exists and is owned by the given client.
     */
    public Optional<Site> getOwnedSite(long siteId, User client) {
        return siteRepository.findByIdAndClientId(siteId, client.getId());
    }

    public Optional<Site> getSite(long siteId) {
        return siteRepository.findById(siteId);
    }

    public List<Site> getSites(Collection<Long> siteIds) {
        return siteRepository.findAllById(siteIds);
    }

    public List<Site> getAllSites() {
        return siteRepository.findAll();
    }

    public List<Site> getOwnedSites(User client) {
        return siteRepository.findByClientIdOrderByIdAsc(client.getId());
    }

    private static Timestamp toTimestamp(Instant instant) {
        return instant != null ? Timestamp.from(instant) : null;
    }
}
