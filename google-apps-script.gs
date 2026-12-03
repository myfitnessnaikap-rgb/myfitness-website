/**
 * ========================================
 * MYFITNESS GYM - GOOGLE APPS SCRIPT BACKEND
 * ========================================
 * 
 * DEPLOYMENT INSTRUCTIONS:
 * 1. Go to https://script.google.com
 * 2. Create a new project
 * 3. Copy this code into the script editor
 * 4. Set up Google Sheets (see setup instructions below)
 * 5. Deploy as Web App:
 *    - Click "Deploy" > "New Deployment"
 *    - Select type: Web App
 *    - Execute as: Me
 *    - Who has access: Anyone
 *    - Copy the Web App URL and paste it in script.js CONFIG.API_URL
 * 
 * GOOGLE SHEETS SETUP:
 * Create a new Google Sheet with these sheets/tabs:
 * 
 * Sheet 1: "Members" - Columns:
 *   A: Timestamp | B: Transaction ID | C: Full Name | D: Email
 *   E: Phone | F: DOB | G: Weight (kg) | H: Height (cm)
 *   I: Health Issues | J: Plan ID | K: Plan Name | L: Plan Price
 *   M: Plan Duration | N: Profile Photo URL | O: Payment Status
 *   P: Payment Transaction ID | Q: Member Since
 * 
 * Sheet 2: "Plans" - Columns:
 *   A: Plan ID | B: Plan Name | C: Price (NPR) | D: Duration
 *   E: Features (comma-separated) | F: Featured (TRUE/FALSE)
 *   G: Status (ACTIVE/INACTIVE)
 * 
 * Add sample plans to the Plans sheet:
 *   basic | Basic | 500 | month | Gym Access,Basic Equipment | FALSE | ACTIVE
 *   premium | Premium | 1000 | month | Gym Access,All Equipment,Personal Trainer | TRUE | ACTIVE
 *   yearly | Yearly | 8000 | year | Gym Access,All Equipment,Personal Trainer,Freeze Option | FALSE | ACTIVE
 */

// ========================================
// CONFIGURATION - Update these values!
// ========================================
var CONFIG = {
  // Google Spreadsheet ID (required for standalone scripts)
  SPREADSHEET_ID: '1bYsvPdD3I9_fif7kP6ykk3WkKtBU2mEZK4RR4E2_gcE',

  // Google Drive folder ID for storing photos
  PHOTO_FOLDER_ID: '1GcOYeVzI3dE3vGjx5HOfnMXVM_04qbIi',

  // Fonepay Configuration
  FONEPAY: {
    MERCHANT_CODE: 'YOUR_MERCHANT_CODE',
    SECRET_KEY: 'YOUR_SECRET_KEY',           // HMAC signing key from Fonepay
    USERNAME: 'YOUR_USERNAME',
    PASSWORD: 'YOUR_PASSWORD',
    DEV_API: 'https://uat-new-merchant-api.fonepay.com/api',  // Sandbox
    LIVE_API: 'https://merchantapi.fonepay.com/api'           // Production
  },

  // Sheet names
  MEMBERS_SHEET: 'Members',
  PLANS_SHEET: 'Plans'
};

// ========================================
// MAIN HANDLERS
// ========================================

/**
 * Add CORS headers to the response.
 * NOTE: In Apps Script, headers are set on e.output (OutputProperties),
 * NOT on the returned TextOutput object.
 */
