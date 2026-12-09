/* ============================================================
   PRE-USO DIGITAL · lógica central (la misma en el demo y en Apps Script)
   db = {rows(t), add(t,obj), set(t,keyField,keyVal,patch), saveFoto(nombre,dataURL)->ref,
         getFoto(ref)->dataURL, notify(to,asunto,texto), now()->Date, tz}
   ============================================================ */
var TABLAS = {
  EQUIPOS: [['CODIGO','codigo'],['EQUIPO','equipo'],['TIPO CHECKLIST','tipo'],['PLACA','placa'],['MARCA','marca'],['MODELO','modelo'],['UNIDAD','unidad'],['FRENTE','frente'],['ESTADO','estado']],
  OPERADORES: [['DNI','dni'],['NOMBRE','nombre'],['CARGO','cargo'],['EQUIPO ASIGNADO','equipo'],['PIN','pin'],['ESTADO','estado']],
  SUPERVISORES: [['FOTOCHECK','id'],['NOMBRE','nombre'],['CARGO','cargo'],['FRENTE','frente'],['ROL','rol'],['PIN','pin'],['CORREO','correo'],['GUARDIA INICIO','gini'],['REGIMEN','regimen'],['ESTADO','estado']],
  PREUSOS: [['ID','id'],['FECHA','fecha'],['TURNO','turno'],['HORA ENVIO','hora'],['DNI','dni'],['OPERADOR','operador'],['CODIGO','codigo'],['EQUIPO','equipo'],['TIPO','tipo'],['EQUIPO DISTINTO AL ASIGNADO','distinto'],['FRENTE','frente'],['SUPERVISOR','sup'],['FOTOCHECK SUP','sup_id'],
    ['HOROMETRO INICIO','hi'],['HOROMETRO FIN','hf'],['UNIDAD','unidad'],['HORAS DEL DIA','hd'],['RESULTADO','resultado'],['ITEMS MALOS','malos'],['ESTADO','estado'],['RESUELTO POR','apr_por'],['FECHA RESOLUCION','apr_fecha'],['MOTIVO','motivo'],
    ['OBSERVACIONES','obs'],['FALLAS EN TURNO','fallas'],['HORA CIERRE','c_hora'],['ESTADO EQUIPO CIERRE','c_estado'],['OBS CIERRE','c_obs'],['NOTA HOROMETRO','h_nota'],['CHECKLIST','ck'],['FIRMA','firma'],['FOTOS','fotos'],['PDF','pdf']],
  AVISOS: [['ID','id'],['FECHA','fecha'],['HORA','hora'],['CODIGO','codigo'],['EQUIPO','equipo'],['CRITICIDAD','crit'],['DESCRIPCION','desc'],['REPORTADO POR','por'],['ORIGEN','origen'],['PRE-USO','preuso'],['ESTADO','estado'],['N OT','n_ot'],['NOTA','nota'],['FECHA ATENCION','f_atencion'],['FOTO','foto'],['HOROMETRO','horo'],['UNIDAD','unidad'],['TRABAJO BACKLOG','trabajo'],['PRIORIDAD','prioridad'],['HH ESTIMADAS','hh_est'],['REPUESTOS','repuestos'],['FECHA BACKLOG','f_backlog']]
};
var AV_ABIERTO = function (e) { return e !== 'ATENDIDO' && e !== 'ANULADO'; };
var ROLES_TODO = ['SUPERINTENDENTE', 'MANTENIMIENTO', 'ADMIN'];

