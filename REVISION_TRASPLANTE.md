# Revisión clínica: receptor de trasplante renal (módulo `trasplante.js`)

Revisión hecha el 11 de diciembre de 2026 para el Dr. Eduardo M. Es genérica: no contiene datos de ningún paciente. Lo personal (medicamentos, dosis, horarios, año del trasplante, creatinina basal) vive solo en el perfil cifrado del celular.

Todo el módulo está **pendiente de revisión del Dr.**: es una herramienta de apoyo para el médico, no un sistema de recomendaciones para el paciente. Las reglas de siempre se mantienen: con trasplante o inmunosupresión, toda consulta va al Dr. y la fiebre va a urgencias.

## 1. Qué hace la app

1. **Mis medicamentos y horarios.** Está en todos los perfiles. Se captura cada medicamento con su dosis, el momento del día (al despertar, desayuno, comida, cena, al dormir), la hora y notas. La app reconoce unos 90 fármacos por nombre genérico o comercial y los usa también para las reglas generales; por ejemplo, tacrolimus marca el perfil como inmunosupresión.
2. **Panel "Trasplante: medicamentos e interacciones".** Aparece solo si el perfil tiene trasplante o inmunosupresión. Incluye:
   - las interacciones entre los fármacos capturados, ordenadas por gravedad;
   - un buscador **"¿Puedo darle…?"**, que revisa un fármaco, alimento o hierba contra todo lo que toma el paciente;
   - una guía de qué sí y qué no tomar por síntoma;
   - los cuidados de largo plazo según el perfil (DM, cardiopatía, pie diabético);
   - los datos del trasplante.
3. **PDF.** La lista de medicamentos, los datos del trasplante y las interacciones se agregan a la nota SOAP y al PDF del perfil. En las consultas de un paciente trasplantado, la nota además incluye una "guía de apoyo para el Dr." para los síntomas que reportó.
4. **Pantalla de resultado.** En la consulta, el paciente ve solo lo que debe **evitar** mientras el Dr. le contesta. Nunca ve qué sí tomar.
5. **Nueva comorbilidad:** "Pie diabético: amputación o úlcera previa en pies".

## 2. Interacciones incluidas y su fundamento

| Combinación | Severidad | Fuente |
|---|---|---|
| CNI/mTOR + inhibidores fuertes de CYP3A4 (claritromicina, azoles sistémicos, ritonavir/Paxlovid) | Grave | Fichas técnicas; Paxlovid y tacrolimus en SOT, OFID 2022 (doi:10.1093/ofid/ofac238) |
| CNI/mTOR + inhibidores moderados (fluconazol, diltiazem, verapamilo, amiodarona, toronja, granada, CBD) | Grave | Fichas técnicas; caso con fluconazol, BMJ Case Rep 2021 (doi:10.1136/bcr-2021-242917); revisión de hierbas y alimentos, Pharmaceutics 2022 (doi:10.3390/pharmaceutics14102154) |
| CNI/mTOR + inductores (rifampicina, carbamazepina, fenitoína, hierba de San Juan) | Grave (riesgo de rechazo) | Fichas técnicas; Pharmaceutics 2022 |
| CNI + AINE, contraste o aminoglucósido | Grave | Cohorte VA en trasplante renal, Transplantation 2019 (doi:10.1097/TP.0000000000002689); J Clin Pharmacol 2018 (doi:10.1002/jcph.1264) |
| CNI + IECA/ARA, espironolactona, TMP-SMX o potasio | Hiperpotasemia | Fichas técnicas; KDIGO PA 2021 |
| Ciclosporina + simvastatina/lovastatina | Contraindicado | Fichas técnicas; KDIGO lípidos 2013 |
| Ciclosporina + atorvastatina (máximo 10 mg) o rosuvastatina (máximo 5 mg) | Ajuste de dosis | Fichas técnicas |
| CNI + colchicina | Grave | Ficha técnica |
| Azatioprina + alopurinol/febuxostat | Grave (aplasia medular) | Pharmacotherapy 2020 (doi:10.1002/phar.2362); caso en trasplantado, EHJ Case Rep 2020 (doi:10.1093/ehjcr/ytaa326) |
| Micofenolato + antiácidos de Al/Mg, calcio, sevelamer o hierro | Separar 2 h | Ficha técnica |
| Micofenolato mofetilo + IBP | Vigilar | Metaanálisis, Ther Drug Monit 2022 (doi:10.1097/FTD.0000000000000947) |
| Tacrolimus + omeprazol/esomeprazol | Vigilar; preferir pantoprazol | Drug Saf 2014 (doi:10.1007/s40264-014-0144-0) |
| Clopidogrel + omeprazol | Usar pantoprazol | Drug Saf 2014 |
| mTOR + IECA | Angioedema | Ficha técnica |
| Esteroide + AINE / quinolona / diabetes | Sangrado / tendón / hiperglucemia | Fichas técnicas; consenso PTDM 2024 |
| DOAC + CNI | Moderada; preferir apixabán | Expert Rev Clin Pharmacol 2019 (doi:10.1080/17512433.2019.1637733) |
| QT largo sumado (tacrolimus + macrólido, quinolona, ondansetrón, domperidona, azol) | Moderada | Fichas técnicas |
| Vacunas de virus vivos | Contraindicadas | AST IDCOP 2019 (doi:10.1111/ctr.13563) |
| Enemas o laxantes de fosfato o magnesio | Grave con función renal baja | KDIGO 2009; fichas técnicas |
| Diarrea | Sube el nivel de tacrolimus | Transpl Int 2001 (doi:10.1007/s001470100331) |

