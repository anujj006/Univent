package com.univent.attendance.dto;

import jakarta.validation.constraints.Size;

public final class AttendanceDtos {

    private AttendanceDtos() {
    }

    public record CheckInRequest(@Size(max = 2000) String token, @Size(max = 12) String code) {
    }

    public record AttendanceStats(int capacity, long registered, long attended, double attendanceRate) {
    }
}
