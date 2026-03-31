/**
 * Setup.gs - One-time initialization for the School Attendance System
 * مجمع فاطمة الزهراء للتعليم الأساسى
 * Run initializeSystem() once from the Script Editor
 */

function initializeSystem() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // Create all required sheets
  createSettingsSheet_(ss);
  createUsersSheet_(ss);
  createStudentsSheet_(ss);
  createAttendanceLogSheet_(ss);
  createAbsencesSheet_(ss);
  createStudentArchiveSheet_(ss);
  
  // Remove default "Sheet1" if exists
  var defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }
  
  // Set spreadsheet properties
  ss.setSpreadsheetLocale('ar_EG');
  
  SpreadsheetApp.flush();
  Logger.log('✅ System initialized successfully!');
  Logger.log('Default admin account: admin / admin123');
  Logger.log('⚠️ Please change the admin password after first login.');
}

function createSettingsSheet_(ss) {
  var sheet = ss.getSheetByName('الإعدادات');
  if (!sheet) {
    sheet = ss.insertSheet('الإعدادات');
  }
  
  // Headers
  sheet.getRange('A1:B1').setValues([['المفتاح', 'القيمة']]);
  sheet.getRange('A1:B1').setFontWeight('bold').setBackground('#1565C0').setFontColor('#FFFFFF');
  
  // Default settings
  var settings = [
    ['schoolName', 'مجمع فاطمة الزهراء للتعليم الأساسى'],
    ['governorate', 'محافظة الإسماعيلية'],
    ['directorate', 'مديرية التربية والتعليم'],
    ['academicYear', '2025-2026'],
    ['maxClassesPerGrade', '10'],
    ['timezone', 'Africa/Cairo'],
    ['weekendDays', 'Friday,Saturday'],
    ['schoolNameKG', 'مدرسة فاطمة الزهراء رياض أطفال'],
    ['schoolNamePrimary', 'مدرسة فاطمة الزهراء الابتدائية'],
    ['schoolNamePreparatory', 'مدرسة فاطمة الزهراء الإعدادية']
  ];
  
  sheet.getRange(2, 1, settings.length, 2).setValues(settings);
  sheet.setColumnWidth(1, 200);
  sheet.setColumnWidth(2, 400);
  sheet.getRange('A:B').setHorizontalAlignment('right');
}

function createUsersSheet_(ss) {
  var sheet = ss.getSheetByName('المستخدمين');
  if (!sheet) {
    sheet = ss.insertSheet('المستخدمين');
  }
  
  var headers = [
    'userId', 'اسم المستخدم', 'كلمة المرور المشفرة', 'الاسم الكامل',
    'الدور', 'المراحل المسموحة', 'الصفوف المسموحة', 'نشط',
    'تاريخ الإنشاء', 'آخر دخول'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#1565C0').setFontColor('#FFFFFF');
  
  // Create default admin account
  var adminId = generateUUID_();
  var adminPasswordHash = hashPassword_('admin123');
  var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
  
  var adminRow = [
    adminId, 'admin', adminPasswordHash, 'مدير النظام',
    'admin', 'رياض أطفال,ابتدائى,إعدادى', 'الكل', 'TRUE',
    now, ''
  ];
  
  sheet.getRange(2, 1, 1, adminRow.length).setValues([adminRow]);
  
  // Column widths
  var widths = [120, 120, 250, 180, 80, 200, 150, 60, 160, 160];
  for (var i = 0; i < widths.length; i++) {
    sheet.setColumnWidth(i + 1, widths[i]);
  }
  
  // Data validation for role
  var roleRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['admin', 'teacher'])
    .setAllowInvalid(false)
    .build();
  sheet.getRange('E2:E1000').setDataValidation(roleRule);
}

function createStudentsSheet_(ss) {
  var sheet = ss.getSheetByName('الطلاب');
  if (!sheet) {
    sheet = ss.insertSheet('الطلاب');
  }
  
  var headers = [
    'رقم الطالب', 'اسم الطالب', 'النوع', 'المرحلة',
    'الصف', 'الفصل', 'رمز الفصل', 'نشط',
    'تاريخ التسجيل', 'ملاحظات'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#2E7D32').setFontColor('#FFFFFF');
  
  // Column widths
  var widths = [140, 250, 60, 100, 120, 60, 80, 60, 120, 200];
  for (var i = 0; i < widths.length; i++) {
    sheet.setColumnWidth(i + 1, widths[i]);
  }
  
  // Data validations
  var genderRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['بنون', 'بنات'])
    .setAllowInvalid(false)
    .build();
  sheet.getRange('C2:C10000').setDataValidation(genderRule);
  
  var stageRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['رياض أطفال', 'ابتدائى', 'إعدادى'])
    .setAllowInvalid(false)
    .build();
  sheet.getRange('D2:D10000').setDataValidation(stageRule);
}

function createAttendanceLogSheet_(ss) {
  var sheet = ss.getSheetByName('سجل_الحضور');
  if (!sheet) {
    sheet = ss.insertSheet('سجل_الحضور');
  }
  
  var headers = [
    'التاريخ', 'المرحلة', 'الصف', 'الفصل',
    'معرف المسجل', 'اسم المسجل', 'وقت التسجيل',
    'إجمالى المقيدين', 'إجمالى الغائبين'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#E65100').setFontColor('#FFFFFF');
  
  var widths = [100, 100, 120, 60, 120, 150, 160, 120, 120];
  for (var i = 0; i < widths.length; i++) {
    sheet.setColumnWidth(i + 1, widths[i]);
  }
}

function createAbsencesSheet_(ss) {
  var sheet = ss.getSheetByName('الغياب');
  if (!sheet) {
    sheet = ss.insertSheet('الغياب');
  }
  
  var headers = [
    'التاريخ', 'رقم الطالب', 'اسم الطالب', 'النوع',
    'المرحلة', 'الصف', 'الفصل', 'معرف المسجل', 'وقت التسجيل'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#C62828').setFontColor('#FFFFFF');
  
  var widths = [100, 140, 250, 60, 100, 120, 60, 120, 160];
  for (var i = 0; i < widths.length; i++) {
    sheet.setColumnWidth(i + 1, widths[i]);
  }
}

function createStudentArchiveSheet_(ss) {
  var sheet = ss.getSheetByName('أرشيف_الطلاب');
  if (!sheet) {
    sheet = ss.insertSheet('أرشيف_الطلاب');
  }
  
  var headers = [
    'رقم الطالب', 'اسم الطالب', 'النوع', 'المرحلة',
    'الصف', 'الفصل', 'رمز الفصل', 'نشط',
    'تاريخ التسجيل', 'ملاحظات', 'تاريخ الأرشفة'
  ];
  
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#616161').setFontColor('#FFFFFF');
  
  var widths = [140, 250, 60, 100, 120, 60, 80, 60, 120, 200, 120];
  for (var i = 0; i < widths.length; i++) {
    sheet.setColumnWidth(i + 1, widths[i]);
  }
}

// Helper: Generate UUID
function generateUUID_() {
  return Utilities.getUuid();
}

// Helper: Hash password with SHA-256
function hashPassword_(password) {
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
