/**
 * Reports.gs - Report Generation Logic
 * 4 report types: Daily, Monthly, Per-Student, Per-Class
 */

/**
 * Generate Daily Attendance Report
 * Matches the official Egyptian school format with 4 sections
 */
function generateDailyReport(token, date) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  var students = getSheetData('الطلاب');
  var absences = getSheetData('الغياب');
  var logs = getSheetData('سجل_الحضور');
  var config = getStageConfig();
  
  // Build enrollment counts: stage -> grade -> class -> {boys, girls}
  var enrollment = {};
  for (var i = 0; i < students.length; i++) {
    if (!isTrue(students[i][7])) continue;
    var st = students[i][3];
    var gr = String(students[i][4]);
    var cl = String(students[i][5]);
    var gen = students[i][2];
    
    if (!enrollment[st]) enrollment[st] = {};
    if (!enrollment[st][gr]) enrollment[st][gr] = {};
    if (!enrollment[st][gr][cl]) enrollment[st][gr][cl] = { boys: 0, girls: 0 };
    
    if (gen === 'بنون') enrollment[st][gr][cl].boys++;
    else enrollment[st][gr][cl].girls++;
  }
  
  // Build absence counts for the date
  var absentCounts = {};
  for (var j = 0; j < absences.length; j++) {
    if (dateToString(absences[j][0]) !== date) continue;
    var ast = absences[j][4];
    var agr = String(absences[j][5]);
    var acl = String(absences[j][6]);
    var agen = absences[j][3];
    
    if (!absentCounts[ast]) absentCounts[ast] = {};
    if (!absentCounts[ast][agr]) absentCounts[ast][agr] = {};
    if (!absentCounts[ast][agr][acl]) absentCounts[ast][agr][acl] = { boys: 0, girls: 0 };
    
    if (agen === 'بنون') absentCounts[ast][agr][acl].boys++;
    else absentCounts[ast][agr][acl].girls++;
  }
  
  // Build recorded status
  var recordedMap = {};
  for (var l = 0; l < logs.length; l++) {
    if (dateToString(logs[l][0]) !== date) continue;
    var key = logs[l][1] + '|' + logs[l][2] + '|' + logs[l][3];
    recordedMap[key] = { by: logs[l][5], at: logs[l][6] };
  }
  
  // Build report sections
  // Section 1: رياض أطفال
  var kgSection = buildStageSection_('رياض أطفال', config['رياض أطفال'], enrollment, absentCounts, recordedMap);
  
  // Section 2: ابتدائى (الصفوف 1-3)
  var pri13Section = buildStageSectionPartial_('ابتدائى', config['ابتدائى'], ['1', '2', '3'], enrollment, absentCounts, recordedMap, 'إجمالى الصفوف الأول والثانى والثالث');
  
  // Section 3: ابتدائى (الصفوف 4-6)
  var pri46Section = buildStageSectionPartial_('ابتدائى', config['ابتدائى'], ['4', '5', '6'], enrollment, absentCounts, recordedMap, 'إجمالى الصفوف الرابع والخامس والسادس');
  
  // Section 4: إعدادى
  var prepSection = buildStageSection_('إعدادى', config['إعدادى'], enrollment, absentCounts, recordedMap);
  
  return {
    success: true,
    date: date,
    dateFormatted: formatDateArabic(date),
    dayName: getDayNameArabic(date),
    sections: [kgSection, pri13Section, pri46Section, prepSection]
  };
}

/**
 * Build a complete stage section for the daily report
 */
function buildStageSection_(stage, stageConfig, enrollment, absentCounts, recordedMap) {
  var grades = stageConfig.grades;
  var gradeData = [];
  var totalEnrolledBoys = 0, totalEnrolledGirls = 0;
  var totalPresentBoys = 0, totalPresentGirls = 0;
  var totalAbsentBoys = 0, totalAbsentGirls = 0;
  var totalClasses = 0;
  
  for (var g = 0; g < grades.length; g++) {
    var grade = grades[g];
    var gradeResult = buildGradeData_(stage, grade, stageConfig.classCount, enrollment, absentCounts, recordedMap);
    gradeData.push(gradeResult);
    
    totalEnrolledBoys += gradeResult.subtotal.enrolled.boys;
    totalEnrolledGirls += gradeResult.subtotal.enrolled.girls;
    totalPresentBoys += gradeResult.subtotal.present.boys;
    totalPresentGirls += gradeResult.subtotal.present.girls;
    totalAbsentBoys += gradeResult.subtotal.absent.boys;
    totalAbsentGirls += gradeResult.subtotal.absent.girls;
    totalClasses += gradeResult.classCount;
  }
  
  var schoolName;
  if (stage === 'رياض أطفال') schoolName = 'مدرسة فاطمة الزهراء رياض أطفال';
  else if (stage === 'ابتدائى') schoolName = 'مدرسة فاطمة الزهراء الابتدائية';
  else schoolName = 'مدرسة فاطمة الزهراء الإعدادية';
  
  return {
    stage: stage,
    schoolName: schoolName,
    color: stageConfig.color,
    lightColor: stageConfig.lightColor,
    grades: gradeData,
    totalClasses: totalClasses,
    grandTotal: {
      enrolled: { boys: totalEnrolledBoys, girls: totalEnrolledGirls, total: totalEnrolledBoys + totalEnrolledGirls },
      present: { boys: totalPresentBoys, girls: totalPresentGirls, total: totalPresentBoys + totalPresentGirls },
      absent: { boys: totalAbsentBoys, girls: totalAbsentGirls, total: totalAbsentBoys + totalAbsentGirls }
    }
  };
}

