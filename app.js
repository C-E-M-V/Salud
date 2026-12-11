/* Salud en Familia — lógica de la app. Todo corre en el aparato; nada se envía a ningún servidor. */
(function () {
  "use strict";
  const D = window.SEF_DATA;
  const CONFIG = {
    repoOwner: "C-E-M-V",
    repoName: "Salud",
    repoDir: "",
    iter: 310000,            // PBKDF2-SHA256
    bloqueoMin: 5,           // minutos de inactividad para cerrar el perfil
    marca: "By Dr. Eduardo M.",
    telDr: "",                 // sin número en el código: la nota se descarga o se comparte desde el celular
    aviso: "Orientación familiar, no sustituye una consulta médica."
  };
  const K = { persona: id => "sef1:persona:" + id, rev: "sef1:rev", revDraft: "sef1:revdraft", aprob: "sef1:aprob-cache" };
  const $ = s => document.querySelector(s);
  const app = () => $("#app");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u8 => btoa(String.fromCharCode(...u8));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const PROTO = Object.fromEntries(D.PROTOCOLOS.map(p => [p.id, p]));
  const PERSONAS = {};
  function cargarPersonas(fams) { D.FAMILIAS = fams; Object.keys(PERSONAS).forEach(k => delete PERSONAS[k]); fams.forEach(f => f.miembros.forEach(m => PERSONAS[m.id] = { ...m, familia: f })); }
  const TEC = { garganta: "odinofagia", resfriado: "rinorrea y congestión nasal", tos: "tos", fiebre: "fiebre", cefalea: "cefalea", cuerpo: "mialgias", lumbalgia: "lumbalgia", diarrea: "diarrea", nausea: "náusea/vómito", agruras: "pirosis/dispepsia", estrenimiento: "estreñimiento", colico: "dolor abdominal tipo cólico", alergia: "rinorrea y prurito nasal/ocular", ronchas: "lesiones habonosas pruriginosas", dismenorrea: "dismenorrea", oido: "otalgia", orina: "disuria", ojo: "ojo rojo / dolor ocular", mareo: "mareo", herida: "lesión traumática", otro: "otro síntoma", pecho: "dolor torácico", disnea: "disnea", neuro: "déficit neurológico focal", desmayo: "síncope" };

  // ───────────────────────── Estado ─────────────────────────
  let S = { sesion: null, hashes: { p: {}, m: {} }, pub: { protocolos: {}, medicamentos: {}, whatsapp: "" }, revOK: false, consulta: null, ultimoResultado: null };
  let timerBloqueo = null;

  // ───────────────────────── Utilidades de cripto ─────────────────────────
  async function derivar(pin, salt, iter) {
    const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, 512));
    const key = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
    return { key, ver: b64(bits.slice(32)) };
  }
  async function cifrar(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(obj))));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function descifrar(key, rec) {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(rec.iv) }, key, unb64(rec.ct));
    return JSON.parse(dec.decode(pt));
  }
  function igual(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
  async function sha(obj) {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(JSON.stringify(obj))));
    return Array.from(h.slice(0, 6), x => x.toString(16).padStart(2, "0")).join("");
  }
  const leer = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const guardar = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  // ───────────────────────── Aprobaciones ─────────────────────────
  async function cargarHashes() {
    for (const p of D.PROTOCOLOS) S.hashes.p[p.id] = await sha(p);
    for (const id in D.MEDS) S.hashes.m[id] = await sha(D.MEDS[id]);
  }
  async function cargarAprobaciones() {
    const cache = leer(K.aprob); if (cache) S.pub = cache;
    try {
      const r = await fetch("aprobaciones.json?t=" + Date.now(), { cache: "no-store" });
      if (r.ok) { const j = await r.json(); S.pub = { protocolos: {}, medicamentos: {}, whatsapp: "", ...j }; guardar(K.aprob, S.pub); }
    } catch (e) { /* sin internet: usa la copia guardada */ }
  }
  function estadoPub(tipo, id) {
    const rec = (tipo === "p" ? S.pub.protocolos : S.pub.medicamentos)[id];
    if (!rec || rec.estado !== "aprobado") return rec && rec.estado === "corregir" ? "corregir" : "pendiente";
    return rec.hash === S.hashes[tipo][id] ? "aprobado" : "desactualizado";
  }
  const pubP = id => S.pub.protocolos[id] || {};
  const pubM = id => S.pub.medicamentos[id] || {};

  // ───────────────────────── Perfil: banderas ─────────────────────────
  function edadDe(f) { if (!f) return null; const n = new Date(f + "T12:00:00"), h = new Date(); let e = h.getFullYear() - n.getFullYear(); const m = h.getMonth() - n.getMonth(); if (m < 0 || (m === 0 && h.getDate() < n.getDate())) e--; return e; }
  function imc(p) { const t = +p.talla / 100, w = +p.peso; return t > 0 && w > 0 ? (w / (t * t)) : null; }
  function banderas(p) {
    const comorb = new Set(p.comorb || []), alergia = new Set(p.alergias || []), med = new Set(p.meds || []);
    const tc = norm(p.comorbOtras), ta = norm(p.alergiasOtras), tm = norm(p.medsOtros);
    D.MEDS_ACTUALES.forEach(g => g.k.forEach(k => { if (tm.includes(norm(k))) med.add(g.id); }));
    (p.medsDetalle || []).forEach(m => { const f = window.SEF_TX && window.SEF_TX.detectar(m && m.nombre); if (f && f.med) med.add(f.med); });
    if (/ibupro|naprox|diclof|ketorol|aine|meloxic|celecox|indomet|piroxic/.test(ta)) alergia.add("aine");
    if (/aspirin|salicil/.test(ta)) alergia.add("aspirina");
    if (/paracetam|acetaminof|tempra|tylenol/.test(ta)) alergia.add("paracetamol");
    if (/loratad|cetiriz|antihist/.test(ta)) alergia.add("antihistaminico");
    if (/metamiz|neomelub|dipiron/.test(ta)) alergia.add("metamizol");
    if (/trasplant/.test(tc)) comorb.add("trasplante");
    if (/inmunosup|quimiot|vih/.test(tc)) comorb.add("inmuno");
    if (/un rinon|monorren|nefrectom|donador/.test(tc)) comorb.add("monorreno");
    if (med.has("inmunosupresor")) comorb.add("inmuno");
    const edad = edadDe(p.fechaNac);
    const frail = edad >= 65 ? (p.frail || []).filter(Boolean).length : 0;
    return { comorb, alergia, med, edad, peso: +p.peso || null, alcohol: !!p.alcohol, fragil: edad >= 65 && frail >= 3, frail,
      embarazo: p.sexo === "F" && (p.embarazo === "si" || p.embarazo === "posible"), lactancia: p.sexo === "F" && p.lactancia === "si" };
  }
  function cumple(regla, b, ctx) {
    if (regla.includes("+")) return regla.split("+").every(x => cumple(x, b, ctx));
    if (regla[0] === "!") return !cumple(regla.slice(1), b, ctx);
    const [tipo, val] = regla.split(":");
    if (tipo === "comorb") return b.comorb.has(val);
    if (tipo === "alergia") return b.alergia.has(val);
    if (tipo === "med") return b.med.has(val);
    if (tipo === "contexto") return !!(ctx && ctx[val]);
    if (regla === "alcohol") return b.alcohol;
    let m = regla.match(/^edad>=(\d+)$/); if (m) return b.edad != null && b.edad >= +m[1];
    m = regla.match(/^edad<(\d+)$/); if (m) return b.edad != null && b.edad < +m[1];
    m = regla.match(/^peso<(\d+)$/); if (m) return b.peso != null && b.peso < +m[1];
    return false;
  }
  function perfilCompleto(p) { return p && p.fechaNac && p.sexo && +p.peso > 0 && +p.talla > 0; }

  // ───────────────────────── Motor de evaluación ─────────────────────────
  function diasEvol(c) { const n = +c.evolN || 0; return c.evolU === "horas" ? n / 24 : c.evolU === "semanas" ? n * 7 : n; }
  function evaluar(perfil, c) {
    const b = banderas(perfil);
    const sel = c.sintomas.map(id => PROTO[id]);
    const motivos = [], alarmas = [], dudas = [];
    let nivel = "recomendaciones";
    const avisar = [], bloqueo = {};
    const sube = (n, m) => { if (n === "avisar") { if (m && !avisar.includes(m)) avisar.push(m); return; } if (n === "urgencias") nivel = "urgencias"; else if (n === "consulta" && nivel !== "urgencias") nivel = "consulta"; if (m && !motivos.includes(m)) motivos.push(m); };
    const temp = c.fiebreMedida ? parseFloat(c.temp) : null;

    sel.filter(p => p.tipo === "urgencias").forEach(p => sube("urgencias", p.nombre + ": requiere atención inmediata"));
    D.ALARMAS_GENERALES.forEach(a => { const r = (c.gen || {})[a.id];
      if (r === "si") { alarmas.push(a.t); sube(a.n, "Signo de alarma: " + a.t); }
      if (r === "nose") { dudas.push(a.t); sube("consulta", "No estás seguro de: " + a.t + " (si empeora, ve a urgencias)"); } });
    sel.forEach(p => (p.alarmas || []).forEach((a, i) => { const r = ((c.esp || {})[p.id] || {})[i];
      if (r === "si") { alarmas.push(a.t); sube(a.n, p.nombre + ": " + a.t); (a.excluye || []).forEach(m => { bloqueo[m] = (bloqueo[m] || []).concat(a.t); }); }
      if (r === "nose") { dudas.push(a.t); sube(a.n === "urgencias" ? "consulta" : "avisar", p.nombre + " — no estás seguro de: " + a.t); (a.excluye || []).forEach(m => { bloqueo[m] = (bloqueo[m] || []).concat("no estás seguro de: " + a.t); }); } }));
    sel.forEach(p => (p.avisarCar || []).forEach(a => { if (((c.caract || {})[p.id] || []).includes(a.car)) sube("avisar", p.nombre + ": " + a.t); }));
    if (c.sintomas.includes("diarrea") && c.sintomas.includes("nausea")) sube("avisar", "Diarrea con vómito: hay más riesgo de deshidratación; toma suero en sorbos y vigila que orines");
    if (temp != null && !isNaN(temp)) {
      if (temp >= 41) sube("urgencias", "Temperatura de " + temp + " °C");
      else if (temp >= 39.5) sube("consulta", "Fiebre alta: " + temp + " °C");
      else if (temp < 35) sube("urgencias", "Temperatura muy baja: " + temp + " °C");
    }
    // Signos vitales (si los midieron)
    const v = c.vit || {}, n = x => (x === "" || x == null || isNaN(+x)) ? null : +x;
    const sis = n(v.sis), dia = n(v.dia), fc = n(v.fc), spo2 = n(v.spo2), glu = n(v.glu);
    const al = (niv, t) => { alarmas.push(t); sube(niv, t); };
    const epoc = b.comorb.has("epoc");
    if (spo2 != null) { if (spo2 <= (epoc ? 88 : 92)) al("urgencias", `Oxigenación baja: ${spo2}%`); else if (spo2 <= (epoc ? 90 : 94)) al("consulta", `Oxigenación limítrofe: ${spo2}%`); }
    if (sis != null || dia != null) {
      if ((sis != null && sis >= 180) || (dia != null && dia >= 120)) al("urgencias", `Presión muy alta: ${sis || "?"}/${dia || "?"} mmHg`);
      else if (sis != null && sis < 90) al("urgencias", `Presión baja: ${sis}/${dia || "?"} mmHg`);
      else if ((sis != null && sis >= 160) || (dia != null && dia >= 100)) al("consulta", `Presión alta: ${sis || "?"}/${dia || "?"} mmHg`);
    }
    if (fc != null) { if (fc >= 140 || fc < 40) al("urgencias", `Pulso de ${fc} lpm`); else if (fc >= 120 || fc < 50) al("consulta", `Pulso de ${fc} lpm`); }
    if (glu != null) { if (glu < 70) al("urgencias", `Glucosa baja: ${glu} mg/dL (toma 15 g de azúcar ahora)`); else if (glu > 400) al("urgencias", `Glucosa muy alta: ${glu} mg/dL`); else if (glu > 250) al("consulta", `Glucosa alta: ${glu} mg/dL`); }
    // Medicamentos que ya tomó hoy
    const hoy = {}; const ultima = {};
    (c.tomas || []).forEach(t => { const mid = t.med === "antigripal" ? "paracetamol" : t.med; if (!D.MEDS[mid] || !D.MEDS[mid].maxMgDia) return;
      hoy[mid] = (hoy[mid] || 0) + (+t.mg || 0) * (+t.n || 1); if (t.hora && (!ultima[mid] || t.hora > ultima[mid])) ultima[mid] = t.hora; });
    const maxAj = mid => mid === "paracetamol" && ((b.peso && b.peso < 50) || b.alcohol) ? 2000 : D.MEDS[mid].maxMgDia;
    if (hoy.paracetamol && (hoy.paracetamol >= 7500 || (b.peso && hoy.paracetamol >= 150 * b.peso))) al("urgencias", `Posible intoxicación por paracetamol: ${hoy.paracetamol} mg hoy`);
    Object.keys(hoy).forEach(mid => { if (hoy[mid] > (mid === "paracetamol" ? 4000 : maxAj(mid))) sube("consulta", `Hoy tomó ${hoy[mid]} mg de ${D.MEDS[mid].nombre}: más del máximo diario. Avisa al Dr. Eduardo M. hoy mismo y no tomes más`); });

    // Perfil
    if ((b.comorb.has("trasplante") || b.comorb.has("inmuno")) && (c.sintomas.includes("fiebre") || (temp != null && temp >= 38))) al("urgencias", "Fiebre en persona trasplantada o con inmunosupresión");
    if (b.comorb.has("trasplante") || b.comorb.has("inmuno")) sube("consulta", "Por trasplante o inmunosupresión, todas tus consultas las revisa directamente el Dr. Eduardo M.");
    if (b.edad != null && b.edad < 14) sube("consulta", "Menor de 14 años: esta app no da recomendaciones; debe valorarlo su pediatra");
    else if (b.edad != null && b.edad < 16) sube("consulta", "Menor de 16 años: sin dosis en esta app; consulta con el Dr. Eduardo M. o su pediatra");
    if (b.embarazo) sube("consulta", "Embarazo (o posible embarazo): sin dosis en esta app");
    if (b.lactancia) sube("consulta", "Lactancia: sin dosis en esta app");
    if (b.fragil) sube("consulta", "Adulto mayor con datos de fragilidad: sin dosis en esta app");
    // Protocolos
    sel.filter(p => p.tipo === "consulta").forEach(p => sube("consulta", p.nombre + ": necesita valoración del médico"));
    const dias = diasEvol(c);
    const cubiertosCruda = c.sintomas.includes("cruda") ? ["cefalea", "nausea", "agruras", "cuerpo"] : [];
    sel.filter(p => (p.tipo === "otc" || p.tipo === "medidas") && !cubiertosCruda.includes(p.id)).forEach(p => {
      if (p.duracionMaxDias != null && dias > p.duracionMaxDias) sube("consulta", p.nombre + ": más de " + p.duracionMaxDias + " día(s) de evolución");
      if (p.intensidadMax != null && +c.intensidad > p.intensidadMax) sube("consulta", p.nombre + ": dolor/molestia intensa (" + c.intensidad + "/10)");
      (p.perfilConsulta || []).forEach(x => {
        if (x === "*") { const l = listaComorb(perfil, b); if (l.length) sube("consulta", p.nombre + ": con enfermedades crónicas (" + l.join(", ") + ") este dolor lo debe valorar el Dr. Eduardo M."); return; }
        if (x === "edad65" ? b.edad >= 65 : b.comorb.has(x)) sube("consulta", p.nombre + ": por tus antecedentes (" + (x === "edad65" ? "65 años o más" : (D.COMORBILIDADES.find(z => z.id === x) || {}).t) + ") conviene que te valore el Dr.");
      });
      if (p.soloSexo && perfil.sexo !== p.soloSexo) sube("consulta", p.nombre + ": no corresponde al perfil");
    });
    if (c.sintomas.includes("garganta")) {
      const fiebre = (temp != null && temp >= 38) || c.sintomas.includes("fiebre");
      const cen = (fiebre ? 1 : 0) + (c.exudado === "si" ? 1 : 0) + (c.ganglios === "si" ? 1 : 0) + (c.sintomas.includes("tos") ? 0 : 1);
      c.centorScore = cen;
      if (cen >= 3) sube("consulta", "Dolor de garganta con criterios de Centor " + cen + "/4: posible infección por estreptococo, necesita valoración");
      if (c.exudado === "nose" || c.ganglios === "nose") sube("avisar", "No se pudo completar la escala de Centor: si en 2–3 días no mejora o ves puntos de pus en las anginas, avísale al Dr.");
    }
    if (c.sintomas.length >= 6) sube("avisar", "Muchos síntomas a la vez (" + c.sintomas.length + "): si no mejoras en 2–3 días, avísale al Dr.");
    if ((c.sintomas.includes("fiebre") || (temp != null && temp >= 38)) && c.sintomas.includes("cuerpo")) { sube("avisar", "Fiebre con dolor de cuerpo: casi siempre es gripa, pero si hay moscos en tu zona puede ser dengue. Usa solo paracetamol; avísale al Dr. si dura más de 2 días, hay dolor detrás de los ojos, manchitas rojas, sangrado o dolor fuerte de panza");
      ["ibuprofeno", "naproxeno", "clonixinato"].forEach(m => { bloqueo[m] = (bloqueo[m] || []).concat("fiebre con dolor de cuerpo: mientras no se descarte dengue, nada de antiinflamatorios (OMS)"); }); }
    if (c.sintomas.includes("colico") && (c.sintomas.includes("fiebre") || (temp && temp >= 38))) sube("consulta", "Dolor abdominal con fiebre");

    const ctx = { dengue: c.sintomas.includes("fiebre") || (temp != null && temp >= 38), cruda: c.sintomas.includes("cruda"), estomago: c.sintomas.includes("agruras") || (c.sintomas.includes("cruda") && (c.sintomas.includes("nausea") || ((c.caract || {}).cruda || []).includes("Náusea"))) };
    // Impresión y diferenciales
    const resp = ["garganta", "resfriado", "tos"].filter(x => c.sintomas.includes(x));
    const impresion = [];
    if (resp.length >= 2) impresion.push("Infección aguda de vías respiratorias altas, probablemente viral");
    sel.forEach(p => { if (!(resp.length >= 2 && resp.includes(p.id))) impresion.push(p.impresion); });
    if (ctx.dengue && (c.sintomas.includes("cuerpo") || c.sintomas.includes("cefalea")) && !resp.length) impresion.push("Síndrome febril con mialgias/cefalea: descartar dengue");
    const dx = diagnosticos(c, perfil, b, temp);
    const enDx = new Set(dx.map(d => norm(d.n)));
    const diferenciales = [...new Set(sel.flatMap(p => p.diferenciales || []))].filter(x => !enDx.has(norm(x)));
    const estudios = [...new Set(sel.flatMap(p => p.estudios || []))];

    // Recomendaciones: explicación + 3 niveles (natural / medio / intenso) por padecimiento o cuadro agrupado
    const recs = []; const medsMap = {};
    const asegura = (mid, para) => {
      if (!medsMap[mid]) { const M = D.MEDS[mid];
        medsMap[mid] = { id: mid, para: [], excl: [...M.evitar.filter(r => cumple(r.si, b, ctx)).map(r => r.motivo), ...(bloqueo[mid] || []).map(t => "por lo que respondiste (" + t + ")")], aj: M.ajustes.filter(r => cumple(r.si, b, ctx)).map(r => r.texto) }; }
      if (para && !medsMap[mid].para.includes(para)) medsMap[mid].para.push(para);
    };
    if (nivel === "recomendaciones") {
      const usados = new Set(), planes = [];
      (D.AGRUPA || []).forEach(g => { const n = c.sintomas.filter(x => g.nucleo.includes(x)).length;
        const cub = c.sintomas.filter(x => g.cubre.includes(x) && !usados.has(x));
        if (n && cub.length >= g.minimo && PROTO[g.id]) { cub.forEach(x => usados.add(x)); planes.push({ p: PROTO[g.id], cubre: cub }); } });
      c.sintomas.filter(x => !usados.has(x)).forEach(x => planes.push({ p: PROTO[x], cubre: [x] }));
      planes.forEach(({ p: p0, cubre }) => {
        let p = p0;
        if (p0.porDx) { const top = diagnosticos(c, perfil, b, temp, cubre.length === 1 ? cubre : [p0.id].filter(x => PROTO[x].dx))[0];
          const ov = top && p0.porDx[top.n]; if (ov) p = { ...p0, explica: ov.explica || p0.explica, niveles: ov.niveles || p0.niveles, rec: ov.rec || p0.rec, nombre: top.n }; }
        const pp = pubP(p0.id), off = new Set(pp.medsDesactivados || []);
        const lista = cubre.map(x => PROTO[x]);
        const niveles = (p.niveles || []).map(nv => {
          const grupos = [];
          nv.meds.forEach(el => { let alts = Array.isArray(el) ? el : [el];
            alts = alts.filter(a => { const [id, si] = a.split("@"); return !si || c.sintomas.includes(si); }).map(a => a.split("@")[0]).filter(m => !off.has(m));
            if (!alts.length) return; alts.forEach(m => asegura(m, p.nombre)); grupos.push(alts); });
          return { id: nv.id, medidas: (nv.medidas || []).filter(t => typeof t === "string" || cumple(t.si, b, ctx)).map(t => typeof t === "string" ? t : t.t), grupos };
        });
        const refs = [...new Map([...(p.refs || []), ...lista.filter(q => q !== p).flatMap(q => q.refs || [])].map(f => [f.g, f])).values()];
        recs.push({ id: p0.id, nombre: p.nombre, cubre: cubre.map(x => PROTO[x].nombre), explica: p.explica || null, rec: p.rec || "medio", niveles,
          base: [], opciones: [], noFarm: [...new Set(lista.flatMap(q => q.noFarm || []).concat(p.noFarm || []))],
          cuando: [...new Set([...(p.cuandoConsultar || []), ...lista.flatMap(q => q.cuandoConsultar || [])])], nota: p.nota, notaDr: pp.nota || "", refs, estado: estadoPub("p", p0.id),
          alimentos: (() => { const al = [p, ...lista].map(q => q.alimentos).filter(Boolean); return al.length ? { si: [...new Set(al.flatMap(a => a.si))], no: [...new Set(al.flatMap(a => a.no))] } : null; })() });
      });
    }
    const explicaciones = nivel === "recomendaciones" ? [] : sel.filter(p => p.explica).map(p => ({ nombre: p.nombre, explica: p.explica }));
    const ainesHoy = Object.keys(hoy).filter(m => D.MEDS[m].grupo === "aine");
    Object.values(medsMap).forEach(m => { const M = D.MEDS[m.id];
      if (hoy[m.id]) { const mx = maxAj(m.id);
        if (hoy[m.id] >= mx) m.excl.push(`Hoy ya tomaste ${hoy[m.id]} mg (máximo ${mx} mg al día)`);
        else { let prox = ""; if (ultima[m.id] && M.minHoras) { const [h, mi] = ultima[m.id].split(":").map(Number); const d = new Date(); d.setHours(h, mi + M.minHoras * 60, 0, 0); prox = ` Próxima toma no antes de las ${d.toTimeString().slice(0, 5)}.`; }
          m.aj.unshift(`Hoy ya tomaste ${hoy[m.id]} mg: te quedan como máximo ${mx - hoy[m.id]} mg hoy.${prox}`); } }
      if ((M.grupo === "aine" || M.grupo === "salicilato") && ainesHoy.some(a => a !== m.id)) m.excl.push(`Hoy ya tomaste ${D.MEDS[ainesHoy.find(a => a !== m.id)].nombre}: no lo mezcles con otro antiinflamatorio`);
    });
    const meds = Object.values(medsMap).map(m => ({ ...m, estado: estadoPub("m", m.id) }));
    const autorizado = nivel === "recomendaciones" && recs.every(r => r.estado === "aprobado");
    return { nivel, motivos, avisar: nivel === "recomendaciones" ? avisar : [], alarmas, dudas, impresion, dx, explicaciones, hoy, diferenciales, estudios, recs, meds, autorizado, ctx, fecha: new Date().toISOString(), banderas: { edad: b.edad, fragil: b.fragil } };
  }

  // Diagnósticos probables: suma de puntos por criterios (ver DX en protocolos.js)
  function condDx(tok, c, perfil, b, temp) {
    if (tok[0] === "!") return !condDx(tok.slice(1), c, perfil, b, temp);
    const fiebre = c.sintomas.includes("fiebre") || (temp != null && temp >= 38);
    const [t, ...rest] = tok.split(":"); const v = rest.join(":");
    if (t === "car") { const [pid, ...x] = v.split(":"); return ((c.caract || {})[pid] || []).includes(x.join(":")); }
    if (t === "sint") return c.sintomas.includes(v);
    if (t === "inicio") return c.inicio === v;
    if (t === "med") return b.med.has(v);
    if (t === "comorb") return b.comorb.has(v);
    if (t === "tomado") return new RegExp(v).test(norm(c.tomado));
    if (tok === "fiebre") return fiebre;
    if (tok === "resp") return ["garganta", "resfriado", "tos"].some(x => c.sintomas.includes(x));
    if (tok === "exudado") return c.exudado === "si";
    if (tok === "ganglios") return c.ganglios === "si";
    if (tok === "fertil") return perfil.sexo === "F" && b.edad >= 12 && b.edad <= 50;
    let m = tok.match(/^dias(>|<=)(\d+)$/); if (m) { const d = diasEvol(c); return m[1] === ">" ? d > +m[2] : d <= +m[2]; }
    m = tok.match(/^edad(>=|<)(\d+)$/); if (m) return b.edad != null && (m[1] === ">=" ? b.edad >= +m[2] : b.edad < +m[2]);
    m = tok.match(/^centor>=(\d+)$/); if (m) return (c.centorScore || 0) >= +m[1];
    return false;
  }
  function diagnosticos(c, perfil, b, temp, solo) {
    const acc = {};
    (solo || c.sintomas).forEach(id => (PROTO[id].dx || []).forEach(d => {
      const hits = d.pts.filter(([tok]) => condDx(tok, c, perfil, b, temp));
      const sc = d.b + hits.reduce((a, h) => a + h[1], 0); if (sc <= 0) return;
      const k = norm(d.n); const e = acc[k] || (acc[k] = { n: d.n, score: 0, por: [] });
      e.score += sc; hits.forEach(h => { if (!e.por.includes(h[2])) e.por.push(h[2]); });
    }));
    const l = Object.values(acc).sort((a, z) => z.score - a.score).slice(0, 5);
    const top = l.length ? l[0].score : 0;
    l.forEach((d, i) => d.nivel = i === 0 ? "Más probable" : d.score >= top * 0.6 ? "Probable" : "Posible");
    return l;
  }
  const dxTexto = d => `${d.n} (${d.nivel.toLowerCase()}${d.por.length ? ": " + d.por.join(", ") : ""})`;

  // ───────────────────────── Textos clínicos ─────────────────────────
  function listaComorb(p, b) { const l = [...b.comorb].map(id => (D.COMORBILIDADES.find(x => x.id === id) || { t: id }).t); if (p.comorbOtras) l.push(p.comorbOtras); return l; }
  function listaAlergias(p, b) { const l = [...new Set([...(p.alergias || [])])].map(id => (D.ALERGIAS.find(x => x.id === id) || { t: id }).t); if (p.alergiasOtras) l.push(p.alergiasOtras); return l; }
  function listaMeds(p) { const det = (p.medsDetalle || []).filter(m => m && m.nombre); if (det.length) { const l = det.map(m => `${m.nombre}${m.dosis ? " " + m.dosis : ""}${(m.horario || []).length ? " (" + m.horario.join(", ") + ")" : ""}`); if (p.medsOtros) l.push(p.medsOtros); return l; }
    const l = (p.meds || []).map(id => (D.MEDS_ACTUALES.find(x => x.id === id) || { t: id }).t.split(" (")[0]); if (p.medsOtros) l.push(p.medsOtros); return l; }
  const NOMBRE_TOMA = { antigripal: "antigripal/compuesto con paracetamol", otro: "otro" };
  function tomasTexto(c) {
    const l = (c.tomas || []).filter(t => t.med).map(t => `${D.MEDS[t.med] ? D.MEDS[t.med].nombre.split(" (")[0] : NOMBRE_TOMA[t.med] || t.med}${t.mg ? " " + t.mg + " mg" : ""}${t.n ? " x" + t.n + " hoy" : ""}${t.hora ? " (última " + t.hora + ")" : ""}`);
    if (c.tomado) l.push(c.tomado); return l.length ? l.join("; ") : "nada";
  }
  function vitTexto(c) {
    const v = c.vit || {}, l = [];
    if (v.sis || v.dia) l.push(`TA ${v.sis || "?"}/${v.dia || "?"} mmHg`); if (v.fc) l.push(`FC ${v.fc} lpm`); if (v.spo2) l.push(`SpO2 ${v.spo2}%`);
    if (v.glu) l.push(`glucosa capilar ${v.glu} mg/dL${v.ayuno ? " en ayuno" : ""}`); if (c.fiebreMedida && c.temp) l.push(`T ${c.temp} °C`);
    return l.join(", ");
  }
  const unidad = c => +c.evolN === 1 ? ({ horas: "hora", "días": "día", semanas: "semana" })[c.evolU] || c.evolU : (c.evolU || "días");
  function resumenPA(perfil, c, r) {
    const b = banderas(perfil), sexo = perfil.sexo === "F" ? "Femenino" : "Masculino";
    const sint = c.sintomas.map(id => TEC[id] || PROTO[id].nombre);
    const evol = c.evolN ? `${c.evolN} ${unidad(c)}` : "tiempo no especificado";
    const com = listaComorb(perfil, b), al = listaAlergias(perfil, b), md = listaMeds(perfil);
    let t = c.seguimiento ? `Seguimiento (${c.seguimiento}). ` : "";
    t += `${sexo} de ${b.edad} años${imc(perfil) ? ", IMC " + imc(perfil).toFixed(1) : ""}, con ${sint.join(", ")} de ${evol} de evolución`;
    if (c.texto) t += ` (refiere: "${c.texto}")`;
    t += c.inicio ? `, de inicio ${c.inicio}` : "";
    t += c.intensidad ? `, intensidad ${c.intensidad}/10` : "";
    t += c.fiebreMedida ? `, temperatura medida ${c.temp} °C` : ", sin fiebre medida";
    t += r.alarmas.length ? `. Signos de alarma referidos: ${r.alarmas.join("; ")}` : ", sin datos de alarma referidos";
    if (c.centorScore != null) t += `. Centor ${c.centorScore}/4`;
    t += `. Antecedentes: ${com.length ? com.join(", ") : "niega comorbilidades"}; alergias: ${al.length ? al.join(", ") : "niega"}; medicamentos: ${md.length ? md.join(", ") : "ninguno"}`;
    if (b.embarazo) t += "; embarazo o posible embarazo"; if (b.lactancia) t += "; lactancia";
    t += `. Ha tomado: ${tomasTexto(c)}.`;
    const vt = vitTexto(c); if (vt) t += ` Signos vitales referidos: ${vt}.`;
    if (r.dx && r.dx.length) t += ` Diagnóstico probable: ${r.dx[0].n}${r.dx[1] ? "; considerar " + r.dx.slice(1, 3).map(d => d.n).join(", ") : ""}.`;
    return t;
  }
  function padecimiento(c) {
    const pr = c.primero ? (TEC[c.primero] || PROTO[c.primero].nombre) : null;
    const car = Object.entries(c.caract || {}).flatMap(([id, v]) => v.map(x => x.toLowerCase()));
    let t = c.seguimiento ? `SEGUIMIENTO: ${c.seguimiento}. ` : "";
    t += c.texto ? `Con sus palabras refiere: "${c.texto}". ` : "";
    t += `Inicia hace ${c.evolN || "?"} ${unidad(c)}${pr ? " con " + pr : ""}, de inicio ${c.inicio || "no especificado"}, intensidad ${c.intensidad || "?"}/10.`;
    if (car.length || c.caractTexto) t += ` Características: ${[...car, c.caractTexto].filter(Boolean).join(", ")}.`;
    if (c.agrava) t += ` Agrava con: ${c.agrava}.`; if (c.alivia) t += ` Mejora con: ${c.alivia}.`;
    const ac = c.sintomas.filter(x => x !== c.primero).map(id => TEC[id] || id);
    if (ac.length || c.acompanantes) t += ` Se acompaña de: ${[...ac, c.acompanantes].filter(Boolean).join(", ")}.`;
    t += c.fiebreMedida ? ` Temperatura medida: ${c.temp} °C.` : " No ha medido fiebre o no la tiene.";
    t += ` Ha tomado: ${tomasTexto(c)}.`;
    return t;
  }

  // ───────────────────────── PDF ─────────────────────────
  function limpiaPDF(s) {
    return String(s == null ? "" : s).replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/≈/g, "aprox. ").replace(/→/g, "->").replace(/²/g, "2")
      .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/‑/g, "-")
      .replace(/[^\x00-\xFF–—•…]/gu, "").replace(/\s{2,}/g, " ").trim();
  }
  function nuevoPDF(titulo, subtitulo, color) {
    const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: "mm", format: "letter" });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 16;
    const P = { doc, W, H, M, y: 0, color: color || [35, 64, 160] };
    function cabecera() {
      doc.setFillColor(...P.color); doc.rect(0, 0, W, 26, "F");
      doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(limpiaPDF(titulo), M, 12);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.text(limpiaPDF(subtitulo), M, 19);
      doc.setFontSize(8.5); doc.text("Villas Family Salud", W - M, 12, { align: "right" });
      doc.setTextColor(30); P.y = 34;
    }
    P.pie = () => {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) { doc.setPage(i);
        doc.setDrawColor(220); doc.line(M, H - 16, W - M, H - 16);
        doc.setFontSize(7.5); doc.setTextColor(110); doc.setFont("helvetica", "normal");
        doc.text(limpiaPDF(CONFIG.aviso + " Generado el " + new Date().toLocaleString("es-MX")), M, H - 11);
        doc.setFont("helvetica", "italic"); doc.setTextColor(150); doc.text(CONFIG.marca, W - M, H - 6, { align: "right" });
        doc.setFont("helvetica", "normal"); doc.text(`Página ${i} de ${n}`, M, H - 6); }
    };
    P.espacio = h => { if (P.y + h > H - 22) { doc.addPage(); cabecera(); } };
    P.h = t => { P.espacio(12); P.y += 2; doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...P.color); doc.text(limpiaPDF(t), M, P.y); P.y += 1.8; doc.setDrawColor(...P.color); doc.line(M, P.y, W - M, P.y); P.y += 5; doc.setTextColor(30); };
    P.p = (t, o = {}) => { doc.setFont("helvetica", o.b ? "bold" : o.i ? "italic" : "normal"); doc.setFontSize(o.s || 9.5); if (o.c) doc.setTextColor(...o.c); else doc.setTextColor(30);
      const x = M + (o.ind || 0); const lines = doc.splitTextToSize(limpiaPDF(t), W - M - x);
      lines.forEach(l => { P.espacio(5); doc.text(l, x, P.y); P.y += (o.s || 9.5) * 0.45; }); P.y += o.after != null ? o.after : 1.5; doc.setTextColor(30); };
    P.li = (t, o = {}) => { doc.setFontSize(o.s || 9.5); P.espacio(5); doc.setFont("helvetica", "normal"); doc.text("•", M + 1.5 + (o.ind || 0), P.y); P.p(t, { ...o, ind: 5 + (o.ind || 0), after: 0.8 }); };
    P.kv = (k, v) => { doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); P.espacio(5); doc.text(limpiaPDF(k) + ":", M, P.y); const x = M + doc.getTextWidth(limpiaPDF(k) + ": ") + 1;
      doc.setFont("helvetica", "normal"); const lines = doc.splitTextToSize(limpiaPDF(v), W - M - x); lines.forEach((l, i) => { if (i) P.espacio(5); doc.text(l, x, P.y); P.y += 4.3; }); P.y += 0.6; };
    P.caja = (t, rgb, txt) => { doc.setFont("helvetica", "bold"); doc.setFontSize(10); const lines = doc.splitTextToSize(limpiaPDF(t), W - 2 * M - 8); const h = lines.length * 4.6 + 6; P.espacio(h + 2);
      doc.setFillColor(...rgb); doc.roundedRect(M, P.y - 4, W - 2 * M, h, 2, 2, "F"); doc.setTextColor(...(txt || [255, 255, 255])); lines.forEach((l, i) => doc.text(l, M + 4, P.y + 1 + i * 4.6)); P.y += h + 2; doc.setTextColor(30); };
    cabecera(); return P;
  }
  function datosPersona(P, persona, perfil) {
    const b = banderas(perfil);
    P.kv("Nombre", persona.nombre);
    P.kv("Edad / sexo", `${b.edad} años · ${perfil.sexo === "F" ? "Femenino" : "Masculino"}`);
    P.kv("Peso / talla / IMC", `${perfil.peso} kg · ${perfil.talla} cm · IMC ${imc(perfil) ? imc(perfil).toFixed(1) : "-"}`);
  }
  function antecedentes(P, perfil) {
    const b = banderas(perfil); const com = listaComorb(perfil, b), al = listaAlergias(perfil, b), md = listaMeds(perfil);
    P.kv("Comorbilidades", com.length ? com.join(", ") : "Niega");
    P.kv("Alergias a medicamentos", al.length ? al.join(", ") : "Niega");
    P.kv("Medicamentos actuales", md.length ? md.join(", ") : "Ninguno");
    if (perfil.sexo === "F") P.kv("Embarazo / lactancia", `${({ no: "No", si: "Sí", posible: "Posible" })[perfil.embarazo || "no"]} / ${perfil.lactancia === "si" ? "Sí" : "No"}`);
    P.kv("Cirugías", perfil.cirugias || "Niega"); P.kv("Alcohol frecuente", perfil.alcohol ? "Sí" : "No");
    if (b.edad >= 65) P.kv("Escala FRAIL", `${b.frail}/5${b.fragil ? " (frágil)" : ""}`);
  }
  function pdfNota(persona, perfil, c, r) {
    const urg = r.nivel === "urgencias";
    const P = nuevoPDF("Nota de evolución (SOAP)", `${persona.nombre} · ${new Date(r.fecha).toLocaleString("es-MX")}`, urg ? [178, 34, 34] : [35, 64, 160]);
    P.caja(urg ? "VE A URGENCIAS. Lleva o envía esta nota." : "Consulta con el Dr. Eduardo M. Envíale esta nota por WhatsApp.", urg ? [178, 34, 34] : [224, 129, 47]);
    P.h("Resumen para el Dr."); P.p(resumenPA(perfil, c, r), { i: true });
    P.h("S — Subjetivo"); datosPersona(P, persona, perfil);
    P.kv("Motivo de consulta", c.sintomas.map(id => PROTO[id].nombre).join(", "));
    P.p("Padecimiento actual: " + padecimiento(c));
    P.p("Antecedentes:", { b: true, after: 0.5 }); antecedentes(P, perfil); pdfMedsSeccion(P, perfil);
    P.h("O — Objetivo (referido por la persona, sin exploración física)");
    P.kv("Temperatura", c.fiebreMedida ? c.temp + " °C" : "No medida");
    P.kv("Signos vitales (aparato en casa)", vitTexto(c) || "No medidos");
    if (c.centorScore != null) P.kv("Centor", c.centorScore + "/4 (exudado: " + (c.exudado || "-") + ", adenopatía cervical dolorosa: " + (c.ganglios || "-") + ")");
    P.p("Signos de alarma detectados:", { b: true, after: 0.5 });
    if (r.alarmas.length) r.alarmas.forEach(a => P.li(a)); else P.li("Ninguno referido");
    if (r.dudas.length) { P.p("La persona no estuvo segura de:", { b: true, after: 0.5 }); r.dudas.forEach(a => P.li(a)); }
    P.h("A — Análisis");
    P.p("Diagnósticos probables (orientativos, por puntaje de criterios):", { b: true, after: 0.5 });
    if (r.dx && r.dx.length) r.dx.forEach(d => P.li(dxTexto(d))); else r.impresion.forEach(t => P.li(t));
    P.p("Diagnósticos diferenciales:", { b: true, after: 0.5 }); r.diferenciales.forEach(t => P.li(t));
    P.p("Motivo de referencia:", { b: true, after: 0.5 }); r.motivos.forEach(t => P.li(t));
    P.h("P — Plan sugerido");
    P.li(urg ? "Acudir a urgencias de inmediato." : "Valoración por el Dr. Eduardo M. No automedicarse.");
    P.p("Estudios sugeridos:", { b: true, after: 0.5 }); r.estudios.forEach(t => P.li(t));
    if (esTx(banderas(perfil))) guiaTxPDF(P, c);
    P.p("Referencias de los protocolos:", { b: true, after: 0.5 });
    [...new Set(c.sintomas.flatMap(id => (PROTO[id].refs || []).map(x => `${x.g} (${x.a})`)))].forEach(t => P.li(t, { s: 8 }));
    P.pie(); return P.doc;
  }
  function pdfRecs(persona, perfil, c, r, sel) {
    sel = sel || {};
    const lista = elegidos(r, sel);
    const aut = r.autorizado && lista.every(m => (r.meds.find(z => z.id === m) || {}).estado === "aprobado");
    const P = nuevoPDF("Recomendaciones de salud (no es receta)", `${persona.nombre} · ${new Date(r.fecha).toLocaleString("es-MX")}`);
    P.caja("Si quieres que el Dr. Eduardo M. corrobore tu tratamiento, mándale este PDF por WhatsApp (es opcional). Si tienes cualquier duda, no tomes el medicamento hasta que él te conteste.", [224, 129, 47]);
    P.p(aut ? "Recomendaciones autorizadas por el Dr. Eduardo M.: él revisó y aprobó estos protocolos y medicamentos en el modo Revisión de la app."
      : "Recomendaciones PENDIENTES DE REVISIÓN: el Dr. Eduardo M. todavía no ha aprobado uno o más de estos protocolos o medicamentos.", { b: true, c: aut ? [20, 110, 60] : [178, 34, 34] });
    if ((r.avisar || []).length) { P.h("Avisar al Dr. Eduardo M."); r.avisar.forEach(t => P.li(t)); }
    P.h("Resumen para el Dr."); P.p(resumenPA(perfil, c, r), { i: true });
    P.h("Datos de la persona"); datosPersona(P, persona, perfil);
    P.h("Diagnósticos probables (orientativos)");
    if (r.dx && r.dx.length) r.dx.forEach(d => P.li(dxTexto(d))); else r.impresion.forEach(t => P.li(t));
    const R = resolver(r, sel);
    r.recs.forEach(x => { P.h(x.nombre);
      if (x.cubre && x.cubre.length > 1) P.p("Incluye: " + x.cubre.join(", "), { s: 8.5, c: [110, 110, 110] });
      if (x.explica) { P.kv("Qué es", x.explica.que); P.kv("Cuánto dura", x.explica.dura); P.p(x.explica.tranquilo, { i: true }); }
      if (x.alimentos) { P.kv("Qué comer", x.alimentos.si.join(" · ")); P.kv("Mejor evita", x.alimentos.no.join(" · ")); }
      const nv = (x.niveles || []).find(n => n.id === sel[x.id]);
      if (nv) { P.p("Tratamiento elegido: " + nivNombre(x, nv.id), { b: true });
        nv.medidas.forEach(t => P.li(t));
        (R.por[x.id] || []).forEach(g => P.li(g.m ? "Medicamento: " + D.MEDS[g.m].nombre : `No tomes ${D.MEDS[g.ok[0]].nombre}: no se combina con ${D.MEDS[g.choque].nombre}`));
        const otros = x.niveles.filter(n => n.id !== nv.id).map(n => `${NIV[n.id]}${n.grupos.length ? ": " + n.grupos.map(g => g.map(m => D.MEDS[m].nombre).join(" o ")).join(" + ") : ""}`);
        if (otros.length) P.p("Otras opciones: " + otros.join(" | "), { s: 8.5, c: [110, 110, 110] }); }
    });
    P.h("Medicamentos de venta libre (dosis de adulto)");
    if (!lista.length) P.p("No elegiste medicamento (o ninguno es adecuado para tu perfil). Sigue las medidas generales.");
    lista.forEach(id => { const M = D.MEDS[id], pm = pubM(id), m = r.meds.find(z => z.id === id);
      P.p(`${M.nombre} — ${M.presentacion}`, { b: true, after: 0.5 });
      P.kv("Ejemplos", M.ejemplos); P.kv("Para", m.para.join(", "));
      if (M.otc.estado === "receta") P.li("Su etiqueta indica venta con receta médica: pregúntale al Dr. Eduardo M. antes de conseguirlo.");
      else if (M.otc.estado !== "confirmado") P.li("NO CONFIRMADO que sea de venta libre en México: pregunta en la farmacia.");
      P.kv("Dosis", pm.dosisDr || M.dosis); P.kv("Intervalo", M.intervalo); P.kv("Máximo", M.maximo); P.kv("Duración máxima", M.duracion);
      if (M.toxica) P.li((M.toxica.alto ? "OJO CON LA SOBREDOSIS: " : "Si te pasas: ") + M.toxica.texto);
      m.aj.forEach(t => P.li("Ajuste por tu perfil: " + t)); M.avisos.forEach(t => P.li(t)); if (pm.nota) P.li("Nota del Dr.: " + pm.nota);
      P.kv("Estado", m.estado === "aprobado" ? "Autorizado por el Dr. Eduardo M." : "Pendiente de revisión del Dr. Eduardo M.");
      P.p(M.refs.map(x => `${x.g} (${x.a})`).join(" · "), { s: 7.5, c: [110, 110, 110] }); P.y += 1; });
    const no = r.meds.filter(m => m.excl.length);
    if (no.length) { P.h("Usualmente se usan, pero NO los tomes (por tu perfil)"); no.forEach(m => P.li(`${D.MEDS[m.id].nombre}: ${m.excl.join("; ")}`)); }
    const notas = [...new Set(r.recs.flatMap(x => [...(x.nota ? [x.nota] : []), ...(x.notaDr ? ["Nota del Dr.: " + x.notaDr] : [])]))];
    if (notas.length) { P.h("Notas"); notas.forEach(t => P.li(t)); }
    P.h("Cuándo consultar si no mejoras"); [...new Set(r.recs.flatMap(x => x.cuando))].forEach(t => P.li(t));
    P.li("Si aparece cualquier signo de alarma (falta de aire, dolor de pecho, confusión, sangrado), ve a urgencias.");
    P.h("Referencias"); [...new Set(r.recs.flatMap(x => x.refs.map(f => `${f.g} (${f.a})`)))].forEach(t => P.li(t, { s: 8 }));
    P.pie(); return P.doc;
  }
  function pdfPerfil(persona, perfil) {
    const P = nuevoPDF("Mi perfil de salud", `${persona.nombre} · ${new Date().toLocaleDateString("es-MX")}`);
    P.h("Datos"); datosPersona(P, persona, perfil); P.kv("Familia", persona.familia.nombre);
    P.h("Antecedentes"); antecedentes(P, perfil); pdfMedsSeccion(P, perfil);
    P.pie(); return P.doc;
  }
  async function compartir(doc, nombre, texto) {
    const blob = doc.output("blob"); const file = new File([blob], nombre, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nombre, text: texto }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    descargar(blob, nombre);
    toast("PDF descargado ✓ Mándaselo al Dr. Eduardo M. por WhatsApp desde tu chat con él.");
  }
  function waNum() { let n = String(S.pub.whatsapp || CONFIG.telDr || "").replace(/\D/g, ""); if (n.length === 10) n = "52" + n; return n; }
  function descargar(blob, nombre) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  const archivo = (pre, persona) => `${pre}-${persona.nombre.split(" ")[0]}-${new Date().toISOString().slice(0, 10)}.pdf`;

  // ───────────────────────── UI helpers ─────────────────────────
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 3500); }
  function iniciales(n) { return n.split(" ").filter(w => w.length > 2).slice(0, 2).map(w => w[0]).join("").toUpperCase(); }
  function view(html, onMount) { app().innerHTML = html; window.scrollTo(0, 0); if (onMount) onMount(); }
  function on(sel, ev, fn) { document.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }
  function topbar(titulo, atras) {
    return `<header class="top"><button class="back" data-back="${atras || "home"}" aria-label="Regresar">‹</button><h1>${esc(titulo)}</h1><div class="tr"><button class="sos" data-sos title="Urgencias">🆘</button>${S.sesion ? `<button class="lock" id="btnLock" title="Cerrar mi perfil">🔒</button>` : ""}</div></header>`;
  }
  function bindTop() { on("[data-back]", "click", e => ir(e.currentTarget.dataset.back)); const l = $("#btnLock"); if (l) l.onclick = bloquear; on("[data-sos]", "click", sos); }
  function sos() {
    const tel = CONFIG.telDr, cl = S.sesion && S.sesion.data.perfil.clinica;
    const fmt = t => String(t).replace(/\D/g, "").replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");
    const ov = document.createElement("div"); ov.className = "sheet-bg";
    ov.innerHTML = `<div class="sheet" role="dialog" aria-label="Urgencias"><h2>🆘 Urgencias</h2>
      <p>Dolor de pecho, falta de aire, desmayo, convulsión, debilidad de un lado o sangrado: <b>llama al 911</b>.</p>
      <a class="btn danger" href="tel:911">📞 Llamar al 911</a><p class="mini2">Para hablar con el Dr. Eduardo M., búscalo en tus contactos.</p>
      ${cl && (cl.nombre || cl.tel) ? `<a class="btn ghost" ${cl.tel ? `href="tel:${esc(cl.tel.replace(/[^\d+]/g, ""))}"` : ""}>🏥 ${esc(cl.nombre || "Mi clínica")}${cl.tel ? " · " + esc(cl.tel) : ""}</a>${cl.dir ? `<p class="mini2">${esc(cl.dir)}</p>` : ""}`
        : `<p class="mini2">${S.sesion ? "Agrega tu hospital o clínica de urgencias en Mi perfil." : "Entra a tu perfil para ver tu hospital o clínica de urgencias."}</p>`}
      <button class="btn ghost" id="verNo">⛔ Cuándo NO usar la app</button>
      <button class="btn ghost" id="cerrarSOS">Cerrar</button></div>`;
    document.body.appendChild(ov);
    ov.onclick = e => { if (e.target === ov || e.target.id === "cerrarSOS") ov.remove(); if (e.target.id === "verNo") { ov.remove(); vNoUsar(); } };
  }
  function ir(v) { ({ home: vHome, botiquin: vBotiquin, prevencion: vPrevencion, persona: vPersona, perfil: vPerfil, historial: vHistorial, revision: vRevision, meds: () => vMisMeds(), trasplante: vTrasplante }[v] || vHome)(); }
  function reiniciarBloqueo() { clearTimeout(timerBloqueo); if (S.sesion) timerBloqueo = setTimeout(() => { bloquear(); toast("Se cerró tu perfil por inactividad."); }, CONFIG.bloqueoMin * 60000); }
  function bloquear() { S.sesion = null; S.consulta = null; S.revOK = false; vHome(); }

  // ───────────────────────── Vistas: inicio ─────────────────────────
  function vHome() {
    S.sesion = null; S.revOK = false;
    const fams = D.FAMILIAS.map(f => f.especial ? `
      <section class="fam abuelita" style="--fc:${f.color}">
        <h2>💐 ${esc(f.nombre)}</h2>
        <div class="people">${f.miembros.map(m => { const tiene = !!leer(K.persona(m.id));
          return `<button class="person esp" data-p="${m.id}"><span class="av">👵</span><span class="nm">${esc(m.titulo || m.nombre)}<small>${esc(m.nombre)}</small></span><span class="st ${tiene ? "ok" : "new"}">${tiene ? "🔒 Con PIN" : "Sin perfil en este celular"}</span></button>`; }).join("")}</div>
      </section>` : `
      <section class="fam" style="--fc:${f.color}">
        <h2>${esc(f.nombre)}</h2>
        <div class="people">${f.miembros.map(m => { const tiene = !!leer(K.persona(m.id));
          return `<button class="person" data-p="${m.id}"><span class="av">${iniciales(m.nombre)}</span><span class="nm">${esc(m.nombre)}</span><span class="st ${tiene ? "ok" : "new"}">${tiene ? "🔒 Con PIN" : "Sin perfil en este celular"}</span></button>`; }).join("")}</div>
      </section>`).join("");
    view(`
      <div class="hero">
        <img src="icon-192.png" alt="" class="logo">
        <div><h1>Villas Family Salud</h1><p>Salud en Familia · orientación de síntomas comunes y medicamentos de venta libre en México</p></div>
      </div>
      <div class="disclaimer">⚕️ ${CONFIG.aviso}</div>
      <p class="hint">Toca tu nombre. Cada quien entra solo a su perfil con su PIN.</p>
      ${fams}
      <div class="homebtns"><button class="btn danger" data-sos>🆘 Urgencias</button><button class="btn ghost" id="btnNo">⛔ Cuándo NO usar la app</button><button class="btn ghost" id="btnBot">🧰 Botiquín familiar</button><button class="btn ghost" id="btnResp">💾 Respaldar / Restaurar</button><button class="btn ghost" id="btnAcerca">💙 Acerca de, privacidad y términos</button></div>
      <button class="revbtn" id="btnRev">🩺 Revisión del Dr. Eduardo M.</button>
      <p class="mini">Tus datos se guardan cifrados solo en este aparato. Nadie más los recibe.</p>`, () => {
      on("[data-p]", "click", e => abrirPersona(e.currentTarget.dataset.p));
      $("#btnRev").onclick = abrirRevision; $("#btnBot").onclick = vBotiquin; $("#btnNo").onclick = vNoUsar; $("#btnResp").onclick = vRespaldoTodo; $("#btnAcerca").onclick = () => bienvenida(true); on("[data-sos]", "click", sos);
    });
  }

  // ───────────────────────── Bienvenida, términos y aviso ─────────────────────────
  const BIENV_V = "2";
  function bienvenida(forzar) {
    const ya = localStorage.getItem("sef1:bienvenida") === BIENV_V;
    if (ya && !forzar) return;
    const ov = document.createElement("div"); ov.className = "sheet-bg bienv-bg"; ov.id = "bienv";
    ov.innerHTML = `<div class="sheet bienv" role="dialog" aria-modal="true" aria-label="Bienvenida">
      <h2>💙 Bienvenidos a Villas Family Salud</h2>
      <p>Esta app la hice <b>con mucho amor para mi familia</b>, para que tengan a la mano una orientación confiable cuando se sientan mal y para cuidarlos aunque no esté cerca.</p>
      <h3>🩺 En qué se basa</h3>
      <p>El contenido se basa en mis conocimientos médicos y en protocolos que yo revisé y avalé uno por uno, apoyados en las guías clínicas internacionales más actualizadas que encontré (cada recomendación muestra su guía y su año). Lo que todavía no reviso aparece como <b>pendiente de revisión</b>.</p>
      <h3>⚠️ Lo que NO es</h3>
      <ul>
        <li>Es <b>orientación y sugerencias</b> para síntomas comunes y medicamentos de venta libre. <b>No sustituye una consulta médica, una exploración física ni un diagnóstico.</b></li>
        <li>No es una receta. Ante cualquier duda, no tomes nada y pregúntame.</li>
        <li>En una <b>emergencia</b> (dolor de pecho, falta de aire, desmayo, convulsión, sangrado, debilidad de un lado) ve a <b>urgencias</b> o llama al <b>911</b>. No esperes respuesta por WhatsApp.</li>
        <li>Es de <b>uso personal y familiar</b>, solo para las personas que aparecen en la app. No es un servicio médico público.</li>
      </ul>
      <h3>🔒 Privacidad</h3>
      <p>Tu perfil, tus consultas y tus medicamentos se guardan <b>solo en tu celular</b>, cifrados con tu PIN. No hay servidor ni nube: <b>yo no veo nada</b> a menos que tú me mandes tu nota por WhatsApp. Si borras la app o los datos del navegador sin respaldo, tu información se pierde.</p>
      <h3>🤝 Respeto</h3>
      <p>Cada quien entra <b>solo a su propio perfil</b>. Por favor no intentes entrar al perfil de otra persona ni adivinar su PIN. Si ayudas a alguien (por ejemplo, a los abuelitos), hazlo con su permiso.</p>
      <h3>📜 Al usar la app aceptas que</h3>
      <ul>
        <li>Entiendes que es orientación y no sustituye la atención médica.</li>
        <li>Tú decides si tomas o no una sugerencia, y consultas si no mejoras o tienes dudas.</li>
        <li>Respetarás la privacidad de los demás.</li>
      </ul>
      <p class="mini2">© ${new Date().getFullYear()} Dr. Eduardo M. Todos los derechos reservados. Contenido y diseño de uso exclusivo familiar; no se permite copiarlo ni distribuirlo sin su autorización.</p>
      ${ya ? `<button class="btn" id="bBienvOk">Cerrar</button>` : `<label class="chk"><input type="checkbox" id="bienvChk"> Leí y acepto</label><button class="btn" id="bBienvOk" disabled>Entrar</button>`}
      <p class="firma">By Dr. Eduardo M.</p></div>`;
    document.body.appendChild(ov);
    const ok = ov.querySelector("#bBienvOk"), ch = ov.querySelector("#bienvChk");
    if (ch) ch.onchange = () => ok.disabled = !ch.checked;
    ok.onclick = () => { localStorage.setItem("sef1:bienvenida", BIENV_V); ov.remove(); };
  }

  // ───────────────────────── Respaldo de todo el aparato ─────────────────────────
  function vRespaldoTodo() {
    const claves = () => Object.keys(localStorage).filter(k => k.startsWith("sef1:") && k !== LLAVE);
    const nPerfiles = claves().filter(k => k.startsWith("sef1:persona:")).length;
    view(`${topbar("Respaldar / Restaurar", "home")}
      <div class="card"><h3>💾 ¿Cómo funciona?</h3>
        <ul>
          <li>Todo lo que guardas en la app (perfiles, consultas, vacunas) vive <b>solo en este celular</b>, dentro del navegador. No hay servidor ni nube: por eso es privado.</li>
          <li>Si cambias de celular, borras el navegador o la app, <b>esos datos se pierden</b> si no tienes un respaldo.</li>
          <li><b>Respaldar</b> crea un archivo con los datos de todos los perfiles de este celular. Guárdalo donde tú quieras: tu Google Drive, tu correo o mándatelo a ti mismo por WhatsApp.</li>
          <li><b>Restaurar</b> lee ese archivo en otro celular (o en este mismo) y vuelve a poner los perfiles.</li>
          <li>🔒 Cada perfil va <b>cifrado con su propio PIN</b>: aunque alguien tenga el archivo, no puede leer las consultas sin el PIN de cada persona. Ni el Dr. Eduardo M. puede.</li>
          <li>⚠️ Después de restaurar, cada quien entra con el PIN que tenía. Si alguien olvidó su PIN, su perfil del respaldo tampoco se puede abrir.</li>
          <li>💡 Haz un respaldo cada mes o después de una consulta importante.</li>
        </ul>
        <p class="mini2">En este celular hay ${nPerfiles} perfil(es) guardado(s).</p></div>
      <div class="card"><h3>⬆️ Respaldar este celular</h3>
        <button class="btn" id="bTodo">💾 Crear y compartir respaldo</button></div>
      <div class="card"><h3>⬇️ Restaurar un respaldo</h3>
        <p>Elige el archivo <b>respaldo-familia-….json</b>. Los perfiles del archivo reemplazan a los de este celular con el mismo nombre; los demás no se tocan.</p>
        <input type="file" id="fTodo" accept=".json,application/json"><p class="pinerr" id="tErr"></p></div>`, () => {
      bindTop();
      $("#bTodo").onclick = async () => {
        if (S.sesion) await guardarSesion();
        const datos = {}; claves().forEach(k => { datos[k] = localStorage.getItem(k); });
        const json = JSON.stringify({ app: "salud-en-familia", tipo: "todo", v: 1, fecha: new Date().toISOString(), datos });
        const nombre = `respaldo-familia-${new Date().toISOString().slice(0, 10)}.json`;
        const file = new File([json], nombre, { type: "application/json" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: nombre }); toast("Respaldo listo ✓"); return; } catch (e) { if (e.name === "AbortError") return; } }
        descargar(new Blob([json], { type: "application/json" }), nombre); toast("Respaldo descargado ✓");
      };
      $("#fTodo").onchange = async e => {
        try {
          const j = JSON.parse(await e.target.files[0].text());
          if (j.app !== "salud-en-familia") throw new Error("x");
          if (j.tipo !== "todo") { $("#tErr").textContent = "Este es el respaldo de UNA persona: restáuralo tocando su nombre → \"Tengo un respaldo de mi perfil\"."; return; }
          const ks = Object.keys(j.datos || {}).filter(k => k.startsWith("sef1:") && k !== LLAVE);
          if (!ks.length) throw new Error("x");
          const n = ks.filter(k => k.startsWith("sef1:persona:")).length;
          if (!confirm(`Se restaurarán ${n} perfil(es) del ${new Date(j.fecha).toLocaleDateString("es-MX")}. Los perfiles con el mismo nombre en este celular se reemplazan. ¿Continuar?`)) return;
          ks.forEach(k => localStorage.setItem(k, j.datos[k]));
          toast(`Respaldo restaurado: ${n} perfil(es) ✓`); vHome();
        } catch (er) { $("#tErr").textContent = "El archivo no es un respaldo válido de la app."; }
      };
    });
  }

  // ───────────────────────── PIN ─────────────────────────
  function teclado(titulo, sub, onDone, extra) {
    let pin = "";
    view(`${topbar(titulo, "home")}
      <div class="pinbox"><p class="pinsub">${sub}</p>
        <div class="dots">${[0, 1, 2, 3].map(i => `<i data-d="${i}"></i>`).join("")}</div>
        <p class="pinerr" id="pinErr"></p>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map(k => k === "" ? "<span></span>" : `<button data-k="${k}">${k}</button>`).join("")}</div>
        ${extra || ""}</div>`, () => {
      bindTop();
      const pinta = () => document.querySelectorAll("[data-d]").forEach((d, i) => d.classList.toggle("on", i < pin.length));
      const press = k => { if (k === "⌫") pin = pin.slice(0, -1); else if (pin.length < 4) pin += k; pinta();
        if (pin.length === 4) { const v = pin; pin = ""; setTimeout(async () => { await onDone(v, msg => { $("#pinErr").textContent = msg; pinta(); }); }, 120); } };
      on("[data-k]", "click", e => press(String(e.currentTarget.dataset.k)));
      document.onkeydown = e => { if (!$(".pad")) { document.onkeydown = null; return; } if (/^\d$/.test(e.key)) press(e.key); if (e.key === "Backspace") press("⌫"); };
    });
  }
  function abrirPersona(id) {
    const per = PERSONAS[id], rec = leer(K.persona(id));
    if (!rec) return crearPIN(id);
    teclado(per.nombre, "Escribe tu PIN de 4 dígitos", async (pin, err) => {
      const r = leer(K.persona(id));
      if (r.lockUntil && Date.now() < r.lockUntil) return err(`Demasiados intentos. Espera ${Math.ceil((r.lockUntil - Date.now()) / 1000)} s.`);
      $("#pinErr").textContent = "Verificando…";
      const { key, ver } = await derivar(pin, unb64(r.salt), r.iter);
      if (!igual(ver, r.ver)) {
        r.fails = (r.fails || 0) + 1;
        if (r.fails >= 5) r.lockUntil = Date.now() + Math.min(3600, 30 * Math.pow(2, r.fails - 5)) * 1000;
        guardar(K.persona(id), r); return err(`PIN incorrecto${r.fails >= 5 ? ". Bloqueado un momento." : ` (${r.fails}/5)`}`);
      }
      r.fails = 0; r.lockUntil = 0; guardar(K.persona(id), r);
      try { const data = await descifrar(key, r); S.sesion = { id, key, data }; reiniciarBloqueo(); vPersona(); }
      catch (e) { err("No se pudo abrir tu información."); }
    }, `<button class="link" id="olvide">Olvidé mi PIN</button>`);
    setTimeout(() => { const o = $("#olvide"); if (o) o.onclick = () => olvide(id); }, 0);
  }
  function crearPIN(id) {
    const per = PERSONAS[id];
    setTimeout(() => { const r = $("#restaurar"); if (r) r.onclick = () => restaurar(id); }, 0);
    teclado("Crear mi PIN", `Hola, <b>${esc(per.nombre.split(" ")[0])}</b>. Elige un PIN de 4 dígitos que solo tú sepas.<br><small>⚠️ Crea tu perfil solo en <b>tu propio celular</b>. Cada celular guarda sus propios perfiles: si ${esc(per.nombre.split(" ")[0])} ya lo creó en el suyo, aquí aparece vacío y no se puede ver ni cambiar desde aquí.</small>`, (p1) => {
      teclado("Confirmar PIN", "Escríbelo otra vez", async (p2, err) => {
        if (p1 !== p2) { toast("Los PIN no coinciden. Inténtalo de nuevo."); return crearPIN(id); }
        $("#pinErr").textContent = "Guardando…";
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const { key, ver } = await derivar(p1, salt, CONFIG.iter);
        const data = { perfil: {}, historial: [] };
        guardar(K.persona(id), { v: 1, salt: b64(salt), iter: CONFIG.iter, ver, ...(await cifrar(key, data)), fails: 0 });
        try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
        S.sesion = { id, key, data }; reiniciarBloqueo(); toast("PIN creado. Ahora llena tu perfil."); vPerfil();
      });
    }, `<button class="link" id="restaurar">💾 Tengo un respaldo de mi perfil</button>`);
  }
  function olvide(id) {
    const per = PERSONAS[id];
    view(`${topbar("Olvidé mi PIN", "home")}<div class="card warn">
      <h2>⚠️ Se borrará tu perfil en este aparato</h2>
      <p>Por seguridad nadie puede recuperar tu PIN (ni el Dr. Eduardo M.). Si continúas, se <b>borran tu perfil y tu historial de consultas</b> de <b>${esc(per.nombre)}</b> en este aparato y podrás crear un PIN nuevo.</p>
      <p>Esto no se puede deshacer.</p>
      <label class="chk"><input type="checkbox" id="okBorrar"> Entiendo que se pierden mis datos</label>
      <button class="btn danger" id="btnBorrar" disabled>Borrar y crear PIN nuevo</button></div>`, () => {
      bindTop(); $("#okBorrar").onchange = e => $("#btnBorrar").disabled = !e.target.checked;
      $("#btnBorrar").onclick = () => { localStorage.removeItem(K.persona(id)); toast("Perfil borrado."); crearPIN(id); };
    });
  }
  async function guardarSesion() { const r = leer(K.persona(S.sesion.id)); Object.assign(r, await cifrar(S.sesion.key, S.sesion.data)); guardar(K.persona(S.sesion.id), r); }

  // ───────────────────────── Persona ─────────────────────────
  function vPersona() {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    const per = PERSONAS[S.sesion.id], p = S.sesion.data.perfil, comp = perfilCompleto(p);
    view(`${topbar(per.nombre.split(" ")[0], "home")}
      <div class="hello" style="--fc:${per.familia.color}"><span class="av big">${iniciales(per.nombre)}</span><div><h2>Hola, ${esc(per.nombre.split(" ")[0])}</h2><p>${esc(per.familia.nombre)}</p></div></div>
      ${comp ? "" : `<div class="card warn">Primero llena tu perfil para poder hacer consultas.</div>`}
      ${comp && edadDe(p.fechaNac) < 14 ? `<div class="card warn">👶 <b>Menor de 14 años:</b> la app no da recomendaciones ni dosis; cualquier molestia la valora su <b>pediatra</b> o el Dr. Eduardo M.</div>` : ""}
      <details class="card priv"><summary>🔒 <b>Tu privacidad</b></summary><p>Tus consultas, tu perfil y tu historial se guardan <b>solo en este celular</b>, cifrados con tu PIN. El Dr. Eduardo M. <b>no tiene acceso</b> a ellos: solo ve lo que tú decidas mandarle por WhatsApp. Mandarle tu nota es opcional, salvo cuando la app te indique que un médico debe revisarte.</p></details>
      ${seguimientoHTML()}
      ${comp ? alertaPrevHTML(p) : ""}
      ${comp ? precaucionesHTML(p) : ""}
      <div class="grid">
        <button class="tile main" id="tNueva" ${comp ? "" : "disabled"}><span>🩺</span>Nueva consulta</button>
        ${comp && esTx(banderas(p)) ? `<button class="tile main tx" id="tTx"><span>🫘</span>Trasplante: medicamentos e interacciones</button>` : ""}
        <button class="tile" id="tPerfil"><span>📋</span>Mi perfil</button>
        <button class="tile" id="tMeds"><span>💊</span>Mis medicamentos y horarios <small>${medsDet(p).length || ""}</small></button>
        <button class="tile" id="tHist"><span>🗂️</span>Historial <small>${S.sesion.data.historial.length}</small></button>
        <button class="tile" id="tMandar" ${comp ? "" : "disabled"}><span>📤</span>Mandar mi perfil al Dr. Eduardo M.</button>
        <button class="tile" id="tPrev" ${comp ? "" : "disabled"}><span>💉</span>Vacunas y chequeos ${comp && prevDebidos(p) ? `<small class="badge">${prevDebidos(p)} pendientes</small>` : ""}</button>
        <button class="tile" id="tNo"><span>⛔</span>Cuándo NO usar la app</button>
        <button class="tile" id="tResp"><span>💾</span>Respaldo de mi perfil</button>
        <button class="tile" id="tBot"><span>🧰</span>Botiquín familiar</button>
      </div>
      <div class="disclaimer">⚕️ ${CONFIG.aviso}</div>`, () => {
      bindTop();
      $("#tNueva").onclick = nuevaConsulta; $("#tPerfil").onclick = vPerfil; $("#tHist").onclick = vHistorial;
      $("#tMeds").onclick = () => vMisMeds(); const ttx = $("#tTx"); if (ttx) ttx.onclick = vTrasplante;
      $("#tResp").onclick = vRespaldo; $("#tPrev").onclick = vPrevencion; $("#tNo").onclick = vNoUsar; $("#tBot").onclick = vBotiquin; bindSeguimiento();
      const bpa = $("#bPrevAl"); if (bpa) bpa.onclick = vPrevencion;
      $("#tMandar").onclick = () => compartir(pdfPerfil(per, p), archivo("perfil", per), `Dr. Eduardo M., le mando mi perfil de salud (${per.nombre}).`);
    });
  }

  // ───────────────────────── Mis medicamentos y horarios / Trasplante ─────────────────────────
  const TX = window.SEF_TX || null;
  const esTx = b => b.comorb.has("trasplante") || b.comorb.has("inmuno");
  function medsDet(p) { return (p.medsDetalle || []).filter(m => m && m.nombre); }
  function fidDe(m) { const f = TX && TX.detectar(m.nombre); return f ? f.id : null; }
  function medDetTexto(m) { return `${m.nombre}${m.dosis ? " " + m.dosis : ""}${(m.horario || []).length ? " (" + m.horario.join(", ") + (m.hora ? ", " + m.hora : "") + ")" : m.hora ? " (" + m.hora + ")" : ""}${m.notas ? " — " + m.notas : ""}`; }
  function revisionTx(p) {
    const ms = medsDet(p), ids = [], noRec = [];
    ms.forEach(m => { const f = fidDe(m); if (f) ids.push(f); else noRec.push(m.nombre); });
    const tm = norm(p.medsOtros); if (TX && tm) TX.F.forEach(f => { if (!f.cand && f.k.some(k => tm.includes(norm(k)))) ids.push(f.id); });
    const ints = TX ? TX.interacciones(ids).filter(x => x.sev !== "ok") : [];
    return { ids: [...new Set(ids)], noRec, ints };
  }
  function puedoDarle(p, txt) {
    if (!TX) return null; const f = TX.detectar(txt); if (!f) return { f: null };
    const base = revisionTx(p).ids.filter(id => id !== f.id);
    const all = TX.interacciones([f.id, ...base]).filter(x => x.x === f.id || x.y === f.id);
    const b = banderas(p), extra = [];
    if (f.t.includes("aine") && (b.comorb.has("monorreno") || b.comorb.has("erc") || b.comorb.has("trasplante"))) extra.push({ sev: "grave", ef: "AINE con trasplante renal, ERC o un solo riñón: riesgo de lesión renal aguda.", hacer: "No darlo. Paracetamol es la opción.", ref: ["aineTx"], xn: f.n, yn: "su riñón" });
    if (f.t.includes("viva") && esTx(b)) extra.push({ sev: "grave", ef: "Vacuna de virus vivos en persona con trasplante/inmunosupresión.", hacer: "CONTRAINDICADA.", ref: ["vac"], xn: f.n, yn: "inmunosupresión" });
    if (f.t.includes("simpatico") && (b.comorb.has("cardio") || b.comorb.has("hta"))) extra.push({ sev: "moderada", ef: "Descongestionante oral con cardiopatía o presión alta.", hacer: "Evitar; lavado nasal.", ref: ["kdigoBP"], xn: f.n, yn: "corazón/presión" });
    const ord = { grave: 0, moderada: 1, vigilar: 2, ok: 3 };
    return { f, base, res: [...extra, ...all].sort((a, c) => ord[a.sev] - ord[c.sev]) };
  }
  const SEV = { grave: ["⛔", "Grave / evitar"], moderada: ["⚠️", "Precaución"], vigilar: ["👁️", "Vigilar"], ok: ["✅", "Sin interacción conocida"] };
  const refTx = ks => (ks || []).map(k => TX.R[k]).filter(Boolean);
  function intHTML(x) { return `<div class="int ${x.sev}"><b>${SEV[x.sev][0]} ${esc(x.xn)} + ${esc(x.yn)}</b> <span class="tag">${SEV[x.sev][1]}</span><p>${esc(x.ef)}</p>${x.hacer ? `<p><b>Qué hacer:</b> ${esc(x.hacer)}</p>` : ""}<p class="mini2">${refTx(x.ref).map(esc).join(" · ")}</p></div>`; }

  function vMisMeds(editIdx) {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    const p = S.sesion.data.perfil; p.medsDetalle = p.medsDetalle || []; const ms = p.medsDetalle;
    const H = TX ? TX.HORARIOS : ["Al despertar", "Desayuno", "Comida", "Cena", "Al dormir"];
    const ed = editIdx != null ? ms[editIdx] || {} : {};
    const porHora = H.map(h => [h, ms.filter(m => (m.horario || []).includes(h))]).filter(([, l]) => l.length);
    const sinHora = ms.filter(m => !(m.horario || []).length);
    const b = banderas(p);
    view(`${topbar("Mis medicamentos", "persona")}
      <div class="card"><p>Anota <b>cada medicamento que tomas diario</b>, con su dosis y a qué hora. Así el Dr. Eduardo M. ve todo junto${esTx(b) ? " y la app revisa las interacciones con tus inmunosupresores" : ""}. Se guarda cifrado solo en este celular.</p></div>
      ${porHora.length || sinHora.length ? `<div class="card"><h3>🕒 Mi día</h3>${porHora.map(([h, l]) => `<p class="hora"><b>${esc(h)}</b></p><ul>${l.map(m => `<li>${esc(m.nombre)}${m.dosis ? " · " + esc(m.dosis) : ""}${m.hora ? ` <span class="mut">(${esc(m.hora)})</span>` : ""}</li>`).join("")}</ul>`).join("")}${sinHora.length ? `<p class="hora"><b>Sin horario</b></p><ul>${sinHora.map(m => `<li>${esc(m.nombre)}</li>`).join("")}</ul>` : ""}</div>` : ""}
      <div class="card"><h3>💊 Lista (${ms.length})</h3>${ms.length ? ms.map((m, i) => { const f = TX && TX.detectar(m.nombre);
        return `<div class="mrow"><div><b>${esc(m.nombre)}</b>${m.dosis ? ` · ${esc(m.dosis)}` : ""}<br><small class="mut">${esc((m.horario || []).join(", "))}${m.hora ? " · " + esc(m.hora) : ""}${m.notas ? " · " + esc(m.notas) : ""}</small><br><small>${f ? `✓ ${esc(f.n)} <span class="mut">(${esc(f.g)})</span>` : `<span class="mut">No lo reconozco: el Dr. lo revisa a mano</span>`}</small></div><div class="mbtn"><button class="btn ghost sm" data-ed="${i}">Editar</button><button class="btn ghost sm" data-del="${i}">Quitar</button></div></div>`; }).join("") : `<p class="mut">Aún no hay medicamentos.</p>`}</div>
      <form class="card form" id="fMed"><h3>${editIdx != null ? "Editar medicamento" : "Agregar medicamento"}</h3>
        <label>Nombre (como viene en la caja)<input name="nombre" list="dlMeds" required value="${esc(ed.nombre || "")}" placeholder="Ej. tacrolimus, losartán, metformina"></label>
        <datalist id="dlMeds">${TX ? TX.F.filter(f => !f.cand).map(f => `<option value="${esc(f.n)}">`).join("") : ""}</datalist>
        <p class="mini2" id="detM"></p>
        <label>Dosis<input name="dosis" value="${esc(ed.dosis || "")}" placeholder="Ej. 2 mg, 1 tableta de 50 mg, 10 unidades"></label>
        <p><b>¿Cuándo lo tomas?</b></p><div class="chips">${H.map(h => `<label class="chip"><input type="checkbox" name="horario" value="${esc(h)}" ${(ed.horario || []).includes(h) ? "checked" : ""}><span>${esc(h)}</span></label>`).join("")}</div>
        <label>Hora exacta (opcional)<input name="hora" value="${esc(ed.hora || "")}" placeholder="Ej. 8:00 y 20:00"></label>
        <label>Notas<input name="notas" value="${esc(ed.notas || "")}" placeholder="Ej. en ayunas, separado del antiácido, lo indicó su nefrólogo"></label>
        <button class="btn" type="submit">${editIdx != null ? "Guardar cambios" : "Agregar"}</button>${editIdx != null ? `<button class="btn ghost" type="button" id="bCancel">Cancelar</button>` : ""}
      </form>
      ${ms.length ? `<div class="actions"><button class="btn wa" id="bMandarMeds">📤 Mandar mi lista al Dr. Eduardo M.</button></div>` : ""}`, () => {
      bindTop(); const f = $("#fMed");
      const det = () => { const x = TX && TX.detectar(f.nombre.value); $("#detM").textContent = f.nombre.value ? (x ? `Reconocido: ${x.n} (${x.g})` : "No lo reconozco; se guarda igual.") : ""; };
      f.nombre.oninput = det; det();
      f.onsubmit = async e => { e.preventDefault(); const fd = new FormData(f);
        const m = { nombre: fd.get("nombre").trim(), dosis: fd.get("dosis").trim(), horario: fd.getAll("horario"), hora: fd.get("hora").trim(), notas: fd.get("notas").trim() };
        if (!m.nombre) return; if (editIdx != null) ms[editIdx] = m; else ms.push(m);
        p.actualizado = new Date().toISOString(); await guardarSesion(); toast("Guardado ✓"); vMisMeds(); };
      on("[data-ed]", "click", e => vMisMeds(+e.currentTarget.dataset.ed));
      on("[data-del]", "click", async e => { const i = +e.currentTarget.dataset.del; if (!confirm(`¿Quitar ${ms[i].nombre}?`)) return; ms.splice(i, 1); await guardarSesion(); vMisMeds(); });
      const c = $("#bCancel"); if (c) c.onclick = () => vMisMeds();
      const bm = $("#bMandarMeds"); if (bm) bm.onclick = () => { const per = PERSONAS[S.sesion.id]; compartir(pdfMeds(per, p), archivo("medicamentos", per), `Dr. Eduardo M., le mando mi lista de medicamentos (${per.nombre}).`); };
    });
  }

  function vTrasplante() {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    if (!TX) return toast("No se cargó el módulo de trasplante.");
    const per = PERSONAS[S.sesion.id], p = S.sesion.data.perfil, b = banderas(p), tx = p.tx || {};
    const rv = revisionTx(p);
    const aplica = c => c.si === "trasplante" ? esTx(b) : b.comorb.has(c.si);
    const cuid = TX.CUIDADOS.filter(aplica);
    const guia = TX.GUIA.filter(g => g.id !== "pies" || b.comorb.has("pie") || b.comorb.has("dm"));
    const L = (arr, cls) => arr.length ? `<ul class="${cls}">${arr.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : "";
    view(`${topbar("Trasplante y medicamentos", "persona")}
      <div class="card warn">🫘 <b>Perfil de trasplante:</b> ninguna recomendación de aquí sustituye a su nefrólogo de trasplante ni al Dr. Eduardo M. <b>Toda consulta va al Dr.</b> y la <b>fiebre es urgencia</b>. Esta sección es una herramienta de apoyo para el médico, con su referencia.</div>
      <div class="card"><h3>💊 Sus medicamentos (${medsDet(p).length})</h3>
        ${medsDet(p).length ? `<ul>${medsDet(p).map(m => `<li>${esc(medDetTexto(m))}</li>`).join("")}</ul>` : `<p class="mut">Captura cada medicamento con dosis y horario para revisar interacciones.</p>`}
        <button class="btn ghost" id="bMis">✏️ Capturar / editar medicamentos y horarios</button></div>
      <div class="card"><h3>🔎 Interacciones entre sus medicamentos</h3>
        ${rv.ints.length ? rv.ints.map(intHTML).join("") : `<p>No encontré interacciones de la lista entre los medicamentos reconocidos.</p>`}
        ${rv.noRec.length ? `<p class="mini2">⚠️ No reconocidos (revisar a mano): ${esc(rv.noRec.join(", "))}</p>` : ""}
        <p class="mini2">Esta lista no es exhaustiva: cubre las interacciones más relevantes en trasplante. Que no aparezca una interacción <b>no</b> garantiza que no exista; ante duda, ficha técnica o farmacéutico clínico.</p></div>
      <div class="card"><h3>❓ ¿Puedo darle…?</h3><p class="mini2">Escribe un medicamento, alimento o producto y lo reviso contra todo lo que toma.</p>
        <div class="row"><input id="qMed" list="dlCand" placeholder="Ej. ibuprofeno, claritromicina, Paxlovid, toronja"><button class="btn sm" id="bQ">Revisar</button></div>
        <datalist id="dlCand">${TX.F.map(f => `<option value="${esc(f.n)}">`).join("")}</datalist><div id="qRes"></div></div>
      <div class="card"><h3>🧭 Qué sí y qué no, por síntoma</h3>${guia.map(g => `<details class="gtx"><summary><b>${esc(g.t)}</b></summary>
        ${g.si.length ? `<p class="ok">✅ <b>Preferido</b></p>${L(g.si)}` : ""}${g.prec.length ? `<p class="pr">⚠️ <b>Con precaución / si el Dr. lo indica</b></p>${L(g.prec)}` : ""}${g.no.length ? `<p class="no">⛔ <b>Evitar</b></p>${L(g.no)}` : ""}
        <p class="mini2">${refTx(g.ref).map(esc).join(" · ")}</p></details>`).join("")}</div>
      <details class="card"><summary><b>🗂️ Datos del trasplante</b> <small class="mut">(año, creatinina basal, niveles)</small></summary><form class="form" id="fTx">
        <div class="row"><label>Año del trasplante<input name="anio" inputmode="numeric" value="${esc(tx.anio || "")}"></label><label>Órgano<input name="organo" value="${esc(tx.organo || "Riñón")}"></label></div>
        <label>Centro / nefrólogo de trasplante<input name="centro" value="${esc(tx.centro || "")}"></label>
        <div class="row"><label>Creatinina basal (mg/dL)<input name="creat" inputmode="decimal" value="${esc(tx.creat || "")}"></label><label>Último nivel de tacrolimus/ciclosporina<input name="nivel" value="${esc(tx.nivel || "")}" placeholder="ng/mL"></label></div>
        <div class="row"><label>Fecha de esos laboratorios<input type="date" name="fechaLabs" value="${esc(tx.fechaLabs || "")}"></label><label>TFG estimada (mL/min)<input name="tfg" inputmode="numeric" value="${esc(tx.tfg || "")}"></label></div>
        <button class="btn ghost" type="submit">Guardar datos</button></form></details>
      <div class="card"><h3>📋 Cuidados de largo plazo</h3>${cuid.map(c => `<details class="gtx"><summary><b>${esc(c.t)}</b></summary><p>${esc(c.txt)}</p><p class="mini2">${refTx(c.ref).map(esc).join(" · ")}</p></details>`).join("")}</div>
      <div class="actions"><button class="btn wa" id="bPdfTx">📤 Mandar medicamentos e interacciones al Dr. Eduardo M.</button></div>
      <details class="card"><summary>Referencias</summary><ul class="refs">${Object.values(TX.R).map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>
      <div class="disclaimer">⚕️ Pendiente de revisión del Dr. Eduardo M. ${CONFIG.aviso}</div>`, () => {
      bindTop();
      $("#bMis").onclick = () => vMisMeds();
      $("#fTx").onsubmit = async e => { e.preventDefault(); const fd = new FormData(e.target); p.tx = Object.fromEntries(["anio", "organo", "centro", "creat", "nivel", "fechaLabs", "tfg"].map(k => [k, String(fd.get(k) || "").trim()])); await guardarSesion(); toast("Guardado ✓"); };
      const q = () => { const v = $("#qMed").value.trim(); if (!v) return; const r = puedoDarle(p, v);
        $("#qRes").innerHTML = !r.f ? `<p class="mut">No lo reconozco en la lista. No significa que sea seguro: pregúntale al Dr. Eduardo M.</p>`
          : `<p><b>${esc(r.f.n)}</b> <span class="mut">(${esc(r.f.g)})</span> revisado contra ${r.base.length} medicamento(s) reconocido(s):</p>${r.res.length ? r.res.map(intHTML).join("") : `<p>No encontré interacción en esta lista. Eso <b>no</b> garantiza que sea seguro: confírmalo con el Dr. Eduardo M.</p>`}`; };
      $("#bQ").onclick = q; $("#qMed").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); q(); } };
      $("#bPdfTx").onclick = () => compartir(pdfMeds(per, p), archivo("medicamentos", per), `Dr. Eduardo M., le mando mi lista de medicamentos con la revisión de interacciones (${per.nombre}).`);
    });
  }
  function pdfMedsSeccion(P, p) {
    const ms = medsDet(p); if (!ms.length && !p.medsOtros) return;
    P.h("Medicamentos con dosis y horario"); ms.forEach(m => P.li(medDetTexto(m)));
    if (p.medsOtros && !ms.length) P.li(p.medsOtros);
    const b = banderas(p); if (!esTx(b) || !TX) return;
    const tx = p.tx || {};
    if (Object.values(tx).some(Boolean)) P.kv("Trasplante", [tx.organo, tx.anio && "año " + tx.anio, tx.centro, tx.creat && "creatinina basal " + tx.creat, tx.tfg && "TFG " + tx.tfg, tx.nivel && "nivel " + tx.nivel, tx.fechaLabs && "(" + tx.fechaLabs + ")"].filter(Boolean).join(" · "));
    const rv = revisionTx(p);
    P.h("Interacciones detectadas (apoyo, no exhaustivo)");
    if (!rv.ints.length) P.p("Sin interacciones de la lista entre los medicamentos reconocidos.");
    rv.ints.forEach(x => { P.p(`${SEV[x.sev][1].toUpperCase()}: ${x.xn} + ${x.yn}`, { b: true, after: 0.3 }); P.p(x.ef, { ind: 4, after: 0.3 }); if (x.hacer) P.p("Qué hacer: " + x.hacer, { ind: 4, after: 0.3 }); P.p(refTx(x.ref).join(" · "), { ind: 4, s: 7.5, c: [110, 110, 110] }); });
    if (rv.noRec.length) P.p("No reconocidos (revisar a mano): " + rv.noRec.join(", "), { i: true });
  }
  function pdfMeds(persona, perfil) {
    const P = nuevoPDF("Medicamentos e interacciones", `${persona.nombre} · ${new Date().toLocaleDateString("es-MX")}`);
    P.h("Datos"); datosPersona(P, persona, perfil); P.h("Antecedentes"); antecedentes(P, perfil);
    pdfMedsSeccion(P, perfil);
    if (!medsDet(perfil).length) P.p("Sin medicamentos capturados.");
    P.pie(); return P.doc;
  }
  function guiaTxPDF(P, c) {
    if (!TX) return; const g = TX.GUIA.filter(x => x.proto.some(id => c.sintomas.includes(id))); if (!g.length) return;
    P.h("Guía de apoyo para el Dr. (paciente trasplantado)");
    g.forEach(x => { P.p(x.t, { b: true, after: 0.5 }); x.si.forEach(t => P.li("Preferido: " + t)); x.prec.forEach(t => P.li("Precaución: " + t)); x.no.forEach(t => P.li("Evitar: " + t)); P.p(refTx(x.ref).join(" · "), { s: 7.5, c: [110, 110, 110] }); });
  }
  function txNoHTML(perfil, c) {
    if (!TX || !esTx(banderas(perfil))) return "";
    const g = TX.GUIA.filter(x => x.proto.some(id => c.sintomas.includes(id))); if (!g.length) return "";
    return `<div class="card warn"><h3>⛔ Mientras te contesta el Dr.: evita esto</h3><ul>${[...new Set(g.flatMap(x => x.no))].map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  }

  // ───────────────────────── Perfil ─────────────────────────
  function vPerfil() {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    const p = S.sesion.data.perfil, per = PERSONAS[S.sesion.id];
    const chk = (name, list, sel) => list.map(x => `<label class="chip"><input type="checkbox" name="${name}" value="${x.id}" ${(sel || []).includes(x.id) ? "checked" : ""}><span>${esc(x.t)}</span></label>`).join("");
    const FR = ["¿Te sientes cansado(a) casi todo el tiempo?", "¿Te cuesta subir 10 escalones sin descansar?", "¿Te cuesta caminar una cuadra?", "¿Tienes 5 o más enfermedades diagnosticadas?", "¿Bajaste más de 5% de tu peso en el último año sin querer?"];
    view(`${topbar("Mi perfil", "persona")}
      <form id="fPerfil" class="form">
        <div class="card"><h3>Datos básicos</h3>
          <div class="row"><label>Fecha de nacimiento<input type="date" name="fechaNac" value="${esc(p.fechaNac || "")}" required></label>
          <label>Sexo<select name="sexo" required><option value="">—</option><option value="F" ${p.sexo === "F" ? "selected" : ""}>Femenino</option><option value="M" ${p.sexo === "M" ? "selected" : ""}>Masculino</option></select></label></div>
          <div id="avEdad"></div>
          <div class="row"><label>Peso (kg)<input type="number" name="peso" step="0.1" min="2" max="300" value="${esc(p.peso || "")}" required></label>
          <label>Talla (cm)<input type="number" name="talla" step="1" min="40" max="230" value="${esc(p.talla || "")}" required></label></div>
          <p class="imc" id="imc"></p>
        </div>
        <div class="card" id="cMujer"><h3>Embarazo y lactancia</h3>
          <div class="row"><label>¿Embarazo?<select name="embarazo"><option value="no">No</option><option value="si" ${p.embarazo === "si" ? "selected" : ""}>Sí</option><option value="posible" ${p.embarazo === "posible" ? "selected" : ""}>Posible / no sé</option></select></label>
          <label>¿Lactancia?<select name="lactancia"><option value="no">No</option><option value="si" ${p.lactancia === "si" ? "selected" : ""}>Sí</option></select></label></div>
        </div>
        <div class="card"><h3>Enfermedades (comorbilidades)</h3><div class="chips">${chk("comorb", D.COMORBILIDADES, p.comorb)}</div>
          <label>Otras<input name="comorbOtras" value="${esc(p.comorbOtras || "")}" placeholder="Escribe otras enfermedades"></label></div>
        <div class="card"><h3>Alergias a medicamentos</h3><div class="chips">${chk("alergias", D.ALERGIAS, p.alergias)}</div>
          <label>Otras<input name="alergiasOtras" value="${esc(p.alergiasOtras || "")}" placeholder="Ej. ketorolaco, ciprofloxacino"></label></div>
        <div class="card"><h3>Medicamentos que tomas</h3><div class="chips">${chk("meds", D.MEDS_ACTUALES, p.meds)}</div>
          <p class="mini2">💡 Para anotar cada medicamento con su dosis y horario usa <b>Mis medicamentos y horarios</b> en tu inicio.</p>
          <label>Nombres y dosis<textarea name="medsOtros" rows="2" placeholder="Ej. losartán 50 mg cada 12 h, metformina 850 mg">${esc(p.medsOtros || "")}</textarea></label></div>
        <div class="card"><h3>Otros</h3>
          <label>Cirugías previas<input name="cirugias" value="${esc(p.cirugias || "")}" placeholder="Ej. apendicectomía 2015"></label>
          <label>Mi hospital o clínica de urgencias<input name="cl_nombre" value="${esc((p.clinica || {}).nombre || "")}" placeholder="Ej. IMSS HGZ, Cruz Roja, hospital privado"></label>
          <div class="row"><label>Teléfono<input name="cl_tel" inputmode="tel" value="${esc((p.clinica || {}).tel || "")}"></label>
          <label>Dirección<input name="cl_dir" value="${esc((p.clinica || {}).dir || "")}"></label></div>
          <label class="chk"><input type="checkbox" name="alcohol" ${p.alcohol ? "checked" : ""}> Tomo 3 o más bebidas alcohólicas al día con frecuencia</label>
          <label>Tabaco<select name="tabaco"><option value="no">Nunca he fumado</option><option value="fumador" ${p.tabaco === "fumador" ? "selected" : ""}>Fumo actualmente</option><option value="ex" ${p.tabaco === "ex" ? "selected" : ""}>Fumé antes</option></select></label>
          <label class="chk"><input type="checkbox" name="paq20" ${p.paq20 ? "checked" : ""}> He fumado mucho: 1 cajetilla al día por 20 años o más (o equivalente)</label></div>
        <div class="card" id="cFrail"><h3>Solo si tienes 65 años o más</h3>${FR.map((q, i) => `<label class="chk"><input type="checkbox" name="frail${i}" ${(p.frail || [])[i] ? "checked" : ""}> ${q}</label>`).join("")}</div>
        <button class="btn" type="submit">Guardar mi perfil</button>
      </form>`, () => {
      bindTop(); const f = $("#fPerfil");
      const upd = () => { const t = +f.talla.value / 100, w = +f.peso.value; const i = t && w ? w / (t * t) : 0;
        $("#imc").textContent = i ? `IMC: ${i.toFixed(1)} — ${i < 18.5 ? "bajo peso" : i < 25 ? "normal" : i < 30 ? "sobrepeso" : "obesidad"}` : "";
        $("#cMujer").style.display = f.sexo.value === "F" ? "" : "none";
        const e = edadDe(f.fechaNac.value); $("#cFrail").style.display = e >= 65 ? "" : "none";
        $("#avEdad").innerHTML = e == null || isNaN(e) ? "" : e < 14 ? `<div class="card warn">👶 <b>Menor de 14 años:</b> esta app no puede darle recomendaciones ni dosis. Cualquier molestia la debe valorar su <b>pediatra</b> (o el Dr. Eduardo M.). Sí puede guardar su perfil para tenerlo a la mano.</div>` : e < 16 ? `<div class="card alert">Menor de 16 años: la app orienta, pero no da dosis.</div>` : ""; };
      f.oninput = upd; upd();
      f.onsubmit = async ev => { ev.preventDefault();
        const fd = new FormData(f), g = n => fd.getAll(n);
        const np = { fechaNac: fd.get("fechaNac"), sexo: fd.get("sexo"), peso: fd.get("peso"), talla: fd.get("talla"), embarazo: fd.get("embarazo"), lactancia: fd.get("lactancia"),
          comorb: g("comorb"), comorbOtras: fd.get("comorbOtras").trim(), alergias: g("alergias"), alergiasOtras: fd.get("alergiasOtras").trim(), meds: g("meds"), medsOtros: fd.get("medsOtros").trim(),
          cirugias: fd.get("cirugias").trim(), clinica: { nombre: fd.get("cl_nombre").trim(), tel: fd.get("cl_tel").trim(), dir: fd.get("cl_dir").trim() }, alcohol: !!fd.get("alcohol"), tabaco: fd.get("tabaco"), paq20: !!fd.get("paq20"), prev: p.prev || {}, medsDetalle: p.medsDetalle || [], tx: p.tx, frail: [0, 1, 2, 3, 4].map(i => !!fd.get("frail" + i)), actualizado: new Date().toISOString() };
        const e = edadDe(np.fechaNac); if (e == null || e < 0 || e > 120) return toast("Revisa la fecha de nacimiento.");
        S.sesion.data.perfil = np; await guardarSesion(); toast("Perfil guardado ✓"); vPersona(); };
    });
  }

  // ───────────────────────── Consulta ─────────────────────────
  const CLAVES = {
    garganta: /garganta|tragar|anginas|amigdal/, resfriado: /moco|congest|nariz tapada|gripa|gripe|estornud|resfri|escurre|escurrimiento|rinitis/, tos: /\btos\b|tosiendo|toso|flema/,
    fiebre: /fiebre|calentura|temperatura/, cefalea: /cabeza|jaqueca|migran/, cuerpo: /cuerpo|muscul|mialg|adolorid|malestar general|cortad[oa]/,
    lumbalgia: /espalda|lumb|cintura|cadera/, diarrea: /diarrea|suelto|chorro|evacu/, nausea: /nausea|vomit|asco|devolv|guacar/,
    agruras: /agrura|acidez|indigest|reflujo|ardor (en|de)l? (estomago|pecho)|boca del estomago/, estrenimiento: /estren|no (puedo )?(ir al bano|evacuo|hago del)/,
    colico: /colico|retortij|panza|barriga|abdom|estomago/, alergia: /alergi|comezon (de|en) (la )?nariz|ojos? (rojos|llorosos)/, ronchas: /roncha|urticaria|comezon (en|de) (la )?piel/,
    dismenorrea: /menstru|regla|periodo/, oido: /oido|oreja/, orina: /orin|pipi|mear/, ojo: /\bojos?\b/, mareo: /\bmareo\b(?! en (el |la )?(carro|coche|avion|barco|camion))|vertigo|da vueltas/,
    herida: /herida|cortada|quemad|golpe|caida|esguince|me cai/, pecho: /dolor (en el|de) pecho|opresion|me aprieta el pecho/, disnea: /falta de aire|no puedo respirar|ahog|me cuesta respirar/,
    cruda: /cruda|resaca|crudo|tome mucho|alcohol|borrach|peda|chupe/,
    sinusitis: /sinusit|senos paranas|presion en la cara|dolor (en la|de) cara|mejillas/, ronquera: /ronc(a|o)|ronquera|afon|disfon|sin voz|perdi la voz/,
    cerumen: /cerumen|cera|oido tapado|tapado el oido|no oigo/, nariz: /sangr\w* (de|por) la nariz|epistax|me sale sangre de la nariz/,
    aftas: /afta|llaga|ulcera en la boca|fuegos? en la boca/, herpes: /herpes(?! ?zos)|fuego en el labio|ampolla\w* en (el )?labio|calentura en el labio/,
    hemorroides: /hemorr?oid|almorrana|sangr\w* al (evacuar|ir al bano)|bolita en el ano|comezon en el ano/, gases: /gases|inflamad|distension|flatul|eructo|panza hinchada/,
    cuello: /cuello|torticol|nuca/, tobillo: /tobillo|torci|doble el pie|esguince/, orzuelo: /orzuelo|perrilla|parpado/,
    picadura: /picad|pico (un|una)|mosquit|abeja|avispa|hormiga|alacran|arana|chinche|pulga/, quemadura: /quemadura|quemad|me queme|insolac|sol\b/,
    dermatitis: /dermatitis|irritacion|me salio algo en la piel|rozadura|alergia en la piel|sarpullido/, hongos: /hongo|pie de atleta|tina|comezon entre los dedos|ingle/,
    acne: /acne|barro|espinilla|granos? en la cara/, insomnio: /insomn|no puedo dormir|no duermo|desvel/, cinetosis: /mareo en (el )?(carro|coche|avion|barco|camion)|me mareo en|cinetosis|viaje/,
    flujo: /flujo|comezon vaginal|vagina|candid/, zoster: /zoster|zozter|culebrilla|ampollas? en (una )?franja|ampollitas? (en|de) un (solo )?lado/,
    neuro: /no puedo hablar|cara chueca|no puedo mover|se me durmio (el|la) (brazo|pierna|cara)/, desmayo: /desmay|perdi el conocimiento/
  };
  function nuevaConsulta() { S.consulta = { sintomas: [], gen: {}, esp: {}, caract: {}, intensidad: 3, evolU: "días", inicio: "gradual" }; paso1(); }
  function paso1() {
    reiniciarBloqueo(); const c = S.consulta, sexo = S.sesion.data.perfil.sexo;
    const grupo = (t, tipos) => `<h3 class="gt">${t}</h3><div class="sgrid">${D.PROTOCOLOS.filter(p => tipos.includes(p.tipo) && (!p.soloSexo || p.soloSexo === sexo)).map(p => `<button type="button" class="sym ${c.sintomas.includes(p.id) ? "on" : ""} ${p.tipo === "urgencias" ? "urg" : ""}" data-s="${p.id}"><span>${p.icono}</span>${esc(p.nombre)}</button>`).join("")}</div>`;
    view(`${topbar("Nueva consulta · 1/3", "persona")}
      <div class="steps"><i class="on"></i><i></i><i></i></div>
      <h2 class="q">¿Qué sientes?</h2>
      <button type="button" class="nousar" id="lnkNo">⛔ Si tienes dolor de pecho, falta de aire, sangrado o debilidad de un lado, NO uses la app: llama al 911</button>
      <div class="card"><label class="lbl" for="texto">Escríbelo con tus palabras</label>
        <textarea id="texto" rows="3" placeholder="Ej. desde ayer me arde la garganta y me duele la cabeza">${esc(c.texto || "")}</textarea>
        <div class="sugs" id="sugs"></div></div>
      <p class="hint">Y marca tus síntomas (puedes elegir varios):</p>
      ${grupo("Síntomas comunes", ["otc", "medidas"])}${grupo("Necesitan valoración", ["consulta"])}${grupo("Urgentes", ["urgencias"])}
      <div id="menst"></div>
      <div class="foot"><button class="btn" id="sig">Siguiente</button></div>`, () => {
      bindTop();
      const menst = () => { const m = $("#menst"); if (!m) return;
        m.innerHTML = sexo === "F" && c.sintomas.includes("colico") && !c.sintomas.includes("dismenorrea") ? `<div class="card alert">🌸 <b>¿El cólico es por tu regla?</b> Si sí, cámbialo a <b>Cólico menstrual</b>: ahí sí hay opciones de antiinflamatorio. <button type="button" class="btn ghost sm" id="aMenst">Cambiar a cólico menstrual</button></div>` : "";
        const b = $("#aMenst"); if (b) b.onclick = () => { c.sintomas = c.sintomas.filter(x => x !== "colico"); c.sintomas.push("dismenorrea");
          document.querySelectorAll("[data-s]").forEach(el => el.classList.toggle("on", c.sintomas.includes(el.dataset.s))); menst(); listo(); }; };
      const listo = () => { menst(); $("#sig").disabled = !c.sintomas.length && !(c.texto || "").trim(); };
      const sugerir = () => {
        const t = norm(c.texto), hits = Object.entries(CLAVES).filter(([id, re]) => re.test(t) && !c.sintomas.includes(id) && PROTO[id] && (!PROTO[id].soloSexo || PROTO[id].soloSexo === sexo));
        $("#sugs").innerHTML = hits.length ? `<span class="mini2">¿Lo agrego?</span> ${hits.map(([id]) => `<button type="button" class="sug" data-add="${id}">+ ${PROTO[id].icono} ${esc(PROTO[id].nombre)}</button>`).join("")}` : "";
        on("[data-add]", "click", e => { const id = e.currentTarget.dataset.add; c.sintomas.push(id); const b = document.querySelector(`[data-s="${id}"]`); if (b) b.classList.add("on"); sugerir(); listo(); });
      };
      $("#lnkNo").onclick = vNoUsar;
      $("#texto").oninput = e => { c.texto = e.target.value; sugerir(); listo(); };
      sugerir(); listo();
      on("[data-s]", "click", e => { const id = e.currentTarget.dataset.s; const i = c.sintomas.indexOf(id); i >= 0 ? c.sintomas.splice(i, 1) : c.sintomas.push(id);
        e.currentTarget.classList.toggle("on"); sugerir(); listo(); });
      $("#sig").onclick = () => {
        c.texto = (c.texto || "").trim();
        const hits = c.texto ? Object.entries(CLAVES).filter(([id, re]) => re.test(norm(c.texto)) && PROTO[id] && (!PROTO[id].soloSexo || PROTO[id].soloSexo === sexo)).map(([id]) => id) : [];
        if (hits.length && (!c.sintomas.length || (c.sintomas.length === 1 && c.sintomas[0] === "otro"))) { c.sintomas = hits; toast("Por lo que escribiste: " + hits.map(id => PROTO[id].nombre).join(", ")); }
        if (!c.sintomas.length && c.texto) c.sintomas.push("otro"); if (c.sintomas.some(id => PROTO[id].tipo === "urgencias")) return resultado(); paso2(); };
    });
  }
  function sn(name, val) { return `<div class="sn" data-n="${name}">${[["si", "Sí"], ["no", "No"], ["nose", "No sé"]].map(([v, t]) => `<button type="button" data-v="${v}" class="${val === v ? "on" : ""}">${t}</button>`).join("")}</div>`; }
  function paso2() {
    reiniciarBloqueo(); const c = S.consulta;
    const esp = c.sintomas.map(id => PROTO[id]).filter(p => (p.alarmas || []).length || p.centor).map(p => `
      <div class="card"><h3>${p.icono} ${esc(p.nombre)}</h3>
      ${(p.alarmas || []).map((a, i) => `<div class="qrow"><p>${esc(a.t)}</p>${sn(`esp|${p.id}|${i}`, (c.esp[p.id] || {})[i])}</div>`).join("")}
      ${p.centor ? `<div class="qrow"><p>¿Placas blancas o pus en las anginas? (mírate con una lámpara)</p>${sn("exudado", c.exudado)}</div><div class="qrow"><p>¿Bolitas (ganglios) inflamadas y dolorosas en el cuello?</p>${sn("ganglios", c.ganglios)}</div>` : ""}</div>`).join("");
    view(`${topbar("Nueva consulta · 2/3", "persona")}
      <div class="steps"><i class="on"></i><i class="on"></i><i></i></div>
      <h2 class="q">Primero, signos de alarma <small>Contesta todas</small></h2>
      <div class="card alarm"><h3>🚨 En este momento, ¿tienes…?</h3>${D.ALARMAS_GENERALES.map(a => `<div class="qrow"><p>${esc(a.t)}</p>${sn("gen|" + a.id, c.gen[a.id])}</div>`).join("")}</div>
      ${esp}
      <div class="foot"><button class="btn ghost" id="ant">Atrás</button><button class="btn" id="sig">Siguiente</button></div>`, () => {
      bindTop();
      on(".sn button", "click", e => { const b = e.currentTarget, box = b.parentElement, n = box.dataset.n, v = b.dataset.v;
        box.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
        const parts = n.split("|");
        if (parts[0] === "gen") c.gen[parts[1]] = v; else if (parts[0] === "esp") { (c.esp[parts[1]] = c.esp[parts[1]] || {})[parts[2]] = v; } else c[n] = v; });
      $("#ant").onclick = paso1;
      $("#sig").onclick = () => {
        const faltan = [...document.querySelectorAll(".sn")].filter(x => !x.querySelector(".on"));
        if (faltan.length) { faltan[0].scrollIntoView({ behavior: "smooth", block: "center" }); faltan.forEach(x => x.classList.add("miss")); return toast("Contesta todas las preguntas (puedes elegir \"No sé\")."); }
        const urg = D.ALARMAS_GENERALES.some(a => a.n === "urgencias" && c.gen[a.id] === "si") || c.sintomas.some(id => (PROTO[id].alarmas || []).some((a, i) => a.n === "urgencias" && (c.esp[id] || {})[i] === "si"));
        if (urg) return resultado();
        paso3();
      };
    });
  }
  function paso3() {
    reiniciarBloqueo(); const c = S.consulta;
    const carac = c.sintomas.map(id => PROTO[id]).filter(p => (p.caracteristicas || []).length).map(p => `<p class="lbl">${p.icono} ${esc(p.nombre)}</p><div class="chips">${p.caracteristicas.filter(x => x !== "Coincide con mi regla" || S.sesion.data.perfil.sexo === "F").map(x => `<label class="chip"><input type="checkbox" data-c="${p.id}" value="${esc(x)}" ${(c.caract[p.id] || []).includes(x) ? "checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>`).join("");
    view(`${topbar("Nueva consulta · 3/3", "persona")}
      <div class="steps"><i class="on"></i><i class="on"></i><i class="on"></i></div>
      <h2 class="q">Cuéntame más</h2>
      <form id="f3" class="form">
        <div class="card">
          ${c.sintomas.length > 1 ? `<label>¿Cuál empezó primero?<select name="primero">${c.sintomas.map(id => `<option value="${id}" ${c.primero === id ? "selected" : ""}>${esc(PROTO[id].nombre)}</option>`).join("")}</select></label>` : ""}
          <div class="row keep"><label>¿Hace cuánto empezó?<input type="number" name="evolN" min="0" step="1" value="${esc(c.evolN || "")}" required></label>
          <label>&nbsp;<select name="evolU">${["horas", "días", "semanas"].map(u => `<option ${c.evolU === u ? "selected" : ""}>${u}</option>`).join("")}</select></label></div>
          <label>¿Cómo empezó?<select name="inicio"><option value="gradual" ${c.inicio === "gradual" ? "selected" : ""}>Poco a poco (gradual)</option><option value="súbito" ${c.inicio === "súbito" ? "selected" : ""}>De repente (súbito)</option></select></label>
          <label>¿Qué tan fuerte es? <b id="intV">${c.intensidad}</b>/10<input type="range" name="intensidad" min="1" max="10" value="${c.intensidad}"></label>
          <div class="scale"><span>1 leve</span><span>5 moderado</span><span>10 el peor</span></div>
        </div>
        ${carac ? `<div class="card"><h3>¿Cómo es?</h3>${carac}<label>Otras características<input name="caractTexto" value="${esc(c.caractTexto || "")}"></label></div>` : ""}
        <div class="card">
          <label>¿Qué lo empeora?<input name="agrava" value="${esc(c.agrava || "")}" placeholder="Ej. al tragar, al moverme"></label>
          <label>¿Qué lo mejora?<input name="alivia" value="${esc(c.alivia || "")}" placeholder="Ej. al descansar"></label>
          <label>¿Otros síntomas acompañantes?<input name="acompanantes" value="${esc(c.acompanantes || "")}" placeholder="Ej. cansancio, poco apetito"></label>
        </div>
        <div class="card">
          <label class="chk"><input type="checkbox" name="fiebreMedida" ${c.fiebreMedida ? "checked" : ""}> Me medí la temperatura con termómetro</label>
          <label id="lTemp">Temperatura más alta (°C)<input type="number" name="temp" step="0.1" min="34" max="43" value="${esc(c.temp || "")}"></label>
        </div>
        <div class="card"><h3>💊 ¿Qué medicamentos has tomado HOY?</h3><p class="mini2">Para no pasarte de la dosis máxima del día.</p>
          <div id="tomas"></div><button type="button" class="btn ghost sm" id="addToma">+ Agregar medicamento</button>
          <label>Otros remedios (tés, pomadas, etc.)<input name="tomado" value="${esc(c.tomado || "")}" placeholder="Ej. té de manzanilla"></label></div>
        <details class="card" ${c.vit && Object.values(c.vit).some(Boolean) ? "open" : ""}><summary><b>🩺 Signos vitales</b> <small>(si tienes baumanómetro, oxímetro o glucómetro)</small></summary>
          <div class="row"><label>Presión alta (sistólica)<input type="number" name="v_sis" min="50" max="260" value="${esc((c.vit || {}).sis || "")}" placeholder="120"></label>
          <label>Presión baja (diastólica)<input type="number" name="v_dia" min="30" max="160" value="${esc((c.vit || {}).dia || "")}" placeholder="80"></label></div>
          <div class="row"><label>Pulso (latidos/min)<input type="number" name="v_fc" min="20" max="250" value="${esc((c.vit || {}).fc || "")}"></label>
          <label>Oxigenación (%)<input type="number" name="v_spo2" min="50" max="100" value="${esc((c.vit || {}).spo2 || "")}"></label></div>
          <div class="row"><label>Glucosa (mg/dL)<input type="number" name="v_glu" min="20" max="700" value="${esc((c.vit || {}).glu || "")}"></label>
          <label class="chk" style="align-self:end"><input type="checkbox" name="v_ayuno" ${(c.vit || {}).ayuno ? "checked" : ""}> En ayunas</label></div></details>
        <div class="foot"><button class="btn ghost" type="button" id="ant">Atrás</button><button class="btn" type="submit">Ver resultado</button></div>
      </form>`, () => {
      bindTop(); const f = $("#f3");
      const upd = () => { $("#intV").textContent = f.intensidad.value; $("#lTemp").style.display = f.fiebreMedida.checked ? "" : "none"; };
      f.oninput = upd; upd();
      c.tomas = c.tomas || [];
      const OPC = [...Object.keys(D.MEDS).filter(m => D.MEDS[m].maxMgDia).map(m => [m, D.MEDS[m].nombre.split(" (")[0]]), ["antigripal", "Antigripal o compuesto con paracetamol"], ["otro", "Otro"]];
      const pintaTomas = () => { $("#tomas").innerHTML = c.tomas.map((t, i) => `<div class="toma" data-i="${i}">
          <select data-f="med"><option value="">Medicamento…</option>${OPC.map(([v, l]) => `<option value="${v}" ${t.med === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
          <div class="row3"><label>mg por toma<input type="number" data-f="mg" min="0" value="${esc(t.mg || "")}"></label><label>Veces hoy<input type="number" data-f="n" min="1" value="${esc(t.n || "")}"></label><label>Última<input type="time" data-f="hora" value="${esc(t.hora || "")}"></label></div>
          <button type="button" class="x" data-del="${i}" aria-label="Quitar">✕</button></div>`).join("");
        document.querySelectorAll(".toma [data-f]").forEach(el => el.oninput = el.onchange = () => { c.tomas[+el.closest(".toma").dataset.i][el.dataset.f] = el.value; });
        on("[data-del]", "click", e => { c.tomas.splice(+e.currentTarget.dataset.del, 1); pintaTomas(); }); };
      $("#addToma").onclick = () => { c.tomas.push({ med: "", mg: "", n: "1", hora: "" }); pintaTomas(); };
      pintaTomas();
      const leerF = () => { const fd = new FormData(f);
        c.vit = { sis: fd.get("v_sis"), dia: fd.get("v_dia"), fc: fd.get("v_fc"), spo2: fd.get("v_spo2"), glu: fd.get("v_glu"), ayuno: !!fd.get("v_ayuno") };
        c.tomas = c.tomas.filter(t => t.med);
        ["primero", "evolN", "evolU", "inicio", "intensidad", "caractTexto", "agrava", "alivia", "acompanantes", "temp", "tomado"].forEach(k => { if (fd.has(k)) c[k] = String(fd.get(k)).trim(); });
        if (!c.primero) c.primero = c.sintomas[0]; c.fiebreMedida = f.fiebreMedida.checked; if (!c.fiebreMedida) c.temp = "";
        c.caract = {}; document.querySelectorAll("[data-c]:checked").forEach(x => (c.caract[x.dataset.c] = c.caract[x.dataset.c] || []).push(x.value)); };
      $("#ant").onclick = () => { leerF(); paso2(); };
      f.onsubmit = e => { e.preventDefault(); leerF();
        if (c.fiebreMedida && !(parseFloat(c.temp) > 30)) return toast("Escribe la temperatura que mediste.");
        resultado(); };
    });
  }
  function conflicto(a, b) {
    if (a === b) return false; const ga = D.MEDS[a].grupo, gb = D.MEDS[b].grupo;
    return ga === gb || (ga === "aine" && gb === "salicilato") || (ga === "salicilato" && gb === "aine");
  }
  const NIV = { natural: "🌿 Conservador (sin medicamentos)", medio: "💊 Intermedio", intenso: "💪 Más intenso" };
  const nivNombre = (x, id) => NIV[id] + (x.rec === id ? " ⭐ Recomendado" : "");
  // Resuelve qué medicamento queda en cada nivel elegido, evitando excluidos y duplicados entre padecimientos
  function resolver(r, sel) {
    const okM = id => { const m = r.meds.find(z => z.id === id); return m && !m.excl.length; };
    const lista = [], por = {};
    (r.recs || []).forEach(x => {
      const nv = (x.niveles || []).find(n => n.id === sel[x.id]); por[x.id] = [];
      if (!nv) return;
      nv.grupos.forEach((alts, gi) => {
        const ok = alts.filter(okM); if (!ok.length) return;
        const libre = ok.filter(m => !lista.some(o => conflicto(m, o)));
        const want = sel[`${x.id}|${nv.id}|${gi}`];
        const pick = libre.includes(want) ? want : libre[0];
        if (!pick) { por[x.id].push({ gi, m: null, choque: lista.find(o => conflicto(ok[0], o)), ok }); return; }
        por[x.id].push({ gi, m: pick, ok: libre }); if (!lista.includes(pick)) lista.push(pick);
      });
    });
    return { lista, por };
  }
  function elegidos(r, sel) { return resolver(r, sel).lista; }
  function dxHTML(r) {
    if (r.dx && r.dx.length) return `<div class="card"><h3>Diagnósticos probables</h3><p class="mini2">Orientativos: el diagnóstico lo confirma el médico.</p>${r.dx.map(d => `<div class="dx"><span class="tag ${d.nivel === "Más probable" ? "ok" : "pend"}">${esc(d.nivel)}</span> <b>${esc(d.n)}</b>${d.por.length ? `<small>Por: ${esc(d.por.join(", "))}</small>` : ""}</div>`).join("")}
      ${r.diferenciales.length ? `<p class="mini2"><b>Otros a considerar:</b> ${esc(r.diferenciales.slice(0, 6).join(", "))}</p>` : ""}</div>`;
    return `<div class="card"><h3>Impresión orientativa</h3><ul>${r.impresion.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
  }
  async function resultado(guardado) {
    reiniciarBloqueo();
    const per = PERSONAS[S.sesion.id], perfil = guardado ? guardado.perfil : S.sesion.data.perfil;
    const c = guardado ? guardado.c : S.consulta;
    const r = guardado ? guardado.r : evaluar(perfil, c);
    let item = guardado;
    if (!guardado && c._histId) S.sesion.data.historial = S.sesion.data.historial.filter(h => h.id !== c._histId);
    if (!guardado) { item = { id: Date.now(), c: JSON.parse(JSON.stringify(c)), r, perfil: JSON.parse(JSON.stringify(perfil)), sel: {} }; S.sesion.data.historial.unshift(item); S.sesion.data.historial = S.sesion.data.historial.slice(0, 100); await guardarSesion(); }
    const sel = item.sel = item.sel || {};
    if (!guardado) c._histId = item.id;
    const volver = guardado ? "" : `<button class="btn ghost" id="bVolver">‹ Regresar y corregir mis respuestas</button>`;
    const urg = r.nivel === "urgencias", cons = r.nivel === "consulta";
    let body = "";
    if (urg || cons) {
      body = `<div class="res ${urg ? "urg" : "cons"}"><div class="big">${urg ? "🚑" : "👨‍⚕️"}</div><h2>${urg ? "Ve a urgencias" : "Consulta con el Dr. Eduardo M."}</h2>
        <p>${urg ? "Lo que describes puede ser grave. Acude ahora a urgencias o llama al 911. No esperes respuesta por WhatsApp." : "Tu caso necesita que un médico lo revise antes de tomar cualquier medicamento. Mándale tu nota al Dr. Eduardo M. o llévala a tu consulta."}</p></div>
        <div class="card"><h3>¿Por qué?</h3><ul>${r.motivos.map(m => `<li>${esc(m)}</li>`).join("")}</ul></div>
        ${dxHTML(r)}
        ${(r.explicaciones || []).map(e => `<div class="card expl"><h3>🩺 ${esc(e.nombre)}</h3><p><b>¿Qué puede ser?</b> ${esc(e.explica.que)}</p><p><b>¿Cuánto dura?</b> ${esc(e.explica.dura)}</p><p class="calma">💙 ${esc(e.explica.tranquilo)}</p></div>`).join("")}
        ${txNoHTML(S.sesion.data.perfil, c)}
        <div class="card"><h3>Mientras tanto</h3><ul><li>No te automediques.</li><li>Hidrátate si puedes tomar líquidos.</li><li>Si empeoras, ve a urgencias.</li></ul></div>
        <div class="actions"><button class="btn wa" id="bWA">📤 Mandar nota al Dr. Eduardo M. por WhatsApp</button><button class="btn ghost" id="bPDF">⬇️ Descargar nota en PDF</button></div>`;
    } else {
      const okM = id => { const m = r.meds.find(z => z.id === id); return m && !m.excl.length; };
      const exclDe = id => (r.meds.find(z => z.id === id) || { excl: [] }).excl;
      const bloques = r.recs.map(x => {
        const ex = x.explica;
        const expl = `<div class="card expl"><h3>🩺 ${esc(x.nombre)}</h3>${x.cubre && x.cubre.length > 1 ? `<p class="mini2">Incluye: ${esc(x.cubre.join(", "))}</p>` : ""}
          ${ex ? `<p><b>¿Qué es?</b> ${esc(ex.que)}</p><p><b>¿Cuánto dura?</b> ${esc(ex.dura)}</p><p class="calma">💙 ${esc(ex.tranquilo)}</p>` : ""}</div>${x.alimentos ? `<div class="card alim"><h3>🍲 Qué comer</h3><div class="alimc"><div><b>✅ Sí te ayuda</b><ul>${x.alimentos.si.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div><div><b>🚫 Mejor evita</b><ul>${x.alimentos.no.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></div></div>` : ""}`;
        const nivel = nv => {
          const disp = !nv.grupos.length || nv.grupos.some(g => g.some(okM));
          const meds = nv.grupos.map((g, gi) => { const ok = g.filter(okM), no = g.filter(m => !okM(m));
            return `${ok.length ? `<div class="nm" data-g="${gi}">💊 ${ok.length > 1 ? `Elige uno: ${ok.map(m => `<label class="alt"><input type="radio" name="alt-${x.id}-${nv.id}-${gi}" value="${m}" ${sel[`${x.id}|${nv.id}|${gi}`] === m || (!sel[`${x.id}|${nv.id}|${gi}`] && m === ok[0]) ? "checked" : ""}> ${esc(D.MEDS[m].nombre)}</label>`).join(" ")}` : `<b>${esc(D.MEDS[ok[0]].nombre)}</b>`}${ok.some(m => D.MEDS[m].otc.estado !== "confirmado") ? ` <span class="tag warn">${ok.some(m => D.MEDS[m].otc.estado === "receta") ? "Uno se vende con receta según su etiqueta" : "Venta libre no confirmada"}</span>` : ""}<small class="cf"></small></div>` : ""}
              ${no.map(m => `<div class="nm no">🚫 <s>${esc(D.MEDS[m].nombre)}</s> <small>Usualmente se usa para esto, pero en tu caso no puedes tomarlo: ${esc(exclDe(m).join(" · "))}</small></div>`).join("")}`; }).join("");
          return `<div class="op nivel ${disp ? "" : "off"}" data-x="${x.id}" data-n="${nv.id}"><input type="radio" name="nv-${x.id}" value="${nv.id}" ${sel[x.id] === nv.id ? "checked" : ""} ${disp ? "" : "disabled"}>
            <span class="nb"><b>${esc(NIV[nv.id])}</b>${x.rec === nv.id ? ` <span class="tag ok">⭐ Recomendado</span>` : ""}${disp ? "" : ` <span class="tag bad">No disponible para ti</span>`}
            <ul class="med2">${nv.medidas.map(t => `<li>${esc(t)}</li>`).join("")}</ul>${meds}</span></div>`; };
        const niveles = (x.niveles || []).length ? `<div class="card opts" data-p="${x.id}"><h3>Elige tu tratamiento</h3><p class="mini2">Tres opciones, de la más natural a la más intensa. Elige la que prefieras.</p>${x.niveles.map(nivel).join("")}</div>`
          : `<div class="card"><h3>Medidas</h3><ul>${x.noFarm.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;
        return expl + niveles;
      }).join("");
      body = `<div class="res ok"><div class="big">💊</div><h2>Recomendaciones para ti</h2><p>${r.autorizado ? "✅ Protocolo autorizado por el Dr. Eduardo M." : "⏳ Pendiente de revisión del Dr. Eduardo M."}</p></div>
        ${(r.avisar || []).length ? `<div class="card avisar"><h3>🩺 Te recomiendo avisarle al Dr. Eduardo M.</h3><p>Puedes empezar el tratamiento de abajo, pero algo de lo que respondiste me llama la atención y es mejor que él lo sepa:</p><ul>${r.avisar.map(m => `<li>${esc(m)}</li>`).join("")}</ul><p class="mini2">Mándale tu nota con el botón verde de abajo. Si empeoras, ve a urgencias.</p></div>` : ""}
        <div class="card priv">🔒 <b>Tu consulta es privada.</b> Se guarda solo en tu celular. El Dr. Eduardo M. <b>no puede verla</b> a menos que tú se la mandes. Si quieres que corrobore tu tratamiento, mándale tu nota (es opcional).</div>
        ${dxHTML(r)}
        ${bloques}
        <div class="card plan" id="plan"></div>
        <div class="card"><h3>Consulta si…</h3><ul>${[...new Set(r.recs.flatMap(x => x.cuando))].map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
        <details class="card"><summary>Referencias</summary><ul class="refs">${[...new Set(r.recs.flatMap(x => x.refs.map(f => `${f.g} (${f.a})`)))].map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>
        <p class="pendsel" id="pendSel"></p>
        <div class="actions"><button class="btn wa" id="bWA">📤 Mandar mi nota al Dr. Eduardo M. ${(r.avisar || []).length ? "(te lo recomiendo)" : "para que la corrobore (opcional)"}</button><button class="btn ghost" id="bPDF">⬇️ Descargar PDF</button><button class="btn ghost" id="bPriv">🔒 Guardar solo para mí</button></div>`;
    }
    view(`${topbar("Resultado", guardado ? "historial" : "persona")}${volver}${body}${volver.replace('id="bVolver"', 'id="bVolver2"')}<div class="disclaimer">⚕️ ${CONFIG.aviso}</div>`, () => {
      bindTop();
      const esRec = !(urg || cons);
      const regresar = () => { const a = c.sintomas.some(id => PROTO[id].tipo === "urgencias") ? paso1 : (c.evolN === undefined ? paso2 : paso3); a(); };
      ["#bVolver", "#bVolver2"].forEach(id => { const b = $(id); if (b) b.onclick = regresar; });
      const faltan = () => esRec ? [...document.querySelectorAll(".opts")].filter(b => !b.querySelector("input[name^=nv-]:checked")) : [];
      const pinta = () => {
        if (!esRec) return;
        const R = resolver(r, sel);
        document.querySelectorAll(".opts").forEach(box => { const xid = box.dataset.p;
          box.querySelectorAll(".nivel").forEach(el => { el.classList.toggle("sel", sel[xid] === el.dataset.n);
            el.querySelectorAll(".nm[data-g] .cf").forEach(cf => { cf.textContent = ""; });
            if (sel[xid] === el.dataset.n) (R.por[xid] || []).filter(g => !g.m).forEach(g => { const cf = el.querySelector(`.nm[data-g="${g.gi}"] .cf`); if (cf) cf.textContent = ` No se combina con ${D.MEDS[g.choque].nombre}, que ya está en tu plan: no lo tomes.`; }); }); });
        const elegido = r.recs.filter(x => sel[x.id]).map(x => `<p><b>${esc(x.nombre)}:</b> ${esc(NIV[sel[x.id]])}</p>`).join("");
        $("#plan").innerHTML = `<h3>Tu plan</h3>${elegido}${R.lista.length ? R.lista.map(m => { const M = D.MEDS[m], pm = pubM(m), mm = r.meds.find(z => z.id === m);
          return `<div class="med"><b>${esc(M.nombre)}</b> <span class="mut">(${esc(M.ejemplos)})</span>${M.otc.estado === "receta" ? ` <span class="tag warn">Se vende con receta según su etiqueta</span>` : M.otc.estado !== "confirmado" ? ` <span class="tag warn">Venta libre no confirmada</span>` : ""}<p><b>Dosis:</b> ${esc(pm.dosisDr || M.dosis)} · <b>Cada:</b> ${esc(M.intervalo)}<br><b>Máximo:</b> ${esc(M.maximo)} · <b>Duración:</b> ${esc(M.duracion)}</p>${M.toxica ? `<p class="tox ${M.toxica.alto ? "alto" : ""}">${M.toxica.alto ? "☠️ <b>Ojo con la sobredosis:</b> " : "⚠️ <b>Si te pasas:</b> "}${esc(M.toxica.texto)}</p>` : ""}${[...mm.aj.map(t => "⚠️ " + t), ...M.avisos, ...(pm.nota ? ["🩺 " + pm.nota] : [])].map(t => `<p class="mini2">${esc(t)}</p>`).join("")}</div>`; }).join("") : (elegido ? `<p class="mut">Sin medicamentos: solo medidas naturales. 👍</p>` : `<p class="mut">Aún no eliges tu tratamiento.</p>`)}`;
        const f = faltan(); $("#pendSel").textContent = f.length ? `Elige una opción de tratamiento en ${f.length} padecimiento(s).` : "";
      };
      document.querySelectorAll(".nivel").forEach(el => el.onclick = async e => { if (el.classList.contains("off")) return;
        const alt = e.target.closest("input[name^=alt-]"); if (alt) { const [, , , gi] = alt.name.split("-"); sel[`${el.dataset.x}|${el.dataset.n}|${alt.name.split("-").pop()}`] = alt.value; }
        if (e.target.closest("label.alt") && !alt) return;
        sel[el.dataset.x] = el.dataset.n; el.querySelector("input[name^=nv-]").checked = true; pinta(); await guardarSesion(); });
      pinta();
      const bp = $("#bPriv"); if (bp) bp.onclick = () => { toast("Guardado solo en tu celular 🔒"); ir("persona"); };
      const doc = () => esRec ? pdfRecs(per, perfil, c, r, sel) : pdfNota(per, perfil, c, r);
      const nom = () => archivo(esRec ? "recomendaciones" : "nota", per);
      const listo = () => { const f = faltan(); if (f.length) { f[0].scrollIntoView({ behavior: "smooth", block: "center" }); toast("Primero elige una opción de tratamiento."); return false; } return true; };
      $("#bPDF").onclick = () => { if (listo()) descargar(doc().output("blob"), nom()); };
      $("#bWA").onclick = () => { if (listo()) compartir(doc(), nom(), esRec ? `Dr. Eduardo M., ¿me ayuda a corroborar este tratamiento? (${per.nombre})` : `Dr. Eduardo M., le mando mi nota de evolución (${per.nombre}).`); };
    });
  }
  function vHistorial() {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    const h = S.sesion.data.historial;
    view(`${topbar("Historial", "persona")}
      ${h.length ? h.map((x, i) => `<button class="hist" data-i="${i}"><span class="hd ${x.r.nivel}">${x.r.nivel === "urgencias" ? "🚑" : x.r.nivel === "consulta" ? "👨‍⚕️" : "💊"}</span>
        <span><b>${esc(x.c.sintomas.map(id => PROTO[id] ? PROTO[id].nombre : id).join(", "))}</b><small>${new Date(x.r.fecha).toLocaleString("es-MX")} · ${x.r.nivel === "recomendaciones" ? "Recomendaciones" : x.r.nivel === "consulta" ? "Consulta con el Dr." : "Urgencias"}</small></span></button>`).join("")
        : `<div class="card"><p>Aún no tienes consultas.</p></div>`}
      ${h.length ? `<button class="link danger" id="bBorrarH">Borrar todo mi historial</button>` : ""}`, () => {
      bindTop(); on("[data-i]", "click", e => resultado(h[+e.currentTarget.dataset.i]));
      const bb = $("#bBorrarH"); if (bb) bb.onclick = async () => { if (bb.dataset.ok) { S.sesion.data.historial = []; await guardarSesion(); toast("Historial borrado."); vHistorial(); } else { bb.dataset.ok = 1; bb.textContent = "Toca otra vez para confirmar"; } };
    });
  }

  // ───────────────────────── Mis precauciones ─────────────────────────
  function precaucionesHTML(perfil) {
    const b = banderas(perfil), no = [], aj = [];
    Object.entries(D.MEDS).forEach(([id, M]) => { const e = M.evitar.filter(r => cumple(r.si, b, {})).map(r => r.motivo); if (e.length) no.push([M.nombre, e[0]]);
      M.ajustes.filter(r => cumple(r.si, b, {})).forEach(r => aj.push(`${M.nombre}: ${r.texto}`)); });
    const gen = [];
    if (b.comorb.has("trasplante") || b.comorb.has("inmuno")) gen.push("Por trasplante o inmunosupresión, <b>todas tus consultas van directo al Dr. Eduardo M.</b> y la fiebre es motivo de urgencias.");
    if (b.edad < 14) gen.push("<b>Menor de 14 años:</b> la app no da recomendaciones ni dosis; su pediatra es quien lo debe valorar.");
    else if (b.edad < 16) gen.push("Eres menor de 16: la app no da dosis.");
    if (b.embarazo) gen.push("Embarazo: la app no da dosis.");
    if (b.lactancia) gen.push("Lactancia: la app no da dosis.");
    if (b.fragil) gen.push("Con datos de fragilidad: la app no da dosis.");
    if (!no.length && !aj.length && !gen.length) return "";
    return `<details class="card prec"><summary><b>⚠️ Mis precauciones</b> <small>(${no.length} medicamento(s) que no debes tomar)</small></summary>
      ${gen.map(t => `<p>${t}</p>`).join("")}
      ${no.length ? `<p><b>No tomes:</b></p><ul>${no.map(([n, m]) => `<li><b>${esc(n)}</b> — ${esc(m)}</li>`).join("")}</ul>` : ""}
      ${aj.length ? `<p><b>Con cuidado:</b></p><ul>${aj.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      <p class="mini2">Se calcula con tus alergias, enfermedades y medicamentos. Si cambian, actualiza tu perfil.</p></details>`;
  }

  // ───────────────────────── Vacunas y chequeos ─────────────────────────
  function prevAplica(item, perfil) {
    const b = banderas(perfil), imcv = imc(perfil) || 0;
    const riesgo = ["dm", "erc", "cardio", "epoc", "asma", "inmuno", "trasplante", "cancer", "hepato", "monorreno"].some(x => b.comorb.has(x)) || b.embarazo;
    const ok = t => { let m; if (t[0] === "!") return !ok(t.slice(1));
      if ((m = t.match(/^edad>=(\d+)$/))) return b.edad >= +m[1]; if ((m = t.match(/^edad<(\d+)$/))) return b.edad < +m[1];
      if ((m = t.match(/^imc>=(\d+)$/))) return imcv >= +m[1]; if (t.startsWith("sexo:")) return perfil.sexo === t.slice(5);
      if (t.startsWith("comorb:")) return b.comorb.has(t.slice(7)); if (t === "riesgo") return riesgo; if (t === "embarazo") return b.embarazo;
      if (t === "fumador") return perfil.tabaco === "fumador" || perfil.tabaco === "ex"; if (t === "fumador20") return (perfil.tabaco === "fumador" || perfil.tabaco === "ex") && perfil.paq20;
      return false; };
    return item.si.some(grp => grp.every(ok));
  }
  function prevLista(perfil) { const e = edadDe(perfil.fechaNac); if (e != null && e < 15) return []; const vistos = new Set(); return (D.PREVENCION || []).filter(i => prevAplica(i, perfil)).filter(i => !vistos.has(i.t) && vistos.add(i.t)); }
  function prevEstado(item, perfil) {
    const f = (perfil.prev || {})[item.id];
    if (item.temporada) { const h = new Date(), ini = new Date(h.getMonth() >= 8 ? h.getFullYear() : h.getFullYear() - 1, 8, 1), enTemp = h.getMonth() >= 8 || h.getMonth() <= 2;
      if (f && new Date(f + "T12:00:00") >= ini) return { e: "ok", t: "Al día esta temporada" };
      return enTemp ? { e: "due", t: "Toca esta temporada (oct–mar)" } : { e: "ok", t: "Próxima: octubre" }; }
    if (!f) return { e: "pend", t: "Pendiente (si ya te lo hiciste, anota la fecha)" };
    if (item.meses == null) return { e: "ok", t: "Hecho (" + new Date(f + "T12:00:00").toLocaleDateString("es-MX") + ")" };
    const prox = new Date(f + "T12:00:00"); prox.setMonth(prox.getMonth() + item.meses);
    return prox <= new Date() ? { e: "due", t: "Ya toca (vencía " + prox.toLocaleDateString("es-MX", { month: "short", year: "numeric" }) + ")" } : { e: "ok", t: "Al día hasta " + prox.toLocaleDateString("es-MX", { month: "short", year: "numeric" }) };
  }
  function prevDebidos(perfil) { return prevLista(perfil).filter(i => prevEstado(i, perfil).e !== "ok").length; }
  const cadaTxt = i => i.temporada ? "cada año, de octubre a marzo" : i.meses === 12 ? "cada año" : i.meses ? `cada ${i.meses >= 12 ? (i.meses / 12) + (i.meses === 12 ? " año" : " años") : i.meses + " meses"}` : "una sola vez";
  function alertaPrevHTML(perfil) {
    const e = edadDe(perfil.fechaNac);
    if (e != null && e < 15) return `<div class="card prevalert kid">👶 <b>Vacunas y chequeos:</b> en menores de 15 años los lleva su pediatra. Lleva su Cartilla Nacional de Salud a cada consulta.</div>`;
    const l = prevLista(perfil).map(i => ({ i, st: prevEstado(i, perfil) })).filter(x => x.st.e !== "ok");
    if (!l.length) return "";
    l.sort((a, z) => (a.st.e === "due" ? 0 : 1) - (z.st.e === "due" ? 0 : 1));
    const due = l.filter(x => x.st.e === "due").length;
    return `<button class="card prevalert ${due ? "due" : ""}" id="bPrevAl"><b>🔔 ${due ? `Ya te toca: ${due} chequeo(s) o vacuna(s)` : `Tienes ${l.length} chequeo(s) o vacuna(s) por registrar`}</b>
      <ul>${l.slice(0, 4).map(x => `<li>${x.st.e === "due" ? "🔴" : "🟡"} ${esc(x.i.t)} <small>(${cadaTxt(x.i)})</small></li>`).join("")}</ul>
      ${l.length > 4 ? `<small>y ${l.length - 4} más…</small>` : ""}<small class="go">Toca para ver y anotar fechas ›</small></button>`;
  }
  function icsPrev(perfil, nombre) {
    const pad = n => String(n).padStart(2, "0"), fmt = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const hoy = new Date(), ev = [];
    prevLista(perfil).forEach(i => {
      const f = (perfil.prev || {})[i.id]; if (!i.meses && f) return;
      let d; if (f && i.meses) { d = new Date(f + "T09:00:00"); d.setMonth(d.getMonth() + i.meses); } else { d = new Date(hoy); d.setDate(d.getDate() + 7); }
      if (d < hoy) { d = new Date(hoy); d.setDate(d.getDate() + 3); }
      const fin = new Date(d); fin.setDate(fin.getDate() + 1);
      ev.push(["BEGIN:VEVENT", `UID:sef-${i.id}-${fmt(d)}@villas-family`, `DTSTAMP:${fmt(hoy)}T000000Z`, `DTSTART;VALUE=DATE:${fmt(d)}`, `DTEND;VALUE=DATE:${fmt(fin)}`,
        `SUMMARY:${i.tipo === "vacuna" ? "Vacuna" : "Chequeo"}: ${i.t} (${nombre})`, `DESCRIPTION:${(i.nota + " Recomendación: " + cadaTxt(i) + ". Fuente: " + i.ref + ". Villas Family Salud.").replace(/[,;]/g, m => "\\" + m)}`,
        ...(i.meses ? [`RRULE:FREQ=MONTHLY;INTERVAL=${i.meses}`] : []),
        "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${i.t}`, "END:VALARM", "END:VEVENT"].join("\r\n"));
    });
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Villas Family Salud//Salud en Familia//ES", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n");
  }
  function vPrevencion() {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    const p = S.sesion.data.perfil, b = banderas(p), lista = prevLista(p);
    const fila = i => { const st = prevEstado(i, p); return `<div class="prev" data-id="${i.id}"><div class="mh"><b>${esc(i.t)}</b><span class="tag ${st.e === "ok" ? "ok" : st.e === "due" ? "bad" : "pend"}">${esc(st.t)}</span></div>
      ${i.nota ? `<p class="mini2">${esc(i.nota)}</p>` : ""}<p class="ref"><b>Cuándo: ${esc(cadaTxt(i))}</b> · ${esc(i.ref)}</p>
      <div class="pv"><label>Última vez<input type="date" value="${esc((p.prev || {})[i.id] || "")}" max="${new Date().toISOString().slice(0, 10)}"></label><button type="button" class="btn ghost sm hoy">Hoy</button></div></div>`; };
    const inm = b.comorb.has("trasplante") || b.comorb.has("inmuno");
    if (b.edad != null && b.edad < 15) return view(`${topbar("Vacunas y chequeos", "persona")}<div class="card warn">👶 <b>Menor de 15 años:</b> sus vacunas y revisiones las lleva su <b>pediatra</b> con la Cartilla Nacional de Salud. Esta app no da recomendaciones de vacunas ni chequeos para menores de 15.</div>`, () => bindTop());
    view(`${topbar("Vacunas y chequeos", "persona")}
      ${inm ? `<div class="card warn">Por trasplante o inmunosupresión: <b>no te pongas vacunas de virus vivos</b> (sarampión-rubéola, varicela, fiebre amarilla) y confirma cada vacuna y estudio con el Dr. Eduardo M. o tu equipo de trasplante.</div>` : ""}
      ${b.embarazo ? `<div class="card warn">Embarazo: confirma cada vacuna con el Dr. Eduardo M.</div>` : ""}
      <p class="hint">Según tu edad, sexo y enfermedades, con guías internacionales vigentes (CDC/ACIP, USPSTF, ADA, AHA/ACC). Anota la fecha cuando te la pongas o te hagas el estudio y la app te avisará cuándo te vuelve a tocar. Pendiente de revisión del Dr. Eduardo M.</p>
      <button class="btn ghost" id="bIcs">📅 Poner estos recordatorios en mi calendario</button>
      <p class="mini2">La app te avisa cada vez que la abres. Para que tu celular te avise aunque no la abras, agrega los recordatorios a tu calendario (Google o iPhone) con el botón de arriba; vuelve a hacerlo cuando anotes fechas nuevas.</p>
      <div class="card"><h3>💉 Vacunas</h3>${lista.filter(i => i.tipo === "vacuna").map(fila).join("") || "<p>Ninguna por ahora.</p>"}</div>
      <div class="card"><h3>🩺 Chequeos</h3>${lista.filter(i => i.tipo === "chequeo").map(fila).join("") || "<p>Ninguno por ahora.</p>"}</div>
      <p class="mini2">Las vacunas de temporada (influenza, COVID-19) son gratis en IMSS/SSA para 60+ y grupos de riesgo. Lleva tu Cartilla Nacional de Salud.</p>`, () => {
      bindTop();
      $("#bIcs").onclick = async () => { const per = PERSONAS[S.sesion.id];
        const blob = new Blob([icsPrev(p, per.nombre.split(" ")[0])], { type: "text/calendar" }), nombre = "recordatorios-salud.ics", file = new File([blob], nombre, { type: "text/calendar" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: "Recordatorios de salud" }); return; } catch (e) { if (e.name === "AbortError") return; } }
        descargar(blob, nombre); toast("Abre el archivo descargado para agregarlo a tu calendario."); };
      const guarda = async (id, v) => { p.prev = p.prev || {}; if (v) p.prev[id] = v; else delete p.prev[id]; await guardarSesion(); vPrevencion(); toast("Guardado ✓"); };
      document.querySelectorAll(".prev").forEach(el => { el.querySelector("input").onchange = e => guarda(el.dataset.id, e.target.value);
        el.querySelector(".hoy").onclick = () => { const d = new Date(); guarda(el.dataset.id, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`); }; });
    });
  }

  // ───────────────────────── Cuándo NO usar la app ─────────────────────────
  function vNoUsar() {
    const L = a => `<ul class="nolist">${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
    view(`${topbar("Cuándo NO usar la app", S.sesion ? "persona" : "home")}
      <div class="res urg"><div class="big">⛔</div><h2>No uses la app: ve a urgencias o llama al 911</h2><p>Si tienes cualquiera de estos, no pierdas tiempo contestando preguntas.</p></div>
      <a class="btn danger" href="tel:911">📞 Llamar al 911</a>
      <div class="card"><h3>❤️ Corazón y respiración</h3>${L(["Dolor, presión u opresión en el pecho, sobre todo si se va al brazo, cuello o mandíbula, o con sudor frío", "Falta de aire, respiración muy rápida o labios/uñas morados", "Desmayo o palpitaciones con mareo"])}</div>
      <div class="card"><h3>🧠 Cerebro</h3>${L(["Cara chueca, debilidad o adormecimiento de un lado, dificultad para hablar o ver", "Dolor de cabeza súbito, el peor de tu vida", "Convulsión, confusión o mucho sueño", "Golpe en la cabeza con vómito, sueño o confusión"])}</div>
      <div class="card"><h3>🩸 Sangrado</h3>${L(["Vómito con sangre o como posos de café, heces negras o con sangre", "Sangrado que no para con presión", "Embarazo con sangrado o dolor de panza"])}</div>
      <div class="card"><h3>🌡️ Infección grave</h3>${L(["<b>Fiebre en persona trasplantada, con inmunosupresores o en quimioterapia</b>", "Fiebre con cuello rígido o manchas moradas en la piel", "Fiebre con dolor de panza intenso, vómito persistente o sangrado de encías (posible dengue grave)"])}</div>
      <div class="card"><h3>⚠️ Otros</h3>${L(["Hinchazón de labios, lengua o garganta, o ronchas con dificultad para respirar", "Dolor de panza muy fuerte o panza dura", "Quemaduras grandes, heridas profundas o fracturas", "Intoxicación o si alguien tomó medicamentos de más", "Glucosa menor de 70 que no sube con azúcar, o mayor de 400", "Pensamientos de hacerte daño: Línea de la Vida 800 911 2000 (24 h)"])}</div>
      <div class="card warn">La app tampoco da dosis para <b>menores de 16 años, embarazo, lactancia ni adultos mayores frágiles</b> (menores de 14: siempre con su pediatra): consulta al Dr. Eduardo M.</div>`, () => bindTop());
  }

  // ───────────────────────── Respaldo cifrado ─────────────────────────
  function vRespaldo() {
    if (!S.sesion) return vHome(); reiniciarBloqueo();
    const per = PERSONAS[S.sesion.id];
    view(`${topbar("Respaldo de mi perfil", "persona")}
      <div class="card"><h3>💾 Guarda una copia cifrada</h3>
        <p>El archivo va cifrado con <b>tu PIN</b>: sin él nadie puede leerlo, ni el Dr. Eduardo M. Guárdalo en tu Drive, correo o WhatsApp contigo mismo.</p>
        <p>Si cambias de celular o borras la app, en el otro aparato toca tu nombre → <b>"Tengo un respaldo"</b> y entra con el mismo PIN.</p>
        <p class="mini2">⚠️ Si olvidas tu PIN, el respaldo tampoco se puede abrir.</p>
        <button class="btn" id="bResp">⬇️ Guardar mi respaldo</button></div>`, () => {
      bindTop();
      $("#bResp").onclick = async () => { await guardarSesion(); const rec = leer(K.persona(S.sesion.id)); const { fails, lockUntil, ...limpio } = rec;
        const json = JSON.stringify({ app: "salud-en-familia", v: 1, persona: S.sesion.id, nombre: per.nombre, fecha: new Date().toISOString(), rec: limpio });
        const nombre = `respaldo-${per.nombre.split(" ")[0]}-${new Date().toISOString().slice(0, 10)}.json`;
        const file = new File([json], nombre, { type: "application/json" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: nombre }); return; } catch (e) { if (e.name === "AbortError") return; } }
        descargar(new Blob([json], { type: "application/json" }), nombre); toast("Respaldo descargado ✓"); };
    });
  }
  function restaurar(id) {
    const per = PERSONAS[id];
    view(`${topbar("Restaurar respaldo", "home")}<div class="card"><h3>💾 Restaurar el perfil de ${esc(per.nombre)}</h3>
      <p>Elige tu archivo de respaldo (respaldo-….json). Después entra con el PIN que tenías cuando lo guardaste.</p>
      <input type="file" id="fResp" accept=".json,application/json"><p class="pinerr" id="rErr"></p></div>`, () => {
      bindTop();
      $("#fResp").onchange = async e => {
        try { const j = JSON.parse(await e.target.files[0].text());
          if (j.app !== "salud-en-familia" || !j.rec || !j.rec.salt || !j.rec.ct) throw new Error("x");
          if (j.persona !== id) { $("#rErr").textContent = `Este respaldo es de ${j.nombre || "otra persona"}, no de ${per.nombre}.`; return; }
          guardar(K.persona(id), { ...j.rec, fails: 0, lockUntil: 0 }); toast("Respaldo restaurado. Entra con tu PIN."); abrirPersona(id);
        } catch (er) { $("#rErr").textContent = "El archivo no es un respaldo válido."; } };
    });
  }

  // ───────────────────────── Seguimiento ─────────────────────────
  function pendientesSeg() {
    const ahora = Date.now();
    return S.sesion.data.historial.filter(h => !h.seg && !h.esSeguimiento && h.r.nivel !== "urgencias" && ahora - h.id >= 48 * 3600e3 && ahora - h.id <= 10 * 86400e3);
  }
  function seguimientoHTML() {
    const p = pendientesSeg()[0]; if (!p) return "";
    const dias = Math.round((Date.now() - p.id) / 86400e3);
    return `<div class="card seg" data-h="${p.id}"><h3>🩺 ¿Cómo sigues?</h3><p>Hace ${dias} días consultaste por <b>${esc(p.c.sintomas.map(id => PROTO[id] ? PROTO[id].nombre : id).join(", "))}</b>.</p>
      <div class="seg3"><button data-seg="bien">😊 Ya estoy bien</button><button data-seg="igual">😐 Igual</button><button data-seg="peor">😣 Peor</button></div></div>`;
  }
  function bindSeguimiento() {
    on("[data-seg]", "click", async e => {
      const hid = +e.currentTarget.closest(".seg").dataset.h, resp = e.currentTarget.dataset.seg;
      const h = S.sesion.data.historial.find(x => x.id === hid); if (!h) return;
      h.seg = { resp, fecha: new Date().toISOString() };
      if (resp === "bien") { await guardarSesion(); toast("¡Qué bueno! Se anotó en tu historial."); return vPersona(); }
      const horas = Math.round((Date.now() - h.id) / 3600e3);
      const c2 = { ...JSON.parse(JSON.stringify(h.c)), seguimiento: `${resp === "peor" ? "empeoró" : "sin mejoría"} a las ${horas} h de la consulta del ${new Date(h.id).toLocaleDateString("es-MX")}` };
      const r2 = { ...JSON.parse(JSON.stringify(h.r)), nivel: "consulta", fecha: new Date().toISOString(),
        motivos: [`Seguimiento: ${resp === "peor" ? "empeoró" : "no ha mejorado"} después de ${horas} horas`, ...(resp === "peor" ? ["Si tienes algún signo de alarma, ve a urgencias"] : [])] };
      const item = { id: Date.now(), c: c2, r: r2, perfil: JSON.parse(JSON.stringify(S.sesion.data.perfil)), sel: {}, esSeguimiento: true };
      S.sesion.data.historial.unshift(item); await guardarSesion(); resultado(item);
    });
  }

  // ───────────────────────── Botiquín ─────────────────────────
  function vBotiquin() {
    const usos = {};
    D.PROTOCOLOS.forEach(p => [...(p.medsBase || []), ...(p.meds || [])].forEach(m => (usos[m] = usos[m] || []).push(p.nombre)));
    const meds = Object.entries(D.MEDS).map(([id, M]) => { const e = estadoPub("m", id);
      return `<div class="bot"><div class="mh"><b>${esc(M.nombre)}</b><span class="tag ${e === "aprobado" ? "ok" : "pend"}">${e === "aprobado" ? "Autorizado" : "Pendiente"}</span></div>
        <p class="mini2">${esc(M.ejemplos)} · ${esc(M.presentacion)}</p><p class="mini2">Para: ${esc((usos[id] || []).join(", "))}</p></div>`; }).join("");
    const L = a => `<ul>${a.map(x => `<li>${x}</li>`).join("")}</ul>`;
    view(`${topbar("Botiquín familiar", S.sesion ? "persona" : "home")}
      <div class="card"><h3>🧰 Qué tener en casa</h3><p class="mini2">Lista práctica sugerida por el Dr. Eduardo M. Los medicamentos son los que usa esta app; antes de usarlos haz una consulta en la app y manda tu PDF al Dr.</p></div>
      <div class="card"><h3>🩺 Aparatos</h3>${L(["<b>Termómetro digital</b>", "<b>Baumanómetro digital de brazo</b> (validado, no de muñeca)", "<b>Oxímetro de pulso</b>", "<b>Glucómetro</b> con tiras, si alguien en casa tiene diabetes"])}</div>
      <div class="card"><h3>💊 Medicamentos de venta libre (adultos)</h3>${meds}</div>
      <div class="card"><h3>🩹 Curación</h3>${L(["Gasas estériles y vendas elásticas", "Cinta micropore y curitas", "Jabón neutro y agua para lavar heridas; antiséptico (clorhexidina)", "Guantes desechables y tijeras de punta redonda", "Compresa fría/caliente reutilizable"])}</div>
      <div class="card"><h3>✅ Cuidados</h3>${L(["Revisa caducidades cada 6 meses.", "Guárdalo fresco, seco y fuera del alcance de los niños.", "No guardes antibióticos sobrantes ni medicamentos sin caja.", "Ten a la mano la lista de alergias y medicamentos de cada quien (está en tu perfil).", "Nada de esta lista tiene dosis para niños, embarazo o lactancia: consulta al Dr. Eduardo M."])}</div>`, () => bindTop());
  }

  // ───────────────────────── Modo revisión del Dr. ─────────────────────────
  function abrirRevision() {
    const rev = leer(K.rev);
    if (!rev) {
      return teclado("Revisión del Dr. Eduardo M.", "Crea el PIN del modo Revisión (solo para el Dr. Eduardo M.). Este modo NO da acceso a ningún perfil.", p1 => {
        teclado("Confirmar PIN de revisión", "Escríbelo otra vez", async (p2, err) => {
          if (p1 !== p2) { toast("No coinciden."); return abrirRevision(); }
          const salt = crypto.getRandomValues(new Uint8Array(16)); const { ver } = await derivar(p1, salt, CONFIG.iter);
          guardar(K.rev, { salt: b64(salt), iter: CONFIG.iter, ver, fails: 0 }); S.revOK = true; vRevision();
        });
      });
    }
    teclado("Revisión del Dr. Eduardo M.", "PIN del modo Revisión", async (pin, err) => {
      const r = leer(K.rev); if (r.lockUntil && Date.now() < r.lockUntil) return err("Demasiados intentos. Espera un momento.");
      $("#pinErr").textContent = "Verificando…";
      const { ver } = await derivar(pin, unb64(r.salt), r.iter);
      if (!igual(ver, r.ver)) { r.fails = (r.fails || 0) + 1; if (r.fails >= 5) r.lockUntil = Date.now() + 60000 * (r.fails - 4); guardar(K.rev, r); return err("PIN incorrecto"); }
      r.fails = 0; r.lockUntil = 0; guardar(K.rev, r); S.revOK = true; vRevision();
    });
  }
  function draft() {
    let d = leer(K.revDraft);
    if (!d) { d = JSON.parse(JSON.stringify({ protocolos: S.pub.protocolos || {}, medicamentos: S.pub.medicamentos || {}, whatsapp: S.pub.whatsapp || "" })); guardar(K.revDraft, d); }
    return d;
  }
  function chipEstado(e) { return `<span class="tag ${e === "aprobado" ? "ok" : e === "corregir" ? "bad" : e === "desactualizado" ? "warn" : "pend"}">${({ aprobado: "Aprobado", corregir: "Corregir", desactualizado: "Cambió: revisar", pendiente: "Pendiente" })[e]}</span>`; }
  function estadoDraft(tipo, id, d) { const rec = (tipo === "p" ? d.protocolos : d.medicamentos)[id]; if (!rec || !rec.estado || rec.estado === "pendiente") return "pendiente"; if (rec.estado === "corregir") return "corregir"; return rec.hash === S.hashes[tipo][id] ? "aprobado" : "desactualizado"; }
  function vRevision(tab) {
    if (!S.revOK) return abrirRevision();
    tab = tab || "p"; const d = draft();
    const cuenta = tipo => { const ids = tipo === "p" ? D.PROTOCOLOS.map(p => p.id) : Object.keys(D.MEDS); const a = ids.filter(id => estadoDraft(tipo, id, d) === "aprobado").length; const rv = ids.filter(id => ((tipo === "p" ? d.protocolos : d.medicamentos)[id] || {}).revisado).length; return `${a}/${ids.length} aprobados · ${rv} revisados`; };
    const L = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
    const ctrl = (tipo, id, rec) => `<div class="revctl" data-t="${tipo}" data-id="${id}">
        <label class="chk"><input type="checkbox" class="rvd" ${rec.revisado ? "checked" : ""}> Ya lo revisé</label>
        <div class="seg">${[["aprobado", "✅ Aprobar"], ["corregir", "✏️ Corregir"], ["pendiente", "⏳ Pendiente"]].map(([v, t]) => `<button data-e="${v}" class="${(rec.estado || "pendiente") === v ? "on" : ""}">${t}</button>`).join("")}</div>
        <label>${tipo === "p" ? "Nota para la familia (se muestra en las recomendaciones) o corrección pendiente" : "Nota del Dr. (se muestra con el medicamento)"}<textarea class="nota" rows="2">${esc(rec.nota || "")}</textarea></label>
        ${tipo === "m" ? `<label>Dosis corregida (opcional, reemplaza la dosis mostrada)<input class="dosisDr" value="${esc(rec.dosisDr || "")}"></label>` : ""}
      </div>`;
    const prot = D.PROTOCOLOS.map(p => { const rec = d.protocolos[p.id] || {}, off = new Set(rec.medsDesactivados || []);
      return `<details class="card rev"><summary>${p.icono} <b>${esc(p.nombre)}</b> <small>(${p.tipo})</small> ${chipEstado(estadoDraft("p", p.id, d))} ${rec.revisado ? "👁️" : ""} <small class="pubst">Publicado: ${estadoPub("p", p.id)}</small></summary>
        ${p.tipo === "otc" || p.tipo === "medidas" ? `<p><b>Pasa a consulta si:</b> evolución &gt; ${p.duracionMaxDias} día(s), intensidad &gt; ${p.intensidadMax}/10${p.perfilConsulta ? ", perfil: " + p.perfilConsulta.join(", ") : ""}${p.centor ? ", Centor ≥ 3" : ""}; y siempre si hay alarmas generales, embarazo, lactancia, &lt;18 años, fragilidad, trasplante o inmunosupresión.</p>` : ""}
        ${(p.alarmas || []).length ? `<p><b>Signos de alarma:</b></p>${L(p.alarmas.map(a => `[${a.n}] ${a.t}`))}` : ""}
        <p><b>Impresión:</b> ${esc(p.impresion)}</p><p><b>Diferenciales:</b> ${esc((p.diferenciales || []).join(", "))}</p><p><b>Estudios:</b> ${esc((p.estudios || []).join("; "))}</p>
        ${(p.meds || []).length ? `<p><b>Medicamentos (desmarca para quitarlo de este protocolo):</b></p>${p.meds.map(m => `<label class="chk"><input type="checkbox" class="pmed" data-p="${p.id}" value="${m}" ${off.has(m) ? "" : "checked"}> ${esc(D.MEDS[m].nombre)} ${chipEstado(estadoDraft("m", m, d))}</label>`).join("")}` : ""}
        ${p.explica ? `<p><b>Explicación para la familia:</b> ${esc(p.explica.que)} ${esc(p.explica.dura)} <i>${esc(p.explica.tranquilo)}</i></p>` : ""}
        ${p.niveles ? `<p><b>3 niveles de tratamiento</b> (⭐ = recomendado):</p>${L(p.niveles.map(n => `${NIV[n.id]}${p.rec === n.id ? " ⭐" : ""}: ${n.medidas.map(t => typeof t === "string" ? t : `[si ${t.si}] ${t.t}`).join(" ")}${n.meds.length ? " — Medicamentos: " + n.meds.map(m => Array.isArray(m) ? m.map(z => D.MEDS[z.split("@")[0]].nombre + (z.includes("@") ? " (solo si " + z.split("@")[1] + ")" : "")).join(" o ") : D.MEDS[m.split("@")[0]].nombre + (m.includes("@") ? " (solo si " + m.split("@")[1] + ")" : "")).join(" + ") : ""}`))}` : ""}
        ${p.noFarm ? `<p><b>Medidas generales:</b></p>${L(p.noFarm)}` : ""}${p.nota ? `<p><b>Nota:</b> ${esc(p.nota)}</p>` : ""}
        ${p.cuandoConsultar ? `<p><b>Cuándo consultar:</b></p>${L(p.cuandoConsultar)}` : ""}
        <p><b>Referencias:</b></p>${L((p.refs || []).map(f => `${f.g} (${f.a})`))}
        ${p.dudas ? `<div class="dudas"><b>⚠️ Dudas / no verificado:</b>${L(p.dudas)}</div>` : ""}
        ${ctrl("p", p.id, rec)}</details>`; }).join("");
    const meds = Object.entries(D.MEDS).map(([id, M]) => { const rec = d.medicamentos[id] || {};
      return `<details class="card rev"><summary>💊 <b>${esc(M.nombre)}</b> ${chipEstado(estadoDraft("m", id, d))} ${rec.revisado ? "👁️" : ""} <span class="tag ${M.otc.estado === "verificar" ? "bad" : "ok"}">OTC: ${M.otc.estado === "verificar" ? "VERIFICAR" : M.otc.estado}</span> <small class="pubst">Publicado: ${estadoPub("m", id)}</small></summary>
        <p class="dudas"><b>Estatus de venta libre:</b> ${esc(M.otc.nota)}</p>
        <p><b>Ejemplos:</b> ${esc(M.ejemplos)} · ${esc(M.presentacion)}</p>
        <p><b>Dosis:</b> ${esc(M.dosis)} · <b>Intervalo:</b> ${esc(M.intervalo)}<br><b>Máximo:</b> ${esc(M.maximo)}<br><b>Duración:</b> ${esc(M.duracion)}</p>
        <p><b>No se recomienda si:</b></p>${L(M.evitar.map(r => r.motivo))}
        ${M.ajustes.length ? `<p><b>Ajustes:</b></p>${L(M.ajustes.map(r => r.texto))}` : ""}<p><b>Avisos:</b></p>${L(M.avisos)}
        <p><b>Referencias:</b></p>${L(M.refs.map(f => `${f.g} (${f.a})`))}
        ${ctrl("m", id, rec)}</details>`; }).join("");
    const base = location.origin + location.pathname.replace(/[^/]*$/, "");
    const pub = `<div class="card"><h3>1. Tu WhatsApp</h3><p>Número al que la familia manda los PDFs (con lada de país, ej. 52 871 123 4567). Si lo dejas vacío, WhatsApp les pedirá elegir el contacto.</p>
        <input id="wa" inputmode="tel" value="${esc(d.whatsapp || CONFIG.telDr)}" placeholder="52 ..."></div>
      <div class="card"><h3>2. Publica tus aprobaciones</h3>
        <p>Lo que apruebas aquí se guarda solo en <b>este</b> aparato. Para que la familia lo vea como "autorizado", hay que subir el archivo <code>aprobaciones.json</code> al repositorio:</p>
        <button class="btn" id="bExp">⬇️ Descargar aprobaciones.json</button>
        <button class="btn ghost" id="bCopy">📋 Copiar contenido</button>
        <ol><li>Abre <a href="https://github.com/${CONFIG.repoOwner}/${CONFIG.repoName}/upload/main${CONFIG.repoDir ? "/" + CONFIG.repoDir : ""}" target="_blank" rel="noopener">github.com/${CONFIG.repoOwner}/${CONFIG.repoName} → Add file → Upload files</a>.</li>
        <li>Arrastra el archivo <b>aprobaciones.json</b> (reemplaza al anterior) y toca <b>Commit changes</b>.</li>
        <li>Desde el celular también puedes <a href="https://github.com/${CONFIG.repoOwner}/${CONFIG.repoName}/edit/main/${CONFIG.repoDir ? CONFIG.repoDir + "/" : ""}aprobaciones.json" target="_blank" rel="noopener">editar el archivo</a>, borrar todo, pegar lo copiado y guardar.</li>
        <li>En 1–2 minutos la familia lo verá al abrir la app con internet.</li></ol></div>
      <div class="card"><h3>3. Importar</h3><p>Para seguir revisando en otro aparato, importa el archivo publicado o uno que descargaste.</p>
        <button class="btn ghost" id="bPubl">↻ Cargar lo publicado en el repositorio</button><input type="file" id="fImp" accept=".json,application/json"></div>
      <div class="card"><p class="mini">Este modo no da acceso a ningún perfil ni historial: esos datos están cifrados con el PIN de cada persona y nunca salen de su aparato.</p>
        <p class="mini">Versión de datos clínicos: ${D.VERSION_DATOS} · App: ${base}</p></div>`;
    view(`${topbar("Revisión del Dr. Eduardo M.", "home")}
      <div class="tabs"><button data-tab="p" class="${tab === "p" ? "on" : ""}">Protocolos<small>${cuenta("p")}</small></button><button data-tab="m" class="${tab === "m" ? "on" : ""}">Medicamentos<small>${cuenta("m")}</small></button><button data-tab="x" class="${tab === "x" ? "on" : ""}">Publicar</button></div>
      ${tab === "p" ? `<p class="hint">Un protocolo solo se muestra como "autorizado" si lo apruebas Y también apruebas cada medicamento que incluye. Si cambio el contenido de un protocolo, vuelve a quedar pendiente.</p>${prot}` : tab === "m" ? meds : pub}`, () => {
      bindTop(); on("[data-tab]", "click", e => vRevision(e.currentTarget.dataset.tab));
      const save = () => guardar(K.revDraft, d);
      document.querySelectorAll(".revctl").forEach(box => {
        const tipo = box.dataset.t, id = box.dataset.id, bucket = tipo === "p" ? d.protocolos : d.medicamentos, rec = () => (bucket[id] = bucket[id] || {});
        box.querySelector(".rvd").onchange = e => { rec().revisado = e.target.checked; save(); };
        box.querySelectorAll("[data-e]").forEach(b => b.onclick = () => { const r = rec(); r.estado = b.dataset.e; r.hash = S.hashes[tipo][id]; r.fecha = new Date().toISOString(); r.revisado = true; save(); vRevision(tab); setTimeout(() => { const el = document.querySelector(`.revctl[data-id="${id}"]`); if (el) { el.closest("details").open = true; el.scrollIntoView({ block: "center" }); } }, 50); });
        box.querySelector(".nota").onchange = e => { rec().nota = e.target.value.trim(); save(); };
        const dd = box.querySelector(".dosisDr"); if (dd) dd.onchange = e => { rec().dosisDr = e.target.value.trim(); save(); };
      });
      on(".pmed", "change", e => { const pid = e.target.dataset.p, r = (d.protocolos[pid] = d.protocolos[pid] || {}); const s = new Set(r.medsDesactivados || []); e.target.checked ? s.delete(e.target.value) : s.add(e.target.value); r.medsDesactivados = [...s]; save(); });
      if (tab === "x") {
        $("#wa").onchange = e => { d.whatsapp = e.target.value.replace(/[^\d]/g, ""); save(); };
        const json = () => JSON.stringify({ version: 1, actualizado: new Date().toISOString(), datos: D.VERSION_DATOS, whatsapp: d.whatsapp || "", protocolos: d.protocolos, medicamentos: d.medicamentos }, null, 1);
        $("#bExp").onclick = () => descargar(new Blob([json()], { type: "application/json" }), "aprobaciones.json");
        $("#bCopy").onclick = async () => { try { await navigator.clipboard.writeText(json()); toast("Copiado ✓"); } catch (e) { toast("No se pudo copiar; usa Descargar."); } };
        $("#bPubl").onclick = async () => { await cargarAprobaciones(); localStorage.removeItem(K.revDraft); toast("Cargado lo publicado."); vRevision("x"); };
        $("#fImp").onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); guardar(K.revDraft, { protocolos: j.protocolos || {}, medicamentos: j.medicamentos || {}, whatsapp: j.whatsapp || "" }); toast("Importado ✓"); vRevision("p"); } catch (er) { toast("Archivo no válido."); } };
      }
    });
  }

  // ───────────────────────── Arranque ─────────────────────────
  function detectarRepo() {
    // En GitHub Pages: https://<organización>.github.io/<repo>/<carpeta>/
    if (/\.github\.io$/.test(location.hostname)) {
      CONFIG.repoOwner = location.hostname.split(".")[0];
      const seg = location.pathname.split("/").filter(Boolean); if (seg.length && /\.html?$/.test(seg[seg.length - 1])) seg.pop();
      if (seg.length) { CONFIG.repoName = seg[0]; CONFIG.repoDir = seg.slice(1).join("/"); }
    }
  }
  // ───────────────────────── Contraseña familiar (la lista de nombres va cifrada) ─────────────────────────
  const LLAVE = "sef1:llave";
  async function abrirFamilias(llaveB64) {
    const F = D.FAMILIAS_CIFRADAS; if (!F) { cargarPersonas(D.FAMILIAS || []); return true; }
    try { const key = await crypto.subtle.importKey("raw", unb64(llaveB64), "AES-GCM", false, ["decrypt"]);
      cargarPersonas(await descifrar(key, F)); return true; } catch (e) { return false; }
  }
  async function llaveDe(clave) {
    const F = D.FAMILIAS_CIFRADAS;
    const base = await crypto.subtle.importKey("raw", enc.encode(clave.trim().toUpperCase().normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
    return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64(F.salt), iterations: F.iter, hash: "SHA-256" }, base, 256)));
  }
  function vClave() {
    let intentos = 0;
    app().innerHTML = `<div class="hero"><img src="icon-192.png" alt="" class="logo"><div><h1>Villas Family Salud</h1><p>App privada de la familia</p></div></div>
      <form class="card form" id="fClave"><h2>🔑 Contraseña de la familia</h2>
        <p>Esta app es solo para nuestra familia. Escribe la contraseña que te dio el Dr. Eduardo M. Solo se pide una vez en este celular.</p>
        <label>Contraseña<input type="password" name="clave" autocomplete="current-password" required></label>
        <label class="chk"><input type="checkbox" id="verClave"> Mostrar</label>
        <button class="btn" type="submit">Entrar</button><p class="pinerr" id="cErr"></p></form>
      <p class="mini">Si no la tienes, pídesela al Dr. Eduardo M. Sin ella la app no muestra nada.</p>`;
    const f = $("#fClave"); $("#verClave").onchange = e => f.clave.type = e.target.checked ? "text" : "password";
    f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector("button"); b.disabled = true; $("#cErr").textContent = "Revisando…";
      const ll = await llaveDe(f.clave.value);
      if (await abrirFamilias(ll)) { localStorage.setItem(LLAVE, ll); await arrancar(); }
      else { intentos++; await new Promise(r => setTimeout(r, Math.min(8000, 600 * intentos))); $("#cErr").textContent = "Contraseña incorrecta."; b.disabled = false; f.clave.select(); } };
  }
  async function arrancar() { await cargarHashes(); vHome(); bienvenida(); }

  async function init() {
    detectarRepo();
    if (!window.crypto || !crypto.subtle) { app().innerHTML = `<div class="card warn">Este navegador no permite cifrar datos. Abre la app desde el enlace https en Chrome, Safari o Edge actualizados.</div>`; return; }
    ["click", "keydown", "touchstart"].forEach(ev => document.addEventListener(ev, () => { if (S.sesion) reiniciarBloqueo(); }, { passive: true }));
    document.addEventListener("visibilitychange", () => { if (document.hidden) S._oculto = Date.now(); else if (S.sesion && S._oculto && Date.now() - S._oculto > 2 * 60000) { bloquear(); toast("Se cerró tu perfil."); } });
    const ll = localStorage.getItem(LLAVE), ok = ll && await abrirFamilias(ll);
    if (ok) { await cargarHashes(); vHome(); } else { if (ll) localStorage.removeItem(LLAVE); vClave(); }
    setTimeout(() => { const sp = $("#splash"); if (sp) { sp.classList.add("hide"); setTimeout(() => sp.remove(), 700); } if (ok) bienvenida(); }, 1600);
    await cargarAprobaciones();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  window.SEF_TEST = { revisionTx, puedoDarle, pdfMeds, vMisMeds, vTrasplante, icsPrev, prevLista, alertaPrevHTML, ir, guardarSesion, evaluar, banderas, resumenPA, pdfNota, pdfRecs, pdfPerfil, estadoPub, S, cargarHashes };
  init();
})();
