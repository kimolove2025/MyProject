/**
 * Admin.gs - Admin Operations (User Management, Data Import/Export)
 */

/**
 * Get all users (admin only)
 */
function getAllUsers(token) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  var users = getSheetData('المستخدمين');
  var result = [];
  
  for (var i = 0; i < users.length; i++) {
    result.push({
      userId: users[i][0],
      username: users[i][1],
      displayName: users[i][3],
      role: users[i][4],
      assignedStages: users[i][5] ? String(users[i][5]) : '',
      assignedGrades: users[i][6] ? String(users[i][6]) : '',
      isActive: String(users[i][7]),
      createdAt: users[i][8],
      lastLogin: users[i][9] || 'لم يسجل دخول بعد'
    });
  }
  
  return { success: true, users: result };
}

/**
 * Add a new user (admin only)
 */
function addUser(token, userData) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  // Check if username already exists
  var existing = findRow('المستخدمين', function(row) { return row[1] === userData.username; });
  if (existing) return { success: false, error: 'اسم المستخدم موجود بالفعل' };
  
  var userId = generateId();
  var passwordHash = hashPassword(userData.password);
  var now = getNowTimestamp();
  
  var row = [
    userId,
    userData.username,
    passwordHash,
    userData.displayName,
    userData.role,
    userData.assignedStages || '',
    userData.assignedGrades || '',
    'TRUE',
    now,
    ''
  ];
  
  appendRow('المستخدمين', row);
  
  return { success: true, userId: userId, message: 'تم إضافة المستخدم بنجاح' };
}

/**
 * Update user (admin only)
 */
function updateUser(token, userId, updates) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  var updated = updateRows('المستخدمين',
    function(row) { return row[0] === userId; },
    function(row) {
      if (updates.displayName !== undefined) row[3] = updates.displayName;
      if (updates.role !== undefined) row[4] = updates.role;
      if (updates.assignedStages !== undefined) row[5] = updates.assignedStages;
      if (updates.assignedGrades !== undefined) row[6] = updates.assignedGrades;
      if (updates.isActive !== undefined) row[7] = updates.isActive;
      if (updates.password) row[2] = hashPassword(updates.password);
      return row;
    }
  );
  
  return updated > 0 ?
    { success: true, message: 'تم تحديث بيانات المستخدم بنجاح' } :
    { success: false, error: 'لم يتم العثور على المستخدم' };
}

/**
 * Delete user (admin only)
 */
function deleteUser(token, userId) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  // Prevent deleting self
  if (userId === session.userId) {
    return { success: false, error: 'لا يمكنك حذف حسابك الخاص' };
  }
  
  updateRows('المستخدمين',
    function(row) { return row[0] === userId; },
    function(row) { row[7] = 'FALSE'; return row; }
  );
  
  return { success: true, message: 'تم تعطيل حساب المستخدم' };
}

/**
 * Reset user password (admin only)
 */
function resetUserPassword(token, userId, newPassword) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  var newHash = hashPassword(newPassword);
  var updated = updateRows('المستخدمين',
    function(row) { return row[0] === userId; },
    function(row) { row[2] = newHash; return row; }
  );
  
  return updated > 0 ?
    { success: true, message: 'تم إعادة تعيين كلمة المرور بنجاح' } :
    { success: false, error: 'لم يتم العثور على المستخدم' };
}

/**
 * Update school settings (admin only)
 */
function updateSettings(token, settings) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  var sheet = getSheet_('الإعدادات');
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  
  for (var key in settings) {
    var found = false;
    for (var i = 0; i < data.length; i++) {
      if (data[i][0] === key) {
        data[i][1] = settings[key];
        found = true;
        break;
      }
    }
    if (!found) {
      data.push([key, settings[key]]);
    }
  }
  
  sheet.getRange(2, 1, data.length, 2).setValues(data);
  clearAllCaches();
  
  return { success: true, message: 'تم حفظ الإعدادات بنجاح' };
}

/**
 * Backup spreadsheet (admin only)
 */
function backupData(token) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  if (session.role !== 'admin') return { success: false, error: 'غير مصرح لك' };
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var name = ss.getName() + ' - نسخة احتياطية ' + getNowTimestamp();
    var copy = ss.copy(name);
    
    return {
      success: true,
      message: 'تم إنشاء نسخة احتياطية بنجاح',
      backupUrl: copy.getUrl(),
      backupName: name
    };
  } catch (e) {
    return { success: false, error: 'فشل إنشاء النسخة الاحتياطية: ' + e.message };
  }
}
