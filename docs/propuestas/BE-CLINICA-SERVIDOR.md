# BE Clínica: lo que haría el servidor

**Estado: propuesta, sin programar.** No hay ninguna tabla, migración ni operación hecha. Lo decide Elián. Fecha: 1/1/2027.

Las reglas que no dependen del servidor ya están en `packages/domain/src/clinica/`, con sus pruebas: los valores, las cuentas, quién ve qué y la historia. El servidor las usa; no las vuelve a escribir.

## 1. Lo que hay que decidir primero

| # | Pregunta | Lo que recomiendo |
|---|---|---|
| 1 | ¿De quién es la historia: de la clínica o de BE? | De la persona, guardada por la clínica. BE trabaja para la clínica, con contrato (Ley 25.326, art. 25). Cambia casi todo lo que sigue: que lo confirme el abogado |
| 2 | ¿Dónde viven estos datos? | En una base aparte de la de entrenamiento y nutrición, con su propia clave y su propia copia. Una falla en un lado no abre el otro |
| 3 | ¿Con quién se empieza? | Una clínica chica, cargando a mano y con PDF. Sin laboratorio conectado y sin recetas |
| 4 | ¿Se cargan datos reales antes de la respuesta legal? | No |
| 5 | ¿BE emite recetas u órdenes? | No. La Resolución MS 2214/2025 pide plataformas registradas. Llegado el caso, se conecta a una que ya lo esté |

## 2. Lo que se reusa y lo que falta

BE ya tiene piezas que sirven tal cual o casi:

- `registro_de_auditoria` y `decision_de_acceso`: quién pidió qué, sobre quién, y por qué se le dijo que sí o que no.
- `consentimiento` y `version_de_consentimiento`: el permiso con el texto exacto que se aceptó, y su retiro.
- `pedido_de_derecho`, `exportacion_propia` y `registro_de_supresion`: pedir una copia, corregir o borrar.
- `medio` y `original_de_medio`: un archivo con su huella (SHA-256). Hoy están pensados para imágenes: falta el PDF.
- `registro_de_idempotencia`: que un envío repetido no cargue dos veces.

Lo que no alcanza: hoy el `vinculo` es entre **un** profesional y **una** persona. Una clínica tiene áreas, guardias y gente que entra y sale. Falta la institución.

## 3. Tablas

Nombres en castellano, como las demás. En todas: identificador, momento de ocurrencia y momento de registro.

**La clínica y su gente**

| Tabla | Guarda | Regla |
|---|---|---|
| `institucion` | Nombre, CUIT, código REFES, responsable de la historia | |
| `area_de_institucion` | El área y su rol en la función `queVe` | Un área sin rol conocido no ve nada |
| `integrante_de_institucion` | Identidad, área, matrícula, desde y hasta | Con fecha de baja, deja de ver ese día |
| `persona_de_institucion` | La persona en esa clínica: número de historia y documento | El documento, cifrado. Única por clínica |
| `atencion` | Quién atiende a quién, por qué (turno, pase, guardia o plan), desde y hasta | De acá sale `laAtiende`. Sin una vigente no se ve nada |

**La historia**

| Tabla | Guarda | Regla |
|---|---|---|
| `hecho_clinico` | Fecha con su precisión (día, mes o año), fecha de carga, autor, área, origen, clase, título y texto | Solo se agrega. La base rechaza `UPDATE` y `DELETE`, también al usuario de la API |
| `valor_de_hecho` | Analito, código LOINC si está confirmado, número, comparador («<» o «>») si lo trajo, unidad, rango del informe, y el original tal cual vino: número, unidad y código | El rango es el del informe. Nunca se completa con uno nuestro. Si se convirtió la unidad, el original se guarda siempre |
| `correccion_de_hecho` | Qué hecho reemplaza, cuál lo reemplaza, por qué, si lo retira y qué valores saca | Se corrige siempre la última versión. Una corrección que se olvida de un valor o de un pedido no lo borra: no entra, o el pedido sigue abierto. Un retiro por error se deshace con otro hecho |
| `version_de_la_persona` | Lo que la persona deja al lado de un hecho | La persona no corrige lo que escribió un profesional. Se leen los dos |
| `pedido_clinico` | Qué se pidió, en qué partes, para cuándo, qué área lo sigue | Sin fecha, queda «sin decir para cuándo» |
| `respuesta_de_pedido` | El hecho que lo contesta y qué partes | El pedido tiene que existir y ser anterior. Queda abierto hasta que estén todas las partes |
| `retiro_de_pedido` | Quién lo retiró y por qué | Es la única forma de cerrarlo sin respuesta. Lo hace un profesional, con motivo |
| `revision_de_resultado` | Quién miró qué valor, y cuándo | Mirar en pantalla no es revisar: es un botón, con nombre. Un resultado fuera de rango se cierra solo así, o con otro posterior dentro del rango |
| `documento_de_hecho` | El papel original y su huella | El original queda siempre, aunque la lectura se corrija |

