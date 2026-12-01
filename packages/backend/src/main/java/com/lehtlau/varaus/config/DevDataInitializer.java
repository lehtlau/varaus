package com.lehtlau.varaus.config;

import java.sql.Timestamp;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.lehtlau.varaus.Job.Job;
import com.lehtlau.varaus.Job.JobRepository;
import com.lehtlau.varaus.site.Site;
import com.lehtlau.varaus.site.SiteRepository;
import com.lehtlau.varaus.user.Role;
import com.lehtlau.varaus.user.User;
import com.lehtlau.varaus.user.UserRepository;

/**
 * Seeds development data on startup. Only active with the "dev" profile.
 *
 * <p>Creates an admin, a few workers (role USER) and clients, sites around Uusimaa for the clients,
 * and jobs from the start of last month to the end of the month after next. Full-time workers have
 * 38.5 hours of work every week (Mon–Fri), part-timers less, and each site has open jobs. Jobs are
 * generated with a fixed seed, so every start gives the same set relative to today.
 *
 * <p>Logins: admin/admin123, workers &lt;name&gt;/user123, clients &lt;name&gt;/client123.
 */
@Component
@Profile("dev")
public class DevDataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataInitializer.class);
    private static final ZoneId ZONE = ZoneId.of("Europe/Helsinki");

    /** A worker and their weekly hours in half hours (77 = 38.5 h, a full-time week). */
    private record WorkerSeed(String name, int weeklyHalfHours) {
    }

    private record SeededWorker(User user, int weeklyHalfHours) {
    }

    private static final List<WorkerSeed> WORKERS = List.of(
            new WorkerSeed("matti", 77),
            new WorkerSeed("liisa", 77),
            new WorkerSeed("juha", 60),
            new WorkerSeed("aino", 40));

    private record SiteSeed(String name, String address) {
    }

    private record ClientSeed(String name, List<SiteSeed> sites) {
    }

    private static final List<ClientSeed> CLIENTS = List.of(
            new ClientSeed("kiinteistohuolto", List.of(
                    new SiteSeed("Kallion toimisto", "Helsinginkatu 15, 00500 Helsinki"),
                    new SiteSeed("Tapiolan varasto", "Kauppamiehentie 4, 02150 Espoo"),
                    new SiteSeed("Tikkurilan liiketila", "Asematie 6, 01300 Vantaa"))),
            new ClientSeed("siivouspiste", List.of(
                    new SiteSeed("Keravan rivitalot", "Kauppakaari 10, 04200 Kerava"),
                    new SiteSeed("Järvenpään koulu", "Sibeliuksenkatu 9, 04400 Järvenpää"),
                    new SiteSeed("Porvoon vanha kaupunki", "Jokikatu 20, 06100 Porvoo"))),
            new ClientSeed("rakennuspalvelu", List.of(
                    new SiteSeed("Lohjan halli", "Laurinkatu 50, 08100 Lohja"),
                    new SiteSeed("Kirkkonummen työmaa", "Asematie 2, 02400 Kirkkonummi"))));

    /** Kinds of cleaning work; every seeded job is one of these. */
    private static final String[] JOB_TYPES = {
            "Ylläpitosiivous", // regular upkeep cleaning
            "Toimistosiivous", // office cleaning
            "Perussiivous", // thorough periodic deep clean
            "Ikkunanpesu", // window cleaning
            "Lattianhoito", // floor care: scrubbing, polishing, waxing
            "Rappusiivous", // stairwell cleaning
            "Muuttosiivous", // move-out cleaning
            "Rakennussiivous" }; // post-construction cleaning

    private final UserRepository userRepository;
    private final SiteRepository siteRepository;
    private final JobRepository jobRepository;
    private final PasswordEncoder passwordEncoder;

    public DevDataInitializer(UserRepository userRepository, SiteRepository siteRepository,
            JobRepository jobRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.siteRepository = siteRepository;
        this.jobRepository = jobRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.findByUsername("admin").isPresent()) {
            return;
        }
        userRepository.save(user("admin", "admin123", Role.ADMIN));

        List<SeededWorker> workers = new ArrayList<>();
        for (WorkerSeed seed : WORKERS) {
            User worker = userRepository.save(user(seed.name(), "user123", Role.USER));
            workers.add(new SeededWorker(worker, seed.weeklyHalfHours()));
        }

        List<Site> sites = new ArrayList<>();
        for (ClientSeed seed : CLIENTS) {
            User client = userRepository.save(user(seed.name(), "client123", Role.CLIENT));
            for (SiteSeed s : seed.sites()) {
                sites.add(siteRepository.save(new Site(s.name(), client.getId(), s.address(), null, null)));
            }
        }

        int taken = 0;
        List<Job> jobs = createJobs(sites, workers);
        for (Job job : jobs) {
            if (job.getWorkerId() != null) {
                taken++;
            }
        }
        jobRepository.saveAll(jobs);

        log.info("Dev profile: seeded admin, {} workers, {} clients, {} sites, {} jobs ({} taken)",
                workers.size(), CLIENTS.size(), sites.size(), jobs.size(), taken);
    }

    private User user(String name, String password, Role role) {
        String displayName = Character.toUpperCase(name.charAt(0)) + name.substring(1);
        return new User(name, displayName, name + "@varaus.local", passwordEncoder.encode(password), role);
    }

    /**
     * Each worker gets Monday–Friday shifts adding up to their weekly hours (38.5 for full-timers,
     * less for part-timers) every week, from the start of last month to the end of the month after
     * next. A day is either one long job or two jobs at different
     * sites with half an hour between them. On top of that, every site gets open jobs: a few past ones
     * nobody took, and upcoming ones mostly in the evenings and at weekends, when workers are free.
     */
    private static List<Job> createJobs(List<Site> sites, List<SeededWorker> workers) {
        Random random = new Random(42);
        LocalDate today = LocalDate.now(ZONE);
        LocalDate first = today.minusMonths(1).withDayOfMonth(1);
        LocalDate last = today.plusMonths(2).with(TemporalAdjusters.lastDayOfMonth());
        List<Job> jobs = new ArrayList<>();

        for (SeededWorker worker : workers) {
            for (LocalDate monday = first.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                    !monday.isAfter(last); monday = monday.plusWeeks(1)) {
                int[] dayHalfHours = weekHalfHours(random, worker.weeklyHalfHours());
                for (int d = 0; d < dayHalfHours.length; d++) {
                    LocalDate day = monday.plusDays(d);
                    if (dayHalfHours[d] > 0 && !day.isBefore(first) && !day.isAfter(last)) {
                        addWorkday(jobs, random, sites, worker.user(), day, dayHalfHours[d]);
                    }
                }
            }
        }

        int upcomingDays = (int) ChronoUnit.DAYS.between(today, last);
        int pastDays = (int) ChronoUnit.DAYS.between(first, today);
        for (Site site : sites) {
            int pastOpen = 1 + random.nextInt(2);
            for (int i = 0; i < pastOpen; i++) {
                LocalDate day = first.plusDays(random.nextInt(pastDays));
                jobs.add(job(random, site, day.atTime(9, 0), 4));
            }
            int upcomingOpen = 6 + random.nextInt(4);
            for (int i = 0; i < upcomingOpen; i++) {
                LocalDate day = today.plusDays(1 + random.nextInt(upcomingDays));
                double kind = random.nextDouble();
                if (kind < 0.4) {
                    // Weekend daytime (may land a few days past the last day, which is harmless)
                    LocalDate weekend = day.with(TemporalAdjusters.nextOrSame(DayOfWeek.SATURDAY))
                            .plusDays(random.nextInt(2));
                    jobs.add(job(random, site, weekend.atTime(8 + random.nextInt(4), 0), 3 + random.nextInt(4)));
                } else if (kind < 0.8) {
                    // Weekday evening, after the regular shifts
                    jobs.add(job(random, site, weekday(day).atTime(17 + random.nextInt(2), 30), 2 + random.nextInt(3)));
                } else {
                    // Weekday daytime: usually everyone is busy, so these show the "nobody free" case
                    jobs.add(job(random, site, weekday(day).atTime(9 + random.nextInt(4), 0), 2 + random.nextInt(3)));
                }
            }
        }
        return jobs;
    }

    /** The day itself if it's Monday–Friday, otherwise the following Monday. */
    private static LocalDate weekday(LocalDate day) {
        return day.getDayOfWeek().getValue() >= 6
                ? day.with(TemporalAdjusters.next(DayOfWeek.MONDAY))
                : day;
    }

    /**
     * One week's hours, in half hours, indexed Monday (0) to Friday (4); 0 means a day off.
     * The hours go on as few days as possible with at most 8 hours a day (a full 38.5 hour week is
     * three 7.5 hour days and two 8 hour days), spread as evenly as possible over randomly chosen
     * weekdays. So 30 hours is four 7.5 hour days and 20 hours three days of 6.5–7 hours.
     */
    private static int[] weekHalfHours(Random random, int total) {
        int workDays = Math.min(5, (total + 15) / 16);
        List<Integer> weekdays = new ArrayList<>(List.of(0, 1, 2, 3, 4));
        Collections.shuffle(weekdays, random);
        int[] days = new int[5];
        for (int i = 0; i < workDays; i++) {
            // The first (total % workDays) chosen days get the extra half hour
            days[weekdays.get(i)] = total / workDays + (i < total % workDays ? 1 : 0);
        }
        return days;
    }

    /** Adds one worker's day: a single job, or two at different sites with a 30 minute gap. */
    private static void addWorkday(List<Job> jobs, Random random, List<Site> sites, User worker,
            LocalDate day, int halfHours) {
        LocalDateTime start = day.atTime(7, 0).plusMinutes(30L * random.nextInt(3));
        if (random.nextBoolean()) {
            jobs.add(taken(random, sites, worker, start, halfHours));
            return;
        }
        int firstPart = 6 + random.nextInt(halfHours - 11);
        jobs.add(taken(random, sites, worker, start, firstPart));
        jobs.add(taken(random, sites, worker, start.plusMinutes(30L * (firstPart + 1)), halfHours - firstPart));
    }

    private static Job taken(Random random, List<Site> sites, User worker, LocalDateTime start, int halfHours) {
        Site site = sites.get(random.nextInt(sites.size()));
        ZonedDateTime from = start.atZone(ZONE);
        ZonedDateTime to = from.plusMinutes(30L * halfHours);
        Job job = new Job(JOB_TYPES[random.nextInt(JOB_TYPES.length)], site.getId(),
                Timestamp.from(from.toInstant()), Timestamp.from(to.toInstant()));
        job.setWorkerId(worker.getId());
        job.setStatus(Job.STATUS_TAKEN);
        return job;
    }

    /** An open job (no worker) at the site. */
    private static Job job(Random random, Site site, LocalDateTime start, int hours) {
        ZonedDateTime from = start.atZone(ZONE);
        return new Job(JOB_TYPES[random.nextInt(JOB_TYPES.length)], site.getId(),
                Timestamp.from(from.toInstant()), Timestamp.from(from.plusHours(hours).toInstant()));
    }
}
