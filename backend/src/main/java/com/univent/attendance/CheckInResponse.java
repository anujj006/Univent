package com.univent.attendance;

import com.univent.attendance.dto.AttendanceDtos;
import com.univent.registration.dto.RegistrationDtos;

public record CheckInResponse(RegistrationDtos.Participant participant, boolean alreadyAttended,
                              AttendanceDtos.AttendanceStats stats) {
}
