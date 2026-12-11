# Lista de revisión clínica — Salud en Familia
Antes de que la familia use la app, revisa en **Revisión del Dr. Eduardo** (o en `protocolos.js`). Mientras no apruebes, todo sale como **"Pendiente de revisión"** y el PDF dice que debe confirmarse contigo antes de tomar algo.

## 1. Estatus de venta libre (lo más dudoso)
- [ ] **Naproxeno sódico 220/275 mg** — el genérico 250/500 mg exige receta (PLM). La presentación de 220/275 mg tiene leyendas tipo OTC, pero no confirmé la fracción COFEPRIS.
- [ ] **Omeprazol 20 mg** — no confirmé si su registro es de venta libre o con receta.
- [ ] **Cetirizina 10 mg** — la etiqueta Zyrtec (PLM) no indica receta ni venta libre.
- [ ] **Senósidos** — no encontré la leyenda mexicana.
- [ ] Probables OTC (confirma la leyenda en el empaque): paracetamol 500 mg, ibuprofeno 200 mg, loratadina 10 mg, butilhioscina 10 mg sola, subsalicilato de bismuto, antiácido Al/Mg, suero oral, psyllium.
- [ ] **Excluidos a propósito**: loperamida (la etiqueta del genérico dice "Su venta requiere receta médica"), metamizol, aspirina, fenilefrina oral, antibióticos.
- [ ] No incluidos por OTC no verificado, aunque las guías los recomiendan: esteroide nasal (rinitis alérgica), polietilenglicol 3350 (estreñimiento), dextrometorfano.

## 2. Dosis y límites (adulto sano)
- [ ] Paracetamol: 500 mg–1 g cada 6–8 h; máx. **3 g/día** (2 g si pesa < 50 kg o toma alcohol); fiebre ≤ 3 días, dolor ≤ 5 días.
- [ ] Ibuprofeno: 200–400 mg cada 6–8 h; máx. 1,200 mg/día; ≤ 5 días.
- [ ] Naproxeno sódico: 220–275 mg cada 8–12 h; máx. 660 mg/día; ≤ 5 días.
- [ ] Loratadina 10 mg/día. Cetirizina 10 mg/día (5 mg si ≥ 65 años).
- [ ] Butilhioscina 10–20 mg hasta 3 veces/día (tope en la app 60 mg; la etiqueta permite 100 mg); ≤ 3 días.
- [ ] Bismuto 524 mg cada 30–60 min, máx. 8 dosis/24 h, ≤ 2 días.
- [ ] Omeprazol 20 mg/día por 14 días. Antiácido máx. 4 tomas/día, ≤ 2 semanas.
- [ ] Psyllium 1–3 veces/día. Senósidos 2 tabletas al acostarse, ≤ 7 días.

## 3. Reglas del perfil (exclusiones automáticas)
- [ ] **Siempre pasa a ti, sin recomendaciones**: trasplante, inmunosupresión (o inmunosupresor en la lista de medicamentos), < 18 años, embarazo o posible embarazo, lactancia, ≥ 65 años con FRAIL ≥ 3.
- [ ] **Sin AINEs** si hay: ≥ 65 años, ERC, **un solo riñón**, trasplante, úlcera o sangrado, cardiopatía, **HTA**, asma, coagulopatía, hepatopatía, anticoagulante, aspirina, clopidogrel, IECA/ARA-II, diurético, ISRS/IRSN, esteroide, inmunosupresor, metotrexato, litio, alergia a AINE o aspirina, o fiebre (dengue no descartado). ¿Te parece demasiado estricto excluir por HTA o asma?
- [ ] La lumbalgia solo ofrece AINEs (NICE NG59 no recomienda paracetamol solo). Si los AINEs están contraindicados, la app no da medicamento y sugiere consultarte.
- [ ] Los medicamentos escritos a mano se detectan por palabras clave (losartán, Xarelto, tacrolimus…). Revisa `MEDS_ACTUALES` en `protocolos.js`.
- [ ] Nada está ligado a nombres de personas: las reglas salen del perfil que cada quien llena. Confirma que cada persona marque en su perfil sus enfermedades (por ejemplo **Trasplante** o **Un solo riñón**).