**Quién ve qué**

| Tabla | Guarda | Regla |
|---|---|---|
| `indicacion_para_el_equipo` | Las frases elegidas, quién firmó, desde y hasta | Solo frases de la lista del dominio. Firma un médico y vence como mucho a los seis meses. La firma sale con el nombre y «médica o médico que la atiende», sin la especialidad |
| `parte_para_un_area` | Un título y un texto escritos para farmacia, enfermería o kinesiología | El título del dato no viaja: puede ser el diagnóstico. Si falta uno de los dos, esa área no ve nada |
| `reserva_de_hecho` | Las áreas que eligió la persona para un dato (por ejemplo, su ánimo) | Le gana a la tabla de áreas |
| `permiso_de_cuidador` | A quién, qué clases de dato, hasta cuándo | Lo da la persona, vence y se retira |
| `acceso_de_emergencia` | Quién entró sin atenderla, por qué, y quién lo revisó después | Solo guardia. Le avisa a la persona y a la dirección médica |

**Lo que entra de afuera**

| Tabla | Guarda | Regla |
|---|---|---|
| `mensaje_recibido` | El mensaje entero, de qué laboratorio, su identificador y su huella | No se toca. El mismo identificador no entra dos veces |
| `valor_en_espera` | Lo que no se pudo cargar solo, con el motivo | No aparece en la historia hasta que lo resuelve una persona |
| `codigo_de_laboratorio` | El código y la unidad de ese laboratorio, y a qué analito corresponden | La arma y la firma alguien del laboratorio |

## 4. Operaciones

Todas con sesión, segundo factor y registro. Ninguna dirección lleva datos de la persona: van identificadores opacos.

| Operación | Qué hace | Cuidado |
|---|---|---|
| `GET /clinica/personas/:id/historia` | Lo vigente, ya pasado por `queVe` | Lo que no puede ver no viaja, ni se dice que falta |
| `GET …/valores/:analito` | La serie con lo que pasaba alrededor | La frase «que coincida no es causa» viaja con el dato |
| `GET …/abierto` | Resultados sin revisar y pedidos sin respuesta | |
| `GET …/hechos/:id/versiones` | Todas las versiones | De un hecho retirado, solo cuándo y quién |
| `GET …/hechos/:id/versiones-para-auditoria` | El contenido entero, también el retirado | Permiso de auditoría, nombre y motivo. Queda anotado |
| `POST …/pedidos/:id/retiro` | Cierra un pedido que ya no hace falta | El motivo es obligatorio |
| `POST …/hechos` | Agrega un hecho | Con clave de idempotencia |
| `POST …/hechos/:id/correccion` | Agrega el hecho que corrige | El motivo es obligatorio. Dos correcciones a la vez: entra una y la otra recibe un conflicto |
| `POST …/resultados/:id/revision` | «Lo miré» | Con nombre y fecha |
| `POST …/indicaciones` | Firma lo que le llega al gimnasio o a la mesa | Solo médicos que la atienden |
| `GET …/equipo/:hecho` | Un dato, visto por cada rol | Solo quien ya ve el dato entero |
| `POST` y `DELETE …/permisos-de-cuidador` | Da o retira | Solo la persona |
| `GET …/accesos` | Quién miró su historia | La persona ve todos; el profesional, los suyos |
| `POST …/emergencia` | Abre por un rato, con motivo | Vence sola a las horas que se decidan |
| `GET /clinica/tablero?mes=` | Cuántos, por área | Usa `tableroDeDireccion`: mes cerrado, un solo corte, números de cinco en cinco. Se tapa si los que tienen el dato, o los que no, son menos de cinco, también cero. El total cuenta a cada persona una vez, y no va si hay una fila tapada. El redondeo no es una garantía: si se sabe que entró una sola persona y nada más cambió, en uno de cada cinco casos se deduce. Hay que decidir si alcanza o si se cuenta por trimestre |
| `POST /clinica/papeles` | Sube un papel | Queda en espera hasta que alguien confirma la lectura |
| `POST /clinica/laboratorio/mensajes` | Recibe del laboratorio | Credencial propia de cada laboratorio |