function Core(db) {
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function S(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function U(v) { return S(v).toUpperCase(); }
  function N(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function J(v, def) { try { return v ? (typeof v === 'string' ? JSON.parse(v) : v) : def; } catch (e) { return def; } }
  function err(m) { return { ok: false, error: m }; }
  function uid(p) { var d = db.now(); return p + '-' + ymd(d).replace(/-/g, '') + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(); }

  /* ---- guardias: régimen "21x7" = 21 días en obra, 7 de descanso; gini = 1er día laborado ---- */
  function guardia(s, hoy) {
    var g = S(s.gini), m = /^(\d+)\s*[xX]\s*(\d+)$/.exec(S(s.regimen) || '21x7');
    if (!/^\d{4}-\d\d-\d\d$/.test(g) || !m) return { estado: 'SIN GUARDIA' };
    var w = +m[1], r = +m[2], c = w + r;
    var t0 = Date.UTC(+g.slice(0, 4), +g.slice(5, 7) - 1, +g.slice(8, 10)), t = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    var dd = Math.floor((t - t0) / 864e5);
    if (dd < 0) return { estado: 'DESCANSO', vuelve: g };
    var k = dd % c, ini = t0 + (dd - k) * 864e5, f = function (x) { return new Date(x).toISOString().slice(0, 10); };
    return k < w ? { estado: 'EN OBRA', baja: f(ini + w * 864e5) , ultimo: f(ini + (w - 1) * 864e5) } : { estado: 'DESCANSO', vuelve: f(ini + c * 864e5) };
  }

  function operador(d) {
    var dni = S(d.dni), o = db.rows('OPERADORES').filter(function (x) { return S(x.dni) === dni; })[0];
    if (!o || U(o.estado) === 'INACTIVO') return null;
    var pin = S(o.pin) || dni.slice(-4);
    return S(d.pin) === pin ? o : false;
  }
  function supervisor(d) {
    var id = U(d.sid), s = db.rows('SUPERVISORES').filter(function (x) { return U(x.id) === id; })[0];
    if (!s || U(s.estado) === 'INACTIVO') return null;
    return S(d.pin) === S(s.pin) ? s : false;
  }
  function authOp(d) { var o = operador(d); return o ? o : err(o === null ? 'DNI no registrado o inactivo.' : 'PIN incorrecto.'); }
  function authSup(d) { var s = supervisor(d); return s ? s : err(s === null ? 'Fotocheck no registrado o inactivo.' : 'PIN incorrecto.'); }

  function ultimoHoro(codigo, exceptoId) {
    var best = null;
    db.rows('PREUSOS').forEach(function (p) {
      if (S(p.codigo) !== codigo || p.id === exceptoId) return;
      var v = N(p.hf) !== null ? N(p.hf) : N(p.hi);
      if (v !== null && (best === null || S(p.fecha) + S(p.hora) > best.k)) best = { k: S(p.fecha) + S(p.hora), v: v, f: S(p.fecha), cerrado: N(p.hf) !== null };
    });
    return best;
  }
  function avisosAbiertos(codigo) { return db.rows('AVISOS').filter(function (a) { return S(a.codigo) === codigo && AV_ABIERTO(U(a.estado)); }); }
  function nuevoAviso(o) {
    var d = db.now(), a = { id: uid('AV'), fecha: ymd(d), hora: hm(d), codigo: o.codigo, equipo: o.equipo, crit: o.crit, desc: U(o.desc), por: o.por, origen: o.origen, preuso: o.preuso || '', estado: 'PENDIENTE', n_ot: '', nota: '', f_atencion: '', foto: o.foto || '', horo: o.horo === undefined || o.horo === null ? '' : o.horo, unidad: o.unidad || '' };
    db.add('AVISOS', a);
    if (a.crit === 'INOPERATIVO') db.notify('MANTENIMIENTO', 'EQUIPO INOPERATIVO ' + a.codigo + ' · ' + a.equipo, 'Equipo: ' + a.codigo + ' ' + a.equipo + '\nFalla: ' + a.desc + '\nReportado por: ' + a.por + ' (' + a.origen + ')\nFecha: ' + a.fecha + ' ' + a.hora);
    return a;
  }
  function liviano(p) { var c = {}; for (var k in p) if (k !== 'firma' && k !== 'ck') c[k] = p[k]; return c; }
  function pub(p) { var c = {}; for (var k in p) c[k] = p[k]; c.ck = J(p.ck, []); c.fallas = J(p.fallas, []); c.fotos = J(p.fotos, []); return c; }

  var A = {};
  A.init = function () {
    var hoy = db.now(), av = db.rows('AVISOS'), abiertos = db.rows('PREUSOS').filter(function (p) { return p.estado === 'PENDIENTE' || p.estado === 'APROBADO'; }), eq = db.rows('EQUIPOS').filter(function (e) { return U(e.estado) !== 'INACTIVO' && S(e.codigo); });
    return { ok: true, hoy: ymd(hoy),
      equipos: eq.map(function (e) {
        var u = ultimoHoro(S(e.codigo)), ab = av.filter(function (a) { return S(a.codigo) === S(e.codigo) && AV_ABIERTO(U(a.estado)); });
        return { codigo: S(e.codigo), equipo: S(e.equipo), tipo: S(e.tipo), placa: S(e.placa), marca: S(e.marca), modelo: S(e.modelo), unidad: S(e.unidad) || 'HR', frente: S(e.frente),
          ult: u ? u.v : null, ultF: u ? u.f : '', abierto: (function () { var a = abiertos.filter(function (p) { return S(p.codigo) === S(e.codigo); })[0]; return a ? { operador: S(a.operador), dni: S(a.dni), turno: S(a.turno), fecha: S(a.fecha), hora: S(a.hora) } : null; })(), avisos: ab.map(function (a) { return { id: a.id, crit: a.crit, desc: a.desc, estado: a.estado, fecha: a.fecha, n_ot: a.n_ot, trabajo: a.trabajo, prioridad: a.prioridad }; }) };
      }),
      supervisores: db.rows('SUPERVISORES').filter(function (s) { return U(s.estado) !== 'INACTIVO' && U(s.rol) !== 'MANTENIMIENTO' && U(s.rol) !== 'ADMIN'; }).map(function (s) {
        return { id: S(s.id), nombre: S(s.nombre), cargo: S(s.cargo), frente: S(s.frente), rol: S(s.rol), g: guardia(s, hoy) };
      })
    };
  };
  A.quien = function (d) {
    var o = db.rows('OPERADORES').filter(function (x) { return S(x.dni) === S(d.dni) && U(x.estado) !== 'INACTIVO'; })[0];
    return o ? { ok: true, nombre: S(o.nombre), cargo: S(o.cargo) } : err('DNI no registrado. Pide a tu supervisor que te den de alta.');
  };
  A.login = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    return { ok: true, op: { dni: S(o.dni), nombre: S(o.nombre), cargo: S(o.cargo), equipo: S(o.equipo) }, cambiarPin: !S(o.pin) || S(o.pin) === S(o.dni).slice(-4) };
  };
  A.pinOp = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    if (!/^\d{4}$/.test(S(d.nuevo))) return err('El PIN nuevo debe tener 4 números.');
    if (S(d.nuevo) === S(o.dni).slice(-4)) return err('Usa un PIN distinto a los últimos 4 números de tu DNI.');
    db.set('OPERADORES', 'dni', S(o.dni), { pin: S(d.nuevo) }); return { ok: true };
  };
  A.mis = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    var lim = ymd(new Date(db.now().getTime() - 30 * 864e5));
    return { ok: true, rows: db.rows('PREUSOS').filter(function (p) { return S(p.dni) === S(o.dni) && S(p.fecha) >= lim; }).map(pub).reverse() };
  };
  A.enviar = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    var r = d.rec || {}, cod = S(r.codigo), e = db.rows('EQUIPOS').filter(function (x) { return S(x.codigo) === cod; })[0];
    if (!e) return err('Equipo no encontrado.');
    var abierto = db.rows('PREUSOS').filter(function (p) { return S(p.dni) === S(o.dni) && (p.estado === 'PENDIENTE' || p.estado === 'APROBADO'); })[0];
    if (abierto) return err('Tienes un pre-uso abierto (' + abierto.codigo + ' del ' + abierto.fecha + '). Ciérralo antes de enviar otro.');
    var enUso = db.rows('PREUSOS').filter(function (p) { return S(p.codigo) === cod && (p.estado === 'PENDIENTE' || p.estado === 'APROBADO'); })[0];
    if (enUso && !r.recibe) return err('El equipo ' + cod + ' tiene un pre-uso abierto de ' + enUso.operador + '. Si lo recibes en cambio de turno, marca "Recibo el equipo".');
    var inop = avisosAbiertos(cod).filter(function (a) { return a.crit === 'INOPERATIVO'; });
    if (inop.length && !r.reinicio) return err('El equipo tiene un aviso INOPERATIVO abierto: ' + inop[0].desc + '. Solo puede operar tras la reparación (marca "Reinicio tras reparación").');
    var hi = N(r.hi), u = ultimoHoro(cod);
    if (hi === null) return err('Falta el horómetro / km inicial.');
    if (u && hi < u.v && !S(r.h_nota)) return err('El horómetro inicial (' + hi + ') es menor que el último registrado (' + u.v + '). Si hubo cambio de tablero, explica en la nota.');
    var sup = db.rows('SUPERVISORES').filter(function (s) { return U(s.id) === U(r.sup_id); })[0];
    if (!sup) return err('Elige tu supervisor.');
    var ck = J(r.ck, []), malos = ck.filter(function (i) { return i.v === 'M'; }), crit = malos.filter(function (i) { return i.c; });
    if (crit.some(function (i) { return !(i.f && i.f.length); })) return err('Falta la foto de los ítems críticos en mal estado.');
    var now = db.now(), id = uid('PU'), fotos = [];
    ck.forEach(function (i, k) { (i.f || []).forEach(function (f, j) { var ref = db.saveFoto(id + '_' + (k + 1) + '_' + (j + 1) + '.jpg', f); fotos.push({ i: k, ref: ref }); }); delete i.f; });
    var p = { id: id, fecha: ymd(now), turno: U(r.turno) || 'DIA', hora: hm(now), dni: S(o.dni), operador: S(o.nombre), codigo: cod, equipo: S(e.equipo), tipo: S(e.tipo),
      distinto: S(o.equipo) && S(o.equipo) !== cod ? 'SI (' + S(o.equipo) + ')' : '', frente: U(r.frente), sup: S(sup.nombre), sup_id: S(sup.id), hi: hi, hf: '', unidad: S(e.unidad) || 'HR', hd: '',
      resultado: crit.length ? 'NO APTO' : (malos.length ? 'APTO CON OBSERVACIONES' : 'APTO'), malos: malos.length, estado: 'PENDIENTE', apr_por: '', apr_fecha: '', motivo: '',
      obs: U(r.obs), fallas: '[]', c_hora: '', c_estado: '', c_obs: '', h_nota: U(r.h_nota) + (r.reinicio ? ' [REINICIO TRAS REPARACIÓN]' : '') + (r.recibe ? ' [RECIBE EQUIPO EN CAMBIO DE TURNO]' : ''),
      ck: JSON.stringify(ck), firma: S(r.firma), fotos: JSON.stringify(fotos), pdf: '' };
    if (u && hi > u.v && u.cerrado && hi - u.v > 0.5) p.h_nota = (p.h_nota + ' [' + (Math.round((hi - u.v) * 10) / 10) + ' ' + p.unidad + ' SIN REGISTRAR DESDE ' + u.v + ']').trim();
    if (enUso && r.recibe) { db.set('PREUSOS', 'id', enUso.id, { estado: 'CERRADO', hf: hi, hd: Math.round((hi - N(enUso.hi)) * 10) / 10, c_hora: hm(now), c_estado: 'OPERATIVO', c_obs: 'ENTREGADO A ' + S(o.nombre) + ' (CAMBIO DE OPERADOR)' }); }
    if (crit.length) {
      p.estado = 'RECHAZADO'; p.apr_por = 'AUTOMÁTICO'; p.apr_fecha = ymd(now) + ' ' + hm(now); p.motivo = 'ÍTEM CRÍTICO EN MAL ESTADO: ' + crit.map(function (i) { return U(i.t); }).join('; ');
      nuevoAviso({ codigo: cod, equipo: p.equipo, crit: 'INOPERATIVO', desc: crit.map(function (i) { return i.t + (i.n ? ': ' + i.n : ''); }).join('; '), por: p.operador, origen: 'PRE-USO', preuso: id, horo: hi, unidad: p.unidad, foto: (fotos.filter(function (f) { return ck[f.i] && ck[f.i].c && ck[f.i].v === 'M'; })[0] || {}).ref });
    } else if (malos.length) {
      var ya = avisosAbiertos(cod).map(function (a) { return U(a.desc); });
      malos.forEach(function (i) { var t = U(i.t + (i.n ? ': ' + i.n : '')); if (ya.indexOf(t) < 0) nuevoAviso({ codigo: cod, equipo: p.equipo, crit: 'OBSERVACIÓN', desc: t, por: p.operador, origen: 'PRE-USO', preuso: id, horo: hi, unidad: p.unidad, foto: (fotos.filter(function (f) { return ck[f.i] && ck[f.i].t === i.t; })[0] || {}).ref }); });
    }
    if (r.obsAviso && S(r.obs)) {
      var ya2 = avisosAbiertos(cod).map(function (a) { return U(a.desc); });
      if (ya2.indexOf(U(r.obs)) < 0) nuevoAviso({ codigo: cod, equipo: p.equipo, crit: 'OBSERVACIÓN', desc: r.obs, por: p.operador, origen: 'PRE-USO (OBSERVACIONES)', preuso: id, horo: hi, unidad: p.unidad });
    }
    db.add('PREUSOS', p);
    if (p.estado === 'PENDIENTE' && S(sup.correo)) db.notify(S(sup.correo), 'Pre-uso por aprobar: ' + cod + ' · ' + p.operador, p.operador + ' envió el pre-uso de ' + cod + ' ' + p.equipo + ' (' + p.resultado + ').\nAprueba desde la app, pestaña Supervisor.');
    return { ok: true, rec: pub(p) };
  };
  A.estado = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    var p = db.rows('PREUSOS').filter(function (x) { return x.id === d.id && S(x.dni) === S(o.dni); })[0];
    return p ? { ok: true, rec: pub(p) } : err('No encontrado.');
  };
  A.falla = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    var p = db.rows('PREUSOS').filter(function (x) { return x.id === d.id && S(x.dni) === S(o.dni); })[0];
    if (!p) return err('No encontrado.');
    if (!S(d.desc)) return err('Describe la falla.');
    if (!S(d.foto)) return err('Falta la foto de la falla.');
    var ho = N(d.horo);
    if (ho === null) return err('Falta el horómetro / km al momento de la falla.');
    if (ho < N(p.hi)) return err('El horómetro no puede ser menor que el inicial (' + p.hi + ').');
    var now = db.now(), crit = d.inop ? 'INOPERATIVO' : 'OBSERVACIÓN', ref = d.foto ? db.saveFoto(p.id + '_falla_' + now.getTime() + '.jpg', d.foto) : '';
    var f = J(p.fallas, []); f.push({ h: hm(now), d: U(d.desc), c: crit, foto: ref, horo: ho });
    nuevoAviso({ codigo: p.codigo, equipo: p.equipo, crit: crit, desc: d.desc, por: p.operador, origen: 'DURANTE EL TURNO', preuso: p.id, foto: ref, horo: ho, unidad: p.unidad });
    db.set('PREUSOS', 'id', p.id, { fallas: JSON.stringify(f) });
    var sp = db.rows('SUPERVISORES').filter(function (x) { return S(x.id) === S(p.sup_id); })[0];
    if (sp && S(sp.correo)) db.notify(S(sp.correo), 'Falla ' + crit + ' en ' + p.codigo + ' · ' + p.operador, p.operador + ' reportó en ' + p.codigo + ' ' + p.equipo + ':\n' + U(d.desc) + (crit === 'INOPERATIVO' ? '\nEl equipo quedó INOPERATIVO.' : ''));
    p.fallas = JSON.stringify(f); return { ok: true, rec: pub(p) };
  };
  A.cerrar = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    var p = db.rows('PREUSOS').filter(function (x) { return x.id === d.id && S(x.dni) === S(o.dni); })[0];
    if (!p) return err('No encontrado.');
    if (p.estado === 'CERRADO') return err('Ya está cerrado.');
    var hf = N(d.hf);
    if (p.estado !== 'RECHAZADO') { if (hf === null) return err('Falta el horómetro / km final.'); if (hf < N(p.hi)) return err('El horómetro final no puede ser menor que el inicial (' + p.hi + ').');
      if (hf - N(p.hi) > (U(p.unidad) === 'KM' ? 3000 : 48)) return err('Revisa el horómetro final: suma ' + (Math.round((hf - N(p.hi)) * 10) / 10) + ' ' + p.unidad + ' en un solo turno.'); }
    var now = db.now(), patch = { estado: 'CERRADO', hf: hf === null ? '' : hf, hd: hf === null ? '' : Math.round((hf - N(p.hi)) * 10) / 10, c_hora: hm(now), c_estado: U(d.c_estado) || 'OPERATIVO', c_obs: U(d.c_obs) };
    if (p.estado === 'PENDIENTE') patch.c_obs = (patch.c_obs + ' [CERRADO SIN APROBACIÓN]').trim();
    db.set('PREUSOS', 'id', p.id, patch); for (var k in patch) p[k] = patch[k];
    if (patch.c_estado === 'INOPERATIVO' && !avisosAbiertos(p.codigo).some(function (a) { return a.crit === 'INOPERATIVO'; }))
      nuevoAviso({ codigo: p.codigo, equipo: p.equipo, crit: 'INOPERATIVO', desc: S(d.c_obs) || 'QUEDÓ INOPERATIVO AL CIERRE', por: p.operador, origen: 'CIERRE DE TURNO', preuso: p.id, horo: hf, unidad: p.unidad });
    return { ok: true, rec: pub(p) };
  };
  A.supLogin = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    return { ok: true, sup: { id: S(s.id), nombre: S(s.nombre), cargo: S(s.cargo), frente: S(s.frente), rol: U(s.rol) || 'SUPERVISOR', gini: S(s.gini), regimen: S(s.regimen) || '21x7', g: guardia(s, db.now()) } };
  };
  A.pinSup = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    if (!/^\d{4}$/.test(S(d.nuevo))) return err('El PIN nuevo debe tener 4 números.');
    db.set('SUPERVISORES', 'id', S(s.id), { pin: S(d.nuevo) }); return { ok: true };
  };
  A.guardia = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    if (!/^\d{4}-\d\d-\d\d$/.test(S(d.gini))) return err('Fecha no válida.');
    if (!/^\d+x\d+$/i.test(S(d.regimen))) return err('Régimen no válido (ej. 21x7).');
    var tgt = S(d.para) || S(s.id);
    if (tgt !== S(s.id) && ROLES_TODO.indexOf(U(s.rol)) < 0) return err('Solo el superintendente edita guardias de otros.');
    db.set('SUPERVISORES', 'id', tgt, { gini: S(d.gini), regimen: S(d.regimen).toLowerCase() });
    var t = db.rows('SUPERVISORES').filter(function (x) { return S(x.id) === tgt; })[0];
    return { ok: true, g: guardia(t, db.now()) };
  };
  A.bandeja = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    var todo = ROLES_TODO.indexOf(U(s.rol)) >= 0, lim = ymd(new Date(db.now().getTime() - 14 * 864e5));
    var rows = db.rows('PREUSOS').filter(function (p) {
      if (S(p.fecha) < lim) return false;
      if (todo) return U(s.rol) === 'SUPERINTENDENTE' && S(s.frente) && U(s.frente) !== 'TODOS' ? U(p.frente) === U(s.frente) || S(p.sup_id) === S(s.id) : true;
      return S(p.sup_id) === S(s.id);
    });
    return { ok: true, rows: rows.map(pub).reverse(), equipo: todo ? db.rows('SUPERVISORES').filter(function (x) { return U(x.estado) !== 'INACTIVO'; }).map(function (x) { return { id: S(x.id), nombre: S(x.nombre), frente: S(x.frente), rol: S(x.rol), gini: S(x.gini), regimen: S(x.regimen), g: guardia(x, db.now()) }; }) : null };
  };
  A.resolver = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    var dec = U(d.decision); if (dec !== 'APROBADO' && dec !== 'RECHAZADO') return err('Decisión no válida.');
    if (dec === 'RECHAZADO' && !S(d.motivo)) return err('Escribe el motivo del rechazo.');
    var now = db.now(), todo = ROLES_TODO.indexOf(U(s.rol)) >= 0, n = 0, skip = [];
    (d.ids || []).forEach(function (id) {
      var p = db.rows('PREUSOS').filter(function (x) { return x.id === id; })[0];
      if (!p || p.estado !== 'PENDIENTE') { skip.push(id); return; }
      if (!todo && S(p.sup_id) !== S(s.id)) { skip.push(id); return; }
      db.set('PREUSOS', 'id', id, { estado: dec, apr_por: S(s.nombre) + ' · ' + S(s.id), apr_fecha: ymd(now) + ' ' + hm(now), motivo: dec === 'RECHAZADO' ? U(d.motivo) : '' });
      if (dec === 'RECHAZADO') nuevoAviso({ codigo: p.codigo, equipo: p.equipo, crit: 'INOPERATIVO', desc: 'PRE-USO RECHAZADO: ' + d.motivo, por: S(s.nombre), origen: 'SUPERVISOR', preuso: id, horo: p.hi, unidad: p.unidad });
      n++;
    });
    return { ok: true, n: n, omitidos: skip.length };
  };
  A.avisos = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    var lim = ymd(new Date(db.now().getTime() - 30 * 864e5));
    return { ok: true, edita: ROLES_TODO.indexOf(U(s.rol)) >= 0, rows: db.rows('AVISOS').filter(function (a) { return AV_ABIERTO(U(a.estado)) || S(a.fecha) >= lim; }).reverse() };
  };
  A.aviso = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    if (ROLES_TODO.indexOf(U(s.rol)) < 0) return err('Solo Mantenimiento actualiza los avisos.');
    var est = U(d.estado), p = { estado: est, n_ot: U(d.n_ot), nota: U(d.nota) };
    if (est === 'ATENDIDO') p.f_atencion = ymd(db.now()) + ' ' + hm(db.now());
    db.set('AVISOS', 'id', d.aid, p); return { ok: true };
  };
  A.aBacklog = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    if (ROLES_TODO.indexOf(U(s.rol)) < 0) return err('Solo Mantenimiento pasa avisos a backlog.');
    var a = db.rows('AVISOS').filter(function (x) { return x.id === d.aid; })[0];
    if (!a) return err('Aviso no encontrado.');
    if (a.crit === 'INOPERATIVO') return err('Un equipo INOPERATIVO no va a backlog: se atiende con una OT correctiva.');
    if (!AV_ABIERTO(U(a.estado))) return err('El aviso ya está cerrado.');
    if (!S(d.trabajo)) return err('Escribe el trabajo a realizar.');
    var pr = U(d.prioridad); if (['ALTA', 'MEDIA', 'BAJA'].indexOf(pr) < 0) pr = 'MEDIA';
    db.set('AVISOS', 'id', a.id, { estado: 'BACKLOG', trabajo: U(d.trabajo), prioridad: pr, hh_est: N(d.hh_est) === null ? '' : N(d.hh_est), repuestos: U(d.repuestos), nota: U(d.nota) || S(a.nota), f_backlog: ymd(db.now()) + ' ' + hm(db.now()) });
    return { ok: true };
  };
  A.kpi = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    var lim = ymd(new Date(db.now().getTime() - 13 * 864e5));
    return { ok: true, hoy: ymd(db.now()), equipos: db.rows('EQUIPOS').filter(function (e) { return U(e.estado) !== 'INACTIVO' && S(e.codigo); }).map(function (e) { return { codigo: S(e.codigo), equipo: S(e.equipo), frente: S(e.frente) }; }),
      rows: db.rows('PREUSOS').filter(function (p) { return S(p.fecha) >= lim; }).map(liviano), avisos: db.rows('AVISOS').filter(function (a) { return AV_ABIERTO(U(a.estado)); }) };
  };
  A.pdf = function (d) {
    var o = authOp(d); if (o.ok === false) return o;
    var p = db.rows('PREUSOS').filter(function (x) { return x.id === d.id && S(x.dni) === S(o.dni); })[0];
    if (!p || !db.savePdf) return err('No disponible.');
    var url = db.savePdf(S(d.nombre) || (p.id + '.pdf'), S(d.b64), p.fecha, S(p.pdf));
    db.set('PREUSOS', 'id', p.id, { pdf: url }); return { ok: true, url: url };
  };
  /* ---- correo diario de fin de jornada ---- */
  function resumen() {
    var hoy = ymd(db.now()), av = db.rows('AVISOS'), ab = av.filter(function (a) { return AV_ABIERTO(U(a.estado)); });
    var obsHoy = av.filter(function (a) { return S(a.fecha) === hoy && a.crit !== 'INOPERATIVO'; });
    var inopHoy = av.filter(function (a) { return S(a.fecha) === hoy && a.crit === 'INOPERATIVO'; });
    var obsAnt = ab.filter(function (a) { return S(a.fecha) < hoy && a.crit !== 'INOPERATIVO' && U(a.estado) !== 'BACKLOG'; });
    var bl = ab.filter(function (a) { return U(a.estado) === 'BACKLOG'; }).sort(function (x, y) { var o = { ALTA: 0, MEDIA: 1, BAJA: 2 }; return (o[x.prioridad] || 1) - (o[y.prioridad] || 1); });
    var inopAb = ab.filter(function (a) { return a.crit === 'INOPERATIVO'; });
    function esc(x) { return S(x).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function tabla(t, L, col) {
      if (!L.length) return '<h3 style="font:600 15px Arial;color:#1f3b4d;margin:18px 0 6px">' + t + ' (0)</h3><p style="font:13px Arial;color:#666;margin:0">Sin registros.</p>';
      return '<h3 style="font:600 15px Arial;color:' + col + ';margin:18px 0 6px">' + t + ' (' + L.length + ')</h3><table style="border-collapse:collapse;width:100%;font:12px Arial">' +
        '<tr style="background:#1f3b4d;color:#fff"><th style="padding:5px;text-align:left">Equipo</th><th style="padding:5px;text-align:left">Observación / falla</th><th style="padding:5px;text-align:left">Reportó</th><th style="padding:5px;text-align:left">Fecha</th><th style="padding:5px;text-align:left">Estado</th></tr>' +
        L.map(function (a) { return '<tr><td style="padding:5px;border-bottom:1px solid #ddd"><b>' + esc(a.codigo) + '</b><br>' + esc(a.equipo) + '</td><td style="padding:5px;border-bottom:1px solid #ddd">' + esc(a.desc) + (S(a.horo) !== '' ? '<br><small>' + esc(a.horo) + ' ' + esc(a.unidad) + '</small>' : '') + '</td><td style="padding:5px;border-bottom:1px solid #ddd">' + esc(a.por) + '</td><td style="padding:5px;border-bottom:1px solid #ddd">' + esc(S(a.fecha).split('-').reverse().join('/')) + ' ' + esc(a.hora) + '</td><td style="padding:5px;border-bottom:1px solid #ddd">' + esc(a.estado) + (S(a.n_ot) ? '<br>OT ' + esc(a.n_ot) : '') + '</td></tr>'; }).join('') + '</table>';
    }
    var asunto = 'Resumen diario de avisos de falla · ' + hoy.split('-').reverse().join('/') + ' · ' + obsHoy.length + ' observaciones nuevas, ' + inopAb.length + ' inoperativos abiertos';
    var html = '<div style="font:14px Arial;color:#16232a;max-width:760px"><h2 style="font:700 20px Arial;color:#1f3b4d;margin:0 0 4px">Resumen de fin de jornada · ' + hoy.split('-').reverse().join('/') + '</h2>' +
      '<p style="margin:0 0 8px;color:#555">Observaciones nuevas: <b>' + obsHoy.length + '</b> · Inoperativos reportados hoy: <b>' + inopHoy.length + '</b> · Inoperativos aún abiertos: <b style="color:#c62828">' + inopAb.length + '</b> · Observaciones pendientes de días anteriores: <b>' + obsAnt.length + '</b> · Backlog abierto: <b>' + bl.length + '</b></p>' +
      tabla('Observaciones reportadas hoy', obsHoy, '#b7791f') + tabla('Equipos inoperativos abiertos', inopAb, '#c62828') + tabla('Observaciones pendientes de días anteriores', obsAnt, '#1f3b4d') +
      tabla('Backlog abierto', bl.map(function (a) { var c = {}; for (var k in a) c[k] = a[k]; c.desc = S(a.trabajo) + ' · PRIORIDAD ' + S(a.prioridad) + (S(a.hh_est) !== '' ? ' · ' + a.hh_est + ' HH' : '') + (S(a.repuestos) ? ' · REPUESTOS: ' + S(a.repuestos) : ''); return c; }), '#2d5a73') +
      '<p style="font:12px Arial;color:#888;margin-top:18px">Los inoperativos se avisaron al momento por correo. Este resumen se envía automáticamente al final de la jornada.</p></div>';
    return { asunto: asunto, html: html, n: obsHoy.length + inopAb.length + obsAnt.length + bl.length };
  }
  A.resumen = function (d) {
    var s = authSup(d); if (s.ok === false) return s;
    var r = resumen(); r.ok = true; return r;
  };
  A._enviarResumen = function () { var r = resumen(); if (db.notifyHtml) db.notifyHtml('MANTENIMIENTO', r.asunto, r.html); return { ok: true, n: r.n }; };
  /* ---- enlace con la app de OT (clave compartida) ---- */
  function claveOk(d) { return !!(db.clave && S(d.clave) === S(db.clave)); }
  A.avisosOT = function (d) {
    if (!claveOk(d)) return err('Clave de enlace incorrecta.');
    var eqs = db.rows('EQUIPOS');
    return { ok: true, rows: db.rows('AVISOS').filter(function (a) { return AV_ABIERTO(U(a.estado)); }).map(function (a) {
      var e = eqs.filter(function (x) { return S(x.codigo) === S(a.codigo); })[0] || {};
      if (S(a.horo) === '') { var u = ultimoHoro(S(a.codigo)); a.horo = u ? u.v : ''; }
      a.unidad = S(a.unidad) || S(e.unidad); a.frente = S(e.frente); return a;
    }) };
  };
  A.avisoFoto = function (d) {
    if (!claveOk(d)) return err('Clave de enlace incorrecta.');
    var a = db.rows('AVISOS').filter(function (x) { return x.id === d.aid; })[0];
    return a ? { ok: true, foto: a.foto ? db.getFoto(a.foto) : '' } : err('Aviso no encontrado.');
  };
  A.otAviso = function (d) {
    if (!claveOk(d)) return err('Clave de enlace incorrecta.');
    var e0 = U(d.estado), est = ['ATENDIDO', 'PENDIENTE', 'EN EVALUACIÓN', 'ESPERA DE REPUESTO', 'OT GENERADA'].indexOf(e0) >= 0 ? e0 : 'EN ATENCIÓN', p = { estado: est, n_ot: U(d.n_ot), nota: U(d.nota), f_atencion: '' };
    if (est === 'ATENDIDO') p.f_atencion = ymd(db.now()) + ' ' + hm(db.now());
    db.set('AVISOS', 'id', S(d.aid), p); return { ok: true };
  };
  A.fotos = function (d) {
    var p = db.rows('PREUSOS').filter(function (x) { return x.id === d.id; })[0];
    if (!p) return err('No encontrado.');
    var o = operador(d), s = o ? null : supervisor(d);
    if (!(o && S(o.dni) === S(p.dni)) && !s) return err('Sin acceso.');
    var out = J(p.fotos, []).map(function (f) { return { i: f.i, d: db.getFoto(f.ref) }; });
    J(p.fallas, []).forEach(function (f, k) { if (f.foto) out.push({ falla: k, d: db.getFoto(f.foto) }); });
    return { ok: true, fotos: out };
  };
  return function (accion, d) {
    if (!A[accion]) return err('Acción desconocida: ' + accion);
    try { return A[accion](d || {}); } catch (e) { return err('Error: ' + (e && e.message || e)); }
  };
}
if (typeof module !== 'undefined') module.exports = { Core: Core, TABLAS: TABLAS };