## 4. Criterios de referencia por protocolo
- [ ] Alarmas generales (siempre se preguntan primero): disnea o cianosis, dolor torácico, alteración de conciencia, déficit focal, sangrado digestivo, petequias, intolerancia a la vía oral u oliguria, "muy enfermo". Si la respuesta es "no sé", pasa a consulta.
- [ ] Temperatura ≥ 39.5 °C → consulta; ≥ 41 °C o < 35 °C → urgencias.
- [ ] ≥ 5 síntomas a la vez → consulta. Fiebre más dolor de cuerpo → consulta (posible dengue). Dolor abdominal con fiebre → consulta.
- [ ] Tope de días por protocolo (si se rebasa, consulta): garganta 7, gripa 10, tos 21, fiebre 2, cefalea 3, dolor de cuerpo 5, lumbalgia 14, diarrea 7, náusea 1, agruras 14, estreñimiento 21, cólico 2, alergia 28, ronchas 7, dismenorrea 3.
- [ ] Tope de intensidad (si se rebasa, consulta): 7/10 en la mayoría; 6/10 en náusea, estreñimiento y cólico.
- [ ] Garganta: Centor (fiebre, exudado, adenopatía cervical dolorosa, ausencia de tos) ≥ 3 → consulta. No se usa el ajuste McIsaac por edad.
- [ ] Siempre consulta: otalgia, disuria, ojo rojo, mareo, trauma, "otro". Siempre urgencias: dolor torácico, disnea, déficit neurológico, síncope.
- [ ] **Cólico abdominal con butilhioscina**: el automanejo del dolor abdominal es de alto riesgo. ¿Lo dejas como "siempre consulta"?
- [ ] Tos y náusea solo dan medidas generales (sin medicamento).
- [ ] Revisa cada lista de signos de alarma por síntoma en el modo Revisión.

## 5. Referencias que debes confirmar
- [ ] GPC IMSS-073-08 (faringoamigdalitis) y SSA-106-08 (diarrea en adultos): confirma la versión vigente en CENETEC; no pude confirmar el año.
- [ ] CDC dengue, AAFP "Red eye" e IDSA cistitis 2011 (hay actualización en curso): marcados "por verificar".
- [ ] Verificadas: NICE NG84 (2018), NG120 (2019), NG59 (2016, act. 2020), CG150 (2012, act. 2021), NG91 (2018); ACG diarrea 2016 (PMID 27068718); ACG ERGE 2022; ACG/CAG dispepsia 2017; AGA-ACG estreñimiento 2023; AGS Beers 2023 (PMID 37034871); OPS dengue 2022; EAACI urticaria 2022; JTF rinitis 2020; ACOG CO 760 (2018); SOGC 345 (2017); FDA fenilefrina 2024.

## 6. Pasos tuyos (no técnicos)
- [ ] Pon tu número de WhatsApp en Revisión → Publicar.
- [ ] Aprueba (o corrige) cada protocolo **y** cada medicamento, y luego sube `aprobaciones.json`.
- [ ] Prueba la app con un perfil ficticio antes de compartirla con la familia.

## 7. Novedades v2 (diagnósticos y opciones)
- [ ] **Diagnósticos probables**: cada síntoma suma puntos según las características que marca la persona (p. ej. cefalea opresiva → tensional; pulsátil, unilateral, fotofobia y náusea → migraña; Centor ≥ 3 → faringoamigdalitis estreptocócica). Se muestran hasta 5, como "Más probable / Probable / Posible", con el porqué. Revisa los pesos en `DX` de `protocolos.js`. Es una heurística mía, no un puntaje validado (excepto Centor).
- [ ] **Opciones por síntoma**: la persona elige una opción por síntoma (o "Ninguno"). No puede combinar dos AINEs (ibuprofeno + naproxeno), dos antihistamínicos, ni un AINE con subsalicilato de bismuto. El suero oral se recomienda siempre en diarrea y vómito. Paracetamol + AINE **sí** se permite en síntomas distintos; dime si lo quieres bloquear.
- [ ] Campo libre "¿Qué sientes?": sugiere síntomas por palabras clave. Si solo escriben texto, se trata como "Otro síntoma" y pasa a consulta contigo.

