package com.transportation.transport.trip.management.api;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record TripScheduleResponse(UUID scheduleId, int tripCount, List<LocalDate> dates) {
}