function addCorsHeaders(e) {
  if (e && e.output) {
    e.output.setHeader('Access-Control-Allow-Origin', '*');
    e.output.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    e.output.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
}

/**
 * Handle CORS preflight requests (for OPTIONS method)
 */
function doOptions(e) {
  addCorsHeaders(e);
  return ContentService.createTextOutput('').setMimeType(ContentService.MimeType.TEXT);
}

/**
 * GET Request Handler - Handles plan data retrieval
 * IMPORTANT: When deploying, select "Who has access: Anyone" (not "Anyone with Google account")
 */
function doGet(e) {
  addCorsHeaders(e);
  var params = e.parameter;

  switch (params.action) {
    case 'getPlans':
      return getPlans();
    case 'test':
      // Diagnostic endpoint - checks spreadsheet connection
      try {
        var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
        return sendJSON({
          success: true,
          message: 'Google Apps Script is working!',
          spreadsheetName: ss.getName(),
          sheets: ss.getSheets().map(function(s) { return s.getName(); }),
          hasMembersSheet: !!ss.getSheetByName(CONFIG.MEMBERS_SHEET),
          hasPlansSheet: !!ss.getSheetByName(CONFIG.PLANS_SHEET)
        });
      } catch (testErr) {
        return sendJSON({ success: false, message: 'Spreadsheet access failed: ' + testErr.toString() });
      }
    case 'checkPaymentStatus':
      // Check payment status via Fonepay API using PRN lookup
      try {
        var txId = params.transactionId || '';
        if (!txId) {
          return sendJSON({ success: false, message: 'Transaction ID required' });
        }

        // Find the PRN for this transaction from QrData sheet
        var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
        var qrSheet = spreadsheet.getSheetByName('QrData');
        if (!qrSheet) {
          return sendJSON({ success: false, message: 'QR data not found', paymentStatus: 'NOT_FOUND' });
        }

        var qrData = qrSheet.getDataRange().getValues();
        var prn = null;

        // First row is headers; look for matching transaction ID in column 0
        for (var i = 1; i < qrData.length; i++) {
          if (String(qrData[i][0]) === String(txId)) {
            prn = String(qrData[i][1]); // PRN is in column 1
            break;
          }
        }

        if (!prn) {
          return sendJSON({ success: false, message: 'Transaction not found', paymentStatus: 'NOT_FOUND' });
        }

        // Call Fonepay API to check actual payment status
        var fonepayResult = checkQrStatus(prn);

        return sendJSON({
          success: fonepayResult.success,
          transactionId: txId,
          prn: prn,
          paymentStatus: fonepayResult.paymentStatus || 'UNKNOWN',
          isPaid: fonepayResult.paymentStatus && (fonepayResult.paymentStatus.toLowerCase() === 'success' || fonepayResult.paymentStatus.toLowerCase() === 'completed'),
          message: fonepayResult.message
        });

      } catch (err) {
        return sendJSON({ success: false, message: 'Error checking status: ' + err.toString(), paymentStatus: 'ERROR' });
      }
    default:
      return sendJSON({ success: false, message: 'Invalid action' });
  }
}



/**
 * POST Request Handler - Handles form submission and registration.
 * Every POST is logged to a text file in Google Drive (see writePostLog).
 */
function doPost(e) {
  addCorsHeaders(e);

  var action = 'unknown';

  try {
    var formData = parseFormData(e);
    action = formData.action || 'unknown';

    // Log: POST received with these fields (photo shown as size, not content)
    var fieldSummary = {};
    for (var key in formData) {
      if (formData.hasOwnProperty(key)) {
        if (key === 'profilePhoto' && formData.profilePhoto && formData.profilePhoto.content) {
          fieldSummary[key] = '[base64 image, ' + formData.profilePhoto.content.length + ' chars, ' + (formData.profilePhoto.contentType || 'unknown') + ']';
        } else {
          fieldSummary[key] = String(formData[key]);
        }
      }
    }
    writePostLog('POST received | action=' + action + ' | fields: ' + JSON.stringify(fieldSummary));

    var result;
    if (action === 'registerMember') {
      result = registerMember(formData);
    } else if (action === 'paymentCallback') {
      result = handlePaymentCallback(formData);
    } else if (action === 'generateQr') {
      // Generate Fonepay dynamic QR code
      var amount = formData.amount || '0';
      var transactionId = formData.transactionId || '';
      result = generateQr(amount, transactionId);
    } else {
      result = { success: false, message: 'Invalid action: ' + action };
    }

    // Log: final outcome of this POST
    var status = result.success ? 'SUCCESS' : 'FAILED';
    writePostLog('action=' + action + ' | txId=' + (result.transactionId || '-') + ' | ' + status + ': ' + (result.message || ''));

    return sendHTMLPostMessage(result);

  } catch (error) {
    var msg = 'doPost error: ' + error.toString();
    Logger.log(msg);
    saveDebugLog(msg);
    writePostLog('action=' + action + ' | ERROR: ' + error.toString());
    return sendHTMLPostMessage({ success: false, message: error.toString() });
  }
}

// ========================================
// PLAN MANAGEMENT
// ========================================

/**
 * Retrieve all active plans from Google Sheets
 */
function getPlans() {
  try {
    var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(CONFIG.PLANS_SHEET);

    if (!sheet) {
      throw new Error('Plans sheet not found');
    }

    var data = sheet.getDataRange().getValues();
    var headers = data.shift(); // Remove header row
    var plans = [];

    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var plan = {
        id: String(row[0]),
        name: String(row[1]),
        price: Number(row[2]) || 0,
        duration: String(row[3]) || 'month',
        features: (String(row[4]) || '').split(',').map(function(f) { return f.trim(); }).filter(function(f) { return f; }),
        featured: row[5] === true || String(row[5]).toLowerCase() === 'true',
        status: String(row[6]) || 'ACTIVE'
      };

      if (plan.status.toUpperCase() === 'ACTIVE') {
        plans.push(plan);
      }
    }

    return sendJSON({ success: true, plans: plans });

  } catch (error) {
    var msg = 'getPlans error: ' + error.toString();
    Logger.log(msg);
    saveDebugLog(msg);
    // No fallback - surface the real error so issues are visible
    return sendJSON({ success: false, message: 'Failed to load plans: ' + error.toString() });
  }
}

