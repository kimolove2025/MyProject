/**
 * Auth.gs - Authentication and Session Management
 * Uses ScriptProperties for session storage (shared across all users)
 */

var SESSION_DURATION_HOURS = 12;

/**
 * Login handler
 */
function doLogin(username, password) {
  try {
    var passwordHash = hashPassword(password);
    
    // Find user in المستخدمين sheet
    var users = getSheetData('المستخدمين');
    var user = null;
    
    for (var i = 0; i < users.length; i++) {
      if (users[i][1] === username && users[i][2] === passwordHash && isTrue(users[i][7])) {
        user = users[i];
        break;
      }
    }
    
    if (!user) {
      return { success: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
    }
    
    // Generate session token
    var token = generateId();
    var expiry = new Date().getTime() + (SESSION_DURATION_HOURS * 60 * 60 * 1000);
    
    // Store session in ScriptProperties
    var sessionData = JSON.stringify({
      userId: user[0],
      username: user[1],
      displayName: user[3],
      role: user[4],
      assignedStages: user[5] ? String(user[5]).split(',') : [],
      assignedGrades: user[6] ? String(user[6]).split(',') : [],
      expiry: expiry
    });
    
    PropertiesService.getScriptProperties().setProperty('session_' + token, sessionData);
    
    // Update last login
    updateRows('المستخدمين',
      function(row) { return row[0] === user[0]; },
      function(row) { row[9] = getNowTimestamp(); return row; }
    );
    
    return {
      success: true,
      token: token,
      role: user[4],
      displayName: user[3],
      userId: user[0]
    };
    
  } catch (e) {
    Logger.log('Login error: ' + e.toString());
    return { success: false, error: 'حدث خطأ أثناء تسجيل الدخول' };
  }
}

/**
 * Validate session token
 */
function validateSession(token) {
  if (!token) return { valid: false };
  
  try {
    var sessionStr = PropertiesService.getScriptProperties().getProperty('session_' + token);
    if (!sessionStr) return { valid: false };
    
    var session = JSON.parse(sessionStr);
    
    // Check expiry
    if (new Date().getTime() > session.expiry) {
      PropertiesService.getScriptProperties().deleteProperty('session_' + token);
      return { valid: false };
    }
    
    return {
      valid: true,
      userId: session.userId,
      username: session.username,
      displayName: session.displayName,
      role: session.role,
      assignedStages: session.assignedStages,
      assignedGrades: session.assignedGrades
    };
    
  } catch (e) {
    Logger.log('Session validation error: ' + e.toString());
    return { valid: false };
  }
}

/**
 * Logout handler
 */
function doLogout(token) {
  try {
    if (token) {
      PropertiesService.getScriptProperties().deleteProperty('session_' + token);
    }
    return { success: true };
  } catch (e) {
    return { success: false };
  }
}

/**
 * Check if user is admin
 */
function isAdmin(token) {
  var session = validateSession(token);
  return session.valid && session.role === 'admin';
}

/**
 * Check if user has access to a specific stage/grade
 */
function hasAccess(token, stage, grade) {
  var session = validateSession(token);
  if (!session.valid) return false;
  if (session.role === 'admin') return true;
  
  var hasStageAccess = session.assignedStages.indexOf(stage) !== -1;
  var hasGradeAccess = session.assignedGrades.indexOf('الكل') !== -1 || 
                       session.assignedGrades.indexOf(String(grade)) !== -1;
  
  return hasStageAccess && hasGradeAccess;
}

/**
 * Change password
 */
function changePassword(token, oldPassword, newPassword) {
  var session = validateSession(token);
  if (!session.valid) return { success: false, error: 'جلسة غير صالحة' };
  
  var oldHash = hashPassword(oldPassword);
  var users = getSheetData('المستخدمين');
  var userFound = false;
  
  for (var i = 0; i < users.length; i++) {
    if (users[i][0] === session.userId && users[i][2] === oldHash) {
      userFound = true;
      break;
    }
  }
  
  if (!userFound) {
    return { success: false, error: 'كلمة المرور القديمة غير صحيحة' };
  }
  
  var newHash = hashPassword(newPassword);
  updateRows('المستخدمين',
    function(row) { return row[0] === session.userId; },
    function(row) { row[2] = newHash; return row; }
  );
  
  return { success: true, message: 'تم تغيير كلمة المرور بنجاح' };
}

/**
 * Get current user info
 */
function getCurrentUser(token) {
  var session = validateSession(token);
  if (!session.valid) return null;
  
  return {
    userId: session.userId,
    username: session.username,
    displayName: session.displayName,
    role: session.role,
    assignedStages: session.assignedStages,
    assignedGrades: session.assignedGrades
  };
}