## 8. Novedades v3
- [ ] **Signos vitales opcionales** y sus cortes. SpO2 ≤ 92 % → urgencias; 93–94 % → consulta (en EPOC: ≤ 88 % y 89–90 %). TA ≥ 180/120 o sistólica < 90 → urgencias; ≥ 160/100 → consulta. FC ≥ 140 o < 40 → urgencias; ≥ 120 o < 50 → consulta. Glucosa < 70 o > 400 → urgencias; > 250 → consulta. Son cortes prácticos míos basados en umbrales clásicos, no tomados de una sola guía: ajústalos a tu criterio.
- [ ] **Contador de dosis del día**. Suma lo que tomaron hoy (los antigripales cuentan como paracetamol), descuenta del máximo e indica la hora de la siguiente toma. Si ya tomaron un AINE, bloquea el otro y el bismuto. Paracetamol > 4 g → consulta; ≥ 7.5 g o ≥ 150 mg/kg en el día → urgencias (posible intoxicación). El umbral de 150 mg/kg es para ingesta aguda; revisa si lo quieres más conservador.
- [ ] **Seguimiento a las 48 h** (se muestra hasta 10 días después). "Igual" o "Peor" genera una nota de seguimiento para ti.
- [ ] **Respaldo cifrado** con el PIN de la persona: ni tú puedes abrirlo sin ese PIN.
- [ ] **Botón 🆘**: 911, tu teléfono 866 123 4640, WhatsApp y la clínica que cada quien anote en su perfil. Tu número queda escrito en el código público del repositorio.
- [ ] **Botiquín familiar**: lista práctica (aparatos, medicamentos de la app con su estado de aprobación, material de curación). No la tomé de una guía; revísala.

## 9. Novedades v4
- [ ] **Fiebre en una persona trasplantada o inmunosuprimida → urgencias**, ya no consulta. Antes de esto, toda consulta de alguien trasplantado ya iba directo a ti, sin recomendaciones.
- [ ] **"Mis precauciones"** en el inicio de cada perfil: lista los medicamentos que la persona no debe tomar y por qué, según sus alergias, enfermedades, medicamentos crónicos, embarazo y lactancia. Los medicamentos escritos a mano se reconocen por palabras clave (tacrolimus, losartán, Xarelto, etc.).
- [ ] **Vacunas y chequeos** (`PREVENCION` al final de `protocolos.js`). Por confirmar:
  - Influenza: anual en todos los adultos. COVID-19 y neumococo conjugada: 60+ y grupos de riesgo (IMSS Boletín 055/2026).
  - Td cada 10 años, hepatitis B < 60 años, VPH < 27 años, zóster ≥ 50 años y Tdpa en el embarazo: **verifica el esquema nacional vigente**; no lo confirmé en una fuente oficial mexicana.
  - Chequeos con base en USPSTF: TA (2021), glucosa en 35–70 años con IMC ≥ 25 (2021), lípidos 40–75 (2022), Papanicolaou/VPH (2018), mastografía 40–74 bienal (2024), colon 45–75 (2021), TAC de tórax en fumadores (2021), aorta en hombres 65–75 que fumaron (2019), densitometría en mujeres ≥ 65 (2025), PSA 55–69 con decisión compartida (2018), hepatitis C (2020), VIH (2019). En diabetes, según ADA Standards of Care 2025: HbA1c, fondo de ojo, pies y función renal.
  - Los intervalos son simplificados (p. ej. colon "anual", que asume sangre oculta en heces).
  - Trasplante o inmunosupresión: aviso de no aplicar vacunas de virus vivos y de confirmar todo contigo.
- [ ] **"Cuándo NO usar la app"**: lista de urgencias (cardiorrespiratorias, neurológicas, sangrado, fiebre en inmunosuprimido, anafilaxia, abdomen agudo, intoxicación, hipoglucemia o hiperglucemia grave) y la Línea de la Vida 800 911 2000.
- [ ] Nuevos datos en el perfil: tabaco (nunca, actual, exfumador) y "≥ 20 paquetes-año".

## 10. Novedades v5 (tus respuestas del 10-dic)
- [x] **Venta libre confirmada** por ti para los 12 medicamentos originales.
- [ ] **Dosis conservadoras**. Paracetamol: 500 mg por toma, y 1 g solo si no funcionó y pesa ≥ 50 kg. Ibuprofeno: 200 mg (400 mg si no funcionó). Naproxeno: cada 12 h. Butilhioscina: 10 mg. Los límites diarios no cambiaron.
- [ ] **Máximo vs. sobredosis** (campo `toxica` de cada medicamento). Con aviso rojo: paracetamol (≥ 7.5 g o 150 mg/kg de una vez → urgencias aunque esté asintomático; consenso Dart 2023, JAMA Netw Open, doi:10.1001/jamanetworkopen.2023.27739), bismuto (salicilato), loperamida (arritmias) y benzonatato (convulsiones y paro en niños).
- [ ] **AINEs**:
  - HTA, IECA/ARA y diurético pasan a precaución (máximo 3 días y vigilar TA o hidratación).
  - IECA/ARA **más** diurético juntos se excluyen ("triple whammy").
  - Siguen excluidos con trasplante, monorreno, ERC, cardiopatía, úlcera, anticoagulación, ≥ 65 años y dengue.
  - Los excluidos se ven tachados con "Usualmente se usa para esto, pero en tu caso no puedes tomarlo".
- [ ] **Cólico** con cualquier comorbilidad → consulta. En mujeres se sugiere cambiar a "Cólico menstrual".
- [ ] **Prevención**:
  - Nada para menores de 15 años; se les manda con su pediatra.
  - Referencias cambiadas a CDC/ACIP 2025: COVID con decisión individual, neumococo ≥ 50, VSR ≥ 75 o 50–74 con riesgo.
  - También ADA 2026, AHA/ACC 2025, USPSTF 2018–2025 y KDIGO 2024. Se quitaron IMSS/SSA.
  - Hay un aviso en el inicio y un archivo .ics para el calendario del celular, porque sin servidor no hay notificaciones push.

## 11. Novedades v6
- [ ] **3 niveles de tratamiento** por padecimiento (`GUIA` en `protocolos.js`): 🌿 conservador (medidas naturales), 💊 intermedio y 💪 más intenso. ⭐ marca el recomendado: casi siempre el intermedio; en resfriado y náusea, el conservador. Se respetan los bloqueos por perfil y por duplicados (p. ej. AINE + bismuto).
- [ ] **Explicación tranquilizadora** por padecimiento: qué es, cuánto dura y por qué es benigno.
- [ ] **Cuadro gripal agrupado**: garganta, moco o tos más cabeza, cuerpo o fiebre forman un solo plan.
- [ ] **Cruda/resaca**: nuevo motivo con alarmas (vómito incoercible, confusión, dolor que va a la espalda, mezcla con sedantes, abstinencia). El paracetamol se excluye con alcohol en las últimas 24 h. No hay tratamiento con evidencia sólida (Pittler 2005 BMJ; Roberts 2022 Addiction).
- [ ] **Diarrea**: se pregunta explícitamente por sangre (→ urgencias). La loperamida solo aparece sin sangre y sin fiebre.
- [ ] **Loperamida** 2 mg: **venta libre NO confirmada**. Benavides la marca como "receta no obligatoria", pero la etiqueta PLM del genérico dice que requiere receta. Se muestra con esa leyenda.
- [ ] **Benzonatato** 100 mg: **venta libre NO confirmada**. La etiqueta PLM trae una leyenda de venta libre, pero no lo verifiqué en COFEPRIS. Ojo: es **antitusivo**, no actúa sobre el ardor de garganta; para el ardor están las pastillas y la miel.
- [ ] **Privacidad**: enviar la nota es opcional en recomendaciones. Se avisa que el Dr. no ve nada que no le manden. Hay un botón "Guardar solo para mí".

## 12. Novedades v7 (50 patologías de primer nivel, familia y vacunas)
- [ ] **19 motivos nuevos**, cada uno con explicación, 3 niveles, alarmas y referencias:
  - Sinusitis: AAO-HNS 2015, IDSA 2012.
  - Ronquera: AAO-HNS 2018.
  - Oído tapado/cerumen: AAO-HNS 2017; tratamiento con aceite mineral o de oliva.
  - Sangrado de nariz: AAO-HNS 2020.
  - Aftas.
  - Herpes labial.
  - Hemorroides: ASCRS 2024.
  - Gases: AGA 2023.
  - Cuello y tobillo: ACP/AAFP 2020; reglas de Ottawa.
  - Orzuelo.
  - Picadura: **alacrán o araña → urgencias**, NOM-033-SSA2-2011.
  - Quemadura leve o de sol.
  - Dermatitis de contacto.
  - Hongos en pies o ingle.
  - Acné: AAD 2024.
  - Insomnio: AASM 2017/2021.
  - Cinetosis: CDC 2024.
  - Flujo vaginal: solo consulta.
- [ ] **Plan por diagnóstico**:
  - Migraña (dentro de dolor de cabeza): AINE como primera línea.
  - Bronquitis aguda y tos posviral (dentro de tos): explicación propia.
  - Diarrea del viajero e intoxicación alimentaria (dentro de diarrea): explicación propia.
  - Oído, orina y ojo (consulta): ahora explican qué puede ser.
  - Influenza, COVID-19 leve, faringitis estreptocócica, dengue, disentería, otitis, cistitis, candidiasis y conjuntivitis se quedan como ⚠ (consulta), según lo que aprobaste.
- [ ] **Cambios de reglas**:
  - Diarrea con sangre pasa de urgencias a consulta (disentería). Urgencias se queda para deshidratación y sangrado abundante.
  - "Viaje reciente" ya no manda a consulta por sí solo; solo si hay fiebre o más de 3 días.
  - Agruras con uso frecuente de AINE o alcohol → consulta (gastritis).
  - Alarma general de sangrado: "heces negras como chapopote o sangrado abundante por el recto", para no mandar a urgencias cada sangrado hemorroidal.
- [ ] **Medicamentos nuevos, todos con "venta libre NO confirmada"** (revisa cada uno):
  - Simeticona, dimenhidrinato (excluido en ≥ 65 por Beers), hidrocortisona 1%, clotrimazol 1%, terbinafina 1%, peróxido de benzoilo, oximetazolina (máx. 3 días), diclofenaco gel 1%, benzocaína oral (metahemoglobinemia) y melatonina (es suplemento; evidencia débil).
  - Aciclovir crema: Benavides la marca como "Receta No Obligatoria".
- [ ] **Edad**:
  - Dosis desde los **16 años**.
  - De 14 a 15 años: orienta sin dosis.
  - **Menores de 14**: avisa en el perfil y siempre manda al pediatra.
  - Bismuto excluido en < 18 (síndrome de Reye).
- [ ] **Familia**:
  - Se agregó un menor de 14 años a una familia.
  - Tarjeta especial "Nuestra abuelita". Por edad le aplican las reglas de ≥ 65: sin AINE oral (Beers), FRAIL y precauciones.
- [ ] **Vacunas**:
  - Se quitaron las de rezago infantil (VPH y hepatitis B universal). Hepatitis B solo queda por diabetes, ERC, hígado o trasplante.
  - Influenza y COVID son de temporada: "toca" de octubre a marzo si no se registró en la temporada.
  - Cada vacuna o chequeo dice "Cuándo".

## 13. v8: cruda corregida
- [ ] **Corrección**: la cruda con dolor de cabeza ya no manda a consulta por la duración o la intensidad del dolor de cabeza. Los síntomas típicos (cabeza, náusea, ardor, cuerpo) se evalúan dentro de la cruda. Solo deriva si dura más de 2 días, si el dolor es 10/10 o si hay alarmas. Antes derivaba con dolor de 8/10 o al poner "2 días".
- [ ] **Niveles de la cruda**:
  - Leve: agua, suero o Electrolit, desayuno con carbohidratos y sal, jugo de fruta, la taza de café habitual, dormir y nada de alcohol.
  - Moderado ⭐: lo del leve más ibuprofeno con comida, y antiácido si hay ardor.
  - Intenso: Alka-Seltzer **o** ibuprofeno, nunca los dos.
- [ ] **Alka-Seltzer** (aspirina 324 mg, bicarbonato de sodio 1.98 g y ácido cítrico 1 g):
  - Pertenece al grupo de los salicilatos: no se combina con AINE ni con bismuto.
  - Se excluye con ardor de estómago o náusea, HTA (más de 1 g de sodio por dosis), ERC, monorreno, trasplante, cardiopatía, úlcera, coagulopatía, asma, anticoagulante o antiagregante, ISRS, esteroide, ≥ 65 (Beers) y < 18 (Reye).
  - El límite en la app es de 4 tabletas al día.
- [ ] Ardor de estómago (o náusea en la cruda) ahora bloquea los AINE orales.
- [ ] La evidencia sigue siendo muy baja para cualquier remedio (Roberts 2022, Addiction, doi:10.1111/add.15786; Wang 2026, Front Pharmacol, doi:10.3389/fphar.2026.1945900).

## 14. v9 — Tos aguda actualizada (2026-12-11)

**Qué dice la evidencia (resumen):**
- NICE NG120 (2019): la tos aguda dura en promedio 2–3 semanas; no antibióticos. Autocuidado: miel, pelargonio, jarabes con dextrometorfano o guaifenesina (evidencia limitada; no en < 12 años).
- CHEST Expert Panel (Malesker 2017): evidencia insuficiente para recomendar antitusivos o expectorantes de venta libre en tos por resfriado.
- Abuelgasim, BMJ EBM 2021 (metaanálisis, doi:10.1136/bmjebm-2020-111336): la miel mejora frecuencia (SMD −0.36) y severidad (SMD −0.44) de la tos vs cuidado usual.
- Llor, Fam Pract 2023 (ECA, n=194 adultos, bronquitis aguda, doi:10.1093/fampra/cmac112): dextrometorfano 15 mg c/8 h, ipratropio y miel no redujeron los días de tos moderada-grave vs cuidado usual (estudio con poder insuficiente por COVID).
- ERS 2020 (Morice): tos > 8 semanas = crónica, requiere estudio.

**Cambios:**
- [ ] Nivel conservador: líquidos tibios, vapor, evitar humo, cabecera elevada, sorbos de agua.
- [ ] Nivel intermedio ⭐: miel + pastillas. Con diabetes el texto cambia: máx. 1 cucharadita, contarla, no si está descontrolada; pastillas SIN azúcar.
- [ ] Nivel intenso: elegir UNO entre benzonatato (tos seca) / guaifenesina sola (flema).
- Dextrometorfano: RETIRADO por decisión del Dr. Eduardo M. (2026-12-10). La app aconseja evitar jarabes que lo traigan (p. ej. Tukol-D).
- [ ] Nuevo: Guaifenesina 200 mg c/6–8 h, recomendado ≤ 1,200 mg/día (etiqueta 2,400). Excluido en ERC, monorreno, trasplante. Venta libre "probable".
- [ ] Cuadro gripal con tos: intenso ofrece benzonatato (igual que antes).
- [ ] Motor: las medidas ahora pueden depender del perfil (p. ej. miel con o sin diabetes).

## 15. v11 — Avisos sin bloqueo, alimentos, resfriado/alergia, diarrea, respaldo (2026-12-10)

**Nuevo nivel "Avísale al Dr." (no bloquea el tratamiento):** la persona ve su plan y un recuadro naranja con el motivo; el botón de WhatsApp dice "te lo recomiendo" y el PDF trae la sección "Avisar al Dr.". Si el signo contraindica un medicamento, ese medicamento sale tachado (p. ej. sangre o fiebre en diarrea → loperamida tachada).
- [ ] Pasaron de "consulta" a "avisar": resfriado (dolor facial con fiebre, doble empeoramiento); tos (silbido); fiebre (escalofríos, viaje); cuerpo (estatina); diarrea (sangre, fiebre, >6 evacuaciones, antibiótico reciente, viaje); agruras (AINE/alcohol, vómito, omeprazol sin respuesta); estreñimiento (sangre, >7 días); cólico (≥60 años); alergia (silbido); ronchas (medicamento nuevo, >24 h); dismenorrea (sangrado abundante, cambio >25 años, dispareunia, DIU); cruda (frecuente); cerumen (zumbido); nariz (anticoagulante, frecuente); hemorroides (trombosada); orzuelo (semanas); picadura (garrapata); acné (ánimo, inicio adulto).
- [ ] Siguen en consulta/urgencias los datos de alarma mayores (Centor ≥3, Ottawa, cefalea con banderas rojas, lumbalgia con banderas, pérdida de peso, perfil de trasplante, etc.).
- [ ] Diarrea + vómito juntos → aviso de deshidratación.
- [ ] Náusea/vómito: si marca "Vómito de comida" → avisar al Dr. (nota del Dr. en aprobaciones.json).

