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
| `valor_de_hecho` | Analito, código LOINC si está confirmado, número tal cual vino, unidad UCUM, rango del informe | El rango es el del informe. Nunca se completa con uno nuestro |
| `correccion_de_hecho` | Qué hecho reemplaza, cuál lo reemplaza, por qué, y si lo retira | Un hecho se corrige una sola vez: se corrige la última versión |
| `pedido_clinico` | Qué se pidió, para cuándo, qué área lo sigue | Sin fecha, queda «sin decir para cuándo» |
| `respuesta_de_pedido` | El hecho que lo contesta | |
| `revision_de_resultado` | Quién miró qué valor, y cuándo | Mirar en pantalla no es revisar: es un botón, con nombre |
| `documento_de_hecho` | El papel original y su huella | El original queda siempre, aunque la lectura se corrija |

**Quién ve qué**

| Tabla | Guarda | Regla |
|---|---|---|
| `indicacion_para_el_equipo` | Las frases elegidas, quién firmó, desde y hasta | Solo frases de la lista del dominio. Firma un médico y siempre vence |
| `parte_para_un_area` | Lo justo para farmacia, enfermería o kinesiología | Si falta, esa área no ve el dato |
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
| `GET …/hechos/:id/versiones` | Todas las versiones | |
| `POST …/hechos` | Agrega un hecho | Con clave de idempotencia |
| `POST …/hechos/:id/correccion` | Agrega el hecho que corrige | El motivo es obligatorio. Dos correcciones a la vez: entra una y la otra recibe un conflicto |
| `POST …/resultados/:id/revision` | «Lo miré» | Con nombre y fecha |
| `POST …/indicaciones` | Firma lo que le llega al gimnasio o a la mesa | Solo médicos que la atienden |
| `GET …/equipo/:hecho` | Un dato, visto por cada rol | Solo quien ya ve el dato entero |
| `POST` y `DELETE …/permisos-de-cuidador` | Da o retira | Solo la persona |
| `GET …/accesos` | Quién miró su historia | La persona ve todos; el profesional, los suyos |
| `POST …/emergencia` | Abre por un rato, con motivo | Vence sola a las horas que se decidan |
| `GET /clinica/tablero?mes=` | Cuántos, por área | Usa `tableroDeDireccion`: mes cerrado, un solo corte, sin total si hay una fila tapada |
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

- **Corregir** es agregar otro hecho, con su motivo. La versión anterior queda a la vista. La Ley 27.706 (art. 4) no deja cambiar sin registrar, y la 26.529 (art. 13) pide guardado que no se pueda reescribir.
- **Un dato de otra persona** se retira con un hecho que lo dice. Deja de verse en la historia; queda para la auditoría.
- **Guarda:** al menos 10 años desde la última actuación (Ley 26.529, art. 18). El reloj arranca de nuevo con cada hecho.
- **Borrar a pedido:** si hay obligación de conservar, no se borra (Ley 25.326, art. 16). Se contesta por escrito, con el motivo, dentro de los 5 días hábiles.
- **Copia para la persona:** en 48 horas (Ley 26.529, art. 14). Un PDF que se lee, más un archivo FHIR.
- **Si la clínica se va:** se le entrega todo y se borra lo nuestro. El artículo 25 de la Ley 25.326 pide destruir al terminar el servicio, salvo autorización. Hay que dejar por escrito quién sigue guardando los 10 años.
- **Copias de seguridad:** cifradas y con una restauración probada antes del primer dato real. Lo retirado sale también de las copias cuando vencen.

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
- La unidad es la que esperamos o se convierte con una cuenta del dominio. Se guarda también la original.
- El número es un número. «Menor a 0,01» se guarda como texto y no entra en el gráfico.

**Según el estado:**

| Estado | Qué hace BE |
|---|---|
| `final` | Entra como hecho |
| `corrected` o `amended` | Entra como corrección. Si alguien ya había mirado el anterior, vuelve a quedar sin revisar y le avisa |
| `preliminary` | Se ve como preliminar y no abre ni cierra nada |
| `cancelled` o `entered-in-error` | Retira el anterior, con ese motivo |
| `registered` o `unknown` | Queda en espera |

Un valor crítico no depende de BE: el laboratorio sigue llamando por teléfono como hoy. Va escrito en el contrato.

## 10. Lo que tiene que contestar un abogado

Con experiencia en salud y en datos personales. Los artículos de las tres leyes y la disposición de ANMAT se consultaron en el sitio oficial, resumidos y no palabra por palabra. El decreto y la resolución del Ministerio vienen de la investigación del 31/12. Acá van preguntas, no respuestas.

**Ley 26.529, derechos del paciente**

1. ¿Quién es el depositario de la historia: la clínica, el profesional o BE? (art. 18)
2. Si la clínica cierra o deja de pagar, ¿quién guarda los 10 años? ¿Cómo se lleva con el artículo 25 de la Ley 25.326, que pide destruir?
3. ¿Nuestro registro, donde solo se agrega, cumple el artículo 13? ¿Hace falta algo más, como sello de tiempo?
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

## 11. En qué orden

| Paso | Qué queda listo | No se sigue sin |
|---|---|---|
| 1 | Las respuestas de la sección 10, por escrito | |
| 2 | Base aparte, copias y restauración probadas, registro de quién miró | El paso 1 |
| 3 | Institución, áreas, atención y permisos, con personas inventadas | Alguien de afuera que intente romperlo |
| 4 | La historia con carga a mano y papeles | Un médico que revise los textos |
| 5 | Una clínica chica, un mes | Convenio y consentimientos firmados |
| 6 | Un laboratorio, en paralelo con el papel | 20 mensajes de prueba y dos semanas sin diferencias |

## 12. Lo que no está confirmado

- La guía argentina de FHIR que se puede leer (CORE-AR 0.5.0) es un borrador de 2021. Hay que pedirle la vigente al Ministerio.
- No encontramos una especificación argentina oficial de HL7 v2 para laboratorios: se acuerda con cada uno.
- Las tablas de áreas y las frases para el gimnasio y la mesa las propusimos nosotros. Las tiene que revisar gente de cada área.

## 13. Fuentes

- [Ley 26.529, texto actualizado](https://www.argentina.gob.ar/normativa/nacional/ley-26529-160432/actualizacion)
- [Ley 27.706](https://www.argentina.gob.ar/normativa/nacional/ley-27706-380710/texto) y [Decreto 393/2023](https://www.argentina.gob.ar/normativa/nacional/decreto-393-2023-387475/texto)
- [Ley 25.326, texto actualizado](https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/actualizacion)
- [Resolución MS 2214/2025](https://www.argentina.gob.ar/normativa/nacional/norma-415349/texto)
- [Disposición ANMAT 64/2025](https://www.argentina.gob.ar/normativa/nacional/norma-408309/texto)
- [FHIR R4, Observation](https://hl7.org/fhir/R4/observation.html) y [sus estados](https://hl7.org/fhir/R4/valueset-observation-status.html)
- [HL7 v2.5.1, capítulo 7](https://www.hl7.eu/HL7v2x/v251/std251/ch07.html)