Si no puede ver a la persona, contesta «no está», igual que si no existiera. Contestar «no tenés permiso» ya diría que es paciente.

## 5. Permisos

Para ver algo tienen que darse las cinco cosas. Si falta una, es no:

1. La cuenta es de un integrante activo de la clínica.
2. Hay una `atencion` vigente entre los dos, o una emergencia abierta.
3. La tabla de áreas lo permite para esa clase de dato.
4. La persona no lo reservó para otra área.
5. El consentimiento que corresponde sigue vigente.

- **Entrenador y nutricionista:** solo indicaciones, firmadas y vigentes. Para ellos se arma una respuesta aparte, con otro esquema: el diagnóstico no está ni escondido.
- **Quien administra la clínica:** maneja cuentas, no lee historias. Si además es médico, entra con su área y queda registrado así.
- **Equipo de BE:** sin acceso a historias. Para una falla, un acceso con motivo, con fin y a la vista de la clínica.
- En la base, además, seguridad por fila por institución: si la API se equivoca, la base igual no mezcla dos clínicas.

## 6. Quién miró

- Se anota cada apertura de una historia, de un papel y de una versión: quién, su área, cuándo, qué y por qué motivo.
- También se anotan los intentos rechazados. Muchos seguidos avisan al responsable.
- No se guarda el contenido en el registro, solo el identificador.
- El registro no lo puede borrar nadie que use la API. Una copia sale todos los días a otro lugar.
- La persona lo ve en palabras: «Irene Sosa, de Clínica médica, abrió tus análisis el 24 de noviembre».

La Ley 27.706 (art. 7) pide poder asociar cada acción con quien la hizo.

## 7. Corregir, guardar y borrar

- **Corregir** es agregar otro hecho, con su motivo. La versión anterior queda a la vista. La Ley 27.706 (art. 4) no deja cambiar sin registrar. La 26.529 (art. 13) pide asegurar la integridad y nombra varias formas: medios que no se reescriben, control de modificación de campos «o cualquier otra técnica idónea». Solo agregar, con huella y copia afuera, es la nuestra; si alcanza lo dice el abogado (pregunta 3).
- **Un dato de otra persona** se retira con un hecho que lo dice. Es la única excepción a «la versión anterior queda a la vista»: en la pantalla y en las copias va solo que se retiró, cuándo y quién. El contenido y el motivo quedan para la auditoría, con permiso.
- **Guarda:** al menos 10 años desde la última actuación (Ley 26.529, art. 18). El reloj arranca de nuevo con cada hecho.
- **Borrar a pedido:** si hay obligación de conservar, no se borra (Ley 25.326, art. 16). Se contesta por escrito, con el motivo, dentro de los 5 días hábiles.
- **Copia para la persona:** en 48 horas (Ley 26.529, art. 14). Un PDF que se lee, más un archivo FHIR.
- **Si la clínica se va:** se le entrega todo, se comprueba que lo pueda abrir y recién ahí se borra lo nuestro. Los 10 años son de quien tiene la guarda: el establecimiento o el profesional (Ley 26.529, art. 18). BE presta un servicio por cuenta de la clínica, y el artículo 25 de la Ley 25.326 le pide destruir al terminar. Solo puede guardar hasta dos años más, si la clínica lo autoriza por escrito y se espera otro encargo. Esos dos años no reemplazan a los diez: BE no puede ser el único lugar donde está la historia.
- **Copias de seguridad:** cifradas y con una restauración probada antes del primer dato real. Una copia de seguridad no se abre para sacar un dato: si se restaura, los retiros se vuelven a aplicar antes de que alguien la use.

## 8. Cómo entra un papel

1. Se sube la foto o el PDF. Se guarda el original con su huella.
2. Una persona pasa los datos mirando el papel al lado. Más adelante puede ayudar una lectura automática, pero nunca carga sola.
3. Antes de guardar se compara nombre y documento con los de la persona. Si no coinciden, no entra.
4. Cada número va con su unidad y el rango **de ese papel**. Un número sin unidad queda en espera.
5. Queda como hecho con origen «papel», la fecha del papel y la fecha de carga.

