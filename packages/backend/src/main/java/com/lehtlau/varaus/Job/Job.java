package com.lehtlau.varaus.Job;

import java.sql.Timestamp;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Data
@NoArgsConstructor
@Table(name = "jobs")
public class Job {

    public static final String STATUS_AVAILABLE = "available";
    public static final String STATUS_TAKEN = "taken";

    public Job(String type, long siteId, Timestamp jobStartTime, Timestamp jobEndTime) {
        this.type = type;
        this.siteId = siteId;
        this.jobStartTime = jobStartTime;
        this.jobEndTime = jobEndTime;

        this.status = STATUS_AVAILABLE;
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;
    private String type;
    // Null until a worker takes the job
    private Long workerId;
    private long siteId;
    private Timestamp jobStartTime;
    private Timestamp jobEndTime;
    private String status;

}