/**
 * Build a partial stage section (for splitting primary into 1-3 and 4-6)
 */
function buildStageSectionPartial_(stage, stageConfig, gradeSubset, enrollment, absentCounts, recordedMap, totalLabel) {
  var gradeData = [];
  var totalEnrolledBoys = 0, totalEnrolledGirls = 0;
  var totalPresentBoys = 0, totalPresentGirls = 0;
  var totalAbsentBoys = 0, totalAbsentGirls = 0;
  var totalClasses = 0;
  
  for (var g = 0; g < gradeSubset.length; g++) {
    var grade = gradeSubset[g];
    var gradeResult = buildGradeData_(stage, grade, stageConfig.classCount, enrollment, absentCounts, recordedMap);
    gradeData.push(gradeResult);
    
    totalEnrolledBoys += gradeResult.subtotal.enrolled.boys;
    totalEnrolledGirls += gradeResult.subtotal.enrolled.girls;
    totalPresentBoys += gradeResult.subtotal.present.boys;
    totalPresentGirls += gradeResult.subtotal.present.girls;
    totalAbsentBoys += gradeResult.subtotal.absent.boys;
    totalAbsentGirls += gradeResult.subtotal.absent.girls;
    totalClasses += gradeResult.classCount;
  }
  
  var schoolName;
  if (stage === 'ابتدائى') {
    if (gradeSubset[0] === '1') schoolName = 'مدرسة فاطمة الزهراء الابتدائية';
    else schoolName = 'مدرسة فاطمة الزهراء الابتدائية';
  } else {
    schoolName = 'مدرسة فاطمة الزهراء الإعدادية';
  }
  
  return {
    stage: stage,
    schoolName: schoolName,
    color: stageConfig.color,
    lightColor: stageConfig.lightColor,
    grades: gradeData,
    totalClasses: totalClasses,
    totalLabel: totalLabel || 'الإجمالى',
    grandTotal: {
      enrolled: { boys: totalEnrolledBoys, girls: totalEnrolledGirls, total: totalEnrolledBoys + totalEnrolledGirls },
      present: { boys: totalPresentBoys, girls: totalPresentGirls, total: totalPresentBoys + totalPresentGirls },
      absent: { boys: totalAbsentBoys, girls: totalAbsentGirls, total: totalAbsentBoys + totalAbsentGirls }
    }
  };
}

/**
 * Build grade data with all classes
 */
