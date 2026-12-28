package com.transportation.booking.inventory;

import java.util.UUID;

/** JSON bodies for the internal inventory API used by several tests. */
public final class InventoryRequests {

    public static final String TOKEN = "test-internal-token";
    public static final UUID PROVIDER = UUID.fromString("00000000-0000-0000-0000-0000000000a1");

    private InventoryRequests() {
    }

    public static String seat(UUID seatId, String code, long price) {
        return """
                {"seatId":"%s","seatCode":"%s","deck":1,"rowNo":1,"colNo":1,
                 "seatClassId":"00000000-0000-0000-0000-0000000000c1","seatClassName":"Giường nằm","price":%d}"""
                .formatted(seatId, code, price);
    }

    public static String init(String departureTime, String seatsJson, boolean withDropoff) {
        return """
                {"providerId":"%s","departureTime":"%s","seats":[%s],
                 "routeStops":[
                   {"stopId":"00000000-0000-0000-0000-0000000000e1","name":"Bến xe Mỹ Đình","stopSeq":1,"offsetMin":0,"isPickup":true,"isDropoff":false},
                   {"stopId":"00000000-0000-0000-0000-0000000000e2","name":"Bến xe Niệm Nghĩa","stopSeq":2,"offsetMin":120,"isPickup":false,"isDropoff":%s}],
                 "cancellationPolicy":[{"hoursBeforeDeparture":24,"refundPercent":90},{"hoursBeforeDeparture":4,"refundPercent":50}]}"""
                .formatted(PROVIDER, departureTime, seatsJson, withDropoff);
    }

    public static String threeSeats(long price) {
        return String.join(",", seat(UUID.randomUUID(), "A01", price), seat(UUID.randomUUID(), "A02", price),
                seat(UUID.randomUUID(), "A03", price));
    }
}