Mandar papeles a una inteligencia artificial de afuera es ceder datos de salud a otro país. No se hace sin la respuesta 8 de la sección 10.

## 9. Cómo entra un resultado de laboratorio

Hay dos idiomas. Los laboratorios suelen hablar HL7 v2 (mensaje `ORU^R01`); la Argentina va hacia FHIR R4. BE acepta los dos y los pasa por la misma aduana.

| En BE | FHIR R4 | HL7 v2 |
|---|---|---|
| El informe | `DiagnosticReport` | `OBR` |
| Cada valor | `Observation.valueQuantity` | `OBX-5` y `OBX-6` |
| El rango | `Observation.referenceRange` | `OBX-7` |
| Qué se midió | `Observation.code` (LOINC) | `OBX-3` |
| El día de la muestra | `Observation.effectiveDateTime` | `SPM-17`; si falta, `OBX-14` |
| Si es final o corregido | `Observation.status` | `OBX-11` |
| La persona | `Patient.identifier` (DNI, del RENAPER) | `PID-3` |
| De dónde salió | `Provenance` | `MSH` |
| Quién miró | `AuditEvent` | |

**La aduana.** Pasa solo lo que cumple todo; lo demás va a `valor_en_espera`:

- La persona coincide por documento y fecha de nacimiento. Nunca solo por nombre.
- El código está en la tabla de ese laboratorio. Un código LOINC sin confirmar no se adivina.
- La unidad es la que esperamos, una equivalente (mEq/l y mmol/l en sodio y potasio; µUI/ml y mUI/l en TSH; 10⁹/l y miles/µl en plaquetas) o una que se convierte con una cuenta del dominio, como la creatinina en µmol/l. El rango se convierte igual. Siempre se guarda el original.
- El número es un número, con o sin comparador. «Menor a 0,01» entra como 0,01 y «<»: se ve en el gráfico con otra marca, llega a «sin revisar» si corresponde, y las cuentas dicen que no pueden usarlo.
- Un número imposible no se descarta: se frena y se avisa que hay que confirmarlo con el laboratorio ya.
- El filtrado que informa el laboratorio lleva el código de su fórmula: 98979-8 es CKD-EPI 2021; 77147-7 y 33914-3 son MDRD. No se mezclan en una misma comparación.

**Según el estado.** Se compara siempre con lo que ya había de la misma muestra.

| FHIR R4 | HL7 v2 (`OBX-11`, tabla 0085) | Qué hace BE |
|---|---|---|
| `final` | `F` | Entra como hecho. Si había un provisorio igual, ese pasa a final. Si había un provisorio distinto, entra como corrección y se avisa |
| | `U` | El provisorio pasa a final sin que lo manden de nuevo. Si no tenemos el provisorio, queda en espera |
| `corrected` o `amended` | `C` | Entra como corrección. Si alguien ya había mirado el anterior, el nuevo queda sin revisar y se le avisa |
| `preliminary` | `P`, `R`, `S` | Se guarda como provisorio y se ve así. No abre ni cierra nada |
| `entered-in-error` | `D`, `W` | Retira el anterior. El hecho queda, con su rastro |
| `cancelled` | `X` | No hay resultado: el estudio no se hizo o no se terminó. **No retira nada** de lo que ya estaba. El pedido sigue abierto |
| `registered` | `I`, `N`, `O` | Todavía no hay un número |
| `unknown` | | Queda en espera |

**Repetidos.** El mismo mensaje dos veces no entra dos veces. El mismo valor de la misma muestra en otro mensaje, tampoco. Uno final distinto de otro final, sin decir que lo corrige, queda en espera.

Un valor crítico no depende de BE: el laboratorio sigue llamando por teléfono como hoy. Va escrito en el contrato.

## 10. Lo que tiene que contestar un abogado

Con experiencia en salud y en datos personales. Las leyes nacionales y la disposición de ANMAT se consultaron en el sitio oficial; van resumidas y no palabra por palabra, salvo lo que está entre comillas. El decreto y la resolución del Ministerio vienen de la investigación del 31/12. Acá van preguntas, no respuestas.

**Ley 26.529, derechos del paciente**

1. ¿Quién es el depositario de la historia: la clínica, el profesional o BE? (art. 18)
2. Entendemos que los 10 años son de la clínica (art. 18) y que BE tiene que destruir al terminar, con hasta dos años más si la clínica lo autoriza (Ley 25.326, art. 25). ¿Es así? Si la clínica cierra o deja de pagar, ¿a quién le entrega BE la historia, y qué hace mientras tanto?
3. El artículo 13 admite «cualquier otra técnica idónea» para asegurar la integridad. ¿Alcanza con solo agregar, con huella y copia afuera, o hace falta sello de tiempo o firma?
4. ¿Lo que escriben el entrenador y la nutricionista es parte de la historia? El artículo 16 nombra las prescripciones dietarias.
5. ¿Quién puede autenticar la copia que se entrega en 48 horas? (art. 14)
6. Una hija con permiso en la app, ¿alcanza como autorización? (arts. 4 y 19)

**Ley 27.706, historia clínica electrónica, y su Decreto 393/2023**

7. ¿Hace falta firma digital o alcanza la electrónica? La ley dice digital (art. 8). ¿Y qué inscripción toca: la clínica, BE o las dos?

**Ley 25.326, datos personales**

8. El servidor y cualquier servicio de afuera, ¿pueden estar en otro país? ¿Con qué contrato? (art. 12)
9. ¿Qué consentimiento hace falta para que un dato médico llegue, como indicación, a un gimnasio que no es un centro de salud? (arts. 5, 7, 8 y 11)
10. ¿Quién inscribe la base y quién contesta en 10 días corridos? (arts. 14 y 24)
11. El tablero de la dirección, con grupos de 5 o más, ¿alcanza para decir que no identifica a nadie?
12. Si la persona retira el permiso, ¿qué deja de verse y qué se sigue guardando?

**Otras normas**

13. ¿BE Clínica es un producto médico? La Disposición ANMAT 64/2025 pone en clase II, como punto de partida, a los programas que dan información para decidir un diagnóstico o un tratamiento, y sube si el daño posible es mayor (Regla 11). Las cuentas y «Explicar» son lo más expuesto.
14. Menores de edad: ¿desde cuándo deciden solos y qué ve la familia?
15. ¿Qué tiene que decir el contrato con la clínica, y qué seguro hace falta?
16. ¿Hay obligación de avisar una filtración a la AAIP o a las personas, y en qué plazo? La Resolución AAIP 47/2018 recomienda medidas y cómo responder; no vimos un plazo obligatorio en los textos que leímos.

**Otras leyes que le tenemos que mostrar.** Qué es cada una está comprobado; cómo nos toca, no.

| Norma | Qué es | Qué le preguntamos |
|---|---|---|
| Ley 26.657 | Salud mental | ¿Lo que la persona cuenta de su ánimo pide otro permiso o una reserva mayor? |
| Ley 27.675 | Respuesta integral al VIH, hepatitis virales, otras infecciones de transmisión sexual y tuberculosis. Reconoce el derecho a la confidencialidad | ¿Esos resultados tienen que quedar reservados desde el arranque, sin que la persona lo pida? |
| Ley 26.743 | Identidad de género. Pide usar el nombre elegido en citaciones, registros y llamados, y cuida la confidencialidad | ¿Cómo se guarda el sexo registrado que usan las cuentas sin mostrarlo donde no hace falta? |
| Ley 25.506 | Firma digital. Distingue la digital de la electrónica: si se desconoce la electrónica, la acredita quien la invoca (art. 5) | ¿Qué firma hace falta para una consulta, una corrección y una indicación al gimnasio? |
| Ley 27.553 | Recetas electrónicas o digitales y teleasistencia | BE no receta. ¿Mostrar lo que toma o explicar a distancia entra en algo de esta ley? |
| Leyes provinciales | Cada provincia puede tener la suya. Por ejemplo, la 14.494 de Buenos Aires y la 5.669 de la Ciudad, sobre historia clínica electrónica | ¿Cuál corre: la de la clínica, la de la persona o las dos? ¿Hay que inscribirse? |
| Resolución AAIP 47/2018 | Medidas de seguridad **recomendadas** para tratar y conservar datos personales, también en incidentes | ¿Qué se espera que mostremos si pasa algo? |

## 11. Si se filtra un dato

Se escribe y se ensaya antes del primer dato real. La Resolución AAIP 47/2018 ordena esto en detectar, evaluar, contener y responder.

