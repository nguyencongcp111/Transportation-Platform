package com.transportation.transport.catalog.api;

import java.util.UUID;

public record StopSuggestion(UUID stopId, String name, String ward, String province) {
}