// ========================================
// MEMBER REGISTRATION
// ========================================

/**
 * Register a new member - Uploads photo to Drive, saves data to Sheets
 */
function registerMember(formData) {
  try {
    var fullName = formData.fullName || '';
    var email = formData.email || '';
    var phone = formData.phone || '';
    var dob = formData.dob || '';
    var weight = formData.weight || '';
    var height = formData.height || '';
    var healthIssues = formData.healthIssues || '';
    var planId = formData.planId || '';
    var planName = formData.planName || '';
    var planPrice = formData.planPrice || 0;
    var planDuration = formData.duration || 'month';

    // Validate required fields
    if (!fullName || !email || !phone) {
      throw new Error('Name, email, and phone are required');
    }

    // Use provided transaction ID or generate one
    var transactionId = formData.transactionId || ('GYM' + Date.now().toString().slice(-8) + Math.floor(Math.random() * 1000));

    // Upload profile photo to Google Drive
    var photoUrl = '';
    if (formData.profilePhoto && formData.profilePhoto.content) {
      photoUrl = uploadProfilePhoto(formData.profilePhoto, fullName, transactionId);
    }

    // Save member data to Google Sheets
    var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(CONFIG.MEMBERS_SHEET);

    if (!sheet) {
      throw new Error('Members sheet not found');
    }

    // Auto-resize columns for better readability (non-critical - ignore if it fails)
    try {
      sheet.autoResizeColumns(0, 16);
    } catch (e) {
      Logger.log('autoResizeColumns failed (non-critical): ' + e.toString());
    }

    // Append row: Timestamp, TxID, Name, Email, Phone, DOB, Weight, Height, Health, PlanID, PlanName, Price, Duration, PhotoURL, PaymentStatus, PaymentTxId, MemberSince
    sheet.appendRow([
      new Date(),           // A: Timestamp
      transactionId,        // B: Transaction ID
      fullName,             // C: Full Name
      email,                // D: Email
      phone,                // E: Phone
      dob,                  // F: DOB
      weight,               // G: Weight (kg)
      height,               // H: Height (cm)
      healthIssues,         // I: Health Issues
      planId,               // J: Plan ID
      planName,             // K: Plan Name
      planPrice,            // L: Plan Price
      planDuration,         // M: Plan Duration
      photoUrl,             // N: Profile Photo URL
      'PENDING',            // O: Payment Status (updated after payment)
      '',                   // P: Payment Transaction ID
      new Date()            // Q: Member Since
    ]);

    var successMsg = 'SUCCESS - Member registered: ' + fullName + ' (' + transactionId + ')';
    Logger.log(successMsg);
    saveDebugLog(successMsg);

    return {
      success: true,
      transactionId: transactionId,
      message: 'Registration successful. Data saved to Google Sheets.'
    };

  } catch (error) {
    var msg = 'ERROR - registerMember: ' + error.toString();
    Logger.log(msg);
    saveDebugLog(msg);
    return { success: false, message: msg };
  }
}

/**
 * Upload profile photo to Google Drive
 */
