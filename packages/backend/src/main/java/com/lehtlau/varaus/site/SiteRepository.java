package com.lehtlau.varaus.site;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SiteRepository extends JpaRepository<Site, Long> {

    public Optional<Site> findByIdAndClientId(long id, long clientId);

    public List<Site> findByClientIdOrderByIdAsc(long clientId);

}
