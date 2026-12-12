package com.univent.config;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.stream.Collectors;

/**
 * Builds the DataSource from whatever database URL the environment provides.
 * Neon gives libpq-style URLs (postgresql://user:pass@host/db?sslmode=require),
 * which the JDBC driver cannot read directly, so the URL is normalized here.
 */
@Configuration
public class DataSourceConfig {

    @Bean
    @Primary
    public DataSource dataSource(Environment environment) {
        String configured = firstNonBlank(
                environment.getProperty("spring.datasource.url"),
                environment.getProperty("APP_DATABASE_URL"),
                environment.getProperty("DATABASE_URL_UNPOOLED"),
                environment.getProperty("DATABASE_URL"));
        if (configured == null) {
            throw new IllegalStateException(
                    "No database URL. Set DATABASE_URL, DATABASE_URL_UNPOOLED or APP_DATABASE_URL.");
        }

        ParsedUrl parsed = ParsedUrl.parse(configured);
        HikariDataSource dataSource = new HikariDataSource();
        dataSource.setJdbcUrl(parsed.jdbcUrl);
        if (environment.getProperty("spring.datasource.username") != null) {
            dataSource.setUsername(environment.getProperty("spring.datasource.username"));
        } else if (parsed.username != null) {
            dataSource.setUsername(parsed.username);
        }
        if (environment.getProperty("spring.datasource.password") != null) {
            dataSource.setPassword(environment.getProperty("spring.datasource.password"));
        } else if (parsed.password != null) {
            dataSource.setPassword(parsed.password);
        }
        dataSource.setMaximumPoolSize(10);
        dataSource.setPoolName("univent-pool");
        return dataSource;
    }

    private static String firstNonBlank(String... values) {
        return Arrays.stream(values)
                .filter(value -> value != null && !value.isBlank())
                .findFirst()
                .orElse(null);
    }

    record ParsedUrl(String jdbcUrl, String username, String password) {

        static ParsedUrl parse(String raw) {
            String value = raw.trim();
            if (value.startsWith("\"") && value.endsWith("\"") && value.length() > 1) {
                value = value.substring(1, value.length() - 1);
            }
            if (value.startsWith("jdbc:")) {
                value = value.substring("jdbc:".length());
            }
            if (!value.startsWith("postgresql://") && !value.startsWith("postgres://")) {
                throw new IllegalStateException("Database URL must start with postgresql:// or jdbc:postgresql://.");
            }
            value = value.substring(value.indexOf("://") + 3);

            String credentials = null;
            int at = value.lastIndexOf('@');
            if (at > 0) {
                credentials = value.substring(0, at);
                value = value.substring(at + 1);
            }

            String query = "";
            int question = value.indexOf('?');
            if (question >= 0) {
                query = value.substring(question + 1);
                value = value.substring(0, question);
            }

            String username = null;
            String password = null;
            if (credentials != null) {
                int colon = credentials.indexOf(':');
                if (colon > 0) {
                    username = decode(credentials.substring(0, colon));
                    password = decode(credentials.substring(colon + 1));
                } else {
                    username = decode(credentials);
                }
            }

            String jdbcUrl = "jdbc:postgresql://" + value;
            if (!query.isBlank()) {
                String params = Arrays.stream(query.split("&"))
                        .filter(param -> !param.isBlank())
                        .filter(param -> !param.startsWith("channel_binding="))
                        .collect(Collectors.joining("&"));
                if (!params.isBlank()) {
                    jdbcUrl = jdbcUrl + "?" + params;
                }
            }
            return new ParsedUrl(jdbcUrl, username, password);
        }

        private static String decode(String part) {
            try {
                return URLDecoder.decode(part, StandardCharsets.UTF_8);
            } catch (IllegalArgumentException ex) {
                return part;
            }
        }
    }
}
