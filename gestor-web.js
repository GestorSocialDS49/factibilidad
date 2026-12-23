// Gestor social DS49 · versión web (GitHub Pages + Supabase)
// Reemplaza la base de datos de Claude por Supabase, con ingreso por correo y clave.
(function () {
  'use strict';
  var SB_URL = 'https://elpmovqylocjjtrzovor.supabase.co';
  var SB_KEY = 'sb_publishable_O-lhqAwHDl7bTSzbWvkL6A_AMRb0KC0';
  window.GESTOR_WEB = true;
  var sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.SB = sb;

  var listo, resolver;
  listo = new Promise(function (r) { resolver = r; });
  var yo = null; // { email, nombre, rol }

  // ---------- Pantalla de ingreso ----------
  var css = '#gw{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#1A006E;font:15px/1.5 system-ui,sans-serif;color:#261153;padding:16px}' +
    '#gw .b{background:#fff;border-radius:18px;padding:28px;width:100%;max-width:400px;box-shadow:0 30px 80px #0006}' +
    '#gw h1{margin:0 0 4px;font-size:24px;color:#1A006E}#gw p{margin:0 0 16px;color:#6b6385;font-size:14px}' +
    '#gw label{display:block;font-size:13px;font-weight:600;margin:10px 0 4px}#gw input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border:1px solid #e3def2;border-radius:10px}' +
    '#gw button{font:inherit;cursor:pointer}#gw .p{width:100%;margin-top:16px;background:#5208F9;color:#fff;border:0;border-radius:10px;padding:12px;font-weight:700;font-size:16px}' +
    '#gw .l{background:none;border:0;color:#5208F9;font-weight:600;padding:6px 0;margin-top:8px;font-size:14px}#gw .m{margin-top:12px;font-size:14px;min-height:20px}#gw .e{color:#DB4437}#gw .ok{color:#0F9D58}';
  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstChild; }
  function pantalla(modo, msg, cls) {
    var g = document.getElementById('gw'); if (!g) { var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); g = el('<div id="gw"></div>'); document.body.appendChild(g); }
    var t = { entrar: 'Entrar', crear: 'Crear mi clave', olvido: 'Recuperar mi clave', nueva: 'Elegir clave nueva' }[modo];
    var sub = { entrar: 'Ingresa con tu correo y tu clave.', crear: 'Usa el correo que Catalina autorizó. Te llegará un correo para confirmar.', olvido: 'Te enviaremos un correo para elegir una clave nueva.', nueva: 'Escribe tu clave nueva.' }[modo];
    g.innerHTML = '<form class="b"><h1>Gestor social DS49</h1><p>' + sub + '</p>' +
      (modo !== 'nueva' ? '<label for="gwe">Correo</label><input id="gwe" type="email" autocomplete="email" required>' : '') +
      (modo !== 'olvido' ? '<label for="gwp">Clave</label><input id="gwp" type="password" autocomplete="' + (modo === 'entrar' ? 'current-password' : 'new-password') + '" minlength="8" required>' : '') +
      '<button class="p" type="submit">' + t + '</button>' +
      (modo === 'entrar' ? '<button class="l" type="button" data-m="crear">Primera vez: crear mi clave</button><br><button class="l" type="button" data-m="olvido">Olvidé mi clave</button>' : modo !== 'nueva' ? '<button class="l" type="button" data-m="entrar">Volver a entrar</button>' : '') +
      '<div class="m ' + (cls || '') + '">' + (msg || '') + '</div></form>';
    g.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { pantalla(b.dataset.m); }; });
    g.querySelector('form').onsubmit = async function (e) {
      e.preventDefault();
      var em = (g.querySelector('#gwe') || {}).value, pw = (g.querySelector('#gwp') || {}).value, out = g.querySelector('.m');
      out.className = 'm'; out.textContent = 'Un momento…';
      var r;
      try {
        if (modo === 'entrar') r = await sb.auth.signInWithPassword({ email: em, password: pw });
        if (modo === 'crear') r = await sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
        if (modo === 'olvido') r = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
        if (modo === 'nueva') r = await sb.auth.updateUser({ password: pw });
      } catch (x) { r = { error: x }; }
      if (r && r.error) { out.className = 'm e'; out.textContent = traducir(r.error.message); return; }
      if (modo === 'crear') return pantalla('entrar', 'Listo. Revisa tu correo y confirma; luego entra con tu clave.', 'ok');
      if (modo === 'olvido') return pantalla('entrar', 'Te enviamos un correo para elegir una clave nueva.', 'ok');
      if (modo === 'nueva') return entrar();
      entrar();
    };
  }
  function traducir(m) {
    m = String(m || '');
    if (/Invalid login/i.test(m)) return 'Correo o clave incorrectos.';
    if (/not confirmed/i.test(m)) return 'Falta confirmar tu correo: revisa tu bandeja de entrada.';
    if (/already registered/i.test(m)) return 'Ese correo ya tiene clave. Usa "Entrar" u "Olvidé mi clave".';
    if (/least 8|Password should/i.test(m)) return 'La clave debe tener al menos 8 caracteres.';
    if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos.';
    return m;
  }
  async function entrar() {
    var s = (await sb.auth.getSession()).data.session;
    if (!s) return pantalla('entrar');
    var email = (s.user.email || '').toLowerCase();
    var r = await sb.rpc('mi_rol');
    if (r.error || !r.data) {
      var g = document.getElementById('gw') || (pantalla('entrar'), document.getElementById('gw'));
      g.innerHTML = '<div class="b"><h1>Gestor social DS49</h1><p>El correo <b>' + email.replace(/[<>&"]/g, '') + '</b> todavía no tiene acceso.</p><p>Pídele a Catalina que te agregue en Configuración → Equipo.</p><button class="p" id="gws">Salir</button></div>';
      document.getElementById('gws').onclick = async function () { await sb.auth.signOut(); pantalla('entrar'); };
      return;
    }
    var m = await sb.from('miembros').select('nombre').eq('email', email).maybeSingle();
    yo = { email: email, rol: r.data, nombre: (m.data && m.data.nombre) || email };
    var g2 = document.getElementById('gw'); if (g2) g2.remove();
    resolver(yo);
  }
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') pantalla('nueva'); if (ev === 'SIGNED_OUT') location.reload(); });
  function arrancar() { if (/type=recovery/.test(location.hash)) return; entrar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar); else arrancar();
  window.gestorSalir = async function () { await sb.auth.signOut(); };

  // ---------- Base de datos (mismo formato que usaba la app en Claude) ----------
  function snapDoc(id, data) { return { id: id, exists: data !== undefined, data: function () { return data; } }; }
  var subs = []; var canal = null;
  function asegurarCanal() {
    if (canal) return;
    canal = sb.channel('docs-todo').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, function (p) {
      var n = p.new && p.new.coll ? p.new : null, o = p.old && p.old.coll ? p.old : null, coll = (n || o || {}).coll, id = (n || o || {}).id;
      subs.forEach(function (s) { if (s.coll === coll) s.cambio(p.eventType, id, n ? n.data : undefined); });
    }).subscribe();
  }
  async function leerTodo(coll) {
    var out = [], desde = 0, paso = 1000;
    for (;;) {
      var r = await sb.from('docs').select('id,data').eq('coll', coll).range(desde, desde + paso - 1);
      if (r.error) throw r.error;
      out = out.concat(r.data); if (r.data.length < paso) break; desde += paso;
    }
    return out;
  }
  function docRef(coll, id) {
    return {
      id: id,
      set: async function (data) { var r = await sb.from('docs').upsert({ coll: coll, id: id, data: data }); if (r.error) throw r.error; },
      update: async function (data) { var r = await sb.rpc('doc_merge', { p_coll: coll, p_id: id, p_patch: data }); if (r.error) throw r.error; },
      delete: async function () { var r = await sb.from('docs').delete().eq('coll', coll).eq('id', id); if (r.error) throw r.error; },
      get: async function () { var r = await sb.from('docs').select('data').eq('coll', coll).eq('id', id).maybeSingle(); if (r.error) throw r.error; return snapDoc(id, r.data ? r.data.data : undefined); }
    };
  }
  function partir(path) { var i = path.lastIndexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; }
  var dbShim = {
    doc: function (path) { var p = partir(path); return docRef(p[0], p[1]); },
    collection: function (coll) {
      return {
        doc: function (id) { return docRef(coll, id); },
        onSnapshot: function (cb, err) {
          var mapa = new Map(), vivo = true, cola = [], cargado = false;
          var emitir = function (cambios) { if (!vivo) return; var docs = []; mapa.forEach(function (d, k) { docs.push(snapDoc(k, d)); }); try { cb({ docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false }, docChanges: function () { return cambios; } }); } catch (x) { console.error(x); } };
          var sub = { coll: coll, cambio: function (tipo, id, data) {
            if (!cargado) return cola.push([tipo, id, data]);
            var t = tipo === 'DELETE' ? 'removed' : mapa.has(id) ? 'modified' : 'added';
            if (tipo === 'DELETE') mapa.delete(id); else mapa.set(id, data);
            emitir([{ type: t, doc: snapDoc(id, tipo === 'DELETE' ? undefined : data) }]);
          } };
          subs.push(sub); asegurarCanal();
          leerTodo(coll).then(function (rows) {
            rows.forEach(function (r) { mapa.set(r.id, r.data); });
            cargado = true;
            emitir(rows.map(function (r) { return { type: 'added', doc: snapDoc(r.id, r.data) }; }));
            cola.splice(0).forEach(function (c) { sub.cambio(c[0], c[1], c[2]); });
          }).catch(function (e) { if (err) err(e); else console.error(e); });
          return function () { vivo = false; subs = subs.filter(function (s) { return s !== sub; }); };
        }
      };
    }
  };

  // ---------- Usuario, descargas y lo demás que pedía la app ----------
  var userShim = {
    name: async function () { return yo ? yo.nombre : ''; },
    email: async function () { return yo ? yo.email : ''; },
    id: async function () { return yo ? yo.email : ''; },
    can: async function (k) { return k === 'data.write' ? !!yo && yo.rol !== 'lector' : true; }
  };
  var dlShim = {
    save: async function (o) {
      var b = o.data instanceof Blob ? o.data : new Blob([o.data], { type: /\.csv$/i.test(o.filename) ? 'text/csv;charset=utf-8' : /\.json$/i.test(o.filename) ? 'application/json' : 'application/octet-stream' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = o.filename; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
  };
  // Los botones "Revisar" despiertan a Claude a través de la función "revisar" en Supabase
  var mcpShim = {
    callTool: async function (server, tool, input) {
      if (tool !== 'fire_trigger') { var e0 = new Error('no disponible'); e0.code = 'tool_error'; throw e0; }
      var r = await sb.functions.invoke('revisar', { body: { trigger_id: input.trigger_id, text: input.text || '' } });
      if (r.error) { var c = 'error'; try { var j = await r.error.context.json(); c = j.code || c; } catch (x) {} var e = new Error(c); e.code = c; throw e; }
      return { payload: r.data };
    }
  };
  var permShim = { state: async function () { return 'granted'; }, request: async function () { return {}; }, manage: async function () {} };

  // Botón de cuenta: nombre, equipo (solo admin) y salir
  var css2 = '#gwc{position:fixed;right:12px;bottom:12px;z-index:9000;font:13px system-ui,sans-serif;display:flex;gap:6px;align-items:center;background:#fff;border:1px solid #e3def2;border-radius:999px;padding:4px 6px 4px 12px;box-shadow:0 4px 16px #1a006e22;color:#261153}' +
    '#gwc button{font:inherit;border:0;border-radius:999px;padding:5px 10px;cursor:pointer;background:#f1ecff;color:#5208F9;font-weight:600}' +
    '#gwq{position:fixed;inset:0;z-index:9500;background:#1a006e88;display:grid;place-items:center;padding:16px;font:14px system-ui,sans-serif;color:#261153}' +
    '#gwq .b{background:#fff;border-radius:16px;padding:20px;width:100%;max-width:520px;max-height:85vh;overflow:auto}#gwq h2{margin:0 0 10px;font-size:18px;color:#1A006E}' +
    '#gwq table{width:100%;border-collapse:collapse;margin:8px 0}#gwq td,#gwq th{border-bottom:1px solid #eee;padding:6px;text-align:left}#gwq input,#gwq select{font:inherit;padding:7px;border:1px solid #ddd;border-radius:8px}' +
    '#gwq button{font:inherit;border:0;border-radius:8px;padding:7px 12px;cursor:pointer;background:#5208F9;color:#fff;font-weight:600}#gwq button.s{background:#f1ecff;color:#5208F9}#gwq .m{min-height:18px;margin-top:6px;color:#DB4437}';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  listo.then(function (u) {
    var s = document.createElement('style'); s.textContent = css2; document.head.appendChild(s);
    var c = document.createElement('div'); c.id = 'gwc';
    c.innerHTML = '<span>' + esc(u.nombre) + (u.rol === 'lector' ? ' · solo lectura' : '') + '</span>' + (u.rol === 'admin' ? '<button id="gwce">Equipo</button>' : '') + '<button id="gwcs">Salir</button>';
    document.body.appendChild(c);
    document.getElementById('gwcs').onclick = function () { window.gestorSalir(); };
    var be = document.getElementById('gwce'); if (be) be.onclick = equipo;
  });
  async function equipo() {
    var q = document.getElementById('gwq'); if (!q) { q = document.createElement('div'); q.id = 'gwq'; document.body.appendChild(q); }
    var r = await sb.from('miembros').select('*').order('creado');
    var filas = (r.data || []).map(function (m) {
      return '<tr><td>' + esc(m.nombre) + '<br><small>' + esc(m.email) + '</small></td><td><select data-e="' + esc(m.email) + '">' +
        ['admin', 'editor', 'lector'].map(function (x) { return '<option value="' + x + '"' + (m.rol === x ? ' selected' : '') + '>' + { admin: 'Administra', editor: 'Edita', lector: 'Solo mira' }[x] + '</option>'; }).join('') +
        '</select></td><td>' + (m.email === yo.email ? '' : '<button class="s" data-q="' + esc(m.email) + '">Quitar</button>') + '</td></tr>';
    }).join('');
    q.innerHTML = '<div class="b"><h2>Equipo</h2><p>Quien esté aquí puede entrar creando su clave con ese correo.</p><table>' + filas + '</table>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="gwqn" placeholder="Nombre"><input id="gwqe" type="email" placeholder="correo@ejemplo.cl"><select id="gwqr"><option value="editor">Edita</option><option value="lector">Solo mira</option><option value="admin">Administra</option></select><button id="gwqa">Agregar</button></div>' +
      '<div class="m"></div><div style="text-align:right;margin-top:10px"><button class="s" id="gwqc">Cerrar</button></div></div>';
    var msg = q.querySelector('.m');
    q.querySelector('#gwqc').onclick = function () { q.remove(); };
    q.querySelector('#gwqa').onclick = async function () {
      var em = q.querySelector('#gwqe').value.trim().toLowerCase(), nm = q.querySelector('#gwqn').value.trim(), rl = q.querySelector('#gwqr').value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { msg.textContent = 'Revisa el correo.'; return; }
      var x = await sb.from('miembros').upsert({ email: em, nombre: nm || em, rol: rl }); if (x.error) { msg.textContent = x.error.message; return; } equipo();
    };
    q.querySelectorAll('select[data-e]').forEach(function (sel) { sel.onchange = async function () { var x = await sb.from('miembros').update({ rol: sel.value }).eq('email', sel.dataset.e); if (x.error) msg.textContent = x.error.message; }; });
    q.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = async function () { if (!confirm('¿Quitar a ' + b.dataset.q + '?')) return; var x = await sb.from('miembros').delete().eq('email', b.dataset.q); if (x.error) msg.textContent = x.error.message; else equipo(); }; });
  }

  window.claude = {
    use: async function (n) {
      await listo;
      if (n === 'db') return dbShim;
      if (n === 'user') return userShim;
      if (n === 'downloads') return dlShim;
      if (n === 'mcp') return mcpShim;
      if (n === 'permissions') return permShim;
      return null;
    }
  };
  window.gestorYo = function () { return yo; };

  // Despertar a Claude desde un botón (función "revisar" en Supabase)
  window.gestorRevisar = async function (solicitud, texto) {
    var r = await sb.functions.invoke('revisar', { body: { solicitud: solicitud, texto: texto || '' } });
    if (r.error) { var c = 'error'; try { var j = await r.error.context.json(); c = j.code || c; } catch (e) {} return { ok: false, code: c }; }
    return { ok: true };
  };
})();
