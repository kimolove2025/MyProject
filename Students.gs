/**
 * Students.gs - Student Management Functions
 */

/**
 * Get all students (filtered by access)
 */
function getAllStudents(token, filters) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  var students = getSheetData('الطلاب');
  var result = [];
  
  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    if (!isTrue(s[7])) continue;
    
    // Access control for teachers
    if (session.role === 'teacher') {
      if (session.assignedStages.indexOf(s[3]) === -1) continue;
    }
    
    // Apply filters
    if (filters) {
      if (filters.stage && s[3] !== filters.stage) continue;
      if (filters.grade && String(s[4]) !== String(filters.grade)) continue;
      if (filters.classNum && String(s[5]) !== String(filters.classNum)) continue;
    }
    
    result.push({
      studentId: s[0],
      studentName: s[1],
      gender: s[2],
      stage: s[3],
      grade: String(s[4]),
      classNum: String(s[5]),
      classLabel: s[6],
      isActive: String(s[7]),
      enrollmentDate: dateToString(s[8]),
      notes: s[9] || ''
    });
  }
  
  // Sort by name
  result.sort(function(a, b) {
    return a.studentName.localeCompare(b.studentName, 'ar');
  });
  
  return { success: true, students: result };
}

/**
 * Get students for a specific class
 */
function getClassStudents(token, stage, grade, classNum) {
  return getAllStudents(token, { stage: stage, grade: String(grade), classNum: String(classNum) });
}

/**
 * Add a new student
 */
function addStudent(token, studentData) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك بهذه العملية' };
  
  var studentId = generateStudentId(studentData.stage);
  var gradeNum = (studentData.stage === 'رياض أطفال') ? 
    (studentData.grade === 'KG1' ? '1' : '2') : studentData.grade;
  var classLabel = studentData.classNum + '/' + gradeNum;
  
  var row = [
    studentId,
    studentData.studentName,
    studentData.gender,
    studentData.stage,
    studentData.grade,
    studentData.classNum,
    classLabel,
    'TRUE',
    getTodayStr(),
    studentData.notes || ''
  ];
  
  appendRow('الطلاب', row);
  
  return { success: true, studentId: studentId, message: 'تم إضافة الطالب بنجاح' };
}

/**
 * Add multiple students at once (bulk import)
 */
function addStudentsBulk(token, studentsArray) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك بهذه العملية' };
  
  var rows = [];
  var today = getTodayStr();
  
  for (var i = 0; i < studentsArray.length; i++) {
    var s = studentsArray[i];
    var studentId = generateStudentId(s.stage);
    var gradeNum = (s.stage === 'رياض أطفال') ? 
      (s.grade === 'KG1' ? '1' : '2') : s.grade;
    var classLabel = s.classNum + '/' + gradeNum;
    
    rows.push([
      studentId,
      s.studentName,
      s.gender,
      s.stage,
      s.grade,
      s.classNum,
      classLabel,
      'TRUE',
      today,
      s.notes || ''
    ]);
  }
  
  if (rows.length > 0) {
    appendRows('الطلاب', rows);
  }
  
  return { success: true, count: rows.length, message: 'تم إضافة ' + rows.length + ' طالب بنجاح' };
}

/**
 * Update student data
 */
function updateStudent(token, studentId, updates) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك بهذه العملية' };
  
  var updated = updateRows('الطلاب',
    function(row) { return row[0] === studentId; },
    function(row) {
      if (updates.studentName !== undefined) row[1] = updates.studentName;
      if (updates.gender !== undefined) row[2] = updates.gender;
      if (updates.stage !== undefined) row[3] = updates.stage;
      if (updates.grade !== undefined) row[4] = updates.grade;
      if (updates.classNum !== undefined) {
        row[5] = updates.classNum;
        var gradeNum = (row[3] === 'رياض أطفال') ? 
          (row[4] === 'KG1' ? '1' : '2') : row[4];
        row[6] = updates.classNum + '/' + gradeNum;
      }
      if (updates.notes !== undefined) row[9] = updates.notes;
      return row;
    }
  );
  
  return updated > 0 ? 
    { success: true, message: 'تم تحديث بيانات الطالب بنجاح' } :
    { success: false, error: 'لم يتم العثور على الطالب' };
}

/**
 * Delete (archive) a student
 */
function deleteStudent(token, studentId) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك بهذه العملية' };
  
  // Find the student first
  var student = findRow('الطلاب', function(row) { return row[0] === studentId; });
  if (!student) return { success: false, error: 'لم يتم العثور على الطالب' };
  
  // Archive the student
  var archiveRow = student.slice();
  archiveRow.push(getNowTimestamp()); // Add archive date
  appendRow('أرشيف_الطلاب', archiveRow);
  
  // Mark as inactive
  updateRows('الطلاب',
    function(row) { return row[0] === studentId; },
    function(row) { row[7] = 'FALSE'; return row; }
  );
  
  return { success: true, message: 'تم حذف الطالب وأرشفة بياناته بنجاح' };
}

/**
 * Get student count by stage/grade/class
 */
function getStudentCounts(token) {
  var session = validateSession(token);
  if (!session.valid) return null;
  
  var students = getSheetData('الطلاب');
  var counts = {};
  
  for (var i = 0; i < students.length; i++) {
    if (!isTrue(students[i][7])) continue;
    
    var stage = students[i][3];
    var grade = String(students[i][4]);
    var classNum = String(students[i][5]);
    var gender = students[i][2];
    
    if (!counts[stage]) counts[stage] = {};
    if (!counts[stage][grade]) counts[stage][grade] = {};
    if (!counts[stage][grade][classNum]) {
      counts[stage][grade][classNum] = { boys: 0, girls: 0, total: 0 };
    }
    
    counts[stage][grade][classNum].total++;
    if (gender === 'بنون') counts[stage][grade][classNum].boys++;
    else counts[stage][grade][classNum].girls++;
  }
  
  return counts;
}