function uploadProfilePhoto(fileData, name, transactionId) {
  try {
    var contentType = fileData.contentType;
    var data = fileData.content;
    
    // Remove data:image/xxx;base64, prefix if present
    if (data.indexOf('base64') !== -1) {
      var commaIndex = data.indexOf(',');
      if (commaIndex !== -1) {
        data = data.substring(commaIndex + 1);
      }
    }

    // Decode base64 to bytes
    var decoded = Utilities.base64Decode(data, Utilities.Charset.UTF_8);

    // Create file in Google Drive
    var folder = DriveApp.getFolderById(CONFIG.PHOTO_FOLDER_ID);
    var fileName = transactionId + '_' + name.replace(/\s+/g, '_') + '.jpg';
    var blob = Utilities.newBlob(decoded, contentType, fileName);
    var file = folder.createFile(blob);

    Logger.log('Photo uploaded: ' + fileName);

    return file.getUrl();

  } catch (error) {
    Logger.log('uploadProfilePhoto error: ' + error.toString());
    return ''; // Return empty string if upload fails
  }
}

// ========================================
// FONEPAY PAYMENT HANDLING
// ========================================

/**
 * Handle Fonepay payment callback/webhook
 */
function handlePaymentCallback(formData) {
  try {
    var transactionId = formData.transaction_uuid || '';
    var status = formData.status || '';
    var fonepayTxId = formData.fonepay_transaction_id || '';

    Logger.log('Payment callback: ' + transactionId + ' - Status: ' + status);

    if (!transactionId) {
      return { success: false, message: 'No transaction ID provided' };
    }

    // Update payment status in Google Sheets
    var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(CONFIG.MEMBERS_SHEET);

    if (!sheet) {
      throw new Error('Members sheet not found');
    }

    var data = sheet.getDataRange().getValues();
    var headers = data[0];
    var txIndex = -1;
    
    // Find Transaction ID column index
    for (var i = 0; i < headers.length; i++) {
      if (headers[i] === 'Transaction ID') {
        txIndex = i;
        break;
      }
    }

    if (txIndex === -1) {
      throw new Error('Transaction ID column not found');
    }

    for (var j = 1; j < data.length; j++) {
      if (data[j][txIndex] === transactionId) {
        // Update payment status column (O = 15th column, index 14) and payment TX ID (P = 16th column, index 15)
        sheet.getRange(j + 1, 15).setValue(status.toUpperCase()); // Payment Status
        sheet.getRange(j + 1, 16).setValue(fonepayTxId);          // Payment Transaction ID
        break;
      }
    }

    Logger.log('Payment updated for transaction: ' + transactionId);

    return { success: true, transactionId: transactionId, message: 'Payment status updated' };

  } catch (error) {
    var msg = 'handlePaymentCallback error: ' + error.toString();
    Logger.log(msg);
    saveDebugLog(msg);
    return { success: false, message: msg };
  }
}

// ========================================
// FONEPAY DYNAMIC QR GENERATION
// ========================================

/**
 * Generate HMAC_SHA512 signature for Fonepay API requests.
 */
function generateHmacSha512(secretKey, message) {
  try {
    var keyBytes = Utilities.newBlob(secretKey).getBytes();
    var mac = Utilities.hmacSha512Signature(message, keyBytes);
    return byteToHex(mac);
  } catch (e) {
    Logger.log('HMAC generation failed: ' + e.toString());
    return '';
  }
}

/**
 * Convert byte array to lowercase hex string.
 */
function byteToHex(byteArray) {
  var hex = [];
  for (var i = 0; i < byteArray.length; i++) {
    var b = byteArray[i];
    if (b < 0) b += 256;
    var hexChar = '0123456789abcdef'.substring((b >> 4) & 0xf, (b >> 4) & 0xf + 1);
    hex.push(hexChar);
    hexChar = '0123456789abcdef'.substring(b & 0xf, b & 0xf + 1);
    hex.push(hexChar);
  }
  return hex.join('');
}

/**
 * Generate Fonepay dynamic QR code for a given amount and transaction.
 */
