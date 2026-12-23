package com.transportation.transport.trip.api;

import com.transportation.transport.common.api.PageResponse;
import java.util.List;
import java.util.UUID;

/** The usual page fields plus {@code facets}, from which the client builds its filters. */
public record TripSearchResponse(List<TripSearchItem> content, int page, int size, long totalElements, int totalPages,
        boolean first, boolean last, Facets facets) {

    /**
     * What the search holds before the optional filters: choosing one provider must not remove the others from the
     * filter. Prices are null when there is no trip.
     */
    public record Facets(int totalTrips, List<ProviderFacet> providers, Long priceMin, Long priceMax) {
    }

    public record ProviderFacet(UUID providerId, String name, int tripCount) {
    }

    public static TripSearchResponse of(PageResponse<TripSearchItem> page, Facets facets) {
        return new TripSearchResponse(page.content(), page.page(), page.size(), page.totalElements(),
                page.totalPages(), page.first(), page.last(), facets);
    }
}
