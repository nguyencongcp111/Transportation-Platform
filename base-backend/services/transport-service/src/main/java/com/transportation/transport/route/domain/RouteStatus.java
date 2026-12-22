package com.transportation.transport.route.domain;

/** An INACTIVE route cannot be used for new trips; trips already on sale are not affected (plan C6). */
public enum RouteStatus {
    ACTIVE, INACTIVE
}