function generateQr(amount, transactionId) {
  try {
    var merchantCode = CONFIG.FONEPAY.MERCHANT_CODE;
    var secretKey = CONFIG.FONEPAY.SECRET_KEY;
    var username = CONFIG.FONEPAY.USERNAME;
    var password = CONFIG.FONEPAY.PASSWORD;
    var apiBase = CONFIG.FONEPAY.LIVE_API || 'https://merchantapi.fonepay.com/api';

    if (!merchantCode || merchantCode === 'YOUR_MERCHANT_CODE') {
      throw new Error('Fonepay MERCHANT_CODE not configured');
    }
    if (!secretKey || secretKey === 'YOUR_SECRET_KEY') {
      throw new Error('Fonepay SECRET_KEY not configured');
    }

    // Generate unique PRN (Product Reference Number) for this transaction
    var prn = 'GYM' + transactionId + '_' + Date.now().toString();

    // Build HMAC message: AMOUNT,PRN,MERCHANT-CODE,REMARKS1,REMARKS2
    var remarks1 = 'MyFitness Gym - ' + transactionId;
    var remarks2 = 'Membership Fee';
    var hmacMessage = amount + ',' + prn + ',' + merchantCode + ',' + remarks1 + ',' + remarks2;
    var dataValidation = generateHmacSha512(secretKey, hmacMessage);

    // Build request payload
    var payload = {
      'amount': String(amount),
      'remarks1': remarks1,
      'remarks2': remarks2,
      'prn': prn,
      'merchantCode': merchantCode,
      'dataValidation': dataValidation,
      'username': username,
      'password': password
    };

    Logger.log('Fonepay QR request: ' + JSON.stringify(payload));

    // Send POST request to Fonepay API
    var url = apiBase + '/merchant/merchantDetailsForThirdParty/thirdPartyDynamicQrDownload';
    var payloadString = JSON.stringify(payload);
    var options = {
      'method': 'post',
      'contentType': 'application/json',
      'payload': payloadString,
      'muteHttpLogging': true
    };

    var response = UrlFetchApp.fetch(url, options);
    var jsonResponse = JSON.parse(response.getContentText());

    Logger.log('Fonepay QR response: ' + JSON.stringify(jsonResponse));

    if (jsonResponse.success && jsonResponse.qrMessage) {
      // Save QR details to Members sheet for tracking
      try {
        var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
        var sheet = spreadsheet.getSheetByName(CONFIG.MEMBERS_SHEET);
        if (sheet) {
          var qrData = JSON.stringify({
            prn: prn,
            qrMessage: jsonResponse.qrMessage,
            wsUrl: jsonResponse.thirdpartyQrWebSocketUrl || ''
          });
          // Append QR data to a new sheet for tracking
          var qrSheet = spreadsheet.getSheetByName('QrData');
          if (!qrSheet) {
            qrSheet = spreadsheet.insertSheet('QrData');
            qrSheet.appendRow(['Transaction ID', 'PRN', 'QR Message', 'WebSocket URL', 'Created At']);
          }
          qrSheet.appendRow([transactionId, prn, jsonResponse.qrMessage, jsonResponse.thirdpartyQrWebSocketUrl || '', new Date()]);
        }
      } catch (e) {
        Logger.log('Failed to save QR data: ' + e.toString());
      }

      return {
        success: true,
        transactionId: transactionId,
        qrMessage: jsonResponse.qrMessage,
        wsUrl: jsonResponse.thirdpartyQrWebSocketUrl || '',
        message: 'QR code generated successfully'
      };
    } else {
      throw new Error(jsonResponse.message || 'Failed to generate QR');
    }

  } catch (error) {
    var msg = 'generateQr error: ' + error.toString();
    Logger.log(msg);
    saveDebugLog(msg);
    return { success: false, message: msg };
  }
}

/**
 * Check QR request status by calling Fonepay's check-status API.
 * Returns payment status from Fonepay directly.
 */
