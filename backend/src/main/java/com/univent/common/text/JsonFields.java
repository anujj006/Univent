package com.univent.common.text;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Minimal field extractor for the small, server-built JSON payloads inside signed tokens.
 * The input is never client-authored JSON, so a full parser is not needed here.
 */
public final class JsonFields {

    private JsonFields() {
    }

    public static String stringField(String json, String name) {
        Matcher matcher = pattern(name).matcher(json);
        if (!matcher.find()) {
            return null;
        }
        return matcher.group(1) != null ? matcher.group(1) : matcher.group(2);
    }

    public static long longField(String json, String name) {
        String value = stringField(json, name);
        if (value == null) {
            throw new IllegalArgumentException("Missing field " + name);
        }
        return Long.parseLong(value);
    }

    private static Pattern pattern(String name) {
        return Pattern.compile("\"" + Pattern.quote(name) + "\":(?:\"([^\"]*)\"|(-?\\d+))");
    }
}
