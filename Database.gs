/**
 * Database.gs - Generic CRUD helpers with request-scoped caching
 * All sheet I/O operations go through this module
 */

// Request-scoped cache
var _sheetCache = {};

/**
 * Get spreadsheet instance
 */
function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Get sheet by name
 */
function getSheet_(sheetName) {
  return getSpreadsheet_().getSheetByName(sheetName);
}

/**
 * Read entire sheet data as 2D array (cached per request)
 */
function getSheetData(sheetName) {
  if (_sheetCache[sheetName]) {
    return _sheetCache[sheetName];
  }
  
  var sheet = getSheet_(sheetName);
  if (!sheet || sheet.getLastRow() < 2) {
    _sheetCache[sheetName] = [];
    return [];
  }
  
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  _sheetCache[sheetName] = data;
  return data;
}

/**
 * Read sheet data as array of objects (using headers as keys)
 */
function getSheetDataAsObjects(sheetName) {
  var sheet = getSheet_(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];
  
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  
  return data.map(function(row) {
    var obj = {};
    headers.forEach(function(header, i) {
      obj[header] = row[i];
    });
    return obj;
  });
}

/**
 * Get sheet headers
 */
function getSheetHeaders(sheetName) {
  var sheet = getSheet_(sheetName);
  if (!sheet) return [];
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
}

/**
 * Append a single row to a sheet
 */
function appendRow(sheetName, rowArray) {
  var sheet = getSheet_(sheetName);
  sheet.appendRow(rowArray);
  clearCache_(sheetName);
}

/**
 * Batch append multiple rows
 */
function appendRows(sheetName, rows) {
  if (!rows || rows.length === 0) return;
  
  var sheet = getSheet_(sheetName);
  var lastRow = sheet.getLastRow();
  sheet.getRange(lastRow + 1, 1, rows.length, rows[0].length).setValues(rows);
  clearCache_(sheetName);
}

/**
 * Find rows matching a filter function
 */
function findRows(sheetName, filterFn) {
  var data = getSheetData(sheetName);
  return data.filter(filterFn);
}

/**
 * Find a single row matching a filter function
 */
function findRow(sheetName, filterFn) {
  var data = getSheetData(sheetName);
  for (var i = 0; i < data.length; i++) {
    if (filterFn(data[i])) return data[i];
  }
  return null;
}

/**
 * Update rows matching a filter with an update function
 */
function updateRows(sheetName, filterFn, updateFn) {
  var sheet = getSheet_(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return 0;
  
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  var updated = 0;
  
  for (var i = 0; i < data.length; i++) {
    if (filterFn(data[i])) {
      data[i] = updateFn(data[i]);
      updated++;
    }
  }
  
  if (updated > 0) {
    sheet.getRange(2, 1, data.length, data[0].length).setValues(data);
    clearCache_(sheetName);
  }
  
  return updated;
}

/**
 * Delete rows matching a filter function
 */
function deleteRows(sheetName, filterFn) {
  var sheet = getSheet_(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return 0;
  
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  var keepRows = [];
  var deleted = 0;
  
  for (var i = 0; i < data.length; i++) {
    if (filterFn(data[i])) {
      deleted++;
    } else {
      keepRows.push(data[i]);
    }
  }
  
  if (deleted > 0) {
    // Clear old data
    if (data.length > 0) {
      sheet.getRange(2, 1, data.length, data[0].length).clearContent();
    }
    // Write back kept rows
    if (keepRows.length > 0) {
      sheet.getRange(2, 1, keepRows.length, keepRows[0].length).setValues(keepRows);
    }
    clearCache_(sheetName);
  }
  
  return deleted;
}

/**
 * Count rows matching a filter
 */
function countRows(sheetName, filterFn) {
  var data = getSheetData(sheetName);
  var count = 0;
  for (var i = 0; i < data.length; i++) {
    if (filterFn(data[i])) count++;
  }
  return count;
}

/**
 * Clear request-scoped cache for a sheet
 */
function clearCache_(sheetName) {
  delete _sheetCache[sheetName];
}

/**
 * Clear all caches
 */
function clearAllCaches() {
  _sheetCache = {};
}

/**
 * Format a date value from Sheets to string
 */
function dateToString(dateVal) {
  if (!dateVal) return '';
  if (typeof dateVal === 'string') return dateVal;
  if (dateVal instanceof Date) {
    return Utilities.formatDate(dateVal, 'Africa/Cairo', 'yyyy-MM-dd');
  }
  return String(dateVal);
}