function checkQrStatus(prn) {
  try {
    var merchantCode = CONFIG.FONEPAY.MERCHANT_CODE;
    var secretKey = CONFIG.FONEPAY.SECRET_KEY;
    var username = CONFIG.FONEPAY.USERNAME;
    var password = CONFIG.FONEPAY.PASSWORD;
    var apiBase = CONFIG.FONEPAY.LIVE_API || 'https://merchantapi.fonepay.com/api';

    // Build HMAC message: PRN,MERCHANT-CODE (for check status)
    var hmacMessage = prn + ',' + merchantCode;
    var dataValidation = generateHmacSha512(secretKey, hmacMessage);

    // Build request payload for check-status endpoint
    var payload = {
      'prn': prn,
      'merchantCode': merchantCode,
      'dataValidation': dataValidation,
      'username': username,
      'password': password
    };

    Logger.log('Fonepay Check Status request for PRN: ' + prn);

    // Send POST request to Fonepay check-status API
    var url = apiBase + '/merchant/merchantDetailsForThirdParty/thirdPartyDynamicQrGetStatus';
    var payloadString = JSON.stringify(payload);
    var options = {
      'method': 'post',
      'contentType': 'application/json',
      'payload': payloadString,
      'muteHttpLogging': true
    };

    var response = UrlFetchApp.fetch(url, options);
    var jsonResponse = JSON.parse(response.getContentText());

    Logger.log('Fonepay Check Status response: ' + JSON.stringify(jsonResponse));

    return {
      success: true,
      prn: prn,
      paymentStatus: jsonResponse.paymentStatus || 'UNKNOWN',
      fonepayTraceId: jsonResponse.fonepayTraceId || '',
      message: jsonResponse.message || 'Status checked'
    };

  } catch (error) {
    var msg = 'checkQrStatus error: ' + error.toString();
    Logger.log(msg);
    saveDebugLog(msg);
    return { success: false, message: msg, paymentStatus: 'ERROR' };
  }
}

// ========================================
// UTILITY FUNCTIONS
// ========================================

/**
 * Parse form data from doPost request
 * Handles URL-encoded, JSON, and multipart/form-data
 */
function parseFormData(e) {
  var formData = {};

  try {
    var rawData = e.postData ? e.postData.contents : '';
    Logger.log('Raw post data: ' + rawData.substring(0, 500));
    
    // Try to parse as JSON first
    if (rawData && rawData.indexOf('{') === 0) {
      var data = JSON.parse(rawData);
      for (var key in data) {
        if (data.hasOwnProperty(key)) {
          formData[key] = data[key];
        }
      }
    } else if (rawData && rawData.indexOf('boundary=') !== -1) {
      // Parse multipart/form-data
      var boundary = rawData.split('boundary=')[1].split('\n')[0].replace(/"/g, '');
      var parts = rawData.split('--' + boundary);
      
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i];
        if (part.indexOf('Content-Disposition') !== -1 && part.indexOf('name="') !== -1) {
          var nameMatch = part.match(/name="([^"]+)"/);
          var valueMatch = part.split('\r\n\r\n')[1];
          
          if (nameMatch && valueMatch) {
            var name = nameMatch[1];
            var value = valueMatch.replace(/\r\n--.*$/m, '').replace(/\r\n$/, '');
            formData[name] = decodeURIComponent(value.replace(/\+/g, '%20'));
          }
        }
      }
    } else {
      // Parse URL-encoded form data (application/x-www-form-urlencoded)
      var pairs = rawData.split('&');
      for (var i = 0; i < pairs.length; i++) {
        var pair = pairs[i];
        if (pair && pair.indexOf('=') !== -1) {
          var kv = pair.split('=');
          if (kv[0] && kv[1]) {
            formData[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1]);
          }
        }
      }
    }
  } catch (err) {
    Logger.log('parseFormData error: ' + err.toString());
  }

  // Handle file upload (base64 encoded as JSON string)
  try {
    if (formData.profilePhotoData && typeof formData.profilePhotoData === 'string') {
      var decoded = JSON.parse(formData.profilePhotoData);
      formData.profilePhoto = {
        content: decoded.content,
        contentType: decoded.contentType
      };
    }
  } catch (err) {
    // No file or invalid format - this is fine
    Logger.log('No profile photo or invalid format');
  }

  // Log parsed data (replace huge base64 photo with a size note)
  var logData = {};
  for (var key in formData) {
    if (formData.hasOwnProperty(key)) {
      if (key === 'profilePhoto' && formData.profilePhoto && formData.profilePhoto.content) {
        logData[key] = 'base64 image (' + formData.profilePhoto.content.length + ' chars, ' + (formData.profilePhoto.contentType || 'unknown') + ')';
      } else {
        logData[key] = String(formData[key]);
      }
    }
  }
  var parsedLog = 'Parsed form data: ' + JSON.stringify(logData);
  Logger.log(parsedLog);
  saveDebugLog(parsedLog);

  return formData;
}

