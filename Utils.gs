/**
 * Utils.gs - Utility functions
 * Date formatting, UUID generation, Arabic helpers
 */

/**
 * Get today's date string in Cairo timezone
 */
function getTodayStr() {
  return Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
}

/**
 * Get current timestamp string
 */
function getNowTimestamp() {
  return Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
}

/**
 * Format date to Arabic display
 */
function formatDateArabic(dateStr) {
  if (!dateStr) return '';
  var parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  
  var year = parseInt(parts[0]);
  var month = parseInt(parts[1]) - 1;
  var day = parseInt(parts[2]);
  var date = new Date(year, month, day);
  
  var dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  
  var dayName = dayNames[date.getDay()];
  var monthName = monthNames[date.getMonth()];
  
  return dayName + ' ' + day + ' / ' + (month + 1) + ' / ' + year;
}

/**
 * Get day name in Arabic
 */
function getDayNameArabic(dateStr) {
  var parts = dateStr.split('-');
  var date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  var dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  return dayNames[date.getDay()];
}

/**
 * Generate UUID
 */
function generateId() {
  return Utilities.getUuid();
}

/**
 * Check if a value represents TRUE
 * Google Sheets may return boolean true, string 'TRUE', or string 'true'
 */
function isTrue(val) {
  if (val === true) return true;
  if (typeof val === 'string') return val.toUpperCase() === 'TRUE';
  return false;
}

/**
 * Hash password with SHA-256
 */
function hashPassword(password) {
  var rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, password);
  var hash = '';
  for (var i = 0; i < rawHash.length; i++) {
    var b = rawHash[i];
    if (b < 0) b += 256;
    var hex = b.toString(16);
    if (hex.length === 1) hex = '0' + hex;
    hash += hex;
  }
  return hash;
}

/**
 * Generate student ID
 */
function generateStudentId(stage) {
  var prefix = 'STU';
  var stageCode;
  if (stage === 'رياض أطفال') stageCode = 'KG';
  else if (stage === 'ابتدائى') stageCode = 'PRI';
  else if (stage === 'إعدادى') stageCode = 'PRE';
  else stageCode = 'UNK';
  
  var year = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy');
  var random = Math.floor(Math.random() * 9000) + 1000;
  
  return prefix + '-' + stageCode + '-' + year + '-' + random;
}

/**
 * Get class label in the format Y/X
 */
function getClassLabel(classNum, gradeNum) {
  return classNum + '/' + gradeNum;
}

/**
 * Get grade display name
 */
function getGradeDisplayName(stage, grade) {
  if (stage === 'رياض أطفال') {
    return grade; // KG1 or KG2
  }
  
  var gradeNames = {
    '1': 'الأول',
    '2': 'الثانى',
    '3': 'الثالث',
    '4': 'الرابع',
    '5': 'الخامس',
    '6': 'السادس'
  };
  
  var gradeName = gradeNames[String(grade)] || grade;
  
  if (stage === 'ابتدائى') {
    return 'الصف ' + gradeName;
  } else if (stage === 'إعدادى') {
    return 'الصف ' + gradeName + ' الإعدادى';
  }
  
  return grade;
}

/**
 * Get stage configuration
 */
function getStageConfig() {
  return {
    'رياض أطفال': {
      grades: ['KG1', 'KG2'],
      classCount: 10,
      color: '#4CAF50',
      lightColor: '#E8F5E9',
      schoolName: 'مدرسة فاطمة الزهراء رياض أطفال'
    },
    'ابتدائى': {
      grades: ['1', '2', '3', '4', '5', '6'],
      classCount: 10,
      color: '#1976D2',
      lightColor: '#E3F2FD',
      schoolName: 'مدرسة فاطمة الزهراء الابتدائية'
    },
    'إعدادى': {
      grades: ['1', '2', '3'],
      classCount: 10,
      color: '#E65100',
      lightColor: '#FFF3E0',
      schoolName: 'مدرسة فاطمة الزهراء الإعدادية'
    }
  };
}

/**
 * Get grades for a stage
 */
function getGradesForStage(stage) {
  var config = getStageConfig();
  if (config[stage]) {
    return config[stage].grades;
  }
  return [];
}

/**
 * Get classes for a grade (1 to maxClasses)
 */
function getClassesForGrade(stage, grade) {
  var config = getStageConfig();
  if (!config[stage]) return [];
  
  var classes = [];
  var maxClasses = config[stage].classCount;
  var gradeNum = (stage === 'رياض أطفال') ? (grade === 'KG1' ? '1' : '2') : grade;
  
  for (var i = 1; i <= maxClasses; i++) {
    classes.push({
      num: String(i),
      label: i + '/' + gradeNum
    });
  }
  return classes;
}

/**
 * Check if a date is a weekend (Friday or Saturday in Egypt)
 */
function isWeekend(dateStr) {
  var parts = dateStr.split('-');
  var date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  var day = date.getDay();
  return day === 5 || day === 6; // Friday = 5, Saturday = 6
}

/**
 * Get school days in a month
 */
function getSchoolDaysInMonth(year, month) {
  var days = [];
  var daysInMonth = new Date(year, month, 0).getDate();
  
  for (var d = 1; d <= daysInMonth; d++) {
    var dateStr = year + '-' + (month < 10 ? '0' + month : month) + '-' + (d < 10 ? '0' + d : d);
    if (!isWeekend(dateStr)) {
      days.push(dateStr);
    }
  }
  return days;
}
