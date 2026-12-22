package com.transportation.transport.route.api;

import com.transportation.transport.route.domain.RouteStatus;
import jakarta.validation.constraints.NotNull;

public record RouteStatusRequest(@NotNull RouteStatus status) {
}
