/* ============================================================
   ADAPTADOR GOOGLE SHEETS (Apps Script)
   1) Pega todo este código en Extensiones → Apps Script de tu Google Sheet.
   2) Cambia CORREO_MANTTO.
   3) Configuración del proyecto (⚙️) → Zona horaria: (GMT-05:00) Lima. Sin esto, fechas y horas salen corridas.
   4) Ejecuta CONFIGURAR una vez (crea las hojas, el correo diario y pide permisos).
   5) Implementar → Nueva implementación → Aplicación web:
      Ejecutar como: Yo · Quién tiene acceso: Cualquier persona. Copia la URL /exec a config.js.
   ============================================================ */
var CORREO_MANTTO = 'correo-de-mantenimiento@gmail.com';   // avisos de equipo INOPERATIVO
var CARPETA = 'PREUSO_APP';
var HORA_RESUMEN = 19;   // hora del correo diario de fin de jornada (0-23)
var CLAVE_OT = '';   // clave para enlazar con la app de OT (la misma en el config.js de la OT, en preuso.clave). Vacía = sin enlace                                  // carpeta en tu Drive para fotos y PDF

function hoja_(t) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(t);
  if (!sh) {
    sh = ss.insertSheet(t); var H = TABLAS[t].map(function (c) { return c[0]; });
    sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#1f3b4d').setFontColor('#ffffff');
    sh.setFrozenRows(1); sh.getRange(2, 1, 999, H.length).setNumberFormat('@');
  }
  return sh;
}
function carpeta_(ruta) {
  var f = DriveApp.getRootFolder();
  [CARPETA].concat(ruta).forEach(function (n) { var it = f.getFoldersByName(n); f = it.hasNext() ? it.next() : f.createFolder(n); });
  return f;
}
function DB_() {
  var cache = {}, map = {};
  function cols(t) {
    if (map[t]) return map[t];
    var sh = hoja_(t), H = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(function (h) { return String(h).trim().toUpperCase(); });
    TABLAS[t].forEach(function (c) { if (H.indexOf(c[0]) < 0) { H.push(c[0]); sh.getRange(1, H.length).setValue(c[0]).setFontWeight('bold'); sh.getRange(2, H.length, 999, 1).setNumberFormat('@'); } });
    var k = H.map(function (h) { var c = TABLAS[t].filter(function (x) { return x[0] === h; })[0]; return c ? c[1] : null; });
    return (map[t] = { sh: sh, H: H, k: k });
  }
  function val(v) { return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : v; }
  function rows(t) {
    if (cache[t]) return cache[t];
    var c = cols(t), n = c.sh.getLastRow() - 1, out = [];
    if (n > 0) c.sh.getRange(2, 1, n, c.H.length).getValues().forEach(function (r, i) {
      var o = { _r: i + 2 }, vacio = true; c.k.forEach(function (k, j) { if (k) { o[k] = val(r[j]); if (r[j] !== '') vacio = false; } }); if (!vacio) out.push(o);
    });
    return (cache[t] = out);
  }
  return {
    rows: function (t) { return rows(t).map(function (r) { var c = {}; for (var k in r) c[k] = r[k]; return c; }); },
    add: function (t, o) {
      var c = cols(t), r = c.k.map(function (k) { var v = k ? o[k] : ''; return v === undefined || v === null ? '' : v; });
      c.sh.appendRow(r); var x = {}; for (var k in o) x[k] = o[k]; x._r = c.sh.getLastRow(); rows(t).push(x);
    },
    set: function (t, key, v, p) {
      var c = cols(t);
      rows(t).forEach(function (r) {
        if (String(r[key]) !== String(v)) return;
        for (var k in p) { var j = c.k.indexOf(k); if (j >= 0) { c.sh.getRange(r._r, j + 1).setValue(p[k] === null || p[k] === undefined ? '' : p[k]); r[k] = p[k]; } }
      });
    },
    saveFoto: function (nombre, dataUrl) {
      var m = /^data:(image\/\w+);base64,(.+)$/.exec(String(dataUrl || '')); if (!m) return '';
      var d = new Date(), f = carpeta_(['FOTOS', Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM')]);
      return f.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nombre)).getId();
    },
    getFoto: function (id) {
      try { var b = DriveApp.getFileById(id).getBlob(); return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()); } catch (e) { return ''; }
    },
    savePdf: function (nombre, b64, fecha, viejo) {
      var f = carpeta_(['PDF', String(fecha).slice(0, 4), String(fecha).slice(0, 7)]);
      var m = /\/d\/([\w-]+)/.exec(String(viejo || '')); if (m) try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (e) {}
      var file = f.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', nombre));
      return file.getUrl();
    },
    notify: function (to, asunto, texto) {
      var dest = to === 'MANTENIMIENTO' ? CORREO_MANTTO : to;
      if (!dest || dest.indexOf('@') < 0 || /correo-de-mantenimiento/.test(dest)) return;
      try { MailApp.sendEmail(dest, asunto, texto); } catch (e) {}
    },
    notifyHtml: function (to, asunto, html) {
      var dest = to === 'MANTENIMIENTO' ? CORREO_MANTTO : to;
      if (!dest || dest.indexOf('@') < 0 || /correo-de-mantenimiento/.test(dest)) return;
      try { MailApp.sendEmail({ to: dest, subject: asunto, htmlBody: html }); } catch (e) {}
    },
    now: function () { return new Date(); },
    clave: CLAVE_OT
  };
}
function doPost(e) {
  var d = {}; try { d = JSON.parse(e.postData.contents); } catch (x) {}
  if (String(d.accion || '').charAt(0) === '_') d.accion = 'x';
  var lock = LockService.getScriptLock(), lee = ['init', 'quien', 'login', 'mis', 'estado', 'supLogin', 'bandeja', 'avisos', 'kpi', 'fotos', 'avisosOT', 'avisoFoto', 'resumen'].indexOf(d.accion) >= 0;
  if (!lee) lock.waitLock(30000);
  try { var r = Core(DB_())(d.accion, d); } finally { if (!lee) lock.releaseLock(); }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}
function RESUMEN_DIARIO() { Core(DB_())('_enviarResumen', {}); }
function doGet() { return ContentService.createTextOutput('Pre-uso OK'); }
function CONFIGURAR() {
  Object.keys(TABLAS).forEach(hoja_);
  var ss = SpreadsheetApp.getActiveSpreadsheet(), h1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (h1 && h1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(h1);
  carpeta_(['FOTOS']); carpeta_(['PDF']);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'RESUMEN_DIARIO') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('RESUMEN_DIARIO').timeBased().everyDays(1).atHour(HORA_RESUMEN).create();
  try { MailApp.getRemainingDailyQuota(); } catch (e) {}
  SpreadsheetApp.getUi && SpreadsheetApp.getActive().toast('Listo: hojas EQUIPOS, OPERADORES, SUPERVISORES, PREUSOS y AVISOS creadas.');
}
