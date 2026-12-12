package com.univent.common.page;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.Set;

public final class PageableFactory {

    private PageableFactory() {
    }

    /** Page size is capped at 100; unknown sort fields fall back instead of failing the request. */
    public static Pageable of(int page, int size, String sort, Set<String> allowedFields, Sort fallback) {
        int safeSize = Math.max(1, Math.min(size, 100));
        int safePage = Math.max(0, page);
        Sort resolved = fallback;
        if (sort != null && !sort.isBlank()) {
            String[] parts = sort.split(",");
            String field = parts[0].trim();
            if (allowedFields.contains(field)) {
                Sort.Direction direction = parts.length > 1 && parts[1].trim().equalsIgnoreCase("desc")
                        ? Sort.Direction.DESC
                        : Sort.Direction.ASC;
                resolved = Sort.by(direction, field);
            }
        }
        return PageRequest.of(safePage, safeSize, resolved);
    }
}
