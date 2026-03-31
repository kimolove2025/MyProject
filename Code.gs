/**
 * Code.gs - Main Entry Point
 * Web app routing and HTML include helper
 */

/**
 * Web app entry point
 */
function doGet(e) {
  var page = e && e.parameter && e.parameter.page ? e.parameter.page : 'login';
  var token = e && e.parameter && e.parameter.token ? e.parameter.token : '';
  
  if (page === 'app' && token) {
    var session = validateSession(token);
    if (session.valid) {
      var template = HtmlService.createTemplateFromFile('index');
      template.token = token;
      template.userRole = session.role;
      template.userName = session.displayName;
      template.userId = session.userId;
      return template.evaluate()
        .setTitle('نظام الحضور والغياب - مجمع فاطمة الزهراء')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }
  }
  
  // Default: show login page
  var loginTemplate = HtmlService.createTemplateFromFile('login');
  return loginTemplate.evaluate()
    .setTitle('تسجيل الدخول - نظام الحضور والغياب')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Include HTML file content (for templating)
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Get the web app URL
 */
function getWebAppUrl() {
  return ScriptApp.getService().getUrl();
}

/**
 * Get school settings
 */
function getSchoolSettings(token) {
  var session = validateSession(token);
  if (!session.valid) return null;
  
  var data = getSheetData('الإعدادات');
  var settings = {};
  for (var i = 0; i < data.length; i++) {
    settings[data[i][0]] = data[i][1];
  }
  return settings;
}

/**
 * Get stage/grade/class structure for dropdowns
 */
function getSchoolStructure(token) {
  var session = validateSession(token);
  if (!session.valid) return null;
  
  var config = getStageConfig();
  var structure = {};
  
  for (var stage in config) {
    var stageInfo = config[stage];
    var grades = {};
    
    for (var g = 0; g < stageInfo.grades.length; g++) {
      var grade = stageInfo.grades[g];
      var gradeNum = (stage === 'رياض أطفال') ? (grade === 'KG1' ? '1' : '2') : grade;
      var classes = [];
      
      for (var c = 1; c <= stageInfo.classCount; c++) {
        classes.push({
          num: String(c),
          label: c + '/' + gradeNum
        });
      }
      
      grades[grade] = {
        displayName: getGradeDisplayName(stage, grade),
        classes: classes
      };
    }
    
    structure[stage] = {
      grades: grades,
      color: stageInfo.color,
      lightColor: stageInfo.lightColor
    };
  }
  
  // Filter by access if teacher
  if (session.role === 'teacher') {
    var filteredStructure = {};
    for (var s in structure) {
      if (session.assignedStages.indexOf(s) !== -1) {
        filteredStructure[s] = structure[s];
      }
    }
    return filteredStructure;
  }
  
  return structure;
}

/**
 * Get dashboard statistics
 */
function getDashboardStats(token) {
  var session = validateSession(token);
  if (!session.valid) return null;
  
  var today = getTodayStr();
  var students = getSheetData('الطلاب');
  var attendanceLogs = getSheetData('سجل_الحضور');
  var absences = getSheetData('الغياب');
  
  // Total active students
  var totalStudents = 0;
  var stageStats = {};
  var stages = ['رياض أطفال', 'ابتدائى', 'إعدادى'];
  
  stages.forEach(function(stage) {
    stageStats[stage] = { enrolled: 0, boys: 0, girls: 0 };
  });
  
  for (var i = 0; i < students.length; i++) {
    if (isTrue(students[i][7])) {
      totalStudents++;
      var st = students[i][3];
      if (stageStats[st]) {
        stageStats[st].enrolled++;
        if (students[i][2] === 'بنون') stageStats[st].boys++;
        else stageStats[st].girls++;
      }
    }
  }
  
  // Today's attendance
  var todayLogs = 0;
  var todayAbsent = 0;
  
  for (var j = 0; j < attendanceLogs.length; j++) {
    if (dateToString(attendanceLogs[j][0]) === today) {
      todayLogs++;
    }
  }
  
  for (var k = 0; k < absences.length; k++) {
    if (dateToString(absences[k][0]) === today) {
      todayAbsent++;
    }
  }
  
  var todayPresent = totalStudents - todayAbsent;
  var attendanceRate = totalStudents > 0 ? Math.round((todayPresent / totalStudents) * 100) : 0;
  
  return {
    today: today,
    todayFormatted: formatDateArabic(today),
    totalStudents: totalStudents,
    todayPresent: todayPresent,
    todayAbsent: todayAbsent,
    attendanceRate: attendanceRate,
    classesRecorded: todayLogs,
    stageStats: stageStats
  };
}
