package com.lehtlau.varaus.site;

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
@Table(name = "sites")

public class Site {

    public Site(String name, long clientId, String address, Timestamp jobStartTime, Timestamp jobEndTime) {
        this.name = name;
        this.clientId = clientId;
        this.address = address;
        this.jobStartTime = jobStartTime;
        this.jobEndTime = jobEndTime;

        this.status = "available";
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long id;
    private String name;
    // Id of the owning user (role CLIENT). Not unique: a client can own many sites.
    private long clientId;
    private String address;
    private Timestamp jobStartTime;
    private Timestamp jobEndTime;
    private String status;


}
