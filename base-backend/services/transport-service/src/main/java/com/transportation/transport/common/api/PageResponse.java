package com.transportation.transport.common.api;

import java.util.List;

/** Stable pagination contract (Backend Base §7.6). */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages,
        boolean first, boolean last) {

    /** Pages an already filtered and sorted in-memory list. */
    public static <T> PageResponse<T> of(List<T> all, int page, int size) {
        int total = all.size();
        int totalPages = (int) Math.ceil(total / (double) size);
        int from = Math.min(page * size, total);
        int to = Math.min(from + size, total);
        return new PageResponse<>(all.subList(from, to), page, size, total, totalPages, page == 0,
                page >= totalPages - 1);
    }
}
