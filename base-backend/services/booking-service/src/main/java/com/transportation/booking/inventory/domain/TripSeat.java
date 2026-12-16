package com.transportation.booking.inventory.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.util.UUID;

/** The sellable state of one configured seat on one trip; seat data is a snapshot from transport-service. */
@Entity
@Table(name = "trip_seat")
public class TripSeat {

    @Id
    private UUID id;

    @Column(name = "trip_id", nullable = false)
    private UUID tripId;

    @Column(name = "seat_id", nullable = false)
    private UUID seatId;

    @Column(name = "seat_code", nullable = false, length = 10)
    private String seatCode;

    @Column(nullable = false)
    private short deck;

    @Column(name = "row_no", nullable = false)
    private short rowNo;

    @Column(name = "col_no", nullable = false)
    private short colNo;

    @Column(name = "seat_class_id", nullable = false)
    private UUID seatClassId;

    @Column(name = "seat_class_name", nullable = false, length = 50)
    private String seatClassName;

    @Column(nullable = false)
    private long price;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TripSeatStatus status;

    @Column(name = "inventory_hold_id")
    private UUID inventoryHoldId;

    @Version
    private long version;

    protected TripSeat() {
    }

    public static TripSeat available(UUID tripId, UUID seatId, String seatCode, int deck, int rowNo, int colNo,
            UUID seatClassId, String seatClassName, long price) {
        TripSeat seat = new TripSeat();
        seat.id = UUID.randomUUID();
        seat.tripId = tripId;
        seat.seatId = seatId;
        seat.seatCode = seatCode;
        seat.deck = (short) deck;
        seat.rowNo = (short) rowNo;
        seat.colNo = (short) colNo;
        seat.seatClassId = seatClassId;
        seat.seatClassName = seatClassName;
        seat.price = price;
        seat.status = TripSeatStatus.AVAILABLE;
        return seat;
    }

    public UUID getId() {
        return id;
    }

    public TripSeatStatus getStatus() {
        return status;
    }
}
