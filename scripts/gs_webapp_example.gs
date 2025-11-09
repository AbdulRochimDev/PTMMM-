/**
 * Google Apps Script Web App contoh untuk menerima POST dari aplikasi.
 * Publik: Anyone with the link; method: POST
 * Endpoint akan menerima JSON body dan query ?token= untuk otorisasi sederhana.
 *
 * Skema Sheets:
 *  - GPS_Ping: ts, driver_id, vehicle_id, lat, lng, speed, battery, ip, device_id
 *  - Scan_Log: ts, actor, warehouse_id, value, device_id, ip
 */

// Ganti dengan token panjang acak Anda (jangan bagikan ke klien)
var WEBAPP_TOKEN = 'REPLACE_LONG_RANDOM';

function doPost(e) {
  try {
    var token = (e.parameter && e.parameter.token) || '';
    if (!token || token !== WEBAPP_TOKEN) {
      return ContentService.createTextOutput(JSON.stringify({ error: 'unauthorized' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var body = {};
    try {
      body = JSON.parse(e.postData.contents || '{}');
    } catch (err) {
      return ContentService.createTextOutput(JSON.stringify({ error: 'invalid json' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var path = (e.pathInfo || '').toLowerCase();
    if (path.indexOf('ping') !== -1) {
      return handlePing(body, e);
    } else if (path.indexOf('scan') !== -1) {
      return handleScan(body, e);
    } else {
      return ContentService.createTextOutput(JSON.stringify({ error: 'unknown route' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function handlePing(body, e) {
  var sheet = SpreadsheetApp.getActive().getSheetByName('GPS_Ping');
  if (!sheet) sheet = SpreadsheetApp.getActive().insertSheet('GPS_Ping');
  var ts = body.ts || new Date().toISOString();
  var driver_id = body.driver_id || '';
  var vehicle_id = body.vehicle_id || '';
  var lat = (typeof body.lat === 'number') ? body.lat : '';
  var lng = (typeof body.lng === 'number') ? body.lng : (typeof body.lon === 'number' ? body.lon : '');
  var speed = (typeof body.speed === 'number') ? body.speed : '';
  var battery = (typeof body.battery === 'number') ? body.battery : '';
  var ip = (e && e.parameter && e.parameter.ip) || '';
  var device_id = (e && e.parameter && e.parameter.device_id) || '';
  sheet.appendRow([ts, driver_id, vehicle_id, lat, lng, speed, battery, ip, device_id]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

function handleScan(body, e) {
  var sheet = SpreadsheetApp.getActive().getSheetByName('Scan_Log');
  if (!sheet) sheet = SpreadsheetApp.getActive().insertSheet('Scan_Log');
  var ts = body.ts || new Date().toISOString();
  var actor = body.actor || '';
  var warehouse_id = body.warehouse_id || '';
  var value = body.value || '';
  var ip = (e && e.parameter && e.parameter.ip) || '';
  var device_id = (e && e.parameter && e.parameter.device_id) || '';
  sheet.appendRow([ts, actor, warehouse_id, value, device_id, ip]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}