/* Salud en Familia — protocolos clínicos y catálogo de medicamentos.
   TODO protocolo y medicamento empieza como "pendiente de revisión".
   Solo se muestra como "autorizado" si el Dr. Eduardo M. lo aprueba en el modo Revisión
   y publica el archivo aprobaciones.json en el repositorio.
   Si cambias el contenido de un protocolo, su huella (hash) cambia y vuelve a quedar pendiente.

   Mini-lenguaje de reglas (campo "si"):
     comorb:<id>   alergia:<id>   med:<id>   edad>=N   peso<N   alcohol   contexto:<id>
*/
window.SEF_DATA = (function () {

  // Lista de familias cifrada con la contraseña familiar (AES-GCM, PBKDF2-SHA256). Sin la contraseña no se puede leer.
  const FAMILIAS = [];
  const FAMILIAS_CIFRADAS = {"salt":"ra0I99XU4qu/gYWhqXBhJg==","iter":310000,"iv":"jzFRs9WWJYvRT0xv","ct":"HQp/SHOL9jC6fJkCXAwi4DBKuZicS78mx11N6rdgwbN++4hGGhLP6/qfCp4zir8CbwkcHDKu+rrbbIxF/lrw3LnDZQu0NcHRpTD9q19Vl1iiwOlI4doda14cH8f33IQjwwsQmKcoBv5mE7Sa2GFAEpWrPO7hd+cDsn/VKDYvK0dNptCf8SXU0JQ81lFdeLPcZi/ml6O11LpjzaytbylgJrvWHI55V2SAOfLKCJG6wRqsjYmNM5edN+7I34VgBlBgd65F74n98g+znHApXZJZZuCTDF7/3/F9sAr7MTdaWxMJy7knotdJ/XT+VpW4Eg6xeLnkgaCVva7+SeNcZ42k2TFDdtCj77kECx0yuFl315ZB7iIFVXOk8AtgvBq4s5AEarPhN2oA4CWCChNzbTmlyCV4/lWtStN5+eO7akvYxoxCEkbQeftEAnyBMEFnqFxSoz8e0JBvdXOXoUV96AhfHcfJ0OjVTPM9t1O0dSPHaps8sprj3x8k88fBptUEAM0ZZ6QCzUDxkgggGNSrgwuNXgTawQVxgnpiiLSXKyu24Xh2UWLoTZPM7Nr0ROIV3jgeitBQ+4bnP+T+2636iw4dAtsLYcW/pTM3/5AS3efIwZcyxs6n63A1yqFqFM2y6l7rjb1qXZX0wzxQJUvQURsMiI4Wq/xIwm86ZPqY5bDXb7vH43AviVjRJ2bM3qAprOO4FAIynpli295HSzeCV9gf9f2qpyUp3JwOHK/EtkTmYgoMVjY4aTPu6P/nna3Md47hUaD4MlNQ7Tnta3j0bkrHY34Ce/Lsi0ReHMqm+uF5BtER50mx0TFijJGvknttuYs2gJiCOaM6/yRvdzblrAXHx9Scxm6L5eKlCqdUMyG0KihKuRka5lHXnfLWW1g6I11H28GPYAl/62ah/NG+BJM6SpXKcGSAKLo9MfQm4nExkzYVwEpx5IknOOsisr7jm5d7gHnVi8IZN6nqCB25aK1VFP0svSapRB+ghGhauZZ/BZ3iZWoFSnnjl4CgRYYpNt20ZYcAXM2BKKgkE+1bTihk9rhuFmo8mumtFqwT0b4DRq4YG54QvzU8ouNFZ5OrpJDcrKlpIa0Oqt7L+CZv8CrvT0lURFvw0VTCfbfEdTtdD/FkDVqhCRUViU1hkNpmR/oAMdtZHPX2e1W6kx4bLHA0YxlZ4MGKJ7FthuQC3t1LRNQNUdlDF8fEgl+qNu68/hie6WaiVITbhCUoO2l4yQZbBqEKGi1RUYJxYR8qaJW/IDzLUbQ15i0lxrhjev3Lu6hax3Kd07ZOK2MHXlW+yJ4l+z6hU3zA8zE86JQFPAoSPK6XEOfgIrblS6FRDgsysixrS+Kyc/T6SwCmmnx8ERpFCjlHZAosR3fcZirzyA=="};

  const COMORBILIDADES = [
    { id: "dm", t: "Diabetes" },
    { id: "hta", t: "Presión alta (hipertensión)" },
    { id: "cardio", t: "Enfermedad del corazón (infarto, insuficiencia cardiaca, arritmia)" },
    { id: "erc", t: "Enfermedad de los riñones (ERC)" },
    { id: "monorreno", t: "Un solo riñón (donador o de nacimiento)" },
    { id: "trasplante", t: "Trasplante de órgano" },
    { id: "inmuno", t: "Inmunosupresión (inmunosupresores, quimioterapia, VIH, esteroides crónicos)" },
    { id: "hepato", t: "Enfermedad del hígado (cirrosis, hepatitis)" },
    { id: "asma", t: "Asma" },
    { id: "epoc", t: "EPOC / enfisema" },
    { id: "ulcera", t: "Úlcera, gastritis o sangrado de estómago previo" },
    { id: "tiroides", t: "Tiroides (hipo o hipertiroidismo)" },
    { id: "coag", t: "Problema de coagulación / sangrado fácil" },
    { id: "glaucoma", t: "Glaucoma" },
    { id: "prostata", t: "Crecimiento de próstata" },
    { id: "epilepsia", t: "Epilepsia / convulsiones" },
    { id: "miastenia", t: "Miastenia gravis" },
    { id: "pie", t: "Pie diabético: amputación o úlcera previa en pies" },
    { id: "cancer", t: "Cáncer (actual o en tratamiento)" },
    { id: "depresion", t: "Depresión / ansiedad" }
  ];

  const ALERGIAS = [
    { id: "paracetamol", t: "Paracetamol" },
    { id: "aine", t: "AINEs (ibuprofeno, naproxeno, diclofenaco, ketorolaco)" },
    { id: "aspirina", t: "Aspirina / salicilatos" },
    { id: "metamizol", t: "Metamizol" },
    { id: "penicilina", t: "Penicilina / amoxicilina" },
    { id: "sulfas", t: "Sulfas" },
    { id: "antihistaminico", t: "Antihistamínicos (loratadina, cetirizina)" },
    { id: "anestesico", t: "Anestésicos locales (procaína, benzocaína)" }
  ];

  // Medicamentos actuales por grupo, con palabras clave para detectar lo que escriban a mano
  const MEDS_ACTUALES = [
    { id: "anticoag", t: "Anticoagulante (warfarina, acenocumarol, rivaroxabán, apixabán, dabigatrán)", k: ["warfarin", "acenocum", "sintrom", "rivaroxab", "xarelto", "apixab", "eliquis", "dabigatr", "pradaxa", "edoxab", "enoxapar", "heparin"] },
    { id: "aspirina", t: "Aspirina diaria (para el corazón)", k: ["aspirina", "acido acetilsalicilico", "ácido acetilsalicílico", "ecotrin", "aas "] },
    { id: "clopidogrel", t: "Clopidogrel / prasugrel / ticagrelor", k: ["clopidogr", "plavix", "prasugr", "ticagrel", "brilinta"] },
    { id: "ieca_ara", t: "Para la presión: enalapril, captopril, losartán, telmisartán, valsartán…", k: ["enalapril", "captopril", "lisinopril", "ramipril", "perindopril", "losart", "valsart", "telmisart", "irbesart", "candesart", "olmesart", "sacubitril", "entresto"] },
    { id: "diuretico", t: "Diurético (hidroclorotiazida, clortalidona, furosemida, espironolactona)", k: ["hidroclorot", "clortalid", "furosem", "espironol", "bumetan", "indapam", "torasem"] },
    { id: "isrs", t: "Antidepresivo (sertralina, fluoxetina, escitalopram, paroxetina, venlafaxina…)", k: ["sertral", "fluoxet", "escitalop", "citalop", "paroxet", "venlafax", "duloxet", "desvenlaf", "fluvoxam"] },
    { id: "corticoide", t: "Esteroide (prednisona, dexametasona, metilprednisolona)", k: ["predniso", "dexametas", "metilpredn", "deflazac", "hidrocortis"] },
    { id: "inmunosupresor", t: "Inmunosupresor (tacrolimus, micofenolato, ciclosporina, azatioprina, sirolimus)", k: ["tacrolim", "micofenol", "cellcept", "ciclospor", "azatiopr", "sirolim", "everolim", "prograf", "advagraf"] },
    { id: "metotrexato", t: "Metotrexato", k: ["metotrex"] },
    { id: "litio", t: "Litio", k: ["litio", "carbolit"] },
    { id: "levotiroxina", t: "Levotiroxina (tiroides)", k: ["levotirox", "eutirox", "tirosint", "synthroid"] },
    { id: "diabetes", t: "Para la diabetes (metformina, insulina, otros)", k: ["metform", "insulin", "glibencl", "glimepir", "sitaglip", "linaglip", "dapaglif", "empaglif", "semaglut", "liraglut", "dulaglut", "pioglit"] },
    { id: "estatina", t: "Para el colesterol (atorvastatina, rosuvastatina…)", k: ["atorvast", "rosuvast", "simvast", "pravast", "pitavast"] }
  ];

  // ───────────────────────── CATÁLOGO DE MEDICAMENTOS ─────────────────────────
  // otc.estado: "probable" = se vende sin receta y la etiqueta revisada no exige receta (confirmar en empaque)
  //             "verificar" = NO pude confirmar el estatus de venta libre: el Dr. debe verificar antes de aprobar
  const AINE_EVITAR = [
    { si: "alergia:aine", motivo: "Alergia a AINEs" },
    { si: "alergia:aspirina", motivo: "Alergia a aspirina (reacción cruzada con AINEs)" },
    { si: "edad>=65", motivo: "65 años o más: evitar AINEs sin indicación médica (Criterios de Beers, AGS 2023)" },
    { si: "comorb:erc", motivo: "Enfermedad renal: los AINEs pueden dañar el riñón" },
    { si: "comorb:monorreno", motivo: "Un solo riñón: los AINEs pueden dañar el riñón" },
    { si: "comorb:trasplante", motivo: "Trasplante: riesgo renal e interacción con inmunosupresores" },
    { si: "comorb:ulcera", motivo: "Úlcera/gastritis/sangrado previo: riesgo de sangrado digestivo" },
    { si: "comorb:cardio", motivo: "Enfermedad del corazón: los AINEs aumentan riesgo de infarto e insuficiencia cardiaca (FDA 2015)" },
    { si: "comorb:asma", motivo: "Asma: algunos pacientes tienen crisis con AINEs" },
    { si: "comorb:coag", motivo: "Problema de coagulación: riesgo de sangrado" },
    { si: "comorb:hepato", motivo: "Enfermedad del hígado: riesgo de sangrado y daño renal" },
    { si: "med:anticoag", motivo: "Tomas anticoagulante: riesgo alto de sangrado" },
    { si: "med:aspirina", motivo: "Tomas aspirina diaria: riesgo de sangrado y menor efecto protector" },
    { si: "med:clopidogrel", motivo: "Tomas antiagregante: riesgo de sangrado" },
    { si: "med:ieca_ara+med:diuretico", motivo: "Tomas IECA/ARA-II junto con diurético: con un AINE se suma riesgo de lesión renal aguda (\"triple whammy\")" },
    { si: "med:isrs", motivo: "Tomas antidepresivo ISRS/IRSN: riesgo de sangrado digestivo" },
    { si: "med:corticoide", motivo: "Tomas esteroide: riesgo de úlcera y sangrado" },
    { si: "med:inmunosupresor", motivo: "Tomas inmunosupresor: riesgo renal" },
    { si: "med:metotrexato", motivo: "Tomas metotrexato: interacción peligrosa" },
    { si: "med:litio", motivo: "Tomas litio: sube los niveles de litio" },
    { si: "contexto:dengue", motivo: "Fiebre/dolor de cuerpo sin causa clara: no usar AINEs mientras no se descarte dengue (OPS 2022)" },
    { si: "contexto:estomago", motivo: "Tienes ardor de estómago o náusea: los antiinflamatorios irritan más el estómago" }
  ];

  // Precauciones (no excluyen): se muestran como "úsalo con cuidado"
  const AINE_PRECAUCION = [
    { si: "comorb:hta", texto: "Hipertensión: puede subir tu presión. Usa la dosis más baja, máximo 3 días, y mídete la presión; si pasa de 140/90 o sube más de lo habitual, suspéndelo y avisa al Dr. (AHA/ACC 2025)." },
    { si: "med:ieca_ara", texto: "Tomas IECA/ARA-II (losartán, enalapril…): máximo 3 días, toma suficiente agua y NO lo uses si tienes diarrea, vómito o comes poco (riesgo renal)." },
    { si: "med:diuretico", texto: "Tomas diurético: máximo 3 días, toma suficiente agua y NO lo uses si estás deshidratado (riesgo renal)." },
    { si: "comorb:dm", texto: "Diabetes: cuida tu hidratación; con diabetes el riñón es más sensible a los antiinflamatorios." }
  ];

  const MEDS = {
    paracetamol: {
      maxMgDia: 3000, minHoras: 6,
      grupo: "analgesico-paracetamol", pros: "Suave con el estómago y los riñones; de elección si hay fiebre.",
      nombre: "Paracetamol (acetaminofén)",
      ejemplos: "Tempra, Tylenol o genérico",
      presentacion: "Tabletas de 500 mg",
      dosis: "500 mg (1 tableta) por toma. Solo si no te funcionó y pesas 50 kg o más: 1 g (2 tabletas)",
      intervalo: "Cada 6 a 8 horas, solo si hay dolor o fiebre (no por horario fijo)",
      maximo: "Límite: 3 g al día (6 tabletas). Casi siempre basta con 1.5–2 g al día (3–4 tabletas); no busques llegar al límite",
      toxica: { alto: true, texto: "Riesgo grave por sobredosis: daño al hígado que NO da síntomas las primeras 24 h. Si de una sola vez tomaste 7.5 g (15 tabletas) o más, o 150 mg por kilo, ve a urgencias aunque te sientas bien: el antídoto (N-acetilcisteína) funciona mejor en las primeras 8 horas. Si tomaste más de 4 g al día, avisa al Dr. hoy mismo." },
      duracion: "Fiebre: máximo 3 días. Dolor: máximo 5 días. Si sigue, consulta.",
      evitar: [
        { si: "alergia:paracetamol", motivo: "Alergia a paracetamol" },
        { si: "comorb:hepato", motivo: "Enfermedad del hígado: la dosis la debe indicar el médico" },
        { si: "contexto:cruda", motivo: "Con alcohol en las últimas 24 h el paracetamol carga más al hígado: en la cruda mejor no" }
      ],
      ajustes: [
        { si: "peso<50", texto: "Pesas menos de 50 kg: máximo 500 mg por toma y 2 g al día." },
        { si: "alcohol", texto: "Tomas alcohol con frecuencia: máximo 2 g al día y no tomes alcohol mientras lo uses (riesgo de daño al hígado)." },
        { si: "med:anticoag", texto: "Tomas anticoagulante: si lo necesitas más de 2–3 días seguidos avisa al Dr. (con warfarina/acenocumarol puede alterar el INR)." }
      ],
      avisos: ["Revisa que ningún otro producto (antigripales, \"compuestos\") contenga paracetamol para no duplicar la dosis."],
      refs: [{ g: "Dart RC et al. Management of Acetaminophen Poisoning in the US and Canada: A Consensus Statement. JAMA Netw Open (doi:10.1001/jamanetworkopen.2023.27739)", a: 2023 },
             { g: "Etiqueta mexicana Tylenol 500 mg (PLM): máx. 8 tabletas/24 h; contraindicado en enfermedad hepática", a: "consultada 2026" },
             { g: "FDA – Advertencia de hepatotoxicidad en etiquetado OTC de acetaminofén", a: 2009 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    ibuprofeno: {
      maxMgDia: 1200, minHoras: 6,
      grupo: "aine", pros: "Mejor para dolor con inflamación (garganta, cólico menstrual, músculo); siempre con comida.",
      nombre: "Ibuprofeno",
      ejemplos: "Advil 200 mg o genérico de 200 mg",
      presentacion: "Tabletas o cápsulas de 200 mg (presentación de venta libre)",
      dosis: "200 mg (1 tableta) con alimentos. Solo si no te funcionó: 400 mg (2 tabletas)",
      intervalo: "Cada 6 a 8 horas si hay dolor",
      maximo: "Límite: 1,200 mg al día (6 tabletas de 200 mg). Usa la dosis más baja que te funcione, el menor tiempo posible",
      toxica: { alto: false, texto: "dolor de estómago, vómito, sangrado digestivo o daño al riñón (más probable si estás deshidratado). Más de 100 mg por kilo de una vez (≈ 30 tabletas en un adulto de 60 kg) es intoxicación: urgencias." },
      duracion: "Máximo 5 días seguidos.",
      evitar: AINE_EVITAR,
      ajustes: AINE_PRECAUCION,
      avisos: ["Siempre con alimentos.", "No lo combines con naproxeno ni otros antiinflamatorios: elige solo uno."],
      refs: [{ g: "FDA – Advertencia reforzada de riesgo cardiovascular de AINEs no aspirina", a: 2015 },
             { g: "AGS Beers Criteria (J Am Geriatr Soc, PMID 37034871)", a: 2023 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    naproxeno: {
      maxMgDia: 660, minHoras: 8,
      grupo: "aine", pros: "Efecto más largo (cada 8–12 h); siempre con comida.",
      nombre: "Naproxeno sódico",
      ejemplos: "Flanax de venta libre (220 o 275 mg)",
      presentacion: "Tabletas de 220 o 275 mg (NO las de 500 o 550 mg)",
      dosis: "1 tableta (220–275 mg) con alimentos",
      intervalo: "Cada 12 horas si hay dolor (cada 8 h solo si es necesario)",
      maximo: "Límite: 660 mg al día (3 tabletas de 220 mg o 2 de 275 mg). Con 2 tabletas al día casi siempre basta",
      toxica: { alto: false, texto: "dolor de estómago, sangrado digestivo o daño al riñón. Dura más en el cuerpo que el ibuprofeno: nunca tomes una dosis extra antes de tiempo." },
      duracion: "Máximo 5 días (la etiqueta mexicana dice \"No se administre por más de 5 días\").",
      evitar: AINE_EVITAR,
      ajustes: AINE_PRECAUCION,
      avisos: ["Siempre con alimentos.", "No lo combines con ibuprofeno: elige solo uno."],
      refs: [{ g: "Etiqueta mexicana Flanax (PLM): no más de 5 días; no en embarazo, lactancia ni <12 años", a: "consultada 2026" },
             { g: "FDA – Advertencia reforzada de riesgo cardiovascular de AINEs no aspirina", a: 2015 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    loratadina: {
      maxMgDia: 10, minHoras: 24,
      grupo: "antihistaminico", pros: "Casi no da sueño; una vez al día.",
      nombre: "Loratadina",
      ejemplos: "Clarityne o genérico",
      presentacion: "Tabletas de 10 mg",
      dosis: "10 mg (1 tableta)",
      intervalo: "Una vez al día",
      maximo: "10 mg al día",
      toxica: { alto: false, texto: "Muy segura. Si te pasas: sueño, dolor de cabeza o pulso rápido. Más de 10 tabletas de una vez: llama al Dr." },
      duracion: "Ronchas: hasta 7 días. Alergia de nariz: si la necesitas más de 2 semanas, consulta.",
      evitar: [
        { si: "comorb:hepato", motivo: "Enfermedad del hígado: requiere ajuste de dosis" },
        { si: "alergia:antihistaminico", motivo: "Alergia a antihistamínicos" }
      ],
      ajustes: [],
      avisos: ["Rara vez da sueño. No la combines con otro antihistamínico."],
      refs: [{ g: "Etiqueta mexicana Clarityne (PLM): 10 mg cada 24 h en ≥12 años", a: "consultada 2026" }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    cetirizina: {
      maxMgDia: 10, minHoras: 24,
      grupo: "antihistaminico", pros: "Actúa un poco más rápido; puede dar sueño.",
      nombre: "Cetirizina",
      ejemplos: "Zyrtec o genérico",
      presentacion: "Tabletas de 10 mg",
      dosis: "10 mg (1 tableta), de preferencia en la noche",
      intervalo: "Una vez al día",
      maximo: "10 mg al día",
      toxica: { alto: false, texto: "Muy segura. Si te pasas: mucho sueño o inquietud. Más de 10 tabletas de una vez: llama al Dr." },
      duracion: "Ronchas: hasta 7 días. Alergia de nariz: si la necesitas más de 2 semanas, consulta.",
      evitar: [
        { si: "comorb:erc", motivo: "Enfermedad renal: requiere ajuste de dosis" },
        { si: "comorb:monorreno", motivo: "Un solo riñón: la dosis puede requerir ajuste según función renal" },
        { si: "comorb:trasplante", motivo: "Trasplante renal: ajuste según función renal" },
        { si: "comorb:hepato", motivo: "Enfermedad del hígado" },
        { si: "alergia:antihistaminico", motivo: "Alergia a antihistamínicos" }
      ],
      ajustes: [{ si: "edad>=65", texto: "65 años o más: empieza con 5 mg (media tableta)." }],
      avisos: ["Da más sueño que la loratadina: no manejes si te da sueño y evita alcohol.", "Elige solo un antihistamínico (loratadina O cetirizina)."],
      refs: [{ g: "Etiqueta mexicana Zyrtec (PLM): 10 mg/día; ajuste si depuración <50 mL/min", a: "consultada 2026" }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    butilhioscina: {
      maxMgDia: 60, minHoras: 6,
      grupo: "antiespasmodico", pros: "Relaja el cólico del intestino.",
      nombre: "Butilhioscina SOLA (antiespasmódico)",
      ejemplos: "Buscapina 10 mg simple — NO \"Buscapina Compositum\" (trae metamizol)",
      presentacion: "Tabletas de 10 mg",
      dosis: "10 mg (1 tableta). Si no hay mejoría en 1 hora, otra tableta",
      intervalo: "Hasta 3 veces al día si hay cólico",
      maximo: "Límite en esta app: 60 mg (6 tabletas) al día; casi siempre bastan 3 (la etiqueta permite hasta 100 mg)",
      toxica: { alto: false, texto: "pulso rápido, boca muy seca, piel caliente y roja, no poder orinar, visión borrosa o confusión. Si pasa, urgencias." },
      duracion: "Máximo 3 días; si sigue el dolor, consulta (lo dice la etiqueta).",
      evitar: [
        { si: "comorb:glaucoma", motivo: "Glaucoma: puede subir la presión del ojo" },
        { si: "comorb:prostata", motivo: "Próstata crecida: puede retener la orina" },
        { si: "comorb:cardio", motivo: "Enfermedad del corazón/arritmia: puede acelerar el pulso" },
        { si: "comorb:miastenia", motivo: "Miastenia gravis (contraindicación de etiqueta)" }
      ],
      ajustes: [],
      avisos: ["Puede dar boca seca, visión borrosa o estreñimiento."],
      refs: [{ g: "Etiqueta mexicana Buscapina 10 mg (PLM, información actualizada): 1–2 tabletas 3–5 veces/día, máx. 10/día; \"si persisten las molestias por más de 3 días, consulte a su médico\"", a: "consultada 2026" }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    bismuto: {
      maxMgDia: 4192, minHoras: 0.5,
      grupo: "salicilato", pros: "Disminuye evacuaciones y retortijones.",
      nombre: "Subsalicilato de bismuto",
      ejemplos: "Pepto-Bismol",
      presentacion: "Suspensión 262 mg/15 mL o tabletas masticables de 262 mg",
      dosis: "524 mg (30 mL o 2 tabletas masticables)",
      intervalo: "Cada 1 a 2 horas solo si sigue la diarrea",
      maximo: "Límite: 8 dosis en 24 horas (etiqueta). Casi siempre bastan 3–4 dosis; no tomes aspirina el mismo día",
      toxica: { alto: true, texto: "Contiene salicilato (pariente de la aspirina): si te pasas da zumbido de oídos, náusea, respiración rápida y confusión. Si oyes zumbido, suspéndelo; si hay respiración rápida o confusión, urgencias." },
      duracion: "Máximo 2 días.",
      evitar: [
        { si: "alergia:aspirina", motivo: "Contiene salicilato (como la aspirina)" },
        { si: "edad<18", motivo: "Menor de 18 años: el salicilato se evita por riesgo de síndrome de Reye" },
        { si: "alergia:aine", motivo: "Alergia a AINEs: posible reacción cruzada con salicilato" },
        { si: "med:anticoag", motivo: "Tomas anticoagulante: el salicilato aumenta el riesgo de sangrado" },
        { si: "med:aspirina", motivo: "Ya tomas aspirina: suma salicilatos" },
        { si: "med:clopidogrel", motivo: "Tomas antiagregante: riesgo de sangrado" },
        { si: "med:metotrexato", motivo: "Interacción con metotrexato" },
        { si: "comorb:erc", motivo: "Enfermedad renal: el bismuto puede acumularse" },
        { si: "comorb:monorreno", motivo: "Un solo riñón: mejor evitar bismuto/salicilato" },
        { si: "comorb:trasplante", motivo: "Trasplante renal" },
        { si: "comorb:coag", motivo: "Problema de coagulación" }
      ],
      ajustes: [],
      avisos: ["Puede poner la lengua y las heces de color negro: es normal y temporal.", "No lo uses si hay sangre en las heces o fiebre alta."],
      refs: [{ g: "ACG Clinical Guideline: Acute Diarrheal Infections in Adults (Riddle MS et al., PMID 27068718)", a: 2016 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    antiacido: {
      grupo: "antiacido", pros: "Alivio inmediato, dura poco.",
      nombre: "Hidróxido de aluminio y magnesio (antiácido)",
      ejemplos: "Melox o genérico",
      presentacion: "Suspensión o tabletas masticables",
      dosis: "10 a 20 mL o 1 a 2 tabletas masticables",
      intervalo: "Al tener agruras: 1 hora después de comer y al acostarte",
      maximo: "No más de 4 tomas al día",
      toxica: { alto: false, texto: "Segura en dosis normales. Usada muchos días o con problema de riñón puede acumular magnesio o aluminio." },
      duracion: "Máximo 2 semanas.",
      evitar: [
        { si: "comorb:erc", motivo: "Enfermedad renal: el aluminio y el magnesio se acumulan" },
        { si: "comorb:monorreno", motivo: "Un solo riñón: mejor evitar magnesio/aluminio sin indicación" },
        { si: "comorb:trasplante", motivo: "Trasplante: interfiere con la absorción de inmunosupresores" },
        { si: "med:inmunosupresor", motivo: "Interfiere con la absorción del inmunosupresor" }
      ],
      ajustes: [{ si: "med:levotiroxina", texto: "Tomas levotiroxina: separa el antiácido al menos 4 horas de ella." }],
      avisos: ["Sepáralo al menos 2 horas de tus otros medicamentos (disminuye su absorción)."],
      refs: [{ g: "ACG Clinical Guideline for the Diagnosis and Management of GERD (Katz PO et al.)", a: 2022 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    omeprazol: {
      maxMgDia: 20, minHoras: 24,
      grupo: "ibp", pros: "Para agruras frecuentes; tarda 1 a 4 días en hacer efecto.",
      nombre: "Omeprazol",
      ejemplos: "Genérico de 20 mg",
      presentacion: "Cápsulas de 20 mg",
      dosis: "20 mg (1 cápsula)",
      intervalo: "Una vez al día, 30 minutos antes del desayuno",
      maximo: "20 mg al día",
      toxica: { alto: false, texto: "Muy segura aun con dosis de más. El riesgo está en usarlo meses sin indicación." },
      duracion: "14 días. No repetir más de una vez cada 4 meses sin consultar.",
      evitar: [
        { si: "med:clopidogrel", motivo: "Reduce el efecto del clopidogrel" },
        { si: "med:metotrexato", motivo: "Interacción con metotrexato" },
        { si: "med:inmunosupresor", motivo: "Puede alterar niveles de tacrolimus/micofenolato" }
      ],
      ajustes: [],
      avisos: ["No quita las agruras de inmediato (tarda 1 a 4 días). Para alivio rápido usa el antiácido."],
      refs: [{ g: "ACG Clinical Guideline for the Diagnosis and Management of GERD (Katz PO et al.)", a: 2022 },
             { g: "FDA – Régimen OTC de omeprazol 20 mg por 14 días", a: 2003 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    alkaseltzer: {
      maxMgDia: 1296, minHoras: 6,
      grupo: "salicilato", pros: "Clásico para la cruda: aspirina para el dolor de cabeza + bicarbonato para la acidez.",
      nombre: "Alka-Seltzer (aspirina 324 mg + bicarbonato + ácido cítrico)",
      ejemplos: "Alka-Seltzer efervescente original o lima-limón",
      presentacion: "Tabletas efervescentes (ácido acetilsalicílico 324 mg, bicarbonato de sodio 1.98 g, ácido cítrico 1 g)",
      dosis: "2 tabletas disueltas en un vaso de agua, después de comer algo",
      intervalo: "Una sola toma; si hace falta, una segunda a las 6 horas",
      maximo: "Límite en esta app: 4 tabletas al día (la etiqueta permite más). No lo mezcles con ibuprofeno ni Pepto-Bismol",
      toxica: { alto: true, texto: "Es aspirina: con alcohol en el estómago aumenta el riesgo de gastritis y sangrado. Si vomitas sangre o algo como café molido, o tus heces salen negras, urgencias. Mucha cantidad da zumbido de oídos y respiración rápida (intoxicación por salicilato). Además trae mucho sodio." },
      duracion: "Solo el día de la cruda.",
      evitar: [
        { si: "alergia:aspirina", motivo: "Alergia a aspirina" },
        { si: "alergia:aine", motivo: "Alergia a AINEs (reacción cruzada con aspirina)" },
        { si: "edad<18", motivo: "Menor de 18 años: aspirina se evita por riesgo de síndrome de Reye" },
        { si: "edad>=65", motivo: "65 años o más: aspirina sin indicación aumenta el riesgo de sangrado (Beers 2023)" },
        { si: "contexto:estomago", motivo: "Tienes ardor de estómago o náusea: la aspirina irrita más el estómago" },
        { si: "comorb:ulcera", motivo: "Úlcera o gastritis previa: riesgo de sangrado" },
        { si: "comorb:coag", motivo: "Problema de coagulación" },
        { si: "comorb:erc", motivo: "Enfermedad renal: aspirina y mucho sodio" },
        { si: "comorb:monorreno", motivo: "Un solo riñón: mejor evitar aspirina" },
        { si: "comorb:trasplante", motivo: "Trasplante renal" },
        { si: "comorb:hta", motivo: "Hipertensión: cada dosis trae más de 1 g de sodio" },
        { si: "comorb:cardio", motivo: "Enfermedad del corazón: mucho sodio" },
        { si: "comorb:hepato", motivo: "Enfermedad del hígado: riesgo de sangrado" },
        { si: "comorb:asma", motivo: "Asma: la aspirina puede provocar crisis" },
        { si: "med:anticoag", motivo: "Tomas anticoagulante: riesgo alto de sangrado" },
        { si: "med:aspirina", motivo: "Ya tomas aspirina diaria" },
        { si: "med:clopidogrel", motivo: "Tomas antiagregante: riesgo de sangrado" },
        { si: "med:metotrexato", motivo: "Interacción peligrosa con metotrexato" },
        { si: "med:isrs", motivo: "Tomas antidepresivo ISRS/IRSN: riesgo de sangrado digestivo" },
        { si: "med:corticoide", motivo: "Tomas esteroide: riesgo de úlcera" },
        { si: "contexto:dengue", motivo: "Con fiebre no se usa aspirina hasta descartar dengue" }
      ],
      ajustes: [],
      avisos: ["Siempre después de comer algo.", "No lo combines con ibuprofeno, naproxeno ni Pepto-Bismol (también tiene salicilato)."],
      refs: [{ g: "Etiqueta Alka-Seltzer (Bayer): ácido acetilsalicílico 324 mg + bicarbonato de sodio + ácido cítrico", a: "consultada 2026" },
             { g: "AGS Beers Criteria (J Am Geriatr Soc)", a: 2023 }],
      otc: { estado: "probable", nota: "Se vende en farmacias y tiendas de conveniencia sin receta; no localicé la leyenda COFEPRIS. Venta libre no confirmada formalmente." }
    },
    simeticona: {
      grupo: "antiflatulento", pros: "Ayuda a sacar los gases; casi no se absorbe.",
      nombre: "Simeticona (dimeticona)",
      ejemplos: "Flatoril, Melox Plus (trae antiácido) o genérico de simeticona",
      presentacion: "Tabletas masticables de 40–125 mg o gotas",
      dosis: "80 a 125 mg masticada después de las comidas",
      intervalo: "Después de comer y al acostarte si hay gases",
      maximo: "Límite: 500 mg al día",
      toxica: { alto: false, texto: "Muy segura: no se absorbe. Dosis de más solo dan heces más blandas." },
      duracion: "Hasta 1 semana; si los gases siguen, consulta.",
      evitar: [], ajustes: [],
      avisos: ["Si hay dolor fuerte, vómito o dejas de evacuar y de echar gases, no es para eso: urgencias."],
      refs: [{ g: "AGA Clinical Practice Update on Evaluation and Management of Belching, Abdominal Bloating, and Distention (Moshiree B et al.)", a: 2023 }],
      otc: { estado: "verificar", nota: "Se vende sin receta en farmacias y autoservicios; no localicé la leyenda oficial COFEPRIS. Venta libre NO confirmada." }
    },
    dimenhidrinato: {
      maxMgDia: 200, minHoras: 6,
      grupo: "antihistaminico-sedante", pros: "Previene el mareo en viajes si lo tomas antes de salir.",
      nombre: "Dimenhidrinato",
      ejemplos: "Dramamine 50 mg o genérico",
      presentacion: "Tabletas de 50 mg",
      dosis: "50 mg (1 tableta) 30 a 60 minutos antes del viaje",
      intervalo: "Cada 6 a 8 horas solo si el viaje sigue",
      maximo: "Límite en esta app: 200 mg al día (la etiqueta permite hasta 400 mg)",
      toxica: { alto: true, texto: "Da mucho sueño: NO manejes ni tomes alcohol. En sobredosis da confusión, pulso rápido, alucinaciones y convulsiones: urgencias. Guárdalo lejos de los niños." },
      duracion: "Solo los días del viaje.",
      evitar: [
        { si: "comorb:glaucoma", motivo: "Glaucoma: puede subir la presión del ojo" },
        { si: "comorb:prostata", motivo: "Próstata crecida: puede retener la orina" },
        { si: "edad>=65", motivo: "65 años o más: antihistamínico sedante, riesgo de confusión y caídas (Criterios de Beers, AGS 2023)" },
        { si: "comorb:epoc", motivo: "EPOC: puede espesar las secreciones" },
        { si: "comorb:epilepsia", motivo: "Epilepsia: puede bajar el umbral de convulsiones" }
      ],
      ajustes: [{ si: "med:isrs", texto: "Tomas antidepresivo: puede sumarse el sueño; usa la dosis más baja." }],
      avisos: ["No manejes ni operes maquinaria después de tomarlo.", "No lo combines con alcohol ni con pastillas para dormir."],
      refs: [{ g: "CDC Yellow Book – Motion Sickness", a: 2024 },
             { g: "Etiqueta mexicana Dramamine 50 mg (PLM): 1–2 tabletas c/4–6 h, máx. 8 en 24 h", a: "consultada 2026" },
             { g: "AGS Beers Criteria (J Am Geriatr Soc)", a: 2023 }],
      otc: { estado: "verificar", nota: "Dramamine se vende en farmacias y autoservicios (Bodega Aurrera), pero la página PLM no trae leyenda de venta libre ni de receta. Venta libre NO confirmada." }
    },
    hidrocortisona: {
      grupo: "corticoide-topico", pros: "Calma la comezón y la inflamación de la piel.",
      nombre: "Hidrocortisona 1% crema",
      ejemplos: "Cortizone-10, Nutracort o genérico de 1% (NO cremas con betametasona ni con antibiótico)",
      presentacion: "Crema al 1%",
      dosis: "Capa delgada en la zona afectada",
      intervalo: "2 veces al día",
      maximo: "Solo en zonas pequeñas; no en cara, párpados ni genitales sin indicación",
      toxica: { alto: false, texto: "Usada muchas semanas adelgaza la piel. No la uses más de 7 días ni la tapes con vendaje." },
      duracion: "Máximo 7 días.",
      evitar: [{ si: "contexto:infeccionpiel", motivo: "Si hay pus, costras amarillas u hongos, el esteroide lo empeora" }],
      ajustes: [],
      avisos: ["No la uses en heridas abiertas, ni si sospechas hongos o infección.", "Lávate las manos después de aplicarla."],
      refs: [{ g: "AAAAI/ACAAI – Contact Dermatitis: A Practice Parameter Update (Fonacier L et al.)", a: 2015 }],
      otc: { estado: "verificar", nota: "Hidrocortisona 1% (Cortizone-10, genéricos) se vende en farmacias; no localicé la leyenda COFEPRIS. Venta libre NO confirmada." }
    },
    clotrimazol: {
      grupo: "antimicotico-topico", pros: "Quita los hongos de pies, ingle o piel.",
      nombre: "Clotrimazol 1% crema",
      ejemplos: "Canesten 1% o genérico de clotrimazol 1% (NO combinados con betametasona o gentamicina)",
      presentacion: "Crema al 1%",
      dosis: "Capa delgada en la zona y 2 cm alrededor, con la piel limpia y seca",
      intervalo: "2 veces al día",
      maximo: "Uso solo en piel",
      toxica: { alto: false, texto: "Muy segura en la piel; si se irrita mucho, suspéndela." },
      duracion: "2 a 4 semanas, y 1 semana más después de que se vea bien (si la dejas antes, regresa).",
      evitar: [], ajustes: [{ si: "comorb:dm", texto: "Diabetes: revisa tus pies diario; si hay herida, grieta profunda o enrojecimiento que avanza, consulta." }],
      avisos: ["Las uñas con hongo NO se curan con crema: necesitan valoración."],
      refs: [{ g: "AAFP – Tinea Pedis / Dermatophyte Infections (Ely JW et al., Am Fam Physician)", a: 2014 },
             { g: "Cochrane – Topical treatments for fungal infections of the skin and nails of the foot (Crawford F, Hollis S)", a: 2007 }],
      otc: { estado: "verificar", nota: "Canesten 1% crema se vende en farmacias sin receta habitualmente; Benavides solo dice \"Consulta a tu médico\". Venta libre NO confirmada." }
    },
    terbinafina: {
      grupo: "antimicotico-topico", pros: "Cura más rápido el pie de atleta (1 a 2 semanas).",
      nombre: "Terbinafina 1% crema",
      ejemplos: "Lamisil crema 1% o genérico",
      presentacion: "Crema al 1%",
      dosis: "Capa delgada en la zona afectada, con la piel limpia y seca",
      intervalo: "1 vez al día (2 en la ingle)",
      maximo: "Uso solo en piel",
      toxica: { alto: false, texto: "Muy segura en la piel." },
      duracion: "1 semana en pie de atleta entre los dedos; 1 a 2 semanas en ingle o cuerpo.",
      evitar: [], ajustes: [{ si: "comorb:dm", texto: "Diabetes: revisa tus pies diario; si hay herida o enrojecimiento que avanza, consulta." }],
      avisos: ["No combines dos cremas para hongos: elige una."],
      refs: [{ g: "Etiqueta mexicana Lamisil crema 1% (PLM): 1 vez al día por 1 semana en tinea pedis", a: "consultada 2026" },
             { g: "Cochrane – Topical treatments for fungal infections of the skin and nails of the foot (Crawford F, Hollis S)", a: 2007 }],
      otc: { estado: "verificar", nota: "La etiqueta PLM de Lamisil crema no indica condición de venta. Venta libre NO confirmada." }
    },
    benzoilo: {
      grupo: "acne-topico", pros: "Mata la bacteria del acné; no genera resistencia.",
      nombre: "Peróxido de benzoilo 2.5–5% gel",
      ejemplos: "Benzac AC 2.5% o 5%, o genérico",
      presentacion: "Gel al 2.5% o 5% (empieza con 2.5%)",
      dosis: "Capa delgada en toda la zona con granitos (no solo en cada grano), con la piel limpia y seca",
      intervalo: "1 vez al día en la noche; si a las 2 semanas no irrita, puede ser 2 veces",
      maximo: "Uso solo en piel",
      toxica: { alto: false, texto: "Si te pasas solo irrita y reseca (ardor, descamación). Decolora ropa, toallas y el cabello." },
      duracion: "Necesita 6 a 8 semanas para verse el efecto.",
      evitar: [], ajustes: [],
      avisos: ["Usa crema hidratante \"no comedogénica\" y protector solar.", "Decolora telas: usa una funda vieja."],
      refs: [{ g: "AAD – Guidelines of care for the management of acne vulgaris (Reynolds RV et al., J Am Acad Dermatol)", a: 2024 }],
      otc: { estado: "verificar", nota: "Benzac AC se vende en farmacias; Benavides solo dice \"Consulta a tu médico\". Venta libre NO confirmada." }
    },
    aciclovir_crema: {
      grupo: "antiviral-topico", pros: "Acorta 1 día el fuego labial si lo empiezas al primer hormigueo.",
      nombre: "Aciclovir 5% crema",
      ejemplos: "Zovirax crema o genérico",
      presentacion: "Crema al 5%",
      dosis: "Capa delgada sobre la lesión",
      intervalo: "5 veces al día (cada 3–4 horas despierto)",
      maximo: "Uso solo en la piel del labio; NO dentro de la boca ni en los ojos",
      toxica: { alto: false, texto: "Muy segura en la piel." },
      duracion: "4 a 5 días.",
      evitar: [], ajustes: [],
      avisos: ["Funciona mejor si la empiezas al primer hormigueo o ardor.", "Lávate las manos después; no toques tus ojos."],
      refs: [{ g: "Spruance SL et al. Acyclovir cream for treatment of herpes simplex labialis: two randomized, double-blind, vehicle-controlled trials. Antimicrob Agents Chemother", a: 2002 }],
      otc: { estado: "probable", nota: "Farmacias Benavides la marca como \"Farmacia Receta No Obligatoria\" (Zovirax crema 10 g). Venta libre NO confirmada en COFEPRIS." }
    },
    oximetazolina: {
      grupo: "vasoconstrictor-nasal", pros: "Destapa la nariz y ayuda a parar el sangrado nasal.",
      nombre: "Oximetazolina 0.05% spray nasal",
      ejemplos: "Afrin o genérico de oximetazolina",
      presentacion: "Spray nasal 0.05%",
      dosis: "1 a 2 disparos en cada fosa",
      intervalo: "Cada 12 horas",
      maximo: "Límite: 2 veces al día",
      toxica: { alto: false, texto: "Usarlo más de 3 días causa efecto rebote (la nariz se tapa más). Tragado por un niño es peligroso: guárdalo lejos." },
      duracion: "Máximo 3 días.",
      evitar: [
        { si: "comorb:cardio", motivo: "Enfermedad del corazón: puede subir la presión y el pulso" },
        { si: "comorb:glaucoma", motivo: "Glaucoma de ángulo cerrado" },
        { si: "comorb:tiroides", motivo: "Hipertiroidismo: puede acelerar el corazón" }
      ],
      ajustes: [{ si: "comorb:hta", texto: "Hipertensión: puede subir tu presión; máximo 2 días y mídela." }],
      avisos: ["NO más de 3 días seguidos (efecto rebote)."],
      refs: [{ g: "AAO-HNS Clinical Practice Guideline: Nosebleed (Epistaxis) (Tunkel DE et al.)", a: 2020 },
             { g: "AAFP – Treatment of the Common Cold (DeGeorge KC et al.)", a: 2019 }],
      otc: { estado: "verificar", nota: "Afrin se vende en farmacias; no localicé la leyenda COFEPRIS. Venta libre NO confirmada." }
    },
    diclofenaco_gel: {
      grupo: "aine-topico", pros: "Antiinflamatorio en la piel: casi no pasa a la sangre (más seguro que en pastilla).",
      nombre: "Diclofenaco gel 1%",
      ejemplos: "Voltaren Emulgel 1% o genérico de gel al 1%",
      presentacion: "Gel al 1%",
      dosis: "Una tira de 2 a 4 g sobre la zona, frotando suave",
      intervalo: "3 a 4 veces al día",
      maximo: "Límite: 4 veces al día; no en piel lastimada",
      toxica: { alto: false, texto: "Muy poca absorción. No lo cubras con vendaje apretado ni lo uses en piel rota." },
      duracion: "Máximo 7 días.",
      evitar: [
        { si: "alergia:aine", motivo: "Alergia a AINEs" },
        { si: "alergia:aspirina", motivo: "Alergia a aspirina (reacción cruzada)" }
      ],
      ajustes: [{ si: "comorb:monorreno", texto: "Un solo riñón: el gel pasa muy poco a la sangre, pero úsalo en zona pequeña y máximo 5 días; consulta al Dr. si lo necesitas más." },
                { si: "comorb:erc", texto: "Enfermedad renal: úsalo solo en zona pequeña y máximo 5 días; consulta al Dr." }],
      avisos: ["Lávate las manos después.", "No te expongas al sol en la zona tratada."],
      refs: [{ g: "ACP/AAFP – Nonpharmacologic and Pharmacologic Management of Acute Pain From Non–Low Back, Musculoskeletal Injuries in Adults (Qaseem A et al.)", a: 2020 }],
      otc: { estado: "verificar", nota: "Voltaren Emulgel se vende en farmacias; no localicé la leyenda COFEPRIS. Venta libre NO confirmada." }
    },
    benzocaina: {
      grupo: "anestesico-oral", pros: "Adormece la llaga o la garganta por un rato.",
      nombre: "Benzocaína (gel oral o pastillas)",
      ejemplos: "Gel oral con benzocaína para aftas, o pastillas para garganta con benzocaína",
      presentacion: "Gel oral 7.5–20% o pastillas",
      dosis: "Gel: un poco sobre la llaga con un cotonete. Pastilla: 1 disuelta en la boca",
      intervalo: "Hasta 4 veces al día",
      maximo: "Límite: 4 aplicaciones al día",
      toxica: { alto: true, texto: "Rara vez causa metahemoglobinemia (labios y piel azulados, falta de aire, cansancio): si pasa, urgencias. Nunca en menores de 2 años." },
      duracion: "Máximo 7 días.",
      evitar: [{ si: "alergia:anestesico", motivo: "Alergia a anestésicos locales (benzocaína)" }],
      ajustes: [],
      avisos: ["No comas ni bebas caliente mientras la boca esté adormecida."],
      refs: [{ g: "FDA – Advertencia sobre metahemoglobinemia con productos de benzocaína oral", a: 2018 }],
      otc: { estado: "verificar", nota: "Hay geles y pastillas con benzocaína en farmacias; no confirmé la leyenda COFEPRIS de un producto específico. Venta libre NO confirmada." }
    },
    melatonina: {
      grupo: "inductor-sueno", pros: "Ayuda un poco a conciliar el sueño, sobre todo con cambio de horario.",
      nombre: "Melatonina",
      ejemplos: "Melatonina de 1 a 3 mg (en México se vende como suplemento)",
      presentacion: "Tabletas de 1–3 mg",
      dosis: "1 a 3 mg (empieza con la más baja)",
      intervalo: "1 vez, 30 a 60 minutos antes de acostarte",
      maximo: "Límite en esta app: 3 mg por noche",
      toxica: { alto: false, texto: "Segura. Si te pasas: sueño al día siguiente, dolor de cabeza o mareo. No manejes si amaneces somnoliento." },
      duracion: "Máximo 2 semanas.",
      evitar: [{ si: "med:anticoag", motivo: "Tomas anticoagulante: hay reportes de interacción con warfarina" },
               { si: "comorb:epilepsia", motivo: "Epilepsia: evita suplementos sin indicación" }],
      ajustes: [],
      avisos: ["Es un suplemento: la cantidad real varía entre marcas.", "Funciona mejor junto con las medidas de higiene del sueño."],
      refs: [{ g: "AASM – Clinical Practice Guideline for the Pharmacologic Treatment of Chronic Insomnia in Adults (Sateia MJ et al.): sugiere NO usar melatonina en insomnio crónico", a: 2017 }],
      otc: { estado: "verificar", nota: "En México se comercializa como suplemento alimenticio; no es medicamento registrado. Evidencia débil." }
    },
    loperamida: {
      maxMgDia: 8, minHoras: 0,
      grupo: "antidiarreico", pros: "Corta la diarrea líquida rápido; útil si necesitas salir o viajar.",
      nombre: "Loperamida",
      ejemplos: "Imodium 2 mg o genérico de 2 mg",
      presentacion: "Tabletas de 2 mg",
      dosis: "2 mg (1 tableta) después de la primera evacuación líquida; luego 1 tableta después de cada evacuación líquida",
      intervalo: "Solo después de una evacuación líquida (no por horario)",
      maximo: "Límite: 8 mg al día (4 tabletas). Si con 2–3 tabletas ya no hay evacuaciones, no tomes más",
      toxica: { alto: true, texto: "En dosis altas altera el ritmo del corazón (arritmias graves). Nunca pases de 4 tabletas al día. Si sientes palpitaciones o desmayo, urgencias." },
      duracion: "Máximo 2 días. Si sigue la diarrea, consulta.",
      evitar: [
        { si: "contexto:dengue", motivo: "Con fiebre no se usa: puede retener la infección (posible diarrea bacteriana)" },
        { si: "comorb:hepato", motivo: "Enfermedad del hígado: se acumula" },
        { si: "comorb:inmuno", motivo: "Defensas bajas: primero debe valorarte el médico" }
      ],
      ajustes: [{ si: "comorb:cardio", texto: "Enfermedad del corazón: no pases de 2 tabletas al día y avisa al Dr." }],
      avisos: ["NUNCA si hay sangre en la diarrea o fiebre: en esos casos puede empeorar la infección.", "Suspéndela si se te inflama la panza o dejas de evacuar.", "No la combines con subsalicilato de bismuto: elige uno."],
      refs: [{ g: "IDSA – Clinical Practice Guidelines for the Diagnosis and Management of Infectious Diarrhea (Shane AL et al.)", a: 2017 },
             { g: "ACG Clinical Guideline: Acute Diarrheal Infections in Adults (Riddle MS et al., PMID 27068718)", a: 2016 },
             { g: "FDA – Advertencia de eventos cardiacos graves con dosis altas de loperamida", a: 2016 }],
      otc: { estado: "verificar", nota: "Imodium 2 mg aparece como \"Receta no obligatoria\" en Farmacias Benavides, pero la etiqueta PLM del genérico dice \"Su venta requiere receta médica\". NO CONFIRMADO que sea de venta libre: se muestra con esa leyenda." }
    },
    benzonatato: {
      maxMgDia: 600, minHoras: 8,
      grupo: "antitusivo", pros: "Calma la tos seca que no te deja dormir (no quita el ardor de garganta).",
      nombre: "Benzonatato (perlas)",
      ejemplos: "Tesalon/Tesaperl 100 mg o genérico",
      presentacion: "Perlas (cápsulas blandas) de 100 mg",
      dosis: "100 mg (1 perla) TRAGADA ENTERA con agua",
      intervalo: "Cada 8 horas solo si hay tos",
      maximo: "Límite: 600 mg al día (etiqueta). Casi siempre bastan 1–3 perlas al día",
      toxica: { alto: true, texto: "NUNCA la mastiques ni la chupes: adormece la boca y la garganta y puedes atragantarte. La sobredosis (en un niño, aun 1–2 perlas) causa convulsiones y paro cardiaco en menos de 1 hora: guárdalas lejos de los niños." },
      duracion: "Máximo 5–7 días. Si la tos sigue más de 3 semanas, consulta.",
      evitar: [
        { si: "alergia:anestesico", motivo: "Alergia a anestésicos locales (procaína/benzocaína)" }
      ],
      ajustes: [],
      avisos: ["Es para la tos seca o irritativa; si la tos tiene flema, no la cortes.", "Puede dar mareo o sueño."],
      refs: [{ g: "Etiqueta mexicana benzonatato 100 mg (PLM): 1–2 cápsulas c/8 h, máx. 600 mg/día; \"Si persisten las molestias consulte a su médico\"", a: "consultada 2026" },
             { g: "FDA – Advertencia: ingestión accidental de benzonatato en niños menores de 10 años puede ser fatal", a: 2010 },
             { g: "CHEST Expert Panel – Treatment of acute cough due to the common cold (Malesker MA et al.)", a: 2017 }],
      otc: { estado: "verificar", nota: "La etiqueta PLM trae leyenda de venta libre (\"Si persisten las molestias consulte a su médico\") y no dice \"requiere receta\", pero no lo confirmé en COFEPRIS. NO CONFIRMADO que sea de venta libre: se muestra con esa leyenda." }
    },
    fexofenadina: {
      maxMgDia: 180, minHoras: 24,
      grupo: "antihistaminico", pros: "Antihistamínico moderno que NO da sueño: estornudos, comezón y escurrimiento por alergia.",
      nombre: "Fexofenadina",
      ejemplos: "Allegra 120 o 180 mg, o genérico",
      presentacion: "Tabletas de 120 mg o 180 mg",
      dosis: "120 mg (alergia de nariz) o 180 mg (ronchas o síntomas fuertes), con agua",
      intervalo: "Una vez al día",
      maximo: "180 mg al día (etiqueta)",
      toxica: { alto: false, texto: "Es de los antihistamínicos más seguros; tomar más no funciona mejor y puede dar dolor de cabeza, mareo o náusea." },
      duracion: "Alergia: mientras dure la temporada (si la necesitas más de 2 semanas, que el Dr. lo sepa). Gripa: solo 1 a 2 días.",
      evitar: [{ si: "alergia:antihistaminico", motivo: "Alergia a antihistamínicos" }],
      ajustes: [],
      avisos: ["Tómala con agua, no con jugo de naranja, toronja o manzana (le quitan efecto).", "Separa 2 horas de los antiácidos de aluminio o magnesio.", "No la combines con otro antihistamínico (loratadina, cetirizina)."],
      refs: [{ g: "ARIA-EAACI 2024–2025 Parte II: tratamientos orales (antihistamínicos orales sobre montelukast; esteroide nasal sobre antihistamínico oral), Allergy (doi:10.1111/all.70305)", a: 2026 },
             { g: "Etiqueta mexicana Allegra (PLM): 120 o 180 mg una vez al día en ≥12 años; sin ajuste renal ni hepático; separar 2 h de antiácidos", a: "consultada 2026" }],
      otc: { estado: "probable", nota: "Allegra 120/180 mg se vende en farmacias (Benavides, Prixz) sin receta; la ficha PLM no menciona receta, pero no lo confirmé en COFEPRIS." }
    },
    mometasona_nasal: {
      grupo: "esteroide-nasal", pros: "Lo más efectivo para la rinitis alérgica (nariz tapada, moco, estornudos), usado diario.",
      nombre: "Mometasona spray nasal (esteroide nasal)",
      ejemplos: "Dirnelid, Rinelon o genérico de mometasona 50 mcg (alternativa: fluticasona nasal)",
      presentacion: "Spray nasal de 50 mcg por disparo",
      dosis: "2 disparos en cada fosa nasal (200 mcg). Al mejorar, 1 disparo por lado. Apunta hacia la oreja, no hacia el centro de la nariz",
      intervalo: "Una vez al día, todos los días",
      maximo: "Límite: 2 disparos por fosa al día",
      toxica: { alto: false, texto: "Más disparos no funcionan mejor; en exceso reseca la nariz y puede sangrar. A dosis normales casi no pasa a la sangre." },
      duracion: "Empieza a ayudar en 12 h, pero el efecto completo tarda 3 a 7 días: úsalo diario. Si lo necesitas más de 1 mes, que el Dr. lo revise.",
      evitar: [{ si: "comorb:glaucoma", motivo: "Glaucoma: el uso prolongado de esteroides puede subir la presión del ojo; que el Dr. lo indique" }],
      ajustes: [{ si: "comorb:trasplante", texto: "Por tu trasplante, avisa al Dr. antes de usarlo varias semanas." }],
      avisos: ["Si te sangra la nariz, suspéndelo 2–3 días y apunta más hacia afuera.", "Úsalo después del lavado nasal, no antes."],
      refs: [{ g: "ARIA-EAACI 2024–2025 Parte I: tratamientos intranasales (esteroide nasal sobre antihistamínico), Allergy (doi:10.1111/all.70131)", a: 2026 },
             { g: "AAO-HNS – Clinical Practice Guideline: Adult Sinusitis (Rosenfeld RM et al.): esteroide nasal opcional en rinosinusitis aguda", a: 2015 }],
      otc: { estado: "verificar", nota: "Se vende en farmacias (Benavides, Prixz), pero no encontré si requiere receta en México. NO CONFIRMADO que sea de venta libre." }
    },
    lavado_nasal: {
      grupo: "salina", pros: "Limpia moco, alérgenos y virus de la nariz; sin efectos secundarios.",
      nombre: "Lavado nasal con solución salina (agua de mar)",
      ejemplos: "Sterimar, Nasalub o solución salina 0.9% con botella de lavado nasal",
      presentacion: "Spray de agua de mar o botella de lavado nasal",
      dosis: "Spray: 2 a 3 disparos por fosa. Botella: 60 a 120 mL por fosa, con la cabeza inclinada sobre el lavabo",
      intervalo: "2 a 4 veces al día",
      maximo: "Sin límite real",
      duracion: "Mientras dure el moco o la congestión (en alergia se puede usar diario).",
      evitar: [],
      ajustes: [],
      avisos: ["Si lo preparas en casa: 1 taza de agua HERVIDA y enfriada (o purificada) con 1/4 de cucharadita de sal sin yodo y una pizca de bicarbonato. Nunca uses agua de la llave sin hervir.", "Lava la botella después de cada uso."],
      refs: [{ g: "ARIA-EAACI 2024–2025 Parte I: tratamientos intranasales, Allergy (doi:10.1111/all.70131)", a: 2026 },
             { g: "AAO-HNS – Clinical Practice Guideline: Adult Sinusitis (Rosenfeld RM et al.): irrigación salina para alivio", a: 2015 }],
      otc: { estado: "confirmado", nota: "Solución salina / agua de mar: producto de venta libre." }
    },
    clonixinato: {
      maxMgDia: 750, minHoras: 6,
      grupo: "aine", pros: "Analgésico antiinflamatorio muy usado en México para el cólico menstrual; siempre con comida.",
      nombre: "Clonixinato de lisina",
      ejemplos: "Dorixina 125 mg o genérico",
      presentacion: "Comprimidos de 125 mg",
      dosis: "125 mg (1 comprimido) con alimentos. Si no basta: 250 mg (2 comprimidos)",
      intervalo: "Cada 6 a 8 horas si hay dolor",
      maximo: "Límite en esta app: 750 mg al día (la etiqueta indica 1–2 comprimidos cada 6–8 h y no fija máximo)",
      toxica: { alto: false, texto: "Como todo antiinflamatorio: dolor o sangrado de estómago y daño al riñón si te pasas o estás deshidratada." },
      duracion: "Solo los días del cólico (máximo 3 a 5 días).",
      evitar: AINE_EVITAR,
      ajustes: AINE_PRECAUCION,
      avisos: ["Es un antiinflamatorio: NO lo combines con ibuprofeno, naproxeno ni otro AINE.", "Empiézalo al primer síntoma del cólico."],
      refs: [{ g: "Etiqueta mexicana Dorixina (PLM): 1–2 comprimidos c/6–8 h; contraindicado en úlcera, sangrado digestivo, embarazo y lactancia", a: "consultada 2026" },
             { g: "Estudio abierto clonixinato + butilhioscina en dismenorrea, Ginecol Obstet Mex (PMID 9580220)", a: 1998 },
             { g: "ACOG Committee Opinion 760 – Dysmenorrhea and Endometriosis in the Adolescent: AINEs de primera línea", a: 2018 }],
      otc: { estado: "receta", nota: "La etiqueta PLM de Dorixina dice \"Su venta requiere receta médica\". Se incluye solo porque el Dr. Eduardo M. lo pidió para cólico menstrual (10-dic-2026). La evidencia propia es escasa (estudios pequeños y antiguos); ibuprofeno y naproxeno tienen más respaldo." }
    },
    sro: {
      grupo: "sro", pros: "Lo más importante: evita la deshidratación.",
      nombre: "Sales de rehidratación oral (suero oral)",
      ejemplos: "Vida Suero Oral (sobres fórmula OMS) o suero oral listo para tomar (Electrolit) — no refrescos ni bebidas deportivas",
      presentacion: "Sobre para 1 litro",
      dosis: "Disuelve 1 sobre en 1 litro de agua hervida o embotellada",
      intervalo: "Toma 1 a 2 vasos (200–400 mL) después de cada evacuación líquida o vómito, en sorbos",
      maximo: "Según sed; prepara uno nuevo cada 24 horas",
      toxica: { alto: false, texto: "Segura. Prepárala exactamente como dice el sobre: si queda muy concentrada puede subir el sodio." },
      duracion: "Mientras dure la diarrea o el vómito (si pasa de 2–3 días, consulta).",
      evitar: [
        { si: "comorb:erc", motivo: "Enfermedad renal: puede haber restricción de líquidos/sodio/potasio" },
        { si: "comorb:cardio", motivo: "Enfermedad del corazón: puede haber restricción de líquidos/sodio" }
      ],
      ajustes: [],
      avisos: ["Si vomitas, espera 10 minutos y sigue con sorbos pequeños cada 2–3 minutos."],
      refs: [{ g: "ACG Clinical Guideline: Acute Diarrheal Infections in Adults (PMID 27068718)", a: 2016 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    psyllium: {
      grupo: "fibra", pros: "Fibra natural; efecto en 1 a 3 días.",
      nombre: "Psyllium plantago (fibra)",
      ejemplos: "Metamucil o genérico",
      presentacion: "Polvo",
      dosis: "1 cucharada (≈ 3–5 g) en un vaso grande (240 mL) de agua",
      intervalo: "1 a 3 veces al día; empieza con 1 vez al día",
      maximo: "3 tomas al día",
      toxica: { alto: false, texto: "Segura. Tómala siempre con un vaso grande de agua: seca puede atorarse." },
      duracion: "Puede usarse diario; si en 2 semanas no mejoras, consulta.",
      evitar: [],
      ajustes: [{ si: "comorb:dm", texto: "Tienes diabetes: usa la presentación sin azúcar." }],
      avisos: ["Siempre con un vaso completo de agua (riesgo de atragantamiento u obstrucción).", "Sepáralo 2 horas de tus otros medicamentos.", "Al inicio puede dar gases."],
      refs: [{ g: "AGA–ACG Clinical Practice Guideline: Pharmacological Management of Chronic Idiopathic Constipation (Chang L et al.)", a: 2023 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    },
    senosidos: {
      grupo: "laxante", pros: "Efecto en 6 a 12 horas; solo uso corto.",
      nombre: "Senósidos A-B (sen)",
      ejemplos: "Senokot o genérico",
      presentacion: "Tabletas de 8.6 mg",
      dosis: "2 tabletas (17.2 mg)",
      intervalo: "Una vez al día, al acostarte",
      maximo: "No más de 4 tabletas al día",
      toxica: { alto: false, texto: "diarrea y cólicos con pérdida de potasio. No la uses más de 1 semana sin el Dr." },
      duracion: "Máximo 7 días seguidos.",
      evitar: [],
      ajustes: [],
      avisos: ["Puede dar cólicos. No lo uses si hay dolor abdominal fuerte, náusea o vómito."],
      refs: [{ g: "AGA–ACG Clinical Practice Guideline: Pharmacological Management of Chronic Idiopathic Constipation", a: 2023 }],
      otc: { estado: "confirmado", nota: "Venta libre confirmada por el Dr. Eduardo M. (10-dic-2026). Usar solo la presentación indicada." }
    }
  };

  // ───────────────────────── ALARMAS GENERALES (se preguntan siempre, primero) ─────────────────────────
  const ALARMAS_GENERALES = [
    { id: "g_resp", t: "Falta de aire, respiras muy rápido o tienes labios/uñas morados", n: "urgencias" },
    { id: "g_pecho", t: "Dolor, presión u opresión en el pecho", n: "urgencias" },
    { id: "g_neuro", t: "Confusión, mucho sueño, desmayo o convulsión", n: "urgencias" },
    { id: "g_evc", t: "Cara chueca, debilidad o adormecimiento de un lado, o dificultad para hablar", n: "urgencias" },
    { id: "g_sangre", t: "Vómito con sangre, heces negras como chapopote o sangrado abundante por el recto", n: "urgencias" },
    { id: "g_petequias", t: "Manchas rojas o moradas en la piel que no se quitan al presionar", n: "urgencias" },
    { id: "g_hidrata", t: "No puedes tomar líquidos o casi no has orinado en 12 horas", n: "urgencias" },
    { id: "g_grave", t: "Te sientes muy mal, como nunca antes", n: "consulta" }
  ];

  // ───────────────────────── PROTOCOLOS POR SÍNTOMA ─────────────────────────
  // tipo: "otc" (puede dar recomendaciones si no hay alarmas), "medidas" (solo medidas generales),
  //       "consulta" (siempre al Dr.), "urgencias" (siempre urgencias)
  const PROTOCOLOS = [
    {
      id: "garganta", nombre: "Dolor de garganta", icono: "🗣️", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 7,
      caracteristicas: ["Ardor", "Dolor al tragar", "Carraspera", "Ronquera", "Placas blancas"],
      alarmas: [
        { t: "Babeas porque no puedes tragar tu saliva, o haces ruido al respirar", n: "urgencias" },
        { t: "No puedes abrir bien la boca o tienes voz \"de papa caliente\"", n: "urgencias" },
        { t: "Bola dolorosa o hinchazón de un solo lado del cuello o de la garganta", n: "consulta" },
        { t: "Erupción roja en la piel como lija", n: "consulta" }
      ],
      centor: true,
      impresion: "Faringitis aguda probablemente viral (Centor < 3, sin datos de alarma)",
      diferenciales: ["Faringoamigdalitis estreptocócica", "Mononucleosis infecciosa", "Influenza / COVID-19", "Absceso periamigdalino", "Reflujo faringolaríngeo"],
      estudios: ["Prueba rápida de estreptococo o exudado faríngeo si Centor/FeverPAIN alto", "BH y anticuerpos heterófilos si sospecha de mononucleosis"],
      meds: ["paracetamol", "ibuprofeno"],
      noFarm: ["Líquidos tibios abundantes; miel con limón en agua tibia (no en diabetes descontrolada).", "Gárgaras con agua tibia con sal (alivio, evidencia limitada).", "Descanso y no fumar.", "Los antibióticos NO sirven para infecciones virales; solo el médico decide si se necesitan."],
      cuandoConsultar: ["Si a los 3–4 días no mejora o empeora.", "Si aparece fiebre ≥ 38.3 °C con placas de pus.", "Si dura más de 7 días."],
      refs: [{ g: "NICE NG84 – Sore throat (acute): antimicrobial prescribing", a: 2018 },
             { g: "IDSA – Clinical Practice Guideline for Group A Streptococcal Pharyngitis (Shulman ST et al.)", a: 2012 },
             { g: "ACP/CDC – Appropriate Antibiotic Use for Acute Respiratory Tract Infection in Adults (Harris AM et al.)", a: 2016 }]
    },
    {
      id: "resfriado", nombre: "Gripa: moco, nariz tapada, estornudos", icono: "🤧", tipo: "otc",
      duracionMaxDias: 10, intensidadMax: 7,
      caracteristicas: ["Moco transparente", "Moco amarillo/verde", "Nariz tapada", "Estornudos", "Ojos llorosos", "Comezón de nariz u ojos", "Me pasa seguido o por temporadas (polvo, polen, mascotas)", "Con fiebre, dolor de garganta o cuerpo cortado"],
      alarmas: [
        { t: "Hinchazón o enrojecimiento alrededor del ojo, o visión doble", n: "urgencias" },
        { t: "Dolor intenso en cara, frente o dientes de arriba con fiebre", n: "avisar" },
        { t: "Mejoraste y luego empeoraste (\"doble empeoramiento\")", n: "avisar" },
        { t: "Sangrado de nariz que no para en 20 minutos", n: "urgencias" }
      ],
      impresion: "Rinofaringitis aguda (resfriado común) probablemente viral",
      diferenciales: ["Influenza", "COVID-19", "Rinitis alérgica", "Rinosinusitis bacteriana aguda (si > 10 días o doble empeoramiento)"],
      estudios: ["Ninguno de rutina. Prueba de influenza/COVID si hay fiebre y factores de riesgo."],
      meds: ["paracetamol", "ibuprofeno"],
      noFarm: ["Lavados nasales con solución salina (agua de mar) varias veces al día.", "Líquidos abundantes, miel con limón en agua tibia.", "Descanso. Lávate las manos y usa cubrebocas para no contagiar.", "Evita los antigripales combinados con fenilefrina: por vía oral no funciona como descongestionante (FDA 2024).", "No uses antibióticos para la gripa."],
      cuandoConsultar: ["Si dura más de 10 días sin mejorar.", "Si aparece fiebre alta, dolor de oído o de cara intenso.", "Si te falta el aire o silba el pecho."],
      refs: [{ g: "AAFP – Treatment of the Common Cold (DeGeorge KC et al., Am Fam Physician)", a: 2019 },
             { g: "FDA – Propuesta para retirar la fenilefrina oral como descongestionante (no eficaz)", a: 2024 }]
    },
    {
      id: "tos", nombre: "Tos", icono: "😮‍💨", tipo: "otc",
      duracionMaxDias: 21, intensidadMax: 7,
      caracteristicas: ["Seca", "Con flema clara", "Con flema amarilla/verde", "Peor en la noche"],
      alarmas: [
        { t: "Toses o escupes sangre", n: "urgencias" },
        { t: "Silbido en el pecho al respirar", n: "avisar" },
        { t: "Flema con fiebre ≥ 38 °C por más de 3 días", n: "consulta" },
        { t: "Pérdida de peso sin buscarla o sudores en la noche", n: "consulta" }
      ],
      perfilConsulta: ["epoc", "asma", "cardio"],
      impresion: "Tos aguda probablemente por infección viral de vías respiratorias",
      diferenciales: ["Infección respiratoria alta viral", "Bronquitis aguda", "Neumonía (si fiebre persistente, disnea)", "Asma / hiperreactividad", "Reflujo, goteo posnasal", "Tos por IECA (enalapril, captopril)"],
      estudios: ["Ninguno de rutina. Radiografía de tórax si fiebre persistente, disnea o > 3 semanas."],
      meds: ["benzonatato"],
      noFarm: ["Miel: 1 cucharadita sola o en agua tibia con limón, hasta 3 veces al día (si tienes diabetes: máximo 1 al día y contándola; si está descontrolada, no).", "Líquidos abundantes; no fumar.", "La tos aguda dura en promedio 2 a 3 semanas.", "Ningún jarabe tiene evidencia fuerte (CHEST 2017; Llor 2023); la miel es lo que mejor alivia. No uses antibióticos sin indicación.", "Evita antigripales con fenilefrina oral (no funciona) y jarabes con dextrometorfano (como Tukol-D)."],
      cuandoConsultar: ["Si dura más de 3 semanas.", "Si aparece fiebre persistente, falta de aire o dolor de pecho."],
      refs: [{ g: "NICE NG120 – Cough (acute): antimicrobial prescribing (miel, pelargonio y jarabes de venta libre como autocuidado)", a: 2019 },
             { g: "Abuelgasim H et al. – Miel en infección respiratoria alta, revisión sistemática y metaanálisis, BMJ Evid Based Med (doi:10.1136/bmjebm-2020-111336)", a: 2021 },
             { g: "Llor C et al. – Dextrometorfano, ipratropio y miel vs cuidado usual en bronquitis aguda, ECA, Fam Pract (doi:10.1093/fampra/cmac112)", a: 2023 },
             { g: "CHEST Expert Panel – Treatment of acute cough due to the common cold (Malesker MA et al.)", a: 2017 },
             { g: "ERS Guidelines on the diagnosis and treatment of chronic cough in adults and children (Morice AH et al.): tos > 8 semanas = crónica, requiere estudio", a: 2020 }]
    },
    {
      id: "fiebre", nombre: "Fiebre / calentura", icono: "🌡️", tipo: "otc",
      duracionMaxDias: 2, intensidadMax: 10,
      caracteristicas: ["Escalofríos", "Sudoración", "Dolor detrás de los ojos"],
      alarmas: [
        { t: "Cuello rígido o dolor de cabeza muy fuerte con la fiebre", n: "urgencias" },
        { t: "Dolor de panza intenso y continuo, vómito persistente o sangrado de encías/nariz (alarma de dengue)", n: "urgencias" },
        { t: "Escalofríos intensos con temblor", n: "avisar" },
        { t: "Ardor al orinar o dolor en la espalda de un lado", n: "consulta" },
        { t: "Dolor detrás de los ojos, dolor de huesos/articulaciones o ronchas en la piel (posible dengue)", n: "consulta" },
        { t: "Viaje reciente fuera de tu ciudad", n: "avisar" }
      ],
      perfilConsulta: ["cancer", "edad65"],
      contexto: "dengue",
      impresion: "Síndrome febril agudo sin datos de alarma, probablemente viral",
      diferenciales: ["Infección viral respiratoria", "Dengue (área endémica)", "Infección de vías urinarias", "Influenza / COVID-19", "Gastroenteritis"],
      estudios: ["BH con plaquetas", "EGO", "NS1 dengue si fiebre ≤ 5 días y sospecha", "Prueba de influenza/COVID según síntomas"],
      meds: ["paracetamol"],
      noFarm: ["Líquidos abundantes (agua, suero oral).", "Ropa ligera; no te abrigues de más ni uses alcohol en la piel.", "Mide y anota tu temperatura cada 6–8 horas.", "No uses ibuprofeno, naproxeno ni aspirina mientras no se descarte dengue (OPS 2022)."],
      cuandoConsultar: ["Si la fiebre dura 3 días o más.", "Si la temperatura llega a 39.5 °C o más.", "Si aparece cualquier signo de alarma."],
      refs: [{ g: "OPS – Directrices para el diagnóstico clínico y el tratamiento del dengue, el chikunguña y el zika", a: 2022 },
             { g: "CDC – Clinical Features / Management of Dengue (página clínica, revisar fecha vigente)", a: "por verificar" }]
    },
    {
      id: "cefalea", nombre: "Dolor de cabeza", icono: "🤕", tipo: "otc",
      duracionMaxDias: 3, intensidadMax: 7,
      caracteristicas: ["Opresivo (como banda)", "Pulsátil", "De un lado", "Con luz/ruido molesta", "Con náusea"],
      alarmas: [
        { t: "Empezó de golpe y es el peor de tu vida (llegó al máximo en menos de 1 minuto)", n: "urgencias" },
        { t: "Pérdida o alteración de la visión, visión doble, debilidad o adormecimiento", n: "urgencias" },
        { t: "Después de un golpe en la cabeza", n: "urgencias" },
        { t: "Fiebre con cuello rígido", n: "urgencias" },
        { t: "Es un dolor nuevo y tienes más de 50 años", n: "consulta" },
        { t: "Empeora al toser, pujar o acostarte, o te despierta en la noche", n: "consulta" },
        { t: "Es diferente a tus dolores de siempre o empeora día con día", n: "consulta" },
        { t: "Tomas analgésicos para dolor de cabeza 10 días o más al mes", n: "consulta" },
        { t: "Te mediste la presión y está en 180/110 o más", n: "urgencias" }
      ],
      perfilConsulta: ["cancer"],
      impresion: "Cefalea primaria probable (tipo tensional o migraña) sin datos de alarma",
      diferenciales: ["Cefalea tensional", "Migraña", "Cefalea por abuso de analgésicos", "Sinusitis", "Crisis hipertensiva", "Cefalea secundaria (banderas rojas SNOOP)"],
      estudios: ["Ninguno si no hay banderas rojas. Toma de presión arterial."],
      meds: ["paracetamol", "ibuprofeno", "naproxeno"],
      noFarm: ["Descansa en un lugar oscuro y tranquilo.", "Hidrátate, no te saltes comidas, duerme bien.", "Compresas frías o tibias en cuello/frente.", "No uses analgésicos más de 2–3 días por semana (riesgo de cefalea por abuso de medicamentos)."],
      cuandoConsultar: ["Si dura más de 3 días o se repite cada semana.", "Si cambia de características o aparece cualquier signo de alarma."],
      refs: [{ g: "NICE CG150 – Headaches in over 12s: diagnosis and management (actualizada 2021)", a: 2012 },
             { g: "Do TP et al. – Red and orange flags for secondary headaches (SNOOP4), Neurology", a: 2019 }]
    },
    {
      id: "cuerpo", nombre: "Dolor de cuerpo / músculos", icono: "💪", tipo: "otc",
      duracionMaxDias: 5, intensidadMax: 7,
      caracteristicas: ["Cuerpo cortado", "Después de ejercicio", "Por una mala postura"],
      alarmas: [
        { t: "Orina oscura (color refresco de cola) con dolor muscular fuerte", n: "urgencias" },
        { t: "Dolor e hinchazón en una sola pantorrilla", n: "urgencias" },
        { t: "Debilidad real (no puedes levantarte o subir escalones)", n: "consulta" },
        { t: "Empezaste hace poco un medicamento para el colesterol", n: "avisar" }
      ],
      impresion: "Mialgias inespecíficas leves (viral o por esfuerzo) sin datos de alarma",
      diferenciales: ["Síndrome viral (influenza, dengue)", "Sobreesfuerzo muscular", "Miopatía por estatinas", "Rabdomiólisis (descartada clínicamente)"],
      estudios: ["Ninguno de rutina. CPK si dolor intenso, orina oscura o uso de estatina."],
      meds: ["paracetamol", "ibuprofeno"],
      noFarm: ["Reposo relativo, estiramientos suaves.", "Calor local 15–20 minutos.", "Líquidos abundantes."],
      cuandoConsultar: ["Si dura más de 5 días o se acompaña de fiebre persistente."],
      refs: [{ g: "AAFP – Treatment of the Common Cold (analgésicos para síntomas generales)", a: 2019 },
             { g: "OPS – Directrices dengue/chikunguña/zika (evitar AINEs si hay fiebre)", a: 2022 }],
      dudas: ["No hay una guía específica de 'dolor de cuerpo' para automanejo; se basa en guías de resfriado y dengue."]
    },
    {
      id: "lumbalgia", nombre: "Dolor de espalda baja", icono: "🧍", tipo: "otc",
      duracionMaxDias: 14, intensidadMax: 7,
      caracteristicas: ["Al moverte", "Después de cargar algo", "Se va a la pierna"],
      alarmas: [
        { t: "Adormecimiento en genitales o glúteos, no puedes orinar o se te escapa orina/heces", n: "urgencias" },
        { t: "Debilidad que avanza en una o ambas piernas", n: "urgencias" },
        { t: "Después de una caída o golpe fuerte", n: "consulta" },
        { t: "Fiebre", n: "consulta" },
        { t: "Antecedente de cáncer o pérdida de peso sin buscarla", n: "consulta" },
        { t: "Dolor que no se quita en reposo o empeora en la noche", n: "consulta" },
        { t: "Osteoporosis o uso prolongado de esteroides", n: "consulta" },
        { t: "Primer episodio y tienes más de 50 años", n: "consulta" },
        { t: "Dolor que baja por la pierna debajo de la rodilla con adormecimiento", n: "consulta" },
        { t: "Dolor hacia el costado con ardor al orinar o sangre en la orina", n: "consulta" }
      ],
      impresion: "Lumbalgia aguda inespecífica (mecánica) sin banderas rojas",
      diferenciales: ["Lumbalgia mecánica", "Radiculopatía", "Litiasis / pielonefritis", "Fractura vertebral", "Compresión medular / cauda equina (descartada clínicamente)"],
      estudios: ["Ninguno en las primeras 6 semanas sin banderas rojas (no radiografía de rutina)."],
      meds: ["ibuprofeno", "naproxeno"],
      noFarm: ["Mantente activo: caminar ayuda más que el reposo en cama.", "Calor local 15–20 minutos varias veces al día.", "Evita cargar peso unos días."],
      cuandoConsultar: ["Si en 1–2 semanas no mejora.", "Si aparece cualquier signo de alarma."],
      nota: "NICE NG59 no recomienda paracetamol solo para lumbalgia; si no puedes tomar AINEs, consulta al Dr.",
      refs: [{ g: "NICE NG59 – Low back pain and sciatica in over 16s (actualizada 2020)", a: 2016 },
             { g: "ACP – Noninvasive Treatments for Acute, Subacute, and Chronic Low Back Pain (Qaseem A et al.)", a: 2017 }]
    },
    {
      id: "diarrea", nombre: "Diarrea", icono: "🚽", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 7,
      caracteristicas: ["Líquida", "Con moco", "Con retortijones", "Con gases", "Después de un viaje", "Otras personas que comieron lo mismo también"],
      alarmas: [
        { t: "¿Tiene sangre la diarrea (roja o moco con sangre)?", n: "avisar", excluye: ["loperamida"] },
        { t: "Mareo al pararte, boca muy seca u orina muy poca/oscura (deshidratación)", n: "urgencias" },
        { t: "Fiebre de 38 °C o más", n: "avisar", excluye: ["loperamida"] },
        { t: "Dolor de panza intenso", n: "consulta" },
        { t: "Más de 6 evacuaciones al día", n: "avisar" },
        { t: "Tomaste antibióticos en los últimos 3 meses o estuviste hospitalizado", n: "avisar", excluye: ["loperamida"] },
        { t: "Viajaste y tienes fiebre o la diarrea dura más de 3 días", n: "avisar", excluye: ["loperamida"] }
      ],
      impresion: "Diarrea aguda probablemente infecciosa no complicada (no disentérica, sin deshidratación)",
      diferenciales: ["Gastroenteritis viral", "Diarrea bacteriana / por alimentos", "Diarrea por medicamentos (metformina, antibióticos, micofenolato)", "C. difficile (si antibióticos recientes)"],
      estudios: ["Ninguno de rutina en diarrea leve < 7 días. Coprocultivo/PCR si fiebre, sangre, inmunosupresión o > 7 días."],
      medsBase: ["sro"], meds: ["bismuto", "loperamida"],
      noFarm: ["Lo más importante es hidratarte: suero oral en sorbos.", "Come ligero y normal en cuanto toleres (arroz, plátano, pan tostado, caldo); evita grasas, alcohol, café y lácteos si te caen mal.", "Lávate las manos con agua y jabón; no prepares comida para otros.", "No uses antibióticos sin indicación. La loperamida solo se ofrece si NO hay sangre ni fiebre."],
      cuandoConsultar: ["Si dura más de 3 días sin mejorar.", "Si aparece sangre, fiebre o signos de deshidratación."],
      refs: [{ g: "ACG Clinical Guideline: Diagnosis, Treatment, and Prevention of Acute Diarrheal Infections in Adults (Riddle MS et al., PMID 27068718)", a: 2016 },
             { g: "Cochrane – Probiotics for treating acute infectious diarrhoea (Collinson S et al., PMID 33295643): probablemente no cambian la duración", a: 2020 },
             { g: "Guidelines for the prevention and treatment of travelers' diarrhea (Riddle MS et al., J Travel Med, doi:10.1093/jtm/tax026)", a: 2017 },
             { g: "IDSA – Clinical Practice Guidelines for the Diagnosis and Management of Infectious Diarrhea (Shane AL et al.)", a: 2017 }]
    },
    {
      id: "nausea", nombre: "Náusea o vómito", icono: "🤢", tipo: "medidas",
      duracionMaxDias: 1, intensidadMax: 6,
      caracteristicas: ["Solo náusea", "Vómito de comida", "Después de comer"],
      avisarCar: [{ car: "Vómito de comida", t: "tienes vómito: el Dr. Eduardo M. pidió que le avises para ver el origen" }],
      alarmas: [
        { t: "Vomitas todo, incluso agua, por más de 12 horas", n: "urgencias" },
        { t: "Dolor de panza intenso", n: "urgencias" },
        { t: "Después de un golpe en la cabeza o con dolor de cabeza fuerte", n: "urgencias" },
        { t: "Podrías estar embarazada / retraso menstrual", n: "consulta" },
        { t: "Tienes diabetes y la glucosa está alta o usas insulina", n: "consulta" }
      ],
      impresion: "Náusea/vómito agudo leve, probablemente por gastroenteritis o transgresión alimentaria",
      diferenciales: ["Gastroenteritis aguda", "Transgresión alimentaria", "Efecto de medicamentos", "Embarazo", "Cetoacidosis (en diabetes)", "Abdomen agudo (descartado clínicamente)"],
      estudios: ["Ninguno de rutina si cede en 24 h. Glucosa capilar en diabéticos. Prueba de embarazo si aplica."],
      medsBase: ["sro"], meds: [],
      noFarm: ["Sorbos pequeños de suero oral cada 2–3 minutos; aumenta poco a poco.", "Cuando toleres líquidos, come algo ligero (galletas saladas, arroz).", "Evita grasas, olores fuertes y acostarte justo después de comer.", "Esta app no recomienda medicamentos para el vómito: los efectivos requieren receta."],
      cuandoConsultar: ["Si no toleras líquidos en 12–24 horas.", "Si aparece dolor abdominal, fiebre o sangre."],
      refs: [{ g: "ACG Clinical Guideline: Acute Diarrheal Infections in Adults (rehidratación oral)", a: 2016 }],
      dudas: ["No encontré una guía específica de automanejo de náusea/vómito en adultos; solo se dan medidas de hidratación."]
    },
    {
      id: "agruras", nombre: "Agruras, acidez o indigestión", icono: "🔥", tipo: "otc",
      duracionMaxDias: 14, intensidadMax: 7,
      caracteristicas: ["Ardor detrás del pecho", "Sabor ácido", "Llenura rápida", "Peor al acostarte"],
      alarmas: [
        { t: "Tomas antiinflamatorios (ibuprofeno, naproxeno, diclofenaco, aspirina) seguido, o tomaste mucho alcohol estos días", n: "avisar" },
        { t: "El ardor es en el pecho con falta de aire, sudor frío o se va al brazo, cuello o mandíbula", n: "urgencias" },
        { t: "Dificultad o dolor para tragar", n: "consulta" },
        { t: "Pérdida de peso sin buscarla", n: "consulta" },
        { t: "Vómito persistente", n: "avisar" },
        { t: "Tienes 60 años o más y es la primera vez", n: "consulta" },
        { t: "Te han dicho que tienes anemia", n: "consulta" },
        { t: "Ya tomaste omeprazol 14 días y no mejoraste, o te pasa 2+ veces por semana desde hace más de 1 mes", n: "avisar" },
        { t: "Tomas ibuprofeno, naproxeno o aspirina con frecuencia", n: "avisar" }
      ],
      perfilConsulta: ["cardio"],
      impresion: "Pirosis / dispepsia funcional probable, sin datos de alarma",
      diferenciales: ["Enfermedad por reflujo gastroesofágico", "Dispepsia funcional", "Gastritis por AINEs", "Úlcera péptica / H. pylori", "Cardiopatía isquémica (descartar si hay factores de riesgo)", "Colelitiasis"],
      estudios: ["Ninguno si no hay alarmas. Endoscopia si ≥ 60 años o datos de alarma. Prueba de H. pylori si dispepsia persistente."],
      meds: ["antiacido", "omeprazol"],
      noFarm: ["Cena al menos 2–3 horas antes de acostarte.", "Eleva la cabecera de la cama si te da en la noche.", "Si tienes sobrepeso, bajar de peso ayuda (ACG 2022).", "Evita lo que te la provoque (picante, grasa, café, alcohol, refresco) y no fumes."],
      cuandoConsultar: ["Si no mejora en 2 semanas o regresa al suspender.", "Si aparece cualquier signo de alarma."],
      refs: [{ g: "ACG Clinical Guideline for the Diagnosis and Management of GERD (Katz PO et al.)", a: 2022 },
             { g: "ACG and CAG Clinical Guideline: Management of Dyspepsia (Moayyedi PM et al.)", a: 2017 }]
    },
    {
      id: "estrenimiento", nombre: "Estreñimiento", icono: "🧻", tipo: "otc",
      duracionMaxDias: 21, intensidadMax: 6,
      caracteristicas: ["Heces duras", "Pujo", "Sensación de no terminar", "Inflamación"],
      alarmas: [
        { t: "Panza muy inflamada con vómito y sin poder sacar gases", n: "urgencias" },
        { t: "Sangre en las heces", n: "avisar" },
        { t: "Pérdida de peso sin buscarla", n: "consulta" },
        { t: "Tienes 45 años o más y es un cambio reciente en tu forma de evacuar", n: "consulta" },
        { t: "Dolor de panza intenso", n: "consulta" },
        { t: "Más de 7 días sin evacuar", n: "avisar" }
      ],
      impresion: "Estreñimiento funcional / ocasional sin datos de alarma",
      diferenciales: ["Estreñimiento funcional", "Por medicamentos (opioides, calcio, hierro)", "Hipotiroidismo", "Síndrome de intestino irritable", "Neoplasia colorrectal (si datos de alarma)"],
      estudios: ["Ninguno si no hay alarmas. TSH si sospecha de hipotiroidismo. Colonoscopia según edad/alarmas."],
      meds: ["psyllium", "senosidos"],
      noFarm: ["Fibra: frutas, verduras, avena, frijoles (meta 25–30 g/día).", "Agua: 6–8 vasos al día.", "Camina o haz ejercicio diario.", "Ve al baño cuando tengas ganas; no lo pospongas."],
      cuandoConsultar: ["Si en 2 semanas no mejora.", "Si aparece sangre, dolor fuerte o pérdida de peso."],
      refs: [{ g: "AGA–ACG Clinical Practice Guideline: Pharmacological Management of Chronic Idiopathic Constipation (Chang L et al.)", a: 2023 }],
      dudas: ["El polietilenglicol 3350 tiene la mejor evidencia (AGA-ACG 2023) pero no confirmé su estatus de venta libre en México; no se incluyó."]
    },
    {
      id: "colico", nombre: "Cólico / retortijones de panza leves", icono: "🌀", tipo: "otc",
      duracionMaxDias: 2, intensidadMax: 6, perfilConsulta: ["*"],
      caracteristicas: ["Va y viene", "Con gases", "Con diarrea", "Después de comer", "Coincide con mi regla"],
      alarmas: [
        { t: "Dolor que no te deja moverte o panza dura como tabla", n: "urgencias" },
        { t: "Empezó en el ombligo y se pasó a la parte baja derecha", n: "urgencias" },
        { t: "Podrías estar embarazada o tienes retraso menstrual", n: "urgencias" },
        { t: "Dolor continuo por más de 6 horas", n: "consulta" },
        { t: "Fiebre", n: "consulta" },
        { t: "Dolor arriba a la derecha después de comer grasa", n: "consulta" },
        { t: "Ojos o piel amarillos", n: "consulta" },
        { t: "Tienes 60 años o más", n: "avisar" }
      ],
      impresion: "Dolor abdominal tipo cólico leve, inespecífico, sin datos de abdomen agudo",
      diferenciales: ["Gastroenteritis", "Síndrome de intestino irritable", "Cólico biliar", "Apendicitis temprana", "Embarazo ectópico (en mujeres en edad fértil)", "Infección urinaria"],
      estudios: ["Exploración física por el médico. BH, EGO, prueba de embarazo y ultrasonido según hallazgos."],
      meds: ["butilhioscina"],
      noFarm: ["Dieta ligera, líquidos.", "Calor local suave en la panza.", "Si el dolor cambia de lugar, aumenta o se hace continuo, consulta de inmediato."],
      cuandoConsultar: ["Si en 24 horas no mejora o empeora.", "Si aparece cualquier signo de alarma."],
      refs: [{ g: "AAFP – Evaluation of Acute Abdominal Pain in Adults (Cartwright SL, Knudson MP)", a: 2008 },
             { g: "Etiqueta mexicana Buscapina 10 mg (PLM)", a: "consultada 2026" }],
      nota: "Si el cólico es por tu regla, usa mejor la opción 🌸 Cólico menstrual: ahí sí hay antiinflamatorios.",
      dudas: ["Dolor abdominal: con cualquier enfermedad crónica siempre pasa a consulta (indicación del Dr. Eduardo M., dic 2026)."]
    },
    {
      id: "alergia", nombre: "Alergia: estornudos, comezón de nariz u ojos", icono: "🌼", tipo: "otc",
      duracionMaxDias: 28, intensidadMax: 7,
      caracteristicas: ["Comezón de nariz", "Ojos rojos con comezón", "Estornudos en serie", "Con polvo/polen/mascotas"],
      alarmas: [
        { t: "Hinchazón de labios, lengua o garganta", n: "urgencias" },
        { t: "Silbido de pecho o tos que no se quita", n: "avisar" },
        { t: "Síntomas de un solo lado de la nariz, sangrado o pus", n: "consulta" },
        { t: "Dolor de ojo, visión borrosa o molestia con la luz", n: "consulta" }
      ],
      impresion: "Rinitis / rinoconjuntivitis alérgica probable, sin datos de alarma",
      diferenciales: ["Rinitis alérgica", "Resfriado común", "Rinitis no alérgica", "Conjuntivitis viral"],
      estudios: ["Ninguno de inicio. Pruebas de alergia si persistente o difícil de controlar."],
      meds: ["loratadina", "cetirizina"],
      noFarm: ["Lavados nasales con solución salina.", "Evita lo que te la provoca (polvo, mascotas en recámara, humo).", "Compresas frías en los ojos."],
      cuandoConsultar: ["Si necesitas antihistamínico más de 2 semanas.", "Si hay silbido de pecho o falta de aire."],
      nota: "Las guías ponen como primera línea los esteroides nasales (fluticasona, mometasona); no confirmé que sean de venta libre en México, por eso no se incluyen.",
      refs: [{ g: "AAAAI/ACAAI Joint Task Force – Rhinitis 2020: A practice parameter update (Dykewicz MS et al.)", a: 2020 }],
      dudas: ["Esteroide nasal (primera línea en guías): estatus OTC en México no verificado."]
    },
    {
      id: "ronchas", nombre: "Ronchas con comezón", icono: "🔴", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 7,
      caracteristicas: ["Ronchas que van y vienen", "Comezón", "Después de comer algo", "Después de picadura"],
      alarmas: [
        { t: "Hinchazón de labios, lengua o garganta, o dificultad para respirar", n: "urgencias" },
        { t: "Mareo, vómito o desmayo junto con las ronchas", n: "urgencias" },
        { t: "Ampollas, piel que se despega o llagas en boca u ojos", n: "urgencias" },
        { t: "Empezaron con un medicamento nuevo", n: "avisar" },
        { t: "Cada roncha dura más de 24 horas en el mismo lugar o deja moretón", n: "avisar" },
        { t: "Con fiebre o dolor de articulaciones", n: "consulta" }
      ],
      impresion: "Urticaria aguda leve sin datos de anafilaxia",
      diferenciales: ["Urticaria aguda (alimentos, infecciones, picaduras)", "Reacción a medicamento", "Dermatitis de contacto", "Vasculitis urticarial (si ronchas > 24 h)"],
      estudios: ["Ninguno en urticaria aguda leve."],
      meds: ["loratadina", "cetirizina"],
      noFarm: ["Evita lo que sospeches que la causó.", "Compresas frías, ropa holgada, evita agua muy caliente.", "No te rasques."],
      cuandoConsultar: ["Si no mejora en 2–3 días con antihistamínico.", "Si dura más de 7 días o se repite."],
      refs: [{ g: "EAACI/GA²LEN/EuroGuiDerm/APAAACI – International guideline for urticaria (Zuberbier T et al., Allergy)", a: 2022 }]
    },
    {
      id: "dismenorrea", nombre: "Cólico menstrual", icono: "🌸", tipo: "otc", soloSexo: "F",
      duracionMaxDias: 3, intensidadMax: 7,
      caracteristicas: ["Primeros días de la regla", "Dolor bajo vientre", "Se va a la espalda"],
      alarmas: [
        { t: "Podrías estar embarazada o tienes retraso menstrual", n: "urgencias" },
        { t: "Fiebre o flujo vaginal con mal olor", n: "consulta" },
        { t: "Sangrado muy abundante (empapas una toalla cada hora) o coágulos grandes", n: "avisar" },
        { t: "El dolor empezó después de los 25 años o cambió y es más fuerte que antes", n: "avisar" },
        { t: "Dolor en las relaciones sexuales o fuera de la regla", n: "avisar" },
        { t: "Tienes DIU y el dolor es nuevo", n: "avisar" }
      ],
      impresion: "Dismenorrea primaria probable",
      diferenciales: ["Dismenorrea primaria", "Endometriosis", "Miomatosis", "Enfermedad pélvica inflamatoria", "Embarazo / embarazo ectópico"],
      estudios: ["Ninguno si es el patrón habitual. Ultrasonido pélvico si dismenorrea secundaria."],
      meds: ["ibuprofeno", "naproxeno", "paracetamol"],
      noFarm: ["Calor local en el bajo vientre.", "Ejercicio suave.", "Los antiinflamatorios funcionan mejor si se empiezan al primer síntoma."],
      cuandoConsultar: ["Si el dolor no se controla o te impide hacer tus actividades.", "Si aparece cualquier signo de alarma."],
      refs: [{ g: "ACOG Committee Opinion No. 760 – Dysmenorrhea and Endometriosis in the Adolescent", a: 2018 },
             { g: "SOGC Clinical Practice Guideline No. 345 – Primary Dysmenorrhea Consensus (Burnett M, Lemyre M)", a: 2017 }]
    },

    {
      id: "cruda", nombre: "Cruda / resaca (tomé alcohol ayer)", icono: "🍺", tipo: "otc",
      duracionMaxDias: 2, intensidadMax: 9,
      caracteristicas: ["Dolor de cabeza", "Náusea", "Sed / boca seca", "Cansancio", "Me late rápido el corazón"],
      alarmas: [
        { t: "Vómito que no para o no toleras ni agua", n: "urgencias" },
        { t: "Confusión, mucho sueño, no se puede despertar bien o convulsión", n: "urgencias" },
        { t: "Dolor fuerte de panza que se va a la espalda", n: "urgencias" },
        { t: "Mezclaste el alcohol con medicamentos para dormir, ansiedad, dolor fuerte u otras drogas", n: "urgencias" },
        { t: "Tomas alcohol casi diario y ahora tiemblas, sudas o ves cosas raras al no tomar", n: "urgencias" },
        { t: "Tienes diabetes y te sientes tembloroso o sudoroso (posible glucosa baja)", n: "consulta" },
        { t: "La cruda es casi cada semana o te preocupa cuánto tomas", n: "avisar" }
      ],
      perfilConsulta: ["hepato", "cardio", "epilepsia"],
      impresion: "Resaca (cruda) posterior a consumo de alcohol, sin datos de intoxicación grave",
      diferenciales: ["Resaca", "Gastritis aguda por alcohol", "Deshidratación", "Hipoglucemia", "Síndrome de abstinencia (si consumo diario)", "Pancreatitis (si dolor abdominal intenso)"],
      estudios: ["Ninguno si es leve. Glucosa capilar si diabetes."],
      meds: ["ibuprofeno", "alkaseltzer", "antiacido"], medsBase: ["sro"],
      noFarm: ["Hidrátate: agua y suero oral en sorbos frecuentes.", "Come algo ligero con carbohidratos (pan tostado, galletas, fruta, caldo).", "Duerme y descansa: es lo que más ayuda.", "No tomes \"la de la cruda\" (más alcohol): solo retrasa la resaca.", "Para la próxima: come antes de tomar, alterna cada copa con un vaso de agua y prefiere bebidas claras (los destilados oscuros como whisky, ron añejo o tequila reposado dan más cruda)."],
      cuandoConsultar: ["Si a las 24 horas sigues mal.", "Si vomitas sangre o algo como posos de café."],
      refs: [{ g: "Pittler MH et al. Interventions for preventing or treating alcohol hangover: systematic review. BMJ", a: 2005 },
             { g: "Roberts E et al. The efficacy and tolerability of pharmacologically active interventions for alcohol-induced hangover symptomatology: systematic review. Addiction (doi:10.1111/add.15786)", a: 2022 },
             { g: "Wang X et al. Botanical interventions for alcohol hangover: a scoping review. Front Pharmacol (doi:10.3389/fphar.2026.1945900)", a: 2026 }],
      dudas: ["No hay ningún tratamiento con evidencia sólida para la cruda (revisiones 2005, 2022 y 2026). El paracetamol se evita por carga hepática con alcohol reciente (precaución clásica, evidencia limitada).", "Alka-Seltzer = aspirina 324 mg + bicarbonato: comparte bloqueos de AINE/salicilato y tiene mucho sodio. Excluido con ardor/náusea, HTA, ERC, cardiopatía, ≥ 65 y < 18."]
    },
    {
      id: "ivrs", nombre: "Cuadro gripal (infección viral de vías respiratorias altas)", icono: "🤧", tipo: "grupo",
      impresion: "Infección aguda de vías respiratorias altas, probablemente viral",
      meds: ["paracetamol", "ibuprofeno", "naproxeno", "lavado_nasal", "oximetazolina", "fexofenadina", "loratadina"],
      noFarm: ["Líquidos abundantes: agua, caldo, tés tibios.", "Lavados nasales con solución salina (agua de mar) varias veces al día.", "Descanso. Lávate las manos y usa cubrebocas para no contagiar.", "Evita los antigripales combinados con fenilefrina: por vía oral no funciona como descongestionante (FDA 2024).", "No uses antibióticos para la gripa: son virus."],
      cuandoConsultar: ["Si a los 3–4 días no mejora o empeora.", "Si aparece fiebre de 38.5 °C o más, falta de aire o dolor de pecho.", "Si la tos dura más de 3 semanas."],
      refs: [{ g: "AAFP – Treatment of the Common Cold (DeGeorge KC et al., Am Fam Physician)", a: 2019 },
             { g: "NICE NG84 – Sore throat (acute): antimicrobial prescribing", a: 2018 },
             { g: "ACP/CDC – Appropriate Antibiotic Use for Acute Respiratory Tract Infection in Adults (Harris AM et al.)", a: 2016 },
             { g: "Cochrane – Antihistamines for the common cold (De Sutter AI et al., doi:10.1002/14651858.CD009345.pub2)", a: 2015 },
             { g: "Cochrane – Oral antihistamine-decongestant-analgesic combinations for the common cold (De Sutter AI et al., doi:10.1002/14651858.CD004976.pub4)", a: 2022 },
             { g: "Cochrane – Nasal decongestants in monotherapy for the common cold (Deckx L et al.)", a: 2016 },
             { g: "Cochrane – Zinc for prevention and treatment of the common cold (Nault D et al.)", a: 2024 },
             { g: "Cochrane – Antibiotics for the common cold and acute purulent rhinitis (Kenealy T, Arroll B)", a: 2025 }]
    },

    {
      id: "sinusitis", nombre: "Dolor o presión en la cara con moco espeso", icono: "😣", tipo: "otc",
      duracionMaxDias: 10, intensidadMax: 7,
      caracteristicas: ["Presión en frente o mejillas", "Moco espeso amarillo/verde", "Nariz tapada", "Peor al agacharme"],
      alarmas: [
        { t: "Hinchazón o enrojecimiento alrededor del ojo, o ves doble", n: "urgencias" },
        { t: "Dolor de cabeza muy fuerte, cuello rígido o confusión", n: "urgencias" },
        { t: "Fiebre de 39 °C o más con moco espeso por 3 días o más", n: "consulta" },
        { t: "Mejoraste y luego empeoraste de nuevo (\"doble empeoramiento\")", n: "consulta" }
      ],
      perfilConsulta: ["inmuno", "trasplante"],
      impresion: "Rinosinusitis aguda probablemente viral (< 10 días, sin criterios de bacteriana)",
      diferenciales: ["Rinosinusitis viral", "Rinosinusitis bacteriana", "Rinitis alérgica", "Dolor dental referido"],
      estudios: ["Ninguno de rutina. Tomografía solo si complicación o recurrencia."],
      meds: ["paracetamol", "ibuprofeno", "naproxeno", "oximetazolina"],
      noFarm: ["Lavados nasales con solución salina 2 a 3 veces al día.", "Vapor y líquidos."],
      cuandoConsultar: ["Si pasan 10 días sin mejorar.", "Si empeoras después de haber mejorado.", "Si hay fiebre alta con moco espeso."],
      refs: [{ g: "AAO-HNS Clinical Practice Guideline (Update): Adult Sinusitis (Rosenfeld RM et al.)", a: 2015 },
             { g: "IDSA Clinical Practice Guideline for Acute Bacterial Rhinosinusitis (Chow AW et al.)", a: 2012 }]
    },
    {
      id: "ronquera", nombre: "Ronquera o afonía", icono: "🗣️", tipo: "otc",
      duracionMaxDias: 21, intensidadMax: 7,
      caracteristicas: ["Después de gripa", "Después de gritar o cantar", "Con tos"],
      alarmas: [
        { t: "Ruido al respirar (como silbido agudo) o dificultad para respirar", n: "urgencias" },
        { t: "No puedes tragar ni tu saliva", n: "urgencias" },
        { t: "Fumas y la ronquera lleva más de 3 semanas", n: "consulta" },
        { t: "Bolita en el cuello o tosiste sangre", n: "consulta" }
      ],
      impresion: "Laringitis aguda / disfonía funcional probable",
      diferenciales: ["Laringitis viral", "Abuso vocal", "Reflujo laringofaríngeo", "Lesión de cuerda vocal (si > 4 semanas)"],
      estudios: ["Laringoscopia si dura más de 4 semanas o hay alarmas."],
      meds: ["paracetamol"],
      noFarm: ["Reposo de voz: habla poco y sin susurrar (susurrar cansa más).", "Líquidos y vapor."],
      cuandoConsultar: ["Si dura más de 3 semanas (2 si fumas)."],
      refs: [{ g: "AAO-HNS Clinical Practice Guideline: Hoarseness (Dysphonia) (Update) (Stachler RJ et al.)", a: 2018 }]
    },
    {
      id: "cerumen", nombre: "Oído tapado (cerumen)", icono: "👂", tipo: "medidas",
      duracionMaxDias: 14, intensidadMax: 4,
      caracteristicas: ["Oigo menos de un lado", "Sensación de oído lleno", "Después de usar cotonete"],
      alarmas: [
        { t: "Perdiste el oído de golpe (en horas)", n: "urgencias" },
        { t: "Dolor de oído, sale líquido o pus, o hay fiebre", n: "consulta" },
        { t: "Te han operado el oído o tienes el tímpano perforado", n: "consulta" },
        { t: "Tienes diabetes y te duele o supura el oído", n: "consulta" },
        { t: "Zumbido o mareo nuevo", n: "avisar" }
      ],
      perfilConsulta: ["trasplante", "inmuno"],
      impresion: "Tapón de cerumen probable",
      diferenciales: ["Tapón de cerumen", "Disfunción de trompa de Eustaquio", "Otitis media serosa", "Hipoacusia súbita"],
      estudios: ["Otoscopia."],
      meds: [],
      noFarm: ["Nunca metas cotonetes ni objetos: empujan la cera."],
      cuandoConsultar: ["Si en 5 a 7 días de gotas no se destapa: se retira con lavado en consulta."],
      refs: [{ g: "AAO-HNS Clinical Practice Guideline (Update): Earwax (Cerumen Impaction) (Schwartz SR et al.)", a: 2017 }]
    },
    {
      id: "nariz", nombre: "Sangrado de nariz", icono: "🩸", tipo: "otc",
      duracionMaxDias: 1, intensidadMax: 10,
      caracteristicas: ["De un solo lado", "Después de sonarme o picarme", "Aire seco"],
      alarmas: [
        { t: "No para después de 20 minutos de apretar bien la nariz", n: "urgencias" },
        { t: "Sangra mucho, te mareas o la sangre baja por la garganta en cantidad", n: "urgencias" },
        { t: "Fue por un golpe fuerte en la cara o la cabeza", n: "urgencias" },
        { t: "Tomas anticoagulante o tienes problema de coagulación", n: "avisar" },
        { t: "Te pasa seguido (más de 1 vez por semana) o sangras de encías/moretones fáciles", n: "avisar" }
      ],
      impresion: "Epistaxis anterior probable, autolimitada",
      diferenciales: ["Epistaxis anterior (plexo de Kiesselbach)", "Epistaxis posterior", "Crisis hipertensiva", "Coagulopatía / anticoagulación"],
      estudios: ["Toma de presión. BH y tiempos si recurrente."],
      meds: ["oximetazolina"],
      noFarm: ["Siéntate inclinado HACIA ADELANTE (no hacia atrás) y aprieta la parte blanda de la nariz 10 a 15 minutos sin soltar.", "Escupe la sangre, no la tragues.", "Después: no te suenes fuerte ni hagas esfuerzo 24 h; vaselina en la entrada de la nariz si hay resequedad."],
      cuandoConsultar: ["Si regresa en las siguientes horas o te pasa seguido."],
      refs: [{ g: "AAO-HNS Clinical Practice Guideline: Nosebleed (Epistaxis) (Tunkel DE et al.)", a: 2020 }]
    },
    {
      id: "aftas", nombre: "Llagas en la boca (aftas)", icono: "👄", tipo: "otc",
      duracionMaxDias: 14, intensidadMax: 7,
      caracteristicas: ["Una o pocas llagas blancas con borde rojo", "Después de morderme", "Me salen seguido"],
      alarmas: [
        { t: "No puedes tomar líquidos", n: "urgencias" },
        { t: "Muchas llagas con fiebre, o llagas también en ojos o genitales", n: "consulta" },
        { t: "Una llaga que no duele y lleva más de 2 semanas", n: "consulta" },
        { t: "Bajas de peso, diarrea crónica o llagas muy seguido", n: "consulta" }
      ],
      perfilConsulta: ["inmuno", "trasplante"],
      impresion: "Estomatitis aftosa menor probable",
      diferenciales: ["Afta menor", "Trauma", "Herpes oral", "Lesión que no cicatriza (descartar neoplasia si > 2–3 semanas)", "Enfermedad sistémica (celiaquía, EII, Behçet)"],
      estudios: ["Ninguno si es aislada. BH, B12, folato, ferritina si recurrente."],
      meds: ["benzocaina", "paracetamol"],
      noFarm: ["Evita picante, ácido (limón, naranja), salado y cosas duras.", "Enjuague con agua tibia con sal o bicarbonato 3 a 4 veces al día.", "Cepillo suave."],
      cuandoConsultar: ["Si no cierra en 2 semanas."],
      refs: [{ g: "AAFP – Common Oral Lesions: Aphthous Ulcers (Gonsalves WC et al., Am Fam Physician)", a: 2007 },
             { g: "Edgar NR et al. Recurrent Aphthous Stomatitis: A Review. J Clin Aesthet Dermatol", a: 2017 }]
    },
    {
      id: "herpes", nombre: "Fuego o ampollitas en el labio", icono: "💋", tipo: "otc",
      duracionMaxDias: 10, intensidadMax: 7,
      caracteristicas: ["Hormigueo antes de salir", "Ampollitas en grupo", "Ya me había pasado"],
      alarmas: [
        { t: "Las ampollas están cerca del ojo o tienes el ojo rojo", n: "urgencias" },
        { t: "Se extiende a gran parte de la cara o hay fiebre alta", n: "consulta" },
        { t: "Tienes dermatitis atópica (eccema) en la cara", n: "consulta" }
      ],
      perfilConsulta: ["inmuno", "trasplante"],
      impresion: "Herpes labial recurrente probable",
      diferenciales: ["Herpes labial (VHS-1)", "Impétigo", "Afta"],
      estudios: ["Ninguno."],
      meds: ["aciclovir_crema", "paracetamol"],
      noFarm: ["No toques ni revientes las ampollas; lávate las manos.", "No compartas vasos ni besos mientras haya costra.", "Protector solar en labios para prevenir."],
      cuandoConsultar: ["Si no cierra en 10 días o te sale más de 6 veces al año (hay tratamiento preventivo con receta)."],
      refs: [{ g: "Spruance SL et al. Acyclovir cream for herpes labialis: two randomized trials. Antimicrob Agents Chemother", a: 2002 }]
    },
    {
      id: "hemorroides", nombre: "Hemorroides (dolor, comezón o sangrado al evacuar)", icono: "🍑", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 7,
      caracteristicas: ["Sangre roja en el papel", "Comezón", "Bolita que sale al pujar", "Estreñimiento"],
      alarmas: [
        { t: "Sangrado que llena la taza o no para", n: "urgencias" },
        { t: "Bolita muy dolorosa, dura y morada", n: "avisar" },
        { t: "Tienes 45 años o más y es la primera vez que sangras, o cambió tu forma de evacuar", n: "consulta" },
        { t: "Bajas de peso sin buscarlo o sangre mezclada con la heces", n: "consulta" },
        { t: "Fiebre o pus cerca del ano", n: "consulta" }
      ],
      impresion: "Enfermedad hemorroidal probable, no complicada",
      diferenciales: ["Hemorroides internas/externas", "Fisura anal", "Trombosis hemorroidal", "Cáncer colorrectal (si ≥ 45 años o sangrado nuevo)"],
      estudios: ["Exploración anal. Colonoscopia según edad y síntomas."],
      meds: ["psyllium", "paracetamol", "hidrocortisona"],
      noFarm: ["Fibra y agua para evacuar suave.", "Baños de asiento con agua tibia 10–15 min, 2 a 3 veces al día.", "No pujes ni pases mucho tiempo sentado en el baño (no uses el celular ahí)."],
      cuandoConsultar: ["Si en 1 semana no mejora."],
      refs: [{ g: "ASCRS Clinical Practice Guidelines for the Management of Hemorrhoids (Hawkins AT et al.)", a: 2024 }]
    },
    {
      id: "gases", nombre: "Gases o panza inflamada", icono: "🎈", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 6,
      caracteristicas: ["Después de comer", "Con frijoles/refresco/chicle", "Eructos"],
      alarmas: [
        { t: "Dejaste de evacuar y de echar gases, con vómito", n: "urgencias" },
        { t: "Dolor fuerte o panza dura", n: "urgencias" },
        { t: "Bajas de peso sin buscarlo, sangre en heces o tienes 50 años o más y es nuevo", n: "consulta" }
      ],
      impresion: "Meteorismo / distensión abdominal funcional",
      diferenciales: ["Meteorismo", "Síndrome de intestino irritable", "Intolerancia a la lactosa", "Estreñimiento"],
      estudios: ["Ninguno si no hay alarmas."],
      meds: ["simeticona", "butilhioscina"],
      noFarm: ["Come despacio y sin hablar mucho.", "Evita refrescos, chicle, popotes y endulzantes (sorbitol).", "Camina después de comer."],
      cuandoConsultar: ["Si dura más de 1 semana o regresa seguido."],
      refs: [{ g: "AGA Clinical Practice Update on Belching, Abdominal Bloating, and Distention (Moshiree B et al.)", a: 2023 }]
    },
    {
      id: "cuello", nombre: "Dolor de cuello / tortícolis", icono: "🧣", tipo: "otc",
      duracionMaxDias: 14, intensidadMax: 7,
      caracteristicas: ["Amanecí así", "Por mala postura", "No puedo voltear"],
      alarmas: [
        { t: "Fue por un golpe o accidente", n: "urgencias" },
        { t: "Debilidad, hormigueo o adormecimiento en brazos o manos", n: "consulta" },
        { t: "Fiebre con cuello rígido o dolor de cabeza fuerte", n: "urgencias" },
        { t: "Dolor que no te deja dormir o baja de peso", n: "consulta" }
      ],
      impresion: "Cervicalgia mecánica / tortícolis",
      diferenciales: ["Contractura muscular", "Radiculopatía cervical", "Meningitis (si fiebre)"],
      estudios: ["Ninguno si no hay alarmas."],
      meds: ["paracetamol", "ibuprofeno", "naproxeno", "diclofenaco_gel"],
      noFarm: ["Calor local y movimientos suaves.", "Revisa la altura de tu pantalla y tu almohada."],
      cuandoConsultar: ["Si en 2 semanas no mejora."],
      refs: [{ g: "ACP/AAFP – Management of Acute Pain From Non–Low Back, Musculoskeletal Injuries in Adults (Qaseem A et al.)", a: 2020 }]
    },
    {
      id: "tobillo", nombre: "Torcedura de tobillo", icono: "🦶", tipo: "otc",
      duracionMaxDias: 14, intensidadMax: 6,
      caracteristicas: ["Se dobló hacia adentro", "Hinchado", "Moretón"],
      alarmas: [
        { t: "No pudiste dar 4 pasos seguidos al momento del golpe ni ahora", n: "consulta" },
        { t: "Te duele al apretar el hueso de atrás del tobillo (los huesitos de los lados) o la base del dedo chiquito del pie", n: "consulta" },
        { t: "El pie se ve chueco, frío, morado o adormecido", n: "urgencias" },
        { t: "Escuchaste un \"crack\" o sentiste una patada en el talón", n: "consulta" }
      ],
      perfilConsulta: ["coag"],
      impresion: "Esguince de tobillo leve probable (reglas de Ottawa negativas)",
      diferenciales: ["Esguince grado I–II", "Fractura de maléolo o 5.º metatarsiano", "Lesión del tendón de Aquiles"],
      estudios: ["Radiografía solo si reglas de Ottawa positivas."],
      meds: ["paracetamol", "ibuprofeno", "naproxeno", "diclofenaco_gel"],
      noFarm: ["Primeros 2–3 días: protégelo, eleva el pie y hielo envuelto en tela 15–20 min cada 2–3 h.", "Venda elástica sin apretar.", "Apoya el pie en cuanto lo toleres y mueve el tobillo: la movilidad temprana recupera más rápido."],
      cuandoConsultar: ["Si en 5 a 7 días no puedes apoyar o no mejora."],
      refs: [{ g: "Stiell IG et al. Ottawa ankle rules. JAMA (validación)", a: 1993 },
             { g: "Vuurberg G et al. Diagnosis, treatment and prevention of ankle sprains: update of an evidence-based clinical guideline. Br J Sports Med", a: 2018 }]
    },
    {
      id: "orzuelo", nombre: "Perrilla u orzuelo (bolita dolorosa en el párpado)", icono: "👁️", tipo: "otc",
      duracionMaxDias: 10, intensidadMax: 6,
      caracteristicas: ["En el borde del párpado", "Rojo y doloroso", "Con puntito de pus"],
      alarmas: [
        { t: "Todo el párpado o alrededor del ojo está hinchado, rojo y caliente, o hay fiebre", n: "urgencias" },
        { t: "Cambió tu vista, te duele mover el ojo o el ojo está muy rojo", n: "urgencias" },
        { t: "Es una bolita que no duele y lleva semanas", n: "avisar" }
      ],
      impresion: "Orzuelo probable",
      diferenciales: ["Orzuelo", "Chalazión", "Celulitis preseptal/orbitaria", "Blefaritis"],
      estudios: ["Ninguno."],
      meds: ["paracetamol", "ibuprofeno"],
      noFarm: ["Compresas tibias (no calientes) 10–15 minutos, 3 a 4 veces al día.", "NO lo aprietes ni lo revientes.", "Sin maquillaje ni lentes de contacto hasta que se quite."],
      cuandoConsultar: ["Si en 1 a 2 semanas no se quita."],
      refs: [{ g: "AAO Blepharitis Preferred Practice Pattern (American Academy of Ophthalmology)", a: 2023 },
             { g: "Cochrane – Non-surgical interventions for acute internal hordeolum (Lindsley K et al.)", a: 2017 }]
    },
    {
      id: "picadura", nombre: "Picadura de insecto o animal", icono: "🐝", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 7,
      caracteristicas: ["Mosquito", "Abeja o avispa", "Hormiga", "Pulga, chinche o zancudo", "Ciempiés, gusano quemador u otro animal ponzoñoso", "No sé qué fue"],
      avisarCar: [{ car: "No sé qué fue", t: "no sabes qué te picó: que el Dr. vigile la reacción" }, { car: "Ciempiés, gusano quemador u otro animal ponzoñoso", t: "picadura de animal ponzoñoso" }],
      alarmas: [
        { t: "Fue ALACRÁN o araña (viuda negra o violinista)", n: "urgencias" },
        { t: "Hinchazón de labios, lengua o garganta, ronchas por todo el cuerpo, falta de aire o mareo", n: "urgencias" },
        { t: "Muchas picaduras de abeja/avispa (más de 10)", n: "urgencias" },
        { t: "Te picó en la boca o la garganta", n: "urgencias" },
        { t: "Enrojecimiento caliente que crece, con fiebre o pus", n: "consulta" },
        { t: "Garrapata pegada o mancha en forma de diana", n: "avisar" }
      ],
      impresion: "Reacción local a picadura de insecto",
      diferenciales: ["Reacción local", "Reacción local extensa", "Anafilaxia", "Celulitis", "Alacranismo (urgencia)"],
      estudios: ["Ninguno si es local."],
      meds: ["loratadina", "cetirizina", "hidrocortisona", "paracetamol"],
      noFarm: ["Lava con agua y jabón.", "Si quedó el aguijón de abeja, ráspalo con una tarjeta (no lo aprietes con pinzas).", "Hielo envuelto en tela 10 minutos.", "No te rasques."],
      cuandoConsultar: ["Si la zona roja crece después de 48 horas."],
      refs: [{ g: "AAAAI/ACAAI – Stinging insect hypersensitivity: A practice parameter update (Golden DBK et al.)", a: 2016 },
             { g: "NOM-033-SSA2-2011 Vigilancia, prevención y control de la intoxicación por picadura de alacrán (siempre atención médica)", a: 2011 }]
    },
    {
      id: "quemadura", nombre: "Quemadura de sol o quemadura leve", icono: "☀️", tipo: "otc",
      duracionMaxDias: 7, intensidadMax: 6,
      caracteristicas: ["Por el sol", "Con algo caliente", "Piel roja sin ampollas", "Ampollas pequeñas"],
      alarmas: [
        { t: "Ampollas más grandes que la palma de tu mano o piel blanca/negra que no duele", n: "urgencias" },
        { t: "Es en cara, manos, pies, genitales o sobre una articulación", n: "consulta" },
        { t: "Fue por químicos o electricidad", n: "urgencias" },
        { t: "Fiebre, escalofríos, vómito o mareo después del sol (insolación)", n: "consulta" }
      ],
      impresion: "Quemadura de primer grado / superficial probable",
      diferenciales: ["Quemadura de 1.er grado", "Quemadura de 2.º grado superficial", "Insolación"],
      estudios: ["Ninguno si es superficial y pequeña."],
      meds: ["paracetamol", "ibuprofeno"],
      noFarm: ["Agua fresca de la llave (no hielo) por 20 minutos lo antes posible.", "Gel de sábila (aloe) o crema hidratante sin perfume.", "No revientes ampollas; no pongas pasta, mantequilla ni remedios caseros.", "Mucha agua y sombra."],
      cuandoConsultar: ["Si hay signos de infección (pus, rojo que crece, fiebre)."],
      refs: [{ g: "AAFP – Outpatient Burns: Prevention and Care (Lloyd EC et al., Am Fam Physician)", a: 2012 },
             { g: "ISBI Practice Guidelines for Burn Care (Burns)", a: 2016 }]
    },
    {
      id: "dermatitis", nombre: "Irritación de piel por algo que tocó", icono: "🧴", tipo: "otc",
      duracionMaxDias: 14, intensidadMax: 6,
      caracteristicas: ["Después de un producto nuevo", "Por joyería/metal", "Por planta", "Comezón"],
      alarmas: [
        { t: "Hinchazón de cara, labios u ojos, o falta de aire", n: "urgencias" },
        { t: "Ampollas grandes, pus o fiebre", n: "consulta" },
        { t: "Cubre gran parte del cuerpo o los genitales", n: "consulta" }
      ],
      impresion: "Dermatitis de contacto irritativa/alérgica probable",
      diferenciales: ["Dermatitis de contacto", "Dermatitis atópica", "Infección por hongos", "Impétigo"],
      estudios: ["Pruebas de parche si es recurrente."],
      meds: ["hidrocortisona", "loratadina", "cetirizina"],
      noFarm: ["Lava la zona con agua y jabón neutro e identifica y evita lo que la causó.", "Compresas frías.", "Crema hidratante sin perfume."],
      cuandoConsultar: ["Si en 1 a 2 semanas no mejora."],
      refs: [{ g: "AAAAI/ACAAI – Contact Dermatitis: A Practice Parameter Update (Fonacier L et al.)", a: 2015 }]
    },
    {
      id: "hongos", nombre: "Hongos en pies o ingle (comezón y descamación)", icono: "🍄", tipo: "otc",
      duracionMaxDias: 60, intensidadMax: 6,
      caracteristicas: ["Entre los dedos del pie", "En la ingle", "Mancha en forma de anillo", "Mal olor"],
      alarmas: [
        { t: "Tienes diabetes y hay herida, grieta profunda o enrojecimiento que sube por el pie", n: "consulta" },
        { t: "Pus, fiebre o rojo caliente que crece", n: "consulta" },
        { t: "Es en uñas o en el cuero cabelludo", n: "consulta" }
      ],
      perfilConsulta: ["inmuno", "trasplante"],
      impresion: "Tiña pedis / tiña cruris probable",
      diferenciales: ["Tiña", "Candidiasis cutánea", "Eccema", "Psoriasis", "Eritrasma"],
      estudios: ["KOH si duda diagnóstica."],
      meds: ["clotrimazol", "terbinafina"],
      noFarm: ["Seca muy bien entre los dedos y la ingle.", "Calcetines de algodón, cambiarlos diario; chanclas en baños públicos.", "No compartas toallas."],
      cuandoConsultar: ["Si en 2 a 4 semanas no mejora."],
      refs: [{ g: "AAFP – Tinea Pedis / Dermatophyte Infections (Ely JW et al.)", a: 2014 }]
    },
    {
      id: "acne", nombre: "Acné (barros y espinillas)", icono: "🧑", tipo: "otc",
      duracionMaxDias: 3650, intensidadMax: 10,
      caracteristicas: ["Espinillas", "Granitos rojos", "Pocos granitos"],
      alarmas: [
        { t: "Bolas grandes y dolorosas bajo la piel (quistes) o deja cicatrices", n: "consulta" },
        { t: "Te afecta mucho el ánimo", n: "avisar" },
        { t: "Empezó de repente de adulto, con vello o regla irregular", n: "avisar" }
      ],
      impresion: "Acné vulgar leve probable",
      diferenciales: ["Acné vulgar", "Rosácea", "Foliculitis", "Acné por medicamentos/esteroides"],
      estudios: ["Ninguno si es leve."],
      meds: ["benzoilo"],
      noFarm: ["Lava tu cara 2 veces al día con jabón suave.", "No aprietes los granitos (deja manchas y cicatriz).", "Maquillaje y cremas \"no comedogénicos\"; protector solar."],
      cuandoConsultar: ["Si a las 8–12 semanas no mejora (hay tratamientos con receta muy efectivos)."],
      refs: [{ g: "AAD – Guidelines of care for the management of acne vulgaris (Reynolds RV et al.)", a: 2024 }]
    },
    {
      id: "insomnio", nombre: "No puedo dormir (insomnio)", icono: "🌙", tipo: "otc",
      duracionMaxDias: 30, intensidadMax: 10,
      caracteristicas: ["Me cuesta dormirme", "Me despierto en la noche", "Por estrés", "Por cambio de horario/turno"],
      alarmas: [
        { t: "Pensamientos de hacerte daño o de no querer vivir", n: "urgencias" },
        { t: "Tristeza o desánimo casi todos los días por 2 semanas o más", n: "consulta" },
        { t: "Roncas fuerte y te dicen que dejas de respirar", n: "consulta" },
        { t: "Tomas o dejaste alcohol, pastillas para dormir u otras sustancias", n: "consulta" }
      ],
      perfilConsulta: ["depresion"],
      impresion: "Insomnio agudo probable (por estrés o cambio de hábitos)",
      diferenciales: ["Insomnio agudo", "Depresión/ansiedad", "Apnea del sueño", "Insomnio por sustancias o medicamentos"],
      estudios: ["Ninguno de inicio."],
      meds: ["melatonina"],
      noFarm: ["Misma hora para dormir y levantarte, aun en fin de semana.", "Cama solo para dormir: si en 20 min no duermes, levántate y regresa con sueño.", "Nada de pantallas 1 hora antes; cuarto oscuro y fresco.", "Sin café después de las 2 p. m. y sin alcohol para dormir."],
      cuandoConsultar: ["Si dura más de 1 mes o afecta tu día."],
      refs: [{ g: "AASM – Behavioral and psychological treatments for chronic insomnia disorder in adults (Edinger JD et al.)", a: 2021 },
             { g: "AASM – Pharmacologic Treatment of Chronic Insomnia in Adults (Sateia MJ et al.)", a: 2017 }]
    },
    {
      id: "cinetosis", nombre: "Mareo en carro, avión o barco", icono: "🚗", tipo: "otc",
      duracionMaxDias: 3, intensidadMax: 8,
      caracteristicas: ["Para prevenir en un viaje", "Ya me mareé", "Con náusea"],
      alarmas: [
        { t: "El mareo sigue estando quieto en tierra, o el cuarto da vueltas", n: "consulta" },
        { t: "Dolor de cabeza fuerte, ver doble, debilidad o dificultad para hablar", n: "urgencias" }
      ],
      impresion: "Cinetosis",
      diferenciales: ["Cinetosis", "Vértigo periférico", "Migraña vestibular"],
      estudios: ["Ninguno."],
      meds: ["dimenhidrinato"],
      noFarm: ["Siéntate adelante o en el centro (avión: sobre el ala) y mira al horizonte.", "No leas ni veas el celular en el trayecto.", "Comidas ligeras antes; aire fresco.", "Jengibre (té o caramelos) puede ayudar."],
      cuandoConsultar: ["Si necesitas algo para un viaje largo o en barco (hay parches con receta)."],
      refs: [{ g: "CDC Yellow Book – Motion Sickness", a: 2024 }]
    },
    { id: "zoster", nombre: "Culebrilla (herpes zóster): ampollitas en franja de un solo lado", icono: "🔥", tipo: "consulta",
      alarmas: [
        { t: "Está en la frente, la punta de la nariz o cerca del ojo, o el ojo está rojo o duele", n: "urgencias" },
        { t: "Debilidad de la cara, mareo intenso o pérdida de oído", n: "urgencias" },
        { t: "Las ampollas están por todo el cuerpo, no solo en una franja", n: "urgencias" }
      ],
      explica: { que: "La culebrilla es el virus de la varicela que se \"despierta\" años después: da ardor o dolor y luego ampollitas en una franja de UN solo lado del cuerpo.", dura: "Las ampollas se secan en 7 a 10 días y sanan en 2 a 4 semanas; el dolor puede durar más.", tranquilo: "Tiene buen tratamiento: un antiviral con receta (valaciclovir, famciclovir o aciclovir) que funciona mejor si se empieza en las primeras 72 horas desde que salen las ampollas. Por eso mándale tu nota al Dr. Eduardo M. HOY. Mientras: compresas frías, ropa holgada y paracetamol; cubre las ampollas (contagia varicela a quien no la ha tenido, sobre todo embarazadas y bebés)." },
      impresion: "Probable herpes zóster: valorar antiviral (< 72 h de la erupción) y analgesia; descartar afección oftálmica",
      diferenciales: ["Herpes zóster", "Herpes simple zosteriforme", "Dermatitis de contacto", "Impétigo ampolloso", "Picaduras agrupadas"],
      estudios: ["Diagnóstico clínico. Valorar fondo de ojo/oftalmología si hay afección de V1 (frente, punta de nariz)."],
      refs: [{ g: "Cohen JI – Herpes Zoster (Clinical Practice), N Engl J Med (doi:10.1056/NEJMcp1302674): antiviral en < 72 h; valaciclovir 1 g c/8 h × 7 días", a: 2013 },
             { g: "Dworkin RH et al. – Recommendations for the management of herpes zoster, Clin Infect Dis", a: 2007 },
             { g: "CDC – Shingles (Herpes Zoster): Clinical Overview", a: 2024 }] },
    { id: "flujo", nombre: "Comezón o flujo vaginal", icono: "🌷", tipo: "consulta", soloSexo: "F",
      impresion: "Vulvovaginitis: requiere valoración (candidiasis, vaginosis bacteriana o tricomoniasis)", diferenciales: ["Candidiasis vulvovaginal", "Vaginosis bacteriana", "Tricomoniasis", "ITS (clamidia, gonorrea)", "Dermatitis de contacto"],
      explica: { que: "La comezón con flujo blanco grumoso suele ser por hongos (candidiasis), muy común y benigna; pero el flujo con mal olor o de otro color puede ser otra infección que necesita otro tratamiento.", dura: "Con el tratamiento correcto mejora en días.", tranquilo: "Es muy común y tiene tratamiento sencillo; por eso conviene que el Dr. confirme cuál es antes de usar óvulos o cremas." },
      estudios: ["Exploración, pH vaginal y exudado según hallazgos."], refs: [{ g: "CDC – Sexually Transmitted Infections Treatment Guidelines: Vulvovaginal candidiasis", a: 2021 }] },

    // ── Siempre consulta con el Dr. ──
    { id: "oido", nombre: "Dolor de oído", icono: "👂", tipo: "consulta",
      explica: { que: "El dolor de oído puede ser otitis media (detrás del tímpano), otitis externa (del conducto, típica después de nadar) o dolor que viene de dientes o garganta.", dura: "La otitis media muchas veces mejora sola en 2 a 3 días, pero hay que ver el tímpano para decidir.", tranquilo: "Es muy común; se necesita revisar el oído con otoscopio para saber cuál es y si necesita gotas o antibiótico." },
      impresion: "Otalgia: requiere exploración otoscópica", diferenciales: ["Otitis media aguda", "Otitis externa", "Disfunción de trompa", "Dolor referido (dental, ATM, faringe)"],
      estudios: ["Otoscopia"], refs: [{ g: "NICE NG91 – Otitis media (acute): antimicrobial prescribing", a: 2018 }] },
    { id: "orina", nombre: "Ardor o molestia al orinar", icono: "💧", tipo: "consulta",
      explica: { que: "El ardor al orinar casi siempre es una cistitis (infección de la vejiga), muy común en mujeres.", dura: "Con el antibiótico correcto mejora en 1 a 3 días.", tranquilo: "Es común y se cura fácil, pero necesita antibiótico con receta; si hay fiebre o dolor en la espalda puede ser del riñón y es más urgente." },
      impresion: "Síntomas urinarios bajos: probable infección de vías urinarias", diferenciales: ["Cistitis", "Pielonefritis (si fiebre/dolor lumbar)", "Uretritis / ITS", "Vaginitis", "Litiasis"],
      estudios: ["EGO", "Urocultivo", "Prueba de embarazo si aplica"], refs: [{ g: "IDSA – Guía de cistitis y pielonefritis no complicada en mujeres (actualización en curso)", a: 2011 }] },
    { id: "ojo", nombre: "Ojo rojo o dolor de ojo", icono: "👁️", tipo: "consulta",
      explica: { que: "El ojo rojo casi siempre es conjuntivitis viral o alérgica, benigna; pero algunas causas (dolor fuerte, visión borrosa, mucha luz molesta) pueden dañar la vista.", dura: "La conjuntivitis viral dura 1 a 2 semanas.", tranquilo: "Mientras tanto: lávate las manos seguido, no compartas toallas y no te talles; compresas frías alivian." },
      impresion: "Ojo rojo: requiere valoración", diferenciales: ["Conjuntivitis viral/bacteriana/alérgica", "Hemorragia subconjuntival", "Queratitis", "Glaucoma agudo", "Uveítis"],
      estudios: ["Agudeza visual, exploración con lámpara de hendidura según hallazgos"], refs: [{ g: "AAFP – Red Eye: A Diagnostic Approach (actualizar a revisión vigente)", a: "por verificar" }] },
    { id: "mareo", nombre: "Mareo o vértigo", icono: "💫", tipo: "consulta",
      impresion: "Mareo/vértigo: requiere valoración clínica", diferenciales: ["VPPB", "Neuritis vestibular", "Hipotensión ortostática / deshidratación", "Hipoglucemia", "Arritmia", "EVC de circulación posterior"],
      estudios: ["Presión arterial acostado/de pie, glucosa capilar, ECG según caso"], refs: [{ g: "Evaluación clínica (sin automanejo)", a: "—" }] },
    { id: "herida", nombre: "Herida, quemadura o golpe", icono: "🩹", tipo: "consulta",
      impresion: "Lesión traumática: requiere valoración", diferenciales: ["Contusión", "Esguince", "Fractura", "Herida que requiere sutura", "Quemadura"],
      estudios: ["Radiografía según mecanismo y exploración"], refs: [{ g: "Evaluación clínica (sin automanejo)", a: "—" }] },
    { id: "otro", nombre: "Otro síntoma", icono: "❓", tipo: "consulta",
      impresion: "Síntoma no incluido en los protocolos de la app", diferenciales: ["Requiere interrogatorio y exploración"],
      estudios: ["Según valoración"], refs: [{ g: "Evaluación clínica (sin automanejo)", a: "—" }] },

    // ── Urgencias ──
    { id: "pecho", nombre: "Dolor de pecho", icono: "❤️‍🩹", tipo: "urgencias",
      impresion: "Dolor torácico: descartar síndrome coronario agudo, TEP, disección", diferenciales: ["Síndrome coronario agudo", "Tromboembolia pulmonar", "Disección aórtica", "Neumotórax", "ERGE", "Musculoesquelético"],
      estudios: ["ECG en < 10 min, troponina, radiografía de tórax"], refs: [{ g: "AHA/ACC – Guideline for the Evaluation and Diagnosis of Chest Pain", a: 2021 }] },
    { id: "disnea", nombre: "Falta de aire", icono: "🫁", tipo: "urgencias",
      impresion: "Disnea aguda: requiere valoración urgente", diferenciales: ["Crisis asmática / EPOC exacerbado", "Neumonía", "Insuficiencia cardiaca", "TEP", "Anafilaxia"],
      estudios: ["Oximetría, radiografía de tórax, ECG"], refs: [{ g: "Evaluación urgente (sin automanejo)", a: "—" }] },
    { id: "neuro", nombre: "Debilidad de un lado, cara chueca o no puede hablar", icono: "🧠", tipo: "urgencias",
      impresion: "Déficit neurológico agudo: código EVC", diferenciales: ["EVC isquémico", "EVC hemorrágico", "Hipoglucemia", "Crisis convulsiva / parálisis de Todd"],
      estudios: ["TAC de cráneo urgente, glucosa capilar"], refs: [{ g: "AHA/ASA – Guidelines for the Early Management of Acute Ischemic Stroke", a: 2019 }] },
    { id: "desmayo", nombre: "Desmayo", icono: "😵", tipo: "urgencias",
      impresion: "Síncope: estratificar riesgo", diferenciales: ["Síncope vasovagal", "Hipotensión ortostática", "Arritmia", "Cardiopatía estructural", "Hipoglucemia", "Crisis convulsiva"],
      estudios: ["ECG, glucosa capilar, presión ortostática"], refs: [{ g: "ACC/AHA/HRS – Guideline for the Evaluation and Management of Syncope", a: 2017 }] }
  ];


  // ───────────────────────── DIAGNÓSTICOS PROBABLES ─────────────────────────
  // Cada diagnóstico suma puntos según lo que la persona contestó. Se muestran ordenados con el "por qué".
  // Condiciones: car:<protocolo>:<característica>  sint:<id>  !sint:<id>  fiebre  !fiebre  resp (síntomas respiratorios)
  //   dias>N  dias<=N  inicio:súbito  fertil  edad>=N  edad<N  exudado  ganglios  centor>=N  med:<id>  comorb:<id>  tomado:<texto>
  const DX = {
    garganta: [
      { n: "Faringitis aguda viral", b: 2, pts: [["sint:resfriado", 2, "tiene moco o congestión"], ["sint:tos", 1, "tiene tos"], ["!fiebre", 1, "sin fiebre"]] },
      { n: "Faringoamigdalitis estreptocócica", b: 0, pts: [["centor>=3", 3, "Centor alto"], ["exudado", 1, "placas en anginas"], ["ganglios", 1, "ganglios dolorosos"], ["!sint:tos", 1, "sin tos"]] },
      { n: "Laringitis aguda", b: 0, pts: [["car:garganta:Ronquera", 3, "ronquera"]] },
      { n: "Mononucleosis infecciosa", b: 0, pts: [["exudado", 1, "placas"], ["dias>7", 2, "más de 7 días"], ["edad<30", 1, "persona joven"]] }
    ],
    resfriado: [
      { n: "Rinofaringitis viral (resfriado común)", b: 2, pts: [["sint:garganta", 1, "dolor de garganta"], ["sint:tos", 1, "tos"], ["car:resfriado:Con fiebre, dolor de garganta o cuerpo cortado", 3, "fiebre, garganta o cuerpo cortado"], ["fiebre", 1, "fiebre"]] },
      { n: "Influenza", b: 0, pts: [["fiebre", 2, "fiebre"], ["sint:cuerpo", 2, "dolor de cuerpo"], ["inicio:súbito", 1, "inicio de golpe"]] },
      { n: "Rinitis alérgica", b: 0, pts: [["car:resfriado:Estornudos", 1, "estornudos"], ["car:resfriado:Ojos llorosos", 1, "ojos llorosos"], ["car:resfriado:Comezón de nariz u ojos", 3, "comezón de nariz u ojos"], ["car:resfriado:Me pasa seguido o por temporadas (polvo, polen, mascotas)", 3, "le pasa seguido o con desencadenante"], ["sint:alergia", 3, "comezón de nariz/ojos"]] },
      { n: "Rinosinusitis aguda", b: 0, pts: [["dias>10", 3, "más de 10 días"], ["car:resfriado:Moco amarillo/verde", 1, "moco amarillo/verde"]] }
    ],
    tos: [
      { n: "Infección respiratoria alta viral", b: 2, pts: [["sint:resfriado", 1, "moco/congestión"], ["sint:garganta", 1, "dolor de garganta"]] },
      { n: "Bronquitis aguda", b: 1, pts: [["car:tos:Con flema amarilla/verde", 2, "flema"], ["car:tos:Con flema clara", 1, "flema"], ["dias>7", 1, "más de una semana"]] },
      { n: "Tos posviral / hiperreactividad bronquial", b: 0, pts: [["dias>14", 2, "más de 2 semanas"], ["car:tos:Peor en la noche", 1, "peor en la noche"]] },
      { n: "Tos por IECA (enalapril, captopril)", b: 0, pts: [["med:ieca_ara", 2, "toma IECA/ARA-II"], ["car:tos:Seca", 1, "tos seca"]] },
      { n: "Goteo posnasal o reflujo", b: 0, pts: [["sint:agruras", 2, "agruras"], ["sint:alergia", 1, "alergia nasal"]] }
    ],
    fiebre: [
      { n: "Infección respiratoria viral", b: 1, pts: [["resp", 3, "síntomas respiratorios"]] },
      { n: "Influenza", b: 0, pts: [["sint:cuerpo", 2, "dolor de cuerpo"], ["inicio:súbito", 1, "inicio de golpe"], ["sint:tos", 1, "tos"]] },
      { n: "Dengue", b: 0, pts: [["sint:cuerpo", 2, "dolor de cuerpo"], ["car:fiebre:Dolor detrás de los ojos", 2, "dolor detrás de los ojos"], ["sint:cefalea", 1, "dolor de cabeza"], ["!resp", 1, "sin síntomas respiratorios"]] },
      { n: "Gastroenteritis aguda", b: 0, pts: [["sint:diarrea", 3, "diarrea"], ["sint:nausea", 1, "náusea/vómito"]] },
      { n: "Infección de vías urinarias", b: 0, pts: [["sint:orina", 3, "ardor al orinar"]] }
    ],
    cefalea: [
      { n: "Cefalea tensional", b: 1, pts: [["car:cefalea:Opresivo (como banda)", 3, "dolor opresivo"], ["!car:cefalea:Con náusea", 1, "sin náusea"]] },
      { n: "Migraña", b: 0, pts: [["car:cefalea:Pulsátil", 2, "pulsátil"], ["car:cefalea:De un lado", 2, "de un lado"], ["car:cefalea:Con luz/ruido molesta", 2, "molesta la luz/ruido"], ["car:cefalea:Con náusea", 2, "náusea"]] },
      { n: "Cefalea asociada a infección viral", b: 0, pts: [["fiebre", 3, "fiebre"], ["resp", 1, "síntomas respiratorios"]] },
      { n: "Cefalea por rinosinusitis", b: 0, pts: [["sint:resfriado", 1, "congestión"], ["dias>7", 1, "varios días"]] }
    ],
    cuerpo: [
      { n: "Síndrome viral (mialgias)", b: 1, pts: [["fiebre", 2, "fiebre"], ["resp", 1, "síntomas respiratorios"], ["car:cuerpo:Cuerpo cortado", 1, "cuerpo cortado"]] },
      { n: "Sobreesfuerzo / contractura muscular", b: 0, pts: [["car:cuerpo:Después de ejercicio", 3, "después de ejercicio"], ["car:cuerpo:Por una mala postura", 3, "mala postura"]] },
      { n: "Mialgia por estatinas", b: 0, pts: [["med:estatina", 2, "toma estatina"]] }
    ],
    lumbalgia: [
      { n: "Lumbalgia mecánica inespecífica", b: 2, pts: [["car:lumbalgia:Al moverte", 1, "duele al moverse"], ["car:lumbalgia:Después de cargar algo", 2, "después de cargar"]] },
      { n: "Radiculopatía lumbar (ciática)", b: 0, pts: [["car:lumbalgia:Se va a la pierna", 3, "se va a la pierna"]] }
    ],
    diarrea: [
      { n: "Diarrea del viajero", b: 0, pts: [["car:diarrea:Después de un viaje", 5, "después de viajar"]] },
      { n: "Intoxicación alimentaria", b: 0, pts: [["car:diarrea:Otras personas que comieron lo mismo también", 5, "otros comensales enfermos"], ["sint:nausea", 1, "vómito"]] },
      { n: "Gastroenteritis aguda viral", b: 2, pts: [["sint:nausea", 1, "náusea/vómito"], ["dias<=3", 1, "pocos días"], ["!fiebre", 1, "sin fiebre"]] },
      { n: "Gastroenteritis bacteriana / por alimentos", b: 0, pts: [["fiebre", 2, "fiebre"], ["car:diarrea:Con moco", 1, "moco"], ["car:diarrea:Con retortijones", 1, "retortijones"]] },
      { n: "Diarrea por medicamentos", b: 0, pts: [["med:diabetes", 1, "toma medicamento para diabetes (metformina)"], ["tomado:antibi", 2, "tomó antibiótico"]] }
    ],
    nausea: [
      { n: "Gastroenteritis aguda", b: 2, pts: [["sint:diarrea", 2, "diarrea"]] },
      { n: "Dispepsia / transgresión alimentaria", b: 0, pts: [["car:nausea:Después de comer", 2, "después de comer"], ["sint:agruras", 2, "agruras"]] },
      { n: "Embarazo (descartar)", b: 0, pts: [["fertil", 1, "mujer en edad fértil"]] }
    ],
    agruras: [
      { n: "Enfermedad por reflujo gastroesofágico (ERGE)", b: 1, pts: [["car:agruras:Ardor detrás del pecho", 2, "ardor retroesternal"], ["car:agruras:Sabor ácido", 2, "regurgitación ácida"], ["car:agruras:Peor al acostarte", 1, "peor acostado"]] },
      { n: "Dispepsia funcional", b: 0, pts: [["car:agruras:Llenura rápida", 3, "llenura rápida"]] },
      { n: "Gastropatía por AINEs", b: 0, pts: [["tomado:ibupro|naprox|diclof|aspirin|ketorol", 3, "tomó antiinflamatorios"]] }
    ],
    estrenimiento: [
      { n: "Estreñimiento funcional", b: 2, pts: [["car:estrenimiento:Heces duras", 1, "heces duras"], ["car:estrenimiento:Pujo", 1, "pujo"]] },
      { n: "Síndrome de intestino irritable con estreñimiento", b: 0, pts: [["car:estrenimiento:Inflamación", 2, "inflamación/dolor"], ["dias>14", 1, "varias semanas"]] },
      { n: "Estreñimiento por hipotiroidismo", b: 0, pts: [["comorb:tiroides", 2, "enfermedad de tiroides"]] }
    ],
    colico: [
      { n: "Cólico menstrual (dismenorrea primaria)", b: 0, pts: [["car:colico:Coincide con mi regla", 4, "coincide con la regla"]] },
      { n: "Gastroenteritis aguda", b: 0, pts: [["sint:diarrea", 3, "diarrea"], ["car:colico:Con diarrea", 2, "con diarrea"]] },
      { n: "Distensión por gases / intestino irritable", b: 1, pts: [["car:colico:Con gases", 2, "gases"], ["car:colico:Va y viene", 1, "va y viene"]] },
      { n: "Dispepsia", b: 0, pts: [["car:colico:Después de comer", 2, "después de comer"], ["sint:agruras", 2, "agruras"]] }
    ],
    alergia: [
      { n: "Rinitis alérgica", b: 2, pts: [["car:alergia:Con polvo/polen/mascotas", 2, "desencadenante claro"], ["car:alergia:Estornudos en serie", 1, "estornudos en serie"], ["car:alergia:Comezón de nariz", 1, "comezón nasal"]] },
      { n: "Conjuntivitis alérgica", b: 0, pts: [["car:alergia:Ojos rojos con comezón", 3, "ojos rojos con comezón"]] },
      { n: "Resfriado común", b: 0, pts: [["sint:garganta", 2, "dolor de garganta"], ["fiebre", 2, "fiebre"]] }
    ],
    ronchas: [
      { n: "Urticaria aguda", b: 2, pts: [["car:ronchas:Ronchas que van y vienen", 1, "ronchas migratorias"]] },
      { n: "Urticaria por alimentos", b: 0, pts: [["car:ronchas:Después de comer algo", 3, "después de un alimento"]] },
      { n: "Reacción a picadura de insecto", b: 0, pts: [["car:ronchas:Después de picadura", 3, "después de picadura"]] },
      { n: "Urticaria asociada a infección viral", b: 0, pts: [["resp", 2, "síntomas respiratorios"], ["fiebre", 1, "fiebre"]] }
    ],
    sinusitis: [{ n: "Rinosinusitis aguda viral", b: 3, pts: [["sint:resfriado", 1, "congestión"]] }, { n: "Rinosinusitis bacteriana", b: 0, pts: [["dias>10", 4, "más de 10 días"], ["fiebre", 1, "fiebre"]] }],
    ronquera: [{ n: "Laringitis aguda", b: 3, pts: [["car:ronquera:Después de gripa", 1, "después de gripa"]] }, { n: "Disfonía por esfuerzo vocal", b: 0, pts: [["car:ronquera:Después de gritar o cantar", 3, "esfuerzo de la voz"]] }],
    cerumen: [{ n: "Tapón de cerumen", b: 3, pts: [["car:cerumen:Después de usar cotonete", 1, "cotonete"]] }, { n: "Disfunción de trompa de Eustaquio", b: 0, pts: [["resp", 2, "gripa"]] }],
    nariz: [{ n: "Epistaxis anterior", b: 4, pts: [] }],
    aftas: [{ n: "Estomatitis aftosa menor", b: 3, pts: [] }, { n: "Úlcera traumática", b: 0, pts: [["car:aftas:Después de morderme", 3, "mordedura"]] }],
    herpes: [{ n: "Herpes labial recurrente", b: 3, pts: [["car:herpes:Ya me había pasado", 1, "recurrente"]] }],
    hemorroides: [{ n: "Enfermedad hemorroidal", b: 3, pts: [] }, { n: "Fisura anal", b: 0, pts: [["car:hemorroides:Estreñimiento", 1, "estreñimiento"]] }],
    gases: [{ n: "Meteorismo / distensión funcional", b: 3, pts: [] }, { n: "Intolerancia a la lactosa", b: 0, pts: [["tomado:leche|lacteo", 2, "lácteos"]] }],
    cuello: [{ n: "Cervicalgia mecánica / tortícolis", b: 3, pts: [] }],
    tobillo: [{ n: "Esguince de tobillo leve", b: 3, pts: [] }],
    orzuelo: [{ n: "Orzuelo", b: 3, pts: [] }, { n: "Chalazión", b: 0, pts: [["dias>7", 2, "más de una semana"]] }],
    picadura: [{ n: "Reacción local a picadura", b: 3, pts: [] }],
    quemadura: [{ n: "Quemadura solar", b: 0, pts: [["car:quemadura:Por el sol", 4, "sol"]] }, { n: "Quemadura de primer grado", b: 2, pts: [["car:quemadura:Piel roja sin ampollas", 1, "sin ampollas"]] }],
    dermatitis: [{ n: "Dermatitis de contacto", b: 3, pts: [] }],
    hongos: [{ n: "Tiña del pie (pie de atleta)", b: 0, pts: [["car:hongos:Entre los dedos del pie", 4, "entre dedos"]] }, { n: "Tiña inguinal", b: 0, pts: [["car:hongos:En la ingle", 4, "ingle"]] }, { n: "Tiña del cuerpo", b: 0, pts: [["car:hongos:Mancha en forma de anillo", 4, "anillo"]] }],
    acne: [{ n: "Acné vulgar leve", b: 3, pts: [] }],
    insomnio: [{ n: "Insomnio agudo", b: 3, pts: [["car:insomnio:Por estrés", 1, "estrés"]] }, { n: "Alteración del ritmo circadiano", b: 0, pts: [["car:insomnio:Por cambio de horario/turno", 3, "cambio de horario"]] }],
    cinetosis: [{ n: "Cinetosis", b: 4, pts: [] }],
    cruda: [
      { n: "Resaca (cruda)", b: 4, pts: [] },
      { n: "Gastritis aguda por alcohol", b: 0, pts: [["sint:agruras", 2, "ardor de estómago"], ["car:cruda:Náusea", 1, "náusea"]] },
      { n: "Deshidratación leve", b: 0, pts: [["car:cruda:Sed / boca seca", 2, "sed"], ["car:cruda:Me late rápido el corazón", 1, "taquicardia"]] }
    ],
    dismenorrea: [
      { n: "Dismenorrea primaria", b: 3, pts: [["car:dismenorrea:Primeros días de la regla", 1, "primeros días de la regla"]] },
      { n: "Dismenorrea secundaria (endometriosis, miomas)", b: 0, pts: [["edad>=30", 1, "30 años o más"]] }
    ]
  };
  PROTOCOLOS.forEach(p => { if (DX[p.id]) p.dx = DX[p.id]; });
  // ───────────────────────── EXPLICACIÓN Y 3 NIVELES DE TRATAMIENTO ─────────────────────────
  // meds: cada elemento es un id, o una lista de alternativas ["ibuprofeno","naproxeno"] (la persona elige una),
  //       o "id@sintoma" (solo si ese síntoma está marcado). Los bloqueos por perfil y duplicados se aplican igual.
  const MIEL = { si: "!comorb:dm", t: "Miel: 1 a 2 cucharaditas, sola o en té tibio, hasta 3 veces al día y antes de dormir. Es lo que más evidencia tiene para aliviar la tos (Abuelgasim, BMJ EBM 2021). Nunca a menores de 1 año." };
  const MIEL_DM = { si: "comorb:dm", t: "Tienes diabetes: la miel es azúcar y sube la glucosa. Si la usas, máximo 1 cucharadita antes de dormir, cuéntala en tu dieta y mide tu glucosa; si tu diabetes está descontrolada, NO la uses y usa pastillas para la garganta SIN azúcar." };
  const PASTILLAS = { si: "!comorb:dm", t: "Pastillas o caramelos para la garganta (tipo Halls) para calmar la irritación." };
  const PASTILLAS_DM = { si: "comorb:dm", t: "Pastillas para la garganta SIN azúcar (revisa la etiqueta)." };
  const M_GRIPA = ["Líquidos: 2 a 3 litros al día (agua, caldo de pollo, tés tibios).", "Té tibio con miel y limón (miel: no si tu diabetes está descontrolada; nunca a menores de 1 año).", "Pastillas o caramelos para la garganta (tipo Halls) para el ardor.", "Gárgaras con agua tibia con sal, 3 a 4 veces al día.", "Lavados nasales con solución salina (agua de mar).", "Vapor: regaderazo caliente o respirar el vapor de una taza.", "Dormir bien y reposo relativo."];
  const NIV_ALERGIA = [
    { id: "natural", medidas: ["Evita lo que te la provoca (polvo, polen, mascotas, humo, perfumes); lávate cara y cabello al llegar a casa.", "Lava sábanas con agua caliente cada semana; ventanas cerradas en días de viento o polen.", "Compresas frías en los ojos."], meds: ["lavado_nasal"] },
    { id: "medio", medidas: ["Todo lo del conservador.", "Antihistamínico que no da sueño, una vez al día (fexofenadina es de los que menos sueño dan).", "Si te pasa casi diario o no te deja dormir, el nivel intenso es el más efectivo."], meds: ["lavado_nasal", ["fexofenadina", "loratadina", "cetirizina"]] },
    { id: "intenso", medidas: ["Todo lo del conservador.", "Esteroide nasal DIARIO: es lo más efectivo para la rinitis alérgica (ARIA 2024–2025); el efecto completo tarda 3 a 7 días.", "El antihistamínico suma poco si ya usas el esteroide nasal: úsalo sobre todo si también te pican los ojos."], meds: ["lavado_nasal", "mometasona_nasal", ["fexofenadina", "loratadina"]] }
  ];
  const EXPL_ALERGIA = { que: "Rinitis alérgica: tu nariz reacciona de más a polvo, polen, mascotas o humo. Por eso hay estornudos en serie, comezón y moco transparente, SIN fiebre.", dura: "Mientras sigas expuesto a lo que la provoca; suele repetirse por temporadas.", tranquilo: "Es benigna y no es una infección: los antibióticos no sirven. Bien controlada mejora mucho tu sueño y tu día." };
  const GUIA = {
    ivrs: { rec: "medio",
      alimentos: { si: ["Líquidos abundantes: agua, caldo, tés tibios con limón", "Caldo de pollo (hidrata y alivia)", "Fruta con vitamina C: naranja, guayaba, kiwi", "Comidas ligeras aunque tengas poco apetito"], no: ["Alcohol y tabaco", "Mucho café", "Bebidas muy azucaradas"] },
      explica: { que: "Lo más probable es una infección viral de nariz y garganta (gripa o resfriado común; también puede ser COVID-19 leve). La causan virus, por eso los antibióticos no sirven. Si hay alguien de riesgo en casa, hazte una prueba de COVID y usa cubrebocas.", dura: "Dura de 7 a 10 días; los primeros 2–3 días son los peores. La tos puede seguir hasta 3 semanas y es normal.", tranquilo: "Es algo benigno que tu cuerpo quita solo. Cualquier tratamiento es para que te sientas mejor mientras pasa, no para curarla más rápido." },
      niveles: [
        { id: "natural", medidas: M_GRIPA, meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Lavados nasales 2 a 4 veces al día si hay moco o congestión.", "Suero oral o electrolitos si comes poco o sudas mucho.", "Reposo 1 a 2 días."], meds: ["paracetamol", "lavado_nasal@resfriado"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "El antiinflamatorio ayuda más con el dolor de garganta y de cuerpo; siempre con comida.", "Nariz muy tapada: spray descongestionante máximo 3 días.", "Muchos estornudos o escurrimiento: antihistamínico solo 1–2 días (después ya no ayuda, Cochrane 2015/2022).", "Sin jarabes para la tos ni expectorantes: no han demostrado ayudar en la gripa."], meds: [["ibuprofeno", "naproxeno"], "lavado_nasal@resfriado", "oximetazolina@resfriado", ["fexofenadina@resfriado", "loratadina@resfriado"]] }
      ] },
    garganta: { rec: "medio",
      explica: { que: "Probablemente una faringitis viral: 8 o 9 de cada 10 dolores de garganta los causa un virus.", dura: "Mejora en 3 a 7 días.", tranquilo: "Se quita sola. Las placas de pus con fiebre alta y sin tos son las que necesitan que te revise el médico, y eso ya lo descartamos con tus respuestas." },
      niveles: [
        { id: "natural", medidas: ["Pastillas o caramelos para la garganta (tipo Halls).", "Té tibio con miel y limón (con moderación si tienes diabetes).", "Gárgaras con agua tibia con sal.", "Líquidos fríos o una paleta de hielo también alivian.", "No fumar y descansar la voz."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "El antiinflamatorio quita mejor el dolor de garganta; siempre con comida."], meds: [["ibuprofeno"]] }
      ] },
    resfriado: { rec: "medio",
      porDx: { "Rinitis alérgica": { rec: "medio", explica: EXPL_ALERGIA, niveles: NIV_ALERGIA } },
      explica: { que: "Escurrimiento NO alérgico: un resfriado común (virus). Suele venir con algo de garganta, cuerpo cortado o febrícula. El moco claro o amarillo es normal y no significa infección bacteriana.", dura: "De 7 a 10 días; lo peor son los primeros 2–3.", tranquilo: "Es benigno y se quita solo; los antibióticos no ayudan (Cochrane 2025). Si en lugar de eso tienes comezón y estornudos en serie sin fiebre, o te pasa por temporadas, es más probable alergia: márcalo en las características y el plan cambia." },
      niveles: [
        { id: "natural", medidas: M_GRIPA, meds: ["lavado_nasal"] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Lavados nasales 2 a 4 veces al día: es lo que más ayuda al moco y a la congestión.", "Paracetamol para el malestar o la febrícula."], meds: ["lavado_nasal", "paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Spray descongestionante solo si no puedes respirar por la nariz o dormir: máximo 3 días (Cochrane 2016: efecto pequeño).", "Antihistamínico solo los primeros 1–2 días si hay muchos estornudos o escurrimiento; junto con el analgésico alivia algo más (Cochrane 2022), pero después del día 2 ya no ayuda.", "Evita antigripales con fenilefrina oral: no funciona (FDA 2024)."], meds: ["lavado_nasal", ["ibuprofeno", "naproxeno", "paracetamol"], "oximetazolina", ["fexofenadina", "loratadina"]] }
      ] },
    tos: { rec: "medio",
      porDx: { "Bronquitis aguda": { rec: "medio",
        explica: { que: "Bronquitis aguda: los bronquios se inflaman después de una infección viral; por eso hay tos con flema aunque ya no tengas gripa.", dura: "La tos dura en promedio 2 a 3 semanas.", tranquilo: "Casi siempre es viral: los antibióticos no la acortan (CDC/ACP 2016; NICE NG120). La flema amarilla o verde no cambia esto." } },
        "Tos posviral / hiperreactividad bronquial": { rec: "medio",
        explica: { que: "Tos postinfecciosa: los bronquios quedan sensibles después de una gripa.", dura: "Puede durar de 3 a 8 semanas y se va sola.", tranquilo: "Si no hay falta de aire, fiebre ni sangre, es benigna; si pasa de 3 semanas, que el Dr. te revise." } } },
      explica: { que: "La tos después de una infección viral es una defensa: limpia la vía respiratoria.", dura: "Dura en promedio 2 a 3 semanas aunque ya te sientas bien (NICE NG120).", tranquilo: "Si no hay falta de aire, sangre ni fiebre persistente, es benigna y se va sola. Los jarabes solo alivian un poco; ninguno la quita más rápido, y los antibióticos no sirven." },
      niveles: [
        { id: "natural", medidas: ["Líquidos tibios abundantes (agua, caldo, té).", "Vapor y aire húmedo (regaderazo caliente); evita el humo, el cigarro y el aire muy frío.", "Duerme con la cabecera un poco elevada.", "Si la tos es seca, tomar sorbos de agua y no carraspear ayuda a cortar el ciclo de irritación."], meds: [] },
        { id: "medio", medidas: [MIEL, MIEL_DM, PASTILLAS, PASTILLAS_DM, "Todo lo del conservador.", "Es lo que recomiendan primero las guías (NICE NG120 2019): la miel alivia algo más que no hacer nada; los jarabes para la tos no han demostrado ser mejores que la miel."], meds: [] },
        { id: "intenso", medidas: ["Todo lo anterior.", "Un solo medicamento para la tos a la vez (no combines jarabes ni antigripales para la tos).", "Solo para la tos SECA que no te deja dormir: perlas de benzonatato. Si la tos tiene flema, no la cortes. La evidencia de los medicamentos para la tos es débil (CHEST 2017; Llor, Fam Pract 2023): si en 3–5 días no notas diferencia, déjalo."], meds: ["benzonatato"] }
      ] },
    fiebre: { rec: "medio",
      alimentos: { si: ["Líquidos abundantes: agua, suero, caldo, tés", "Caldo de pollo (hidrata y alivia)", "Fruta con vitamina C: naranja, guayaba, kiwi", "Comidas ligeras aunque tengas poco apetito"], no: ["Alcohol", "Mucho café", "Bebidas muy azucaradas"] },
      explica: { que: "La fiebre es tu cuerpo defendiéndose de una infección, casi siempre viral.", dura: "En infecciones virales suele durar 2 a 3 días.", tranquilo: "Bajarla es para que te sientas mejor, no porque sea peligrosa en sí. Lo importante es cómo te sientes y que te hidrates." },
      niveles: [
        { id: "natural", medidas: ["Ropa ligera y cuarto fresco; no te abrigues de más.", "Baño o paños con agua tibia (nunca fría ni con alcohol).", "Líquidos abundantes y suero oral.", "Reposo."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: [["ibuprofeno"]] }
      ] },
    cefalea: { rec: "medio",
      porDx: { "Migraña": { rec: "medio",
        explica: { que: "Probable migraña: dolor pulsátil, muchas veces de un lado, con molestia a la luz o náusea. Es una condición del cerebro, no algo peligroso.", dura: "Una crisis dura de 4 a 72 horas.", tranquilo: "Es benigna aunque muy molesta. Los medicamentos funcionan mejor si se toman al inicio del dolor. Si te da más de 4 días al mes, hay tratamiento preventivo con el médico." },
        niveles: [
          { id: "natural", medidas: ["Acuéstate en un cuarto oscuro y silencioso; duerme si puedes.", "Compresa fría en la frente o la nuca.", "Agua y algo de comer.", "Anota qué la desencadenó (desvelo, ayuno, alcohol, estrés, regla)."], meds: [] },
          { id: "medio", medidas: ["Todo lo del conservador.", "Tómalo al inicio del dolor (AHS 2021: AINE o paracetamol son primera línea)."], meds: [["naproxeno", "ibuprofeno", "paracetamol"]] },
          { id: "intenso", medidas: ["Todo lo del conservador.", "Si no te funcionan, consulta: los triptanos son con receta y funcionan muy bien."], meds: [["naproxeno", "ibuprofeno"], "paracetamol"] }
        ] } },
      explica: { que: "Lo más común es la cefalea tensional: tensión de los músculos de cabeza y cuello por estrés, desvelo, ayuno, poca agua o muchas pantallas.", dura: "De 30 minutos a varias horas.", tranquilo: "Es benigna. Ojo: tomar analgésicos más de 10 días al mes puede causar más dolor de cabeza (cefalea por abuso de medicamentos)." },
      niveles: [
        { id: "natural", medidas: ["Descansa en un lugar oscuro y silencioso.", "Toma 1 a 2 vasos de agua y come algo si no has comido.", "Compresa fría en la frente o calor en el cuello.", "Masaje suave en sienes, cuello y hombros.", "Aleja las pantallas un rato y duerme si puedes."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: [["ibuprofeno", "naproxeno"]] }
      ] },
    cuerpo: { rec: "medio",
      explica: { que: "Dolor muscular por esfuerzo, mala postura o acompañando a un virus.", dura: "De 2 a 5 días.", tranquilo: "Es benigno y mejora con reposo relativo." },
      niveles: [
        { id: "natural", medidas: ["Reposo relativo (no total).", "Calor local 15–20 minutos varias veces al día.", "Estiramientos suaves.", "Hidratación y dormir bien."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: [["ibuprofeno", "naproxeno"]] }
      ] },
    lumbalgia: { rec: "medio",
      explica: { que: "Lumbalgia mecánica: contractura o esfuerzo de los músculos de la espalda baja.", dura: "La mayoría mejora en 1 a 2 semanas y 9 de cada 10 en menos de 6 semanas.", tranquilo: "Es muy común y benigna. Lo que más ayuda es seguir moviéndote; el reposo en cama la alarga." },
      niveles: [
        { id: "natural", medidas: ["Calor local (compresa o cojín térmico) 20 minutos, 3 a 4 veces al día (recomendado por la guía ACP).", "Mantente activo: camina un poco cada hora.", "Evita cargar peso y el reposo en cama.", "Estiramientos suaves cuando baje el dolor."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: [["ibuprofeno", "naproxeno"]] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Agregar paracetamol al antiinflamatorio ayuda poco según la evidencia; úsalo solo si el dolor no te deja dormir."], meds: [["ibuprofeno", "naproxeno"], "paracetamol"] }
      ] },
    diarrea: { rec: "medio",
      alimentos: { si: ["Suero oral (lo primero)", "Caldo de pollo o de verduras desgrasado", "Arroz blanco, sopa de fideo, papa cocida", "Plátano, manzana cocida o en compota", "Pan tostado, galletas saladas, tortilla", "Pollo o pescado cocido o a la plancha, huevo cocido", "Yogur natural si te cae bien"], no: ["Leche entera y quesos grasosos los primeros días", "Grasas, fritos, capeados y garnachas", "Picante y salsas", "Refrescos, jugos de caja y bebidas deportivas azucaradas (empeoran la diarrea)", "Café, alcohol y bebidas energéticas", "Frutas y verduras laxantes o crudas (papaya, ciruela, mango, ensaladas) y frijoles enteros"] },
      porDx: { "Diarrea del viajero": { rec: "medio",
        explica: { que: "Diarrea del viajero: bacterias de agua o comida de un lugar nuevo.", dura: "Se quita en 1 a 5 días.", tranquilo: "En forma leve se maneja con suero; si hay fiebre o sangre, consulta (puede necesitar antibiótico con receta, ISTM 2017)." } },
        "Intoxicación alimentaria": { rec: "medio",
        explica: { que: "Intoxicación alimentaria: toxinas de una comida en mal estado; por eso varias personas que comieron lo mismo se enferman igual.", dura: "Casi siempre se quita sola en 12 a 48 horas.", tranquilo: "Lo único importante es hidratarte. Vigila a niños y adultos mayores que comieron lo mismo." } } },
      explica: { que: "Lo más probable es una gastroenteritis (casi siempre viral o por algo que comiste).", dura: "Se quita sola en 2 a 3 días (rara vez más de 7).", tranquilo: "Es muy común y benigna. Lo único realmente importante es no deshidratarte: toma suero en sorbos después de cada evacuación." },
      niveles: [
        { id: "natural", medidas: ["Suero oral en sorbos después de cada evacuación: es lo único que de verdad importa (OMS, ACG 2016). Paletas de hielo de suero si te cuesta tomarlo.", "Si no tienes suero: agua de arroz o caldo desgrasado con una pizca de sal, mientras consigues.", "NO dejes de comer: come normal y ligero en cuanto toleres. Ya no se recomienda la dieta \"blanda\" estricta ni el ayuno.", "Té de manzanilla o hierbabuena tibio puede calmar los retortijones (sin evidencia fuerte, pero no hace daño).", "Lávate las manos con agua y jabón; no prepares comida para otros.", "Los probióticos (yogur, búlgaros, cápsulas) no acortan la diarrea según Cochrane 2020: si te gustan, no hacen daño, pero no gastes en ellos."], meds: ["sro"] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Subsalicilato de bismuto alivia la diarrea y los retortijones (pinta la lengua y las heces de negro: es normal)."], meds: ["sro", "bismuto"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Loperamida solo si NO hay sangre ni fiebre (si marcaste alguna, aparece tachada)."], meds: ["sro", "loperamida"] }
      ] },
    nausea: { rec: "natural",
      alimentos: { si: ["Sorbos pequeños de agua o suero frío cada 5–10 minutos", "Paletas de hielo de suero", "Galletas saladas, pan tostado, arroz", "Té de jengibre", "Comidas pequeñas, frías o tibias (huelen menos)"], no: ["Comidas grandes", "Grasas, fritos y picante", "Olores fuertes de cocina", "Leche", "Alcohol y café", "Acostarte justo después de comer"] },
      explica: { que: "Casi siempre es por una infección leve del estómago o algo que te cayó mal.", dura: "Mejora en 24 a 48 horas.", tranquilo: "Lo importante es mantenerte hidratado con sorbos pequeños." },
      niveles: [
        { id: "natural", medidas: ["Sorbos pequeños de agua o suero cada 5 minutos.", "Té de jengibre (tiene evidencia para la náusea).", "Comidas secas y en poca cantidad (galletas saladas, pan tostado).", "Evita olores fuertes, grasas y acostarte justo después de comer."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Suero oral en sorbos después de cada vómito."], meds: ["sro"] },
        { id: "intenso", medidas: ["Todo lo anterior.", "No hay un medicamento contra el vómito de venta libre que esta app pueda recomendar: si no toleras líquidos, manda tu nota al Dr. Eduardo M. (puede indicarte uno con receta)."], meds: ["sro"] }
      ] },
    agruras: { rec: "medio",
      alimentos: { si: ["Comidas pequeñas y frecuentes", "Avena, arroz, pan integral", "Plátano, melón, papaya, pera", "Pollo, pescado y claras de huevo", "Verduras cocidas", "Agua natural"], no: ["Café, té negro y refrescos", "Alcohol", "Chocolate y menta", "Grasas, fritos, picante y salsas", "Cítricos y jitomate en exceso", "Cenar menos de 3 horas antes de dormir"] },
      explica: { que: "Agruras o dispepsia: el ácido del estómago irrita o sube al esófago.", dura: "Suele mejorar en horas con cambios en la comida.", tranquilo: "Es muy común y benigna. Si regresa seguido, hay que revisar desencadenantes." },
      niveles: [
        { id: "natural", medidas: ["Comidas pequeñas; cena 3 horas antes de acostarte.", "Eleva la cabecera de la cama.", "Evita grasa, picante, café, chocolate, alcohol, refrescos y tabaco.", "Si tienes sobrepeso, bajar de peso ayuda mucho."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["antiacido"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Omeprazol diario hasta 14 días; si necesitas más, consulta."], meds: ["omeprazol"] }
      ] },
    estrenimiento: { rec: "medio",
      alimentos: { si: ["Kiwi (2 al día) o ciruelas pasas (guía AGA-ACG 2023)", "Avena, salvado, pan y tortilla integral", "Frijoles, lentejas, garbanzos", "Frutas con cáscara: pera, manzana, papaya", "Nopal, verduras cocidas, linaza molida", "Agua: 6 a 8 vasos al día"], no: ["Pan blanco, galletas y pan dulce", "Comida rápida y procesada", "Mucho queso y carne roja", "Plátano verde o macho", "Tomar poca agua"] },
      explica: { que: "Estreñimiento funcional: el intestino va lento por poca fibra, poca agua o poco movimiento.", dura: "Mejora en días con cambios en la dieta.", tranquilo: "Es benigno y muy común." },
      niveles: [
        { id: "natural", medidas: ["Fibra: frutas, verduras, avena, frijoles; 2 kiwis o 4–5 ciruelas pasas al día ayudan (guía AGA-ACG 2023).", "Agua: 6 a 8 vasos al día.", "Camina o haz ejercicio diario.", "Ve al baño cuando tengas ganas; usa un banquito bajo los pies."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["psyllium"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Senósidos solo por unos días."], meds: ["psyllium", "senosidos"] }
      ] },
    colico: { rec: "medio",
      alimentos: { si: ["Dieta ligera: caldo, arroz, pollo cocido", "Té de manzanilla o hierbabuena tibio", "Líquidos en sorbos"], no: ["Grasas y fritos", "Refrescos", "Picante", "Alcohol y café"] },
      explica: { que: "Cólico leve del intestino: gases, algo que te cayó mal o el inicio de una gastroenteritis.", dura: "Suele quitarse en horas.", tranquilo: "Si el dolor no se hace continuo, no se va a un solo lugar y no hay fiebre, es benigno. Si cambia, consulta de inmediato." },
      niveles: [
        { id: "natural", medidas: ["Calor suave en la panza.", "Dieta ligera y líquidos.", "Té de manzanilla o hierbabuena tibio puede reconfortar.", "Camina un poco si hay gases."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["butilhioscina"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: ["butilhioscina", "paracetamol"] }
      ] },
    alergia: { rec: "medio", explica: EXPL_ALERGIA, niveles: NIV_ALERGIA },
    ronchas: { rec: "medio",
      explica: { que: "Urticaria aguda: ronchas por una reacción (alimento, picadura, virus o a veces sin causa clara).", dura: "Cada roncha dura menos de 24 h; el cuadro suele quitarse en días.", tranquilo: "Sin hinchazón de labios ni falta de aire, es benigna." },
      niveles: [
        { id: "natural", medidas: ["Compresas frías.", "Ropa holgada de algodón.", "Evita el calor, los baños muy calientes y rascarte.", "Evita lo que sospechas que la causó."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: [["fexofenadina", "loratadina"]] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Ronchas: la fexofenadina se usa a 180 mg; la cetirizina es un poco más potente pero puede dar sueño."], meds: [["cetirizina", "fexofenadina"]] }
      ] },
    dismenorrea: { rec: "medio",
      explica: { que: "Cólico menstrual (dismenorrea primaria): el útero se contrae por sustancias llamadas prostaglandinas.", dura: "Los primeros 1 a 3 días de la regla.", tranquilo: "Es muy común y benigno. Los antiinflamatorios funcionan mejor si los empiezas al primer síntoma." },
      niveles: [
        { id: "natural", medidas: ["Calor local en el bajo vientre (funciona casi tan bien como un analgésico en algunos estudios).", "Ejercicio suave o caminar.", "Té de jengibre tibio (algo de evidencia en cólico menstrual) y descanso."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Los antiinflamatorios son el tratamiento de primera elección (ACOG); empiézalos al primer síntoma."], meds: [["ibuprofeno", "naproxeno"]] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Un solo antiinflamatorio + paracetamol si el dolor sigue.", "Clonixinato de lisina: solo si el Dr. Eduardo M. te lo indica después de valorarte (su etiqueta dice que se vende con receta)."], meds: [["naproxeno", "ibuprofeno"], "paracetamol"] }
      ] },
    sinusitis: { rec: "natural",
      explica: { que: "Probablemente una rinosinusitis viral: la gripa inflama los senos de la cara y da presión y moco espeso.", dura: "Casi todas mejoran solas en 7 a 10 días.", tranquilo: "El moco amarillo o verde NO significa que necesites antibiótico. Solo se piensa en bacteria si pasa de 10 días, empeora después de mejorar o hay fiebre alta." },
      niveles: [
        { id: "natural", medidas: ["Lavados nasales con solución salina 2 a 3 veces al día (lo que mejor funciona).", "Vapor de regadera, líquidos tibios.", "Compresa tibia en la cara.", "Duerme con la cabeza un poco elevada."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["lavado_nasal", ["paracetamol", "ibuprofeno"]] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Esteroide nasal diario (ayuda en días, AAO-HNS 2015) o spray descongestionante máximo 3 días."], meds: ["lavado_nasal", ["ibuprofeno", "naproxeno", "paracetamol"], ["mometasona_nasal", "oximetazolina"]] }
      ] },
    ronquera: { rec: "natural",
      explica: { que: "Laringitis: las cuerdas vocales se inflaman por un virus o por forzar la voz.", dura: "De 1 a 2 semanas.", tranquilo: "Es benigna. Lo que más la cura es descansar la voz." },
      niveles: [
        { id: "natural", medidas: ["Reposo de voz; no susurres.", "Líquidos tibios, vapor y aire húmedo.", "Miel en té tibio.", "No fumar ni carraspear."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Pastillas o caramelos para la garganta."], meds: [] },
        { id: "intenso", medidas: ["Todo lo anterior."], meds: ["paracetamol"] }
      ] },
    cerumen: { rec: "medio",
      explica: { que: "La cera del oído se acumuló y tapó el conducto (muchas veces por usar cotonetes).", dura: "Se ablanda en 3 a 7 días con gotas.", tranquilo: "Es benigno y no daña el oído. Si no sale, se retira con un lavado sencillo en consulta." },
      niveles: [
        { id: "natural", medidas: ["Nada de cotonetes; limpia solo la parte de afuera.", "Deja que salga sola unos días."], meds: [] },
        { id: "medio", medidas: ["Acostado de lado, pon 3 a 5 gotas de aceite mineral o de oliva tibio (a temperatura corporal) en el oído tapado, 2 veces al día por 3 a 5 días; quédate así 5 minutos.", "Al bañarte, deja que entre un poco de agua tibia y sale sola."], meds: [] },
        { id: "intenso", medidas: ["Si después de 5 a 7 días de gotas sigue tapado, el lavado se hace en consulta (no lo hagas con jeringa en casa)."], meds: [] }
      ] },
    nariz: { rec: "natural",
      explica: { que: "Sangrado de la parte de adelante de la nariz: se rompe un vasito por resequedad, sonarse fuerte o picarse.", dura: "Casi siempre para en 10 a 15 minutos apretando.", tranquilo: "Es muy común y benigno. La clave es apretar bien y el tiempo suficiente, inclinado hacia adelante." },
      niveles: [
        { id: "natural", medidas: ["Inclinado hacia adelante, aprieta la parte blanda de la nariz 10 a 15 minutos SIN soltar para revisar.", "Compresa fría en el puente de la nariz.", "Escupe la sangre.", "Después: vaselina en la entrada de la nariz y humidificador."], meds: [] },
        { id: "medio", medidas: ["Si después de 15 minutos sigue: 2 disparos de spray de oximetazolina en ese lado y vuelve a apretar 10 minutos más."], meds: ["oximetazolina"] },
        { id: "intenso", medidas: ["Si después de eso no para (20 minutos en total): urgencias."], meds: ["oximetazolina"] }
      ] },
    aftas: { rec: "natural",
      explica: { que: "Aftas: llaguitas benignas de la boca que salen por roces, mordidas, estrés o falta de algunas vitaminas.", dura: "Cicatrizan solas en 7 a 14 días.", tranquilo: "No son contagiosas ni peligrosas; solo molestan." },
      niveles: [
        { id: "natural", medidas: ["Enjuague de agua tibia con sal o bicarbonato 3 a 4 veces al día.", "Evita picante, ácidos y cosas duras.", "Cepillo suave."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Gel con benzocaína antes de comer."], meds: ["benzocaina"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: ["benzocaina", "paracetamol"] }
      ] },
    herpes: { rec: "medio",
      explica: { que: "Herpes labial (\"fuego\"): un virus que vive dormido y despierta con sol, estrés, gripa o la regla.", dura: "Se seca y cae en 7 a 10 días.", tranquilo: "Es muy común y benigno, pero contagioso mientras hay ampollas o costra." },
      niveles: [
        { id: "natural", medidas: ["Compresas frías.", "No lo toques ni lo revientes; lávate las manos.", "No compartas vasos ni des besos.", "Protector solar en los labios."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Crema de aciclovir desde el primer hormigueo."], meds: ["aciclovir_crema"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: ["aciclovir_crema", "paracetamol"] }
      ] },
    hemorroides: { rec: "medio",
      alimentos: { si: ["Fibra: avena, frutas con cáscara, verduras, frijoles", "Kiwi o ciruelas pasas", "Agua: 6 a 8 vasos al día"], no: ["Pan blanco y comida procesada", "Tomar poca agua", "Alcohol y mucho picante si te irritan"] },
      explica: { que: "Hemorroides: las venitas del ano se inflaman por pujar, estreñimiento o estar mucho tiempo sentado.", dura: "Una crisis mejora en 1 semana.", tranquilo: "Son muy comunes y benignas. El sangrado rojo que mancha el papel es típico; lo que más ayuda es evacuar suave." },
      niveles: [
        { id: "natural", medidas: ["Fibra (frutas, verduras, avena) y 6 a 8 vasos de agua.", "Baños de asiento con agua tibia 10–15 min, 2 a 3 veces al día.", "No pujes ni te quedes sentado en el baño."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Fibra de psyllium diaria (la guía ASCRS la recomienda como primer tratamiento)."], meds: ["psyllium"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Hidrocortisona solo por fuera, máximo 7 días."], meds: ["psyllium", "paracetamol", "hidrocortisona"] }
      ] },
    gases: { rec: "natural",
      alimentos: { si: ["Come despacio y mastica bien", "Té de manzanilla, hierbabuena o anís", "Arroz, papa, pollo, pescado", "Yogur natural"], no: ["Refrescos y agua mineral", "Chicle y popotes", "Frijoles, garbanzos y lentejas en exceso", "Brócoli, coliflor, col y cebolla cruda", "Leche si te cae mal", "Dulces \"sin azúcar\" (sorbitol, xilitol)"] },
      explica: { que: "Gases y distensión: aire tragado o fermentación de algunos alimentos.", dura: "Horas a días.", tranquilo: "Es benigno y muy común." },
      niveles: [
        { id: "natural", medidas: ["Come despacio; evita refresco, chicle, popote y endulzantes.", "Reduce frijol, brócoli, col y cebolla unos días.", "Camina después de comer.", "Té de menta o manzanilla."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["simeticona"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Butilhioscina si hay cólico."], meds: ["simeticona", "butilhioscina"] }
      ] },
    cuello: { rec: "medio",
      explica: { que: "Tortícolis o contractura del cuello: los músculos se tensan por mala postura, dormir chueco o estrés.", dura: "Mejora en 3 a 7 días.", tranquilo: "Es benigna. Moverlo suave ayuda más que inmovilizarlo." },
      niveles: [
        { id: "natural", medidas: ["Calor local 15–20 minutos, 3 a 4 veces al día.", "Movimientos suaves del cuello varias veces al día.", "Pantalla a la altura de los ojos; almohada que no esté muy alta."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Gel antiinflamatorio en la zona (de primera elección según ACP 2020)."], meds: ["diclofenaco_gel"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: ["diclofenaco_gel", ["paracetamol", "ibuprofeno", "naproxeno"]] }
      ] },
    tobillo: { rec: "medio",
      explica: { que: "Esguince leve: los ligamentos del tobillo se estiraron. Por tus respuestas no parece fractura (reglas de Ottawa).", dura: "Un esguince leve mejora en 1 a 3 semanas.", tranquilo: "Es muy común. Apoyar y mover el tobillo pronto hace que se recupere más rápido." },
      niveles: [
        { id: "natural", medidas: ["Primeros 2–3 días: eleva el pie y pon hielo envuelto en tela 15–20 min cada 2–3 h.", "Venda elástica sin apretar.", "Camina en cuanto lo toleres y haz círculos con el pie."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Gel antiinflamatorio (de primera elección según ACP 2020)."], meds: ["diclofenaco_gel"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: ["diclofenaco_gel", ["paracetamol", "ibuprofeno", "naproxeno"]] }
      ] },
    orzuelo: { rec: "natural",
      explica: { que: "Perrilla (orzuelo): una glándula del borde del párpado se tapó e infectó, como un barrito.", dura: "Se drena solo en 7 a 10 días.", tranquilo: "Es benigno; el calor tibio hace que se drene solo." },
      niveles: [
        { id: "natural", medidas: ["Compresas tibias 10–15 minutos, 3 a 4 veces al día.", "Limpia el borde del párpado con agua tibia.", "No lo aprietes; sin maquillaje ni lentes de contacto."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Gotas o pomadas con antibiótico o esteroide (como Tobradex) NO por tu cuenta: no hay estudios que muestren que ayuden en la perrilla (Cochrane 2017) y el esteroide sin revisar el ojo puede subir la presión del ojo o empeorar una infección por herpes. Solo si el Dr. Eduardo M. te revisa y te lo indica."], meds: [["ibuprofeno"]] }
      ] },
    picadura: { rec: "natural",
      explica: { que: "Reacción local a la picadura: la piel reacciona a la saliva o veneno del insecto.", dura: "La hinchazón y comezón bajan en 1 a 3 días (hasta 7 si es grande).", tranquilo: "Si fue mosquito, hormiga, pulga, abeja o avispa y solo hay reacción en la piel, es benigna y no necesitas avisar al Dr. Si fue un animal ponzoñoso o no sabes qué fue, avísale. Alacrán, viuda negra o violinista: siempre a urgencias." },
      niveles: [
        { id: "natural", medidas: ["Lava con agua y jabón.", "Hielo envuelto en tela 10 minutos varias veces.", "No te rasques; uñas cortas."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: [["fexofenadina", "loratadina", "cetirizina"]] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: [["fexofenadina", "loratadina", "cetirizina"], "hidrocortisona"] }
      ] },
    quemadura: { rec: "medio",
      explica: { que: "Quemadura superficial (primer grado): solo la capa de arriba de la piel; por eso arde y está roja.", dura: "Sana en 3 a 7 días, a veces pela.", tranquilo: "Sin ampollas grandes y en zona pequeña, sana sola sin cicatriz." },
      niveles: [
        { id: "natural", medidas: ["Agua fresca de la llave 20 minutos (no hielo).", "Gel de sábila o crema hidratante sin perfume.", "Mucha agua; sombra y ropa holgada."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["paracetamol"] },
        { id: "intenso", medidas: ["Todo lo del conservador."], meds: [["ibuprofeno", "naproxeno"]] }
      ] },
    dermatitis: { rec: "medio",
      explica: { que: "Dermatitis de contacto: la piel se irrita o hace alergia a algo que tocó (jabón, crema, metal, planta).", dura: "Mejora en 1 a 3 semanas si evitas la causa.", tranquilo: "Es benigna; lo más importante es encontrar y evitar lo que la causó." },
      niveles: [
        { id: "natural", medidas: ["Evita lo que la causó.", "Compresas frías y crema hidratante sin perfume.", "Jabón neutro, ropa de algodón."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["hidrocortisona"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Antihistamínico si la comezón no te deja dormir."], meds: ["hidrocortisona", ["cetirizina", "loratadina"]] }
      ] },
    hongos: { rec: "medio",
      explica: { que: "Tiña (pie de atleta o de la ingle): hongos que crecen con humedad y calor.", dura: "Con crema se quita en 1 a 4 semanas.", tranquilo: "Es benigna y muy común, pero regresa si no terminas el tratamiento o no secas bien." },
      niveles: [
        { id: "natural", medidas: ["Seca muy bien entre los dedos y la ingle (puedes usar secadora en frío).", "Calcetines de algodón diario; chanclas en baños públicos.", "No compartas toallas."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador."], meds: ["clotrimazol"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Terbinafina cura en menos tiempo."], meds: ["terbinafina"] }
      ] },
    acne: { rec: "medio",
      explica: { que: "Acné: los poros se tapan con grasa y se inflaman; influyen hormonas y genética, no la suciedad.", dura: "Cualquier tratamiento tarda 6 a 8 semanas en verse.", tranquilo: "El acné leve se controla bien con constancia." },
      niveles: [
        { id: "natural", medidas: ["Lava tu cara 2 veces al día con jabón suave.", "No aprietes los granitos.", "Productos no comedogénicos y protector solar."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Peróxido de benzoilo 2.5% en la noche."], meds: ["benzoilo"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "Si a las 8–12 semanas no mejora, consulta: los retinoides y otros tratamientos con receta funcionan muy bien."], meds: ["benzoilo"] }
      ] },
    insomnio: { rec: "medio",
      explica: { que: "Insomnio agudo: dormir mal por unos días o semanas por estrés, cambios de horario o preocupaciones.", dura: "Suele mejorar cuando pasa el estrés.", tranquilo: "Es muy común. Lo que mejor funciona a largo plazo son los hábitos de sueño, no las pastillas." },
      niveles: [
        { id: "natural", medidas: ["Misma hora para dormir y levantarte, diario.", "Si en 20 minutos no duermes, levántate a algo tranquilo con luz baja y regresa con sueño.", "Nada de pantallas 1 hora antes; cuarto oscuro y fresco.", "Sin café después de las 2 p. m. ni alcohol para dormir; ejercicio de día."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Respiración lenta o relajación muscular 10 minutos antes de dormir.", "Escribe tus pendientes antes de acostarte para \"sacarlos de la cabeza\"."], meds: [] },
        { id: "intenso", medidas: ["Todo lo anterior.", "Melatonina por pocos días (evidencia débil)."], meds: ["melatonina"] }
      ] },
    cinetosis: { rec: "natural",
      explica: { que: "Cinetosis: el oído interno siente movimiento que los ojos no ven, y el cerebro se \"confunde\".", dura: "Se quita al terminar el viaje.", tranquilo: "Es benigna y se puede prevenir." },
      niveles: [
        { id: "natural", medidas: ["Siéntate adelante y mira al horizonte.", "No leas ni veas el celular.", "Aire fresco y comida ligera.", "Té o caramelos de jengibre."], meds: [] },
        { id: "medio", medidas: ["Todo lo del conservador.", "Dimenhidrinato 30–60 min antes de salir (da sueño: no manejes)."], meds: ["dimenhidrinato"] },
        { id: "intenso", medidas: ["Todo lo del conservador.", "En viajes largos, otra dosis cada 6–8 h."], meds: ["dimenhidrinato"] }
      ] },
    cruda: { rec: "medio",
      alimentos: { si: ["Agua y suero oral (Electrolit o Vida Suero Oral)", "Caldo o consomé (si tienes agruras, sin chile ni mucha grasa)", "Pan tostado, galletas, avena", "Plátano y fruta", "Huevo y algo de proteína cuando toleres"], no: ["Más alcohol (\"curártela\" solo la retrasa)", "Mucho café (deshidrata y da agruras)", "Comida muy grasosa si tienes náusea", "Picante si tienes agruras", "Bebidas energéticas"] },
      explica: { que: "Resaca (cruda): el alcohol deshidrata, baja el azúcar, irrita el estómago, altera el sueño y deja sustancias (acetaldehído) que dan dolor de cabeza, náusea y cansancio.", dura: "Se quita sola en menos de 24 horas.", tranquilo: "Es benigna y no necesita médico. No hay ninguna \"cura\" comprobada: lo que de verdad ayuda es hidratarte, comer algo y dormir; lo demás solo alivia síntomas." },
      niveles: [
        { id: "natural", medidas: ["Agua y suero oral (o Electrolit) en sorbos: 1 vaso cada hora.", "Desayuno ligero con carbohidratos y sal: pan tostado, galletas saladas, plátano, huevo, caldo o consomé.", "Jugo de fruta (en un estudio pequeño, el jugo de pera ayudó un poco).", "Si tomas café a diario, una taza evita el dolor de cabeza por falta de cafeína; más de eso deshidrata.", "Duerme lo más que puedas.", "No tomes más alcohol (\"la de la cruda\" solo retrasa la resaca)."], meds: ["sro"] },
        { id: "medio", medidas: ["Todo lo del leve.", "Ibuprofeno para el dolor de cabeza, solo con algo en el estómago. Si hay ardor de estómago, mejor el antiácido.", "El paracetamol NO se recomienda en la cruda (hígado)."], meds: ["sro", ["ibuprofeno"], "antiacido@agruras"] },
        { id: "intenso", medidas: ["Todo lo del leve.", "Alka-Seltzer (aspirina + bicarbonato) en lugar del ibuprofeno, nunca los dos. Siempre después de comer algo.", "Si con esto sigues muy mal o vomitas todo, avísale al Dr. Eduardo M."], meds: ["sro", ["alkaseltzer", "ibuprofeno"], "antiacido@agruras"] }
      ] }
  };
  PROTOCOLOS.forEach(p => { if (GUIA[p.id]) Object.assign(p, GUIA[p.id]); });
  // Padecimientos que se agrupan en un solo plan cuando aparecen juntos
  const AGRUPA = [
    { id: "ivrs", nucleo: ["garganta", "resfriado", "tos"], cubre: ["garganta", "resfriado", "tos", "cefalea", "cuerpo", "fiebre"], minimo: 2 },
    { id: "cruda", nucleo: ["cruda"], cubre: ["cruda", "cefalea", "nausea", "agruras", "cuerpo"], minimo: 1 }
  ];

  return { FAMILIAS, FAMILIAS_CIFRADAS, COMORBILIDADES, ALERGIAS, MEDS_ACTUALES, MEDS, ALARMAS_GENERALES, PROTOCOLOS, AGRUPA, VERSION_DATOS: "2026-12-11c" };
})();

/* ───────────────────────── PREVENCIÓN: vacunas y chequeos ─────────────────────────
   si: lista de opciones (OR); cada opción es una lista de condiciones (AND).
   Condiciones: edad>=N, edad<N, sexo:F, sexo:M, comorb:<id>, riesgo, fumador, fumador20, imc>=N, embarazo
   meses: cada cuánto se repite (null = una sola vez / serie única). Todo pendiente de revisión del Dr. Eduardo M. */
window.SEF_DATA.PREVENCION = [
  // Solo personas de 15 años o más (menores: con su pediatra). Basado en guías internacionales vigentes.
  // Vacunas (CDC/ACIP Adult Immunization Schedule 2025)
  { id: "influenza", tipo: "vacuna", t: "Influenza (temporada)", meses: 12, temporada: true, si: [["edad>=15"]], nota: "Cada año, de octubre a marzo. En 65+ es preferible la de dosis alta o adyuvada si está disponible.", ref: "CDC/ACIP Adult Immunization Schedule 2025" },
  { id: "covid", tipo: "vacuna", t: "COVID-19 (temporada)", meses: 12, temporada: true, si: [["edad>=65"], ["riesgo"]], nota: "Desde 2025 es decisión individual con tu médico; la prioridad es 65+ y personas con enfermedades crónicas o inmunosupresión. Platícalo con el Dr. Eduardo M.", ref: "CDC/ACIP 2025 (decisión clínica individual)" },
  { id: "neumococo", tipo: "vacuna", t: "Neumococo (conjugada PCV20 o PCV21)", meses: null, si: [["edad>=50"], ["riesgo", "edad>=19"]], nota: "Una sola vez (si ya te pusiste otra antes, pregunta si te falta completar).", ref: "ACIP 2024-2025 (≥50 años y 19–49 con riesgo)" },
  { id: "vsr", tipo: "vacuna", t: "Virus sincicial respiratorio (VSR)", meses: null, si: [["edad>=75"], ["edad>=50", "riesgo"]], nota: "Una sola dosis, de preferencia a fines de verano u otoño. Disponibilidad en México: preguntar en farmacia/medio privado.", ref: "CDC/ACIP 2025 (≥75 años; 50–74 con riesgo)" },
  { id: "td", tipo: "vacuna", t: "Tétanos-difteria (Td/Tdpa)", meses: 120, si: [["edad>=15"]], nota: "Refuerzo cada 10 años (una de ellas debe ser Tdpa, con tosferina).", ref: "CDC/ACIP Adult Immunization Schedule 2025" },
  { id: "tdpa", tipo: "vacuna", t: "Tdpa en el embarazo", meses: null, si: [["embarazo"]], nota: "En cada embarazo, semanas 27 a 36. Confírmalo con el Dr. Eduardo M.", ref: "CDC/ACIP 2025; ACOG" },
  { id: "hepb", tipo: "vacuna", t: "Hepatitis B", meses: null, si: [["comorb:dm", "edad>=19"], ["comorb:erc", "edad>=19"], ["comorb:hepato", "edad>=19"], ["comorb:trasplante", "edad>=19"]], nota: "Por tu enfermedad: si no tienes la serie completa (2 o 3 dosis).", ref: "ACIP 2022; ADA Standards of Care in Diabetes 2026" },
  { id: "zoster", tipo: "vacuna", t: "Herpes zóster (recombinante, 2 dosis)", meses: null, si: [["edad>=50"], ["comorb:inmuno", "edad>=19"], ["comorb:trasplante", "edad>=19"]], nota: "2 dosis separadas 2 a 6 meses. Es inactivada: sí se puede en trasplantados (confirmar con su equipo).", ref: "ACIP 2018/2022 (vacuna recombinante)" },
  // Chequeos
  { id: "ta", tipo: "chequeo", t: "Toma de presión arterial", meses: 12, si: [["edad>=40"], ["riesgo", "edad>=18"], ["comorb:hta"]], nota: "Cada año. Si tienes hipertensión: mídete en casa varias veces por semana; meta habitual menor de 130/80.", ref: "USPSTF 2021; AHA/ACC Guideline for High Blood Pressure 2025" },
  { id: "ta_joven", tipo: "chequeo", t: "Toma de presión arterial", meses: 36, si: [["edad>=18", "edad<40"]], nota: "Cada 3 a 5 años si es normal.", ref: "USPSTF 2021" },
  { id: "glucosa", tipo: "chequeo", t: "Glucosa / HbA1c (detección de diabetes)", meses: 36, si: [["edad>=35", "!comorb:dm"], ["imc>=25", "riesgo", "edad>=18", "!comorb:dm"]], nota: "Cada 3 años si sale normal (cada año si salió en prediabetes).", ref: "ADA Standards of Care in Diabetes 2026 (≥35 años); USPSTF 2021" },
  { id: "hba1c", tipo: "chequeo", t: "HbA1c (control de diabetes)", meses: 6, si: [["comorb:dm"]], nota: "Cada 3 meses si no estás en meta, cada 6 si estás en meta.", ref: "ADA Standards of Care in Diabetes 2026" },
  { id: "dm_ojos", tipo: "chequeo", t: "Revisión de fondo de ojo (diabetes)", meses: 12, si: [["comorb:dm"]], nota: "Cada 1 a 2 años si ha salido normal.", ref: "ADA Standards of Care in Diabetes 2026" },
  { id: "dm_pies", tipo: "chequeo", t: "Revisión de pies (diabetes)", meses: 12, si: [["comorb:dm"]], nota: "Cada año (en cada consulta si ya hay pérdida de sensibilidad).", ref: "ADA Standards of Care in Diabetes 2026" },
  { id: "rinon", tipo: "chequeo", t: "Función renal (creatinina y albúmina en orina)", meses: 12, si: [["comorb:dm"], ["comorb:hta"], ["comorb:erc"], ["comorb:monorreno"]], nota: "Cada año; más seguido si ya hay daño renal o trasplante (según tu nefrólogo).", ref: "ADA Standards of Care in Diabetes 2026; KDIGO CKD 2024" },
  { id: "lipidos", tipo: "chequeo", t: "Colesterol y triglicéridos", meses: 60, si: [["edad>=40", "edad<76"], ["edad>=20", "riesgo"]], nota: "Cada 4 a 6 años si sale normal; cada año si tienes diabetes, hipertensión, enfermedad del corazón o tomas estatina.", ref: "ACC/AHA Cholesterol Guideline 2018; USPSTF 2022" },
  { id: "cacu1", tipo: "chequeo", t: "Papanicolaou", meses: 36, si: [["sexo:F", "edad>=21", "edad<30"]], nota: "Cada 3 años.", ref: "USPSTF 2018 (actualización 2024 en borrador)" },
  { id: "cacu2", tipo: "chequeo", t: "Prueba de VPH (o Papanicolaou cada 3 años)", meses: 60, si: [["sexo:F", "edad>=30", "edad<66"]], nota: "Cada 5 años con prueba de VPH (o Papanicolaou cada 3).", ref: "USPSTF 2018; ACS 2020" },
  { id: "mama", tipo: "chequeo", t: "Mastografía", meses: 24, si: [["sexo:F", "edad>=40", "edad<75"]], nota: "Cada 2 años de los 40 a los 74.", ref: "USPSTF 2024" },
  { id: "colon", tipo: "chequeo", t: "Detección de cáncer de colon (sangre oculta en heces FIT anual o colonoscopia c/10 años)", meses: 12, si: [["edad>=45", "edad<76"]], nota: "FIT cada año; si te hicieron colonoscopia normal, la siguiente es en 10 años.", ref: "USPSTF 2021" },
  { id: "pulmon", tipo: "chequeo", t: "Tomografía de tórax de baja dosis", meses: 12, si: [["edad>=50", "edad<81", "fumador20"]], nota: "Cada año si fumas o dejaste de fumar hace menos de 15 años.", ref: "USPSTF 2021" },
  { id: "aaa", tipo: "chequeo", t: "Ultrasonido de aorta abdominal", meses: null, si: [["sexo:M", "edad>=65", "edad<76", "fumador"]], nota: "Una vez.", ref: "USPSTF 2019" },
  { id: "osteo", tipo: "chequeo", t: "Densitometría ósea", meses: 24, si: [["sexo:F", "edad>=65"], ["sexo:F", "edad>=50", "riesgo"]], nota: "Desde los 65 (o antes si hay menopausia con factores de riesgo).", ref: "USPSTF 2025" },
  { id: "prostata", tipo: "chequeo", t: "Antígeno prostático (PSA)", meses: 24, si: [["sexo:M", "edad>=55", "edad<70"]], nota: "Cada 2 años; es decisión compartida con el Dr. (beneficio pequeño, riesgo de falsos positivos). Antes de los 55 solo si tu papá o hermano tuvo cáncer de próstata.", ref: "USPSTF 2018 (actualización en curso); AUA/SUO 2023" },
  { id: "hepc", tipo: "chequeo", t: "Prueba de hepatitis C", meses: null, si: [["edad>=18", "edad<80"]], nota: "Una vez en la vida.", ref: "USPSTF 2020" },
  { id: "vih", tipo: "chequeo", t: "Prueba de VIH", meses: null, si: [["edad>=15", "edad<66"]], nota: "Al menos una vez.", ref: "USPSTF 2019" },
  { id: "dental", tipo: "chequeo", t: "Revisión dental", meses: 12, si: [["edad>=15"]], nota: "Cada año.", ref: "Recomendación general" }
];