| Momento | Qué se hace | Quién |
|---|---|---|
| Detectar | Avisos por muchas aperturas seguidas, accesos rechazados, descargas grandes o una clave usada desde otro lugar. Cualquiera puede avisar, y hay un solo lugar para hacerlo | Guardia de BE |
| Contener, primera hora | Se corta el acceso comprometido y se cambian las claves. No se borra nada: el registro es la prueba | Guardia de BE |
| Evaluar, primer día | Qué datos, de cuántas personas, desde cuándo y quién los vio. Sale del registro de «Quién miró» | BE y la responsable de la clínica |
| Avisar | A la clínica, apenas se confirma. A las personas y a la AAIP, lo que diga el abogado (pregunta 16). En palabras claras: qué pasó, qué se vio, qué se hizo y qué conviene que hagan | La clínica, con el texto de BE |
| Responder | Se arregla la causa, se prueba y se escribe qué pasó. Se revisa si otro lugar tiene la misma falla | BE |

Los plazos de la tabla son una propuesta nuestra, no de una norma. Dos ensayos por año, con datos inventados.

## 12. En qué orden

| Paso | Qué queda listo | No se sigue sin |
|---|---|---|
| 1 | Las respuestas de la sección 10, por escrito | |
| 2 | Base aparte, copias y restauración probadas, registro de quién miró, y el plan de la sección 11 ensayado | El paso 1 |
| 3 | Institución, áreas, atención y permisos, con personas inventadas | Alguien de afuera que intente romperlo |
| 4 | La historia con carga a mano y papeles | Un médico que revise los textos |
| 5 | Una clínica chica, un mes | Convenio y consentimientos firmados |
| 6 | Un laboratorio, en paralelo con el papel | 20 mensajes de prueba y dos semanas sin diferencias |

## 13. Lo que no está confirmado

- La guía argentina de FHIR que se puede leer (CORE-AR 0.5.0) es un borrador de 2021. Hay que pedirle la vigente al Ministerio.
- No encontramos una especificación argentina oficial de HL7 v2 para laboratorios: se acuerda con cada uno.
- De las leyes provinciales solo comprobamos que existen y de qué tratan. No las leímos enteras ni sabemos si cambiaron después.
- Los equivalentes de unidades están comprobados en el servicio UCUM de la NLM, salvo µUI/ml y mUI/l, que salen de los prefijos: el servicio no convierte unidades internacionales.
- Las tablas de áreas y las frases para el gimnasio y la mesa las propusimos nosotros. Las tiene que revisar gente de cada área.

## 14. Fuentes

- [Ley 26.529, texto actualizado](https://www.argentina.gob.ar/normativa/nacional/ley-26529-160432/actualizacion)
- [Ley 27.706](https://www.argentina.gob.ar/normativa/nacional/ley-27706-380710/texto) y [Decreto 393/2023](https://www.argentina.gob.ar/normativa/nacional/decreto-393-2023-387475/texto)
- [Ley 25.326, texto actualizado](https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/actualizacion)
- [Ley 26.657](https://www.argentina.gob.ar/normativa/nacional/ley-26657-175977/texto), [Ley 27.675](https://www.argentina.gob.ar/normativa/nacional/norma-368130/texto), [Ley 26.743](https://www.argentina.gob.ar/normativa/nacional/ley-26743-197860/texto), [Ley 25.506](https://www.argentina.gob.ar/normativa/nacional/ley-25506-70749/texto) y [Ley 27.553](https://www.argentina.gob.ar/normativa/nacional/ley-27553-340919/texto)
- [Resolución AAIP 47/2018](https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-47-2018-312662/texto)
- [Ley 14.494, provincia de Buenos Aires](https://normas.gba.gob.ar/documentos/BKaN7fo0.html) y [Ley 5.669, Ciudad de Buenos Aires](https://boletinoficial.buenosaires.gob.ar/normativaba/norma/340001)
- [Servicio UCUM de la NLM](https://ucum.nlm.nih.gov/) y [tabla LOINC de la NLM](https://clinicaltables.nlm.nih.gov/apidoc/loinc/v3/doc.html)
- [Resolución MS 2214/2025](https://www.argentina.gob.ar/normativa/nacional/norma-415349/texto)
- [Disposición ANMAT 64/2025](https://www.argentina.gob.ar/normativa/nacional/norma-408309/texto)
- [FHIR R4, Observation](https://hl7.org/fhir/R4/observation.html) y [sus estados](https://hl7.org/fhir/R4/valueset-observation-status.html)
- [HL7 v2.5.1, capítulo 7](https://www.hl7.eu/HL7v2x/v251/std251/ch07.html)