function buildGradeData_(stage, grade, maxClasses, enrollment, absentCounts, recordedMap) {
  var classes = [];
  var subtotalEnrolledBoys = 0, subtotalEnrolledGirls = 0;
  var subtotalPresentBoys = 0, subtotalPresentGirls = 0;
  var subtotalAbsentBoys = 0, subtotalAbsentGirls = 0;
  var classCount = 0;
  
  var gradeNum = (stage === 'رياض أطفال') ? (grade === 'KG1' ? '1' : '2') : grade;
  
  for (var c = 1; c <= maxClasses; c++) {
    var cl = String(c);
    var enrolled = (enrollment[stage] && enrollment[stage][grade] && enrollment[stage][grade][cl]) || { boys: 0, girls: 0 };
    var absent = (absentCounts[stage] && absentCounts[stage][grade] && absentCounts[stage][grade][cl]) || { boys: 0, girls: 0 };
    
    // Only include classes that have students
    if (enrolled.boys + enrolled.girls === 0) continue;
    
    var enrolledTotal = enrolled.boys + enrolled.girls;
    var absentTotal = absent.boys + absent.girls;
    var presentBoys = enrolled.boys - absent.boys;
    var presentGirls = enrolled.girls - absent.girls;
    var presentTotal = presentBoys + presentGirls;
    
    var recordKey = stage + '|' + grade + '|' + cl;
    var recorded = recordedMap[recordKey] || null;
    
    classes.push({
      classNum: cl,
      classLabel: c + '/' + gradeNum,
      enrolled: { boys: enrolled.boys, girls: enrolled.girls, total: enrolledTotal },
      present: { boys: presentBoys, girls: presentGirls, total: presentTotal },
      absent: { boys: absent.boys, girls: absent.girls, total: absentTotal },
      wasRecorded: !!recorded,
      recordedBy: recorded ? recorded.by : ''
    });
    
    subtotalEnrolledBoys += enrolled.boys;
    subtotalEnrolledGirls += enrolled.girls;
    subtotalPresentBoys += presentBoys;
    subtotalPresentGirls += presentGirls;
    subtotalAbsentBoys += absent.boys;
    subtotalAbsentGirls += absent.girls;
    classCount++;
  }
  
  return {
    grade: grade,
    gradeName: getGradeDisplayName(stage, grade),
    classes: classes,
    classCount: classCount,
    subtotal: {
      enrolled: { boys: subtotalEnrolledBoys, girls: subtotalEnrolledGirls, total: subtotalEnrolledBoys + subtotalEnrolledGirls },
      present: { boys: subtotalPresentBoys, girls: subtotalPresentGirls, total: subtotalPresentBoys + subtotalPresentGirls },
      absent: { boys: subtotalAbsentBoys, girls: subtotalAbsentGirls, total: subtotalAbsentBoys + subtotalAbsentGirls }
    }
  };
}

/**
 * Generate Monthly Attendance Report
 */
function generateMonthlyReport(token, year, month, stage, grade, classNum) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  // Get school days in the month
  var schoolDays = getSchoolDaysInMonth(year, month);
  
  // Get students in this class
  var studentsResult = getClassStudents(token, stage, grade, classNum);
  if (!studentsResult.success) return studentsResult;
  var students = studentsResult.students;
  
  // Get all absences for this class in this month
  var allAbsences = getSheetData('الغياب');
  var monthPrefix = year + '-' + (month < 10 ? '0' + month : month);
  
  var absenceMap = {}; // studentId -> [date1, date2, ...]
  for (var i = 0; i < allAbsences.length; i++) {
    var absDate = dateToString(allAbsences[i][0]);
    if (!absDate.startsWith(monthPrefix)) continue;
    if (allAbsences[i][4] !== stage) continue;
    if (String(allAbsences[i][5]) !== String(grade)) continue;
    if (String(allAbsences[i][6]) !== String(classNum)) continue;
    
    var sid = allAbsences[i][1];
    if (!absenceMap[sid]) absenceMap[sid] = [];
    absenceMap[sid].push(absDate);
  }
  
  // Build report data
  var reportRows = [];
  for (var j = 0; j < students.length; j++) {
    var student = students[j];
    var absenceDates = absenceMap[student.studentId] || [];
    
    var dayStatus = {};
    for (var d = 0; d < schoolDays.length; d++) {
      dayStatus[schoolDays[d]] = absenceDates.indexOf(schoolDays[d]) === -1; // true = present
    }
    
    var absentCount = absenceDates.length;
    var presentCount = schoolDays.length - absentCount;
    var attendanceRate = schoolDays.length > 0 ? Math.round((presentCount / schoolDays.length) * 100) : 0;
    
    reportRows.push({
      studentId: student.studentId,
      studentName: student.studentName,
      gender: student.gender,
      dayStatus: dayStatus,
      absentCount: absentCount,
      presentCount: presentCount,
      attendanceRate: attendanceRate
    });
  }
  
  var gradeNum = (stage === 'رياض أطفال') ? (grade === 'KG1' ? '1' : '2') : grade;
  var monthNames = ['', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  
  return {
    success: true,
    year: year,
    month: month,
    monthName: monthNames[month],
    stage: stage,
    grade: grade,
    gradeName: getGradeDisplayName(stage, grade),
    classNum: classNum,
    classLabel: classNum + '/' + gradeNum,
    schoolDays: schoolDays,
    totalSchoolDays: schoolDays.length,
    students: reportRows
  };
}

/**
 * Generate Per-Student Attendance Report
 */
