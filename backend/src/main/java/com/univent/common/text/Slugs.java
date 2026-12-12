package com.univent.common.text;

import java.text.Normalizer;

public final class Slugs {

    private Slugs() {
    }

    public static String slugify(String input) {
        String value = Normalizer.normalize(input == null ? "" : input, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase()
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-+)|(-+$)", "");
        if (value.isEmpty()) {
            value = "item";
        }
        return value.length() > 120 ? value.substring(0, 120) : value;
    }

    public static String uniqueSuffix(String base, String suffix) {
        String trimmed = base.length() > 100 ? base.substring(0, 100) : base;
        return trimmed + "-" + suffix;
    }
}