## 3. Qué sí y qué no por síntoma (resumen)

- **Dolor o fiebre.** Paracetamol, máximo 3 g al día. **Nunca AINE oral.** Metamizol solo en dosis única o curso muy corto. Fiebre de 38 °C o más: urgencias.
- **Gripa.** Lavado nasal, paracetamol, y loratadina o fexofenadina si hay alergia. Hacer prueba de influenza y COVID pronto. **No usar antigripales con pseudoefedrina o fenilefrina** (cardiopatía, HTA). **No dar Paxlovid sin el equipo de trasplante**; las alternativas son remdesivir o molnupiravir. Si hace falta un macrólido, azitromicina y no claritromicina.
- **Diarrea.** Suero oral y **avisar el mismo día**, porque sube el tacrolimus y puede venir del micofenolato o de una infección (C. difficile, CMV). Suspender iSGLT2, metformina y diurético los días de enfermedad.
- **Vómito.** Si el paciente vomita la dosis del inmunosupresor: avisar de inmediato.
- **Agruras.** Pantoprazol. Antiácidos separados 2 h del micofenolato.
- **Estreñimiento.** Polietilenglicol o senósidos. **Nunca enema Fleet.**
- **Piel.** Antimicóticos tópicos sin problema. Fluconazol oral solo ajustando el inmunosupresor.
- **Antibióticos.** Betalactámicos de primera elección, ajustados a la TFG. Para IVU, fosfomicina, o nitrofurantoína solo si la TFG es de 30 o más, siempre con urocultivo.
- **Pies.** Hay una sección aparte; ver punto 4.

## 4. Cuidados de largo plazo

