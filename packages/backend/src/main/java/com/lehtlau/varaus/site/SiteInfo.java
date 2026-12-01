package com.lehtlau.varaus.site;

/**
 * The parts of a site a worker may see for a job: no owner or other internal fields.
 */
public record SiteInfo(long id, String name, String address) {

    public static SiteInfo from(Site site) {
        return new SiteInfo(site.getId(), site.getName(), site.getAddress());
    }
}