/**
 * Send JSON response (used for GET requests / fetch()).
 * NOTE: CORS headers are set on e.output in doGet/doPost (see addCorsHeaders),
 * because TextOutput objects do NOT have a setHeader method.
 */
function sendJSON(data) {
  var output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

/**
 * Send response to a hidden-iframe form POST using postMessage.
 * Browser JS cannot read cross-origin JSON from an iframe, so we wrap the
 * JSON in an HTML page that posts it back to the parent window.
 */
function sendHTMLPostMessage(data) {
  var jsonStr = JSON.stringify(data);
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body>';
  html += '<script>try { window.parent.postMessage(' + jsonStr + ', "*"); } catch(e) {} <' + '/script></body></html>';
  var output = ContentService.createTextOutput(html);
  output.setMimeType(ContentService.MimeType.HTML);
  return output;
}

/**
 * Save debug messages to a 'DebugLog' sheet in Google Sheets.
 * This works even when the Apps Script execution log UI shows nothing.
 */
function saveDebugLog(message) {
  try {
    var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = ss.getSheetByName('DebugLog');
    if (!sheet) {
      sheet = ss.insertSheet('DebugLog');
      sheet.appendRow(['Timestamp', 'Message']);
    }
    sheet.appendRow([new Date(), message]);
  } catch (e) {
    // Can't save debug log - ignore so it doesn't break the main flow
  }
}

// ========================================
// LOG FILE SYSTEM (Google Drive)
// Google Apps Script has no local file system, so log files are stored as
// .txt files inside a Google Drive folder named "MyFitness Website Logs".
// Every POST appends lines to "post_requests.log" in that folder.
// ========================================

function getLogFolder() {
  var folders = DriveApp.getFoldersByName('MyFitness Website Logs');
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder('MyFitness Website Logs');
}

/**
 * Append a line to a log file in the Drive log folder (creates it if missing).
 */
function appendToLogFile(fileName, line) {
  try {
    var folder = getLogFolder();
    var files = folder.getFilesByName(fileName);
    var file;
    if (files.hasNext()) {
      // File exists: read current content and append
      var currentContent = file.getBlob().getDataAsString('UTF-8');
      file.setContent(currentContent + line + '\n');
    } else {
      // File doesn't exist: create it with initial content
      file = folder.createFile(fileName, line + '\n', 'text/plain');
    }
    return file.getUrl();
  } catch (e) {
    Logger.log('appendToLogFile error: ' + e.toString());
    saveDebugLog('appendToLogFile error: ' + e.toString()); // fallback to sheet
    return '';
  }
}

/**
 * Write a timestamped entry to post_requests.log in Google Drive.
 */
function writePostLog(entry) {
  var timestamp = Utilities.formatDate(new Date(), 'America/Kathmandu', 'yyyy-MM-dd HH:mm:ss');
  appendToLogFile('post_requests.log', '[' + timestamp + '] ' + entry);
}

// ========================================
// ADMIN FUNCTIONS (Optional - for managing plans)
// ========================================

/**
 * Add a new plan (for admin use)
 */
function addPlan(planData) {
  try {
    var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(CONFIG.PLANS_SHEET);

    if (!sheet) throw new Error('Plans sheet not found');

    sheet.appendRow([
      planData.id,
      planData.name,
      planData.price,
      planData.duration || 'month',
      (planData.features || []).join(','),
      planData.featured || false,
      'ACTIVE'
    ]);

    return sendJSON({ success: true, message: 'Plan added successfully' });
  } catch (error) {
    return sendJSON({ success: false, message: error.toString() });
  }
}

/**
 * Toggle plan status (active/inactive)
 */
function togglePlanStatus(planId, isActive) {
  try {
    var spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var sheet = spreadsheet.getSheetByName(CONFIG.PLANS_SHEET);
    var data = sheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === planId) {
        sheet.getRange(i + 1, 7).setValue(isActive ? 'ACTIVE' : 'INACTIVE');
        return sendJSON({ success: true, message: 'Plan status updated' });
      }
    }

    return sendJSON({ success: false, message: 'Plan not found' });
  } catch (error) {
    return sendJSON({ success: false, message: error.toString() });
  }
}
