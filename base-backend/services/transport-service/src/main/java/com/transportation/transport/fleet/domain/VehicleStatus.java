package com.transportation.transport.fleet.domain;

/** An INACTIVE vehicle cannot be used for new trips; trips already on sale are not affected (plan C6). */
public enum VehicleStatus {
    ACTIVE, INACTIVE
}