**Qué comer:** recomendados / a evitar en diarrea, náusea-vómito, agruras, estreñimiento, gases, cólico, cruda, hemorroides, fiebre y cuadro gripal.

**Diarrea:** más medidas naturales (suero, agua de arroz o caldo si no hay suero, no ayunar, manzanilla). Probióticos: no recomendados (Cochrane 2020, Collinson). Racecadotrilo (Hidrasec): aparece como con receta en México; no se incluyó.

**Escurrimiento nasal:** nuevas características (comezón, por temporadas, fiebre/garganta/cuerpo) que separan rinitis alérgica de resfriado viral.
- [ ] Alérgico (ARIA-EAACI 2024–2025): lavado nasal → antihistamínico no sedante (fexofenadina/loratadina/cetirizina) → esteroide nasal diario (mometasona).
- [ ] Viral: lavado nasal + paracetamol ⭐ → AINE + oximetazolina ≤3 días + antihistamínico solo 1–2 días (Cochrane 2015/2016/2022). Sin antitusivos ni expectorantes en el cuadro gripal.
- [ ] Guaifenesina retirada.

**Medicamentos nuevos:** fexofenadina (probable OTC), mometasona nasal (verificar), lavado nasal salino (confirmado), clonixinato de lisina (etiqueta PLM: **requiere receta**; incluido por indicación del Dr. para dismenorrea, con etiqueta visible).
- Polietilenglicol 3350 (Contumax): la etiqueta PLM dice "Su venta requiere receta médica" → NO se agregó.

**Otros:** orzuelo = "perrilla" (Tobradex solo si el Dr. lo indica; Cochrane 2017 sin evidencia); herpes zóster nuevo protocolo de consulta (antiviral con receta < 72 h; zona oftálmica → urgencias); picaduras: insectos comunes sin aviso, animal ponzoñoso o "no sé qué fue" → avisar; alacrán/viuda negra/violinista → urgencias.

**Respaldo:** botón "Respaldar / Restaurar" en la pantalla de inicio: exporta todos los perfiles (cada uno cifrado con su PIN) a un archivo para Drive/WhatsApp y lo restaura en otro celular.

## 16. v12 — Perfil de trasplante renal (2026-12-11)

Nuevo módulo `trasplante.js` (genérico, sin datos de nadie): "Mis medicamentos y horarios" en todos los perfiles; panel de trasplante con revisor de interacciones (CNI/mTOR/MPA/AZA), buscador "¿Puedo darle…?", guía qué sí/qué no por síntoma, cuidados de largo plazo (KDIGO, PTDM 2024, AST IDCOP 2019, IWGDF 2023) y PDF para el Dr. Nueva comorbilidad "pie diabético". Fuentes, tabla de interacciones e incertidumbres en **REVISION_TRASPLANTE.md**. Todo pendiente de revisión del Dr.

## 17. Más flexible (2026-12-10, a petición del Dr.)

- Texto libre sin botones: si se reconocen síntomas, se usan (antes caía en "Otro síntoma" → consulta).
- "No sé" en un signo de alarma de nivel consulta → **avisar** (se muestra el plan y se recomienda avisar). "No sé" en uno de urgencias sigue → consulta.
- Centor incompleto → avisar. Muchos síntomas: umbral de 5 a 6 y ahora solo avisar.
- Fiebre + dolor de cuerpo: antes consulta (posible dengue); ahora **avisar**, con AINEs tachados y solo paracetamol mientras no se descarte dengue (OMS).
- Siguen igual: fiebre ≥ 39.5 °C, duración mayor a la del protocolo, comorbilidades, trasplante, embarazo, menores, fragilidad.
