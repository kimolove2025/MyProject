/**
 * Attendance.gs - Core Attendance Recording Logic
 * Uses LockService for concurrent access protection
 */

/**
 * Record attendance for a class
 * @param {string} token - Session token
 * @param {string} date - Date string (YYYY-MM-DD)
 * @param {string} stage - Stage name
 * @param {string} grade - Grade identifier
 * @param {string} classNum - Class number
 * @param {Array} absentStudentIds - Array of absent student IDs
 */
function recordAttendance(token, date, stage, grade, classNum, absentStudentIds) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  // Access check
  if (!hasAccess(token, stage, grade)) {
    return { success: false, error: 'غير مصرح لك بتسجيل حضور هذا الفصل' };
  }
  
  // Use LockService for concurrent access
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000); // Wait up to 15 seconds
  } catch (e) {
    return { success: false, error: 'النظام مشغول، يرجى المحاولة مرة أخرى' };
  }
  
  try {
    // Check if attendance already recorded for this class today
    var existingLog = findRow('سجل_الحضور', function(row) {
      return dateToString(row[0]) === date && 
             row[1] === stage && 
             String(row[2]) === String(grade) && 
             String(row[3]) === String(classNum);
    });
    
    if (existingLog) {
      // Delete existing records for re-recording
      deleteRows('الغياب', function(row) {
        return dateToString(row[0]) === date && 
               row[4] === stage && 
               String(row[5]) === String(grade) && 
               String(row[6]) === String(classNum);
      });
      
      deleteRows('سجل_الحضور', function(row) {
        return dateToString(row[0]) === date && 
               row[1] === stage && 
               String(row[2]) === String(grade) && 
               String(row[3]) === String(classNum);
      });
    }
    
    // Get enrolled students count
    var students = getSheetData('الطلاب');
    var enrolledCount = 0;
    for (var i = 0; i < students.length; i++) {
      if (isTrue(students[i][7]) && 
          students[i][3] === stage && 
          String(students[i][4]) === String(grade) && 
          String(students[i][5]) === String(classNum)) {
        enrolledCount++;
      }
    }
    
    var now = getNowTimestamp();
    
    // Write attendance log
    var logRow = [
      date, stage, grade, classNum,
      session.userId, session.displayName, now,
      enrolledCount, absentStudentIds.length
    ];
    appendRow('سجل_الحضور', logRow);
    
    // Write absence records (batch)
    if (absentStudentIds.length > 0) {
      var absenceRows = [];
      
      for (var j = 0; j < absentStudentIds.length; j++) {
        var studentId = absentStudentIds[j];
        
        // Find student details
        var student = null;
        for (var k = 0; k < students.length; k++) {
          if (students[k][0] === studentId) {
            student = students[k];
            break;
          }
        }
        
        if (student) {
          absenceRows.push([
            date,
            student[0], // studentId
            student[1], // studentName
            student[2], // gender
            stage,
            grade,
            classNum,
            session.userId,
            now
          ]);
        }
      }
      
      if (absenceRows.length > 0) {
        appendRows('الغياب', absenceRows);
      }
    }
    
    return {
      success: true,
      message: existingLog ? 'تم تحديث سجل الحضور بنجاح' : 'تم تسجيل الحضور بنجاح',
      enrolled: enrolledCount,
      absent: absentStudentIds.length,
      present: enrolledCount - absentStudentIds.length,
      isUpdate: !!existingLog
    };
    
  } catch (e) {
    Logger.log('Attendance recording error: ' + e.toString());
    return { success: false, error: 'حدث خطأ أثناء تسجيل الحضور: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Get attendance status for a class on a date
 */
function getAttendanceStatus(token, date, stage, grade, classNum) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  // Check if already recorded
  var log = findRow('سجل_الحضور', function(row) {
    return dateToString(row[0]) === date && 
           row[1] === stage && 
           String(row[2]) === String(grade) && 
           String(row[3]) === String(classNum);
  });
  
  var isRecorded = !!log;
  var absentIds = [];
  
  if (isRecorded) {
    var absences = findRows('الغياب', function(row) {
      return dateToString(row[0]) === date && 
             row[4] === stage && 
             String(row[5]) === String(grade) && 
             String(row[6]) === String(classNum);
    });
    
    absentIds = absences.map(function(row) { return row[1]; });
  }
  
  return {
    success: true,
    isRecorded: isRecorded,
    absentStudentIds: absentIds,
    recordedBy: log ? log[5] : '',
    recordedAt: log ? log[6] : ''
  };
}

/**
 * Get all classes attendance status for today
 */
function getTodayAttendanceOverview(token) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  var today = getTodayStr();
  var logs = findRows('سجل_الحضور', function(row) {
    return dateToString(row[0]) === today;
  });
  
  var recorded = {};
  for (var i = 0; i < logs.length; i++) {
    var key = logs[i][1] + '|' + logs[i][2] + '|' + logs[i][3];
    recorded[key] = {
      recordedBy: logs[i][5],
      recordedAt: logs[i][6],
      enrolled: logs[i][7],
      absent: logs[i][8]
    };
  }
  
  return { success: true, today: today, recorded: recorded };
}
