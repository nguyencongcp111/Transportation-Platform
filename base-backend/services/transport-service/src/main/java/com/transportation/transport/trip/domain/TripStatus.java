package com.transportation.transport.trip.domain;

/** Single trip lifecycle (ADR-002 §16). CANCELLING never goes back to ON_SALE. */
public enum TripStatus {
    DRAFT, ON_SALE, SALE_CLOSED, DEPARTED, COMPLETED, CANCELLING, CANCELLED
}
