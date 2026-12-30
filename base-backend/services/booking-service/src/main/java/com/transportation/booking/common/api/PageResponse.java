package com.transportation.booking.common.api;

import java.util.List;

/** Stable pagination contract (Backend Base §7.6), the same as in the other services. */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages,
        boolean first, boolean last) {

    public static <T> PageResponse<T> of(List<T> content, int page, int size, long totalElements) {
        int totalPages = Math.toIntExact((totalElements + size - 1) / size);
        return new PageResponse<>(content, page, size, totalElements, totalPages, page == 0, page >= totalPages - 1);
    }
}
