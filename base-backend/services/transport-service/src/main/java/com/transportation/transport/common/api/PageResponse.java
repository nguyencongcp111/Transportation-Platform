package com.transportation.transport.common.api;

import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Stable pagination contract (Backend Base §7.6). */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages,
        boolean first, boolean last) {

    public static <E, T> PageResponse<T> from(Page<E> page, Function<E, T> mapper) {
        return new PageResponse<>(page.getContent().stream().map(mapper).toList(), page.getNumber(),
                page.getSize(), page.getTotalElements(), page.getTotalPages(), page.isFirst(), page.isLast());
    }

    /** Pages an already filtered and sorted in-memory list. */
    public static <T> PageResponse<T> of(List<T> all, int page, int size) {
        int total = all.size();
        int totalPages = (int) Math.ceil(total / (double) size);
        int from = (int) Math.min((long) page * size, total);
        int to = Math.min(from + size, total);
        return new PageResponse<>(all.subList(from, to), page, size, total, totalPages, page == 0,
                page >= totalPages - 1);
    }
}