function generateStudentReport(token, studentId, fromDate, toDate) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  // Find student
  var student = findRow('الطلاب', function(row) { return row[0] === studentId; });
  if (!student) return { success: false, error: 'لم يتم العثور على الطالب' };
  
  // Get absences for this student in date range
  var allAbsences = getSheetData('الغياب');
  var absenceDates = [];
  
  for (var i = 0; i < allAbsences.length; i++) {
    if (allAbsences[i][1] !== studentId) continue;
    var absDate = dateToString(allAbsences[i][0]);
    if (absDate >= fromDate && absDate <= toDate) {
      absenceDates.push(absDate);
    }
  }
  
  absenceDates.sort();
  
  // Count school days in range
  var totalSchoolDays = 0;
  var current = new Date(fromDate.split('-')[0], fromDate.split('-')[1] - 1, fromDate.split('-')[2]);
  var end = new Date(toDate.split('-')[0], toDate.split('-')[1] - 1, toDate.split('-')[2]);
  
  while (current <= end) {
    var dateStr = Utilities.formatDate(current, 'Africa/Cairo', 'yyyy-MM-dd');
    if (!isWeekend(dateStr)) {
      totalSchoolDays++;
    }
    current.setDate(current.getDate() + 1);
  }
  
  var presentDays = totalSchoolDays - absenceDates.length;
  var attendanceRate = totalSchoolDays > 0 ? Math.round((presentDays / totalSchoolDays) * 100) : 0;
  
  var gradeNum = (student[3] === 'رياض أطفال') ? (student[4] === 'KG1' ? '1' : '2') : student[4];
  
  return {
    success: true,
    student: {
      studentId: student[0],
      studentName: student[1],
      gender: student[2],
      stage: student[3],
      grade: String(student[4]),
      gradeName: getGradeDisplayName(student[3], student[4]),
      classNum: String(student[5]),
      classLabel: student[5] + '/' + gradeNum
    },
    fromDate: fromDate,
    toDate: toDate,
    totalSchoolDays: totalSchoolDays,
    presentDays: presentDays,
    absentDays: absenceDates.length,
    attendanceRate: attendanceRate,
    absenceDates: absenceDates.map(function(d) {
      return { date: d, formatted: formatDateArabic(d), dayName: getDayNameArabic(d) };
    })
  };
}

/**
 * Generate Per-Class Attendance Report
 */
function generateClassReport(token, stage, grade, classNum, fromDate, toDate) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  // Get students in this class
  var studentsResult = getClassStudents(token, stage, grade, classNum);
  if (!studentsResult.success) return studentsResult;
  var students = studentsResult.students;
  
  // Count school days in range
  var totalSchoolDays = 0;
  var current = new Date(fromDate.split('-')[0], fromDate.split('-')[1] - 1, fromDate.split('-')[2]);
  var end = new Date(toDate.split('-')[0], toDate.split('-')[1] - 1, toDate.split('-')[2]);
  
  while (current <= end) {
    var dateStr = Utilities.formatDate(current, 'Africa/Cairo', 'yyyy-MM-dd');
    if (!isWeekend(dateStr)) {
      totalSchoolDays++;
    }
    current.setDate(current.getDate() + 1);
  }
  
  // Get all absences for this class in date range
  var allAbsences = getSheetData('الغياب');
  var absenceMap = {};
  
  for (var i = 0; i < allAbsences.length; i++) {
    var absDate = dateToString(allAbsences[i][0]);
    if (absDate < fromDate || absDate > toDate) continue;
    if (allAbsences[i][4] !== stage) continue;
    if (String(allAbsences[i][5]) !== String(grade)) continue;
    if (String(allAbsences[i][6]) !== String(classNum)) continue;
    
    var sid = allAbsences[i][1];
    if (!absenceMap[sid]) absenceMap[sid] = 0;
    absenceMap[sid]++;
  }
  
  // Build report
  var reportRows = [];
  for (var j = 0; j < students.length; j++) {
    var student = students[j];
    var absentDays = absenceMap[student.studentId] || 0;
    var presentDays = totalSchoolDays - absentDays;
    var rate = totalSchoolDays > 0 ? Math.round((presentDays / totalSchoolDays) * 100) : 0;
    
    reportRows.push({
      studentId: student.studentId,
      studentName: student.studentName,
      gender: student.gender,
      absentDays: absentDays,
      presentDays: presentDays,
      attendanceRate: rate,
      isWarning: rate < 85
    });
  }
  
  // Sort by most absences
  reportRows.sort(function(a, b) { return b.absentDays - a.absentDays; });
  
  var gradeNum = (stage === 'رياض أطفال') ? (grade === 'KG1' ? '1' : '2') : grade;
  
  return {
    success: true,
    stage: stage,
    grade: grade,
    gradeName: getGradeDisplayName(stage, grade),
    classNum: classNum,
    classLabel: classNum + '/' + gradeNum,
    fromDate: fromDate,
    toDate: toDate,
    totalSchoolDays: totalSchoolDays,
    totalStudents: students.length,
    students: reportRows
  };
}