- **Laboratorios.** Creatinina cada 2 a 3 meses después del primer año. Nivel del inmunosupresor de 3 a 7 días después de iniciar cualquier fármaco que interactúe. (KDIGO 2009, doi:10.1111/j.1600-6143.2009.02834.x)
- **Presión arterial.** Meta menor de 130/80 en receptores de trasplante. (KDIGO 2021, doi:10.1016/j.kint.2020.11.003)
- **Lípidos.** Estatina compatible con el inmunosupresor. (KDIGO 2013, doi:10.7326/M13-2453)
- **Diabetes.** Metformina si la TFG es de 30 o más. Los iDPP-4 son seguros. Los iSGLT2 y arGLP-1 se aceptan con injerto estable. Insulina si hay descompensación. (Consenso PTDM 2024, doi:10.1093/ndt/gfad258)
- **Piel.** Revisión por dermatología al menos cada año y protector solar diario. (Transpl Int 2019, doi:10.1111/tri.13520)
- **Vacunas.** Solo inactivadas o recombinantes: influenza, COVID, neumococo (PCV20/21), **Shingrix en 2 dosis** (MMWR 2022, doi:10.15585/mmwr.mm7103a2), hepatitis B, Tdpa y VSR. Ninguna vacuna viva.
- **Pie con amputación previa.** Es riesgo IWGDF 3: exploración profesional cada 1 a 3 meses, calzado terapéutico, autoexploración diaria, nunca andar descalzo y atención el mismo día ante cualquier herida. (IWGDF 2023, doi:10.1002/dmrr.3657)
- **Vida segura.** Alimentos bien cocidos, lácteos pasteurizados, agua purificada y guantes para el jardín. (AST IDCOP 2019, doi:10.1111/ctr.13519)

## 5. Lo que la evidencia NO resuelve (sea crítico con esto)

1. **iSGLT2 y arGLP-1 en trasplante renal.** La evidencia es observacional, más metaanálisis (Transplantation 2025, doi:10.1097/TP.0000000000005496) y un ensayo pequeño mecanístico (doi:10.2215/CJN.0000000951). **No hay ensayos grandes con desenlaces duros en receptores de trasplante**, que quedaron excluidos de EMPA-KIDNEY, DAPA-CKD y FLOW. Usarlos es una decisión con su nefrólogo.
2. **AINE tópico (diclofenaco gel).** La absorción sistémica es baja, pero **no hay estudios en trasplantados**. Por eso quedó como "precaución, que el Dr. decida".
3. **Metamizol.** No hay datos de calidad en trasplante. El riesgo de agranulocitosis es real y se suma al del micofenolato o la azatioprina. Solo dosis única.
4. **Melatonina con tacrolimus.** Hay reportes contradictorios.
5. **Cúrcuma, jengibre en cápsulas y moringa.** Solo hay reportes de casos o datos in vitro de que suben el tacrolimus. La regla práctica de AST es no usar ningún suplemento sin consultarlo.
6. **IBP con micofenolato.** Bajan la exposición al micofenolato mofetilo, pero **no se demostró más rechazo**. Por eso aparece como "vigilar", no como prohibido.
7. **Amlodipino con tacrolimus.** El aumento es pequeño y variable según el genotipo CYP3A5. La combinación es habitual y aceptada.
8. **Nicotinamida para prevenir cáncer de piel.** El ensayo ONTRANS de 2023 no mostró beneficio en trasplantados. **No se recomienda.**
9. **Metas de HbA1c en diabetes postrasplante.** El consenso las individualiza; no hay una meta probada.
10. **Antigripales.** La fenilefrina oral no es eficaz (FDA 2023). La pseudoefedrina sube la presión. En un paciente con infarto previo y HTA conviene evitar ambas.
11. **Las fuentes de las interacciones son, sobre todo, fichas técnicas y reportes de casos, no ensayos.** La lista **no es exhaustiva**. Que la app no muestre una interacción no garantiza que no exista. Ante cualquier fármaco nuevo, medir el nivel del inmunosupresor es lo más seguro.
12. **Fechas de las guías.** La guía KDIGO de cuidado del receptor es de 2009. No verifiqué si KDIGO ya publicó una actualización: conviene confirmarlo antes de apoyarse en las metas de laboratorio.

## 6. Qué conviene que el Dr. verifique

- Que los nombres comerciales mexicanos que use la familia se reconozcan; si no, agregarlos a `k` en `trasplante.js`.
- Las metas de nivel de tacrolimus que maneja su centro, porque varían según el tiempo postrasplante y el esquema.
- Si en el esquema hay azatioprina y se piensa en alopurinol, o si hay ciclosporina y se piensa en una estatina.
