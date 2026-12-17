# 24 · Análisis de viabilidad

*Si BE puede funcionar como producto: viabilidad técnica, económica, operativa y legal, con sus costos reales y sus condiciones.*

> La infraestructura no es la barrera: la clave es cuántos profesionales adoptan BE.

**Autor:** Elián Bufi  
**Carrera:** Analista de Sistemas, Escuela Da Vinci  
**Fecha:** Diciembre de 2026

> **Resumen.** BE puede arrancar chico: está construido, se verifica en cada cambio y su infraestructura base cuesta unos USD 14 por mes. Para operar con datos reales a escala suma un ambiente de producción y la revisión legal. El precio de lista está definido; las promociones se validan en el piloto con profesionales.

**Entregable:** 24 · Análisis de viabilidad  
**Fecha:** Diciembre de 2026

# Resumen

*Cuatro dimensiones, cada una según cuánto está demostrado y cuánto depende del piloto.*

![Figura 1: Las cuatro dimensiones, cada una en su columna: supuesto, con condiciones o demostrado. La económica se parte en dos: los costos se calculan con precios publicados; los ingresos dependen del piloto](la-arma-la-herramienta)

> **Texto de la figura:**
> - SupuestoCon condicionesDemostrado
> - **Técnica**¿Se puede construir?
> - Construido y verificado en cada cambio
> - **Económica · costos**¿Cuánto cuesta operarlo?
> - Unos USD 14 por mes de base, con los planes configurados
> - **Económica · ingresos**¿Alguien lo paga?
> - Precio de lista definido: ARS 40.000 por mes por área, cada 10 personas. El piloto mide cuántos lo adoptan
> - **Operativa**¿Se puede sostener?
> - Alcanza para pocos profesionales; hoy depende de mí
> - **Legal**¿Se puede operar con datos de salud?
> - Controles en el producto; se completa con asesoramiento legal

> **La idea clave.** BE **puede arrancar chico**. Para operar con datos reales a escala suma dos condiciones: un ambiente de producción separado y la revisión legal.

# 1. Viabilidad técnica

*Es la dimensión mejor demostrada, porque no depende de supuestos: el sistema existe, funciona en la nube y se verifica en cada cambio.*

> **La idea clave.** Lo técnico no es la pregunta abierta: **BE está construido, desplegado y verificado** en cada cambio.

## 1.1 Qué hay construido

- **184** tablas: en PostgreSQL
- **131** migraciones: del esquema, en orden
- **401** operaciones: de la API
- **39** módulos: de un monolito modular

*Fuente: El repositorio de BE: prisma/schema.prisma, prisma/migrations y docs/api/openapi.json.*

```mermaid
%%{init: {"themeVariables": {"fontSize": "16px"}}}%%
flowchart LR
  subgraph C["Canales"]
    A["App Android<br/><small>React Native y Expo · persona</small>"]
    W["Website<br/><small>Next.js · profesional y Administración</small>"]
  end
  subgraph R["Render · Frankfurt"]
    API["API<br/><small>NestJS · monolito modular</small>"] --> DB[("PostgreSQL<br/><small>con Prisma</small>")]
    CRON["Recordatorios<br/><small>tres veces por día</small>"] --> API
  end
  A --> API
  W --> API
  API -. "avisos al teléfono" .-> EXPO["Expo"]
  API -. "acceso con Google" .-> G["Google"]
  classDef be fill:#EAF1FE,stroke:#1E6BF2,color:#0A1F44
  classDef ext fill:#F2F6FC,stroke:#B9C8DD,color:#566881
  class A,W,API,DB,CRON be
  class EXPO,G ext
```

*Figura 2: Cómo está desplegado BE: en la nube (Render, región Frankfurt).*

El website se publica como sitio estático en el mismo proveedor. Cada cambio pasa por la verificación automática (tipos, pruebas unitarias y de integración, recorridos en navegador) antes de desplegarse. La app se descarga desde el website, siempre en su última versión.

## 1.2 Por qué un monolito modular

Una sola aplicación de servidor, dividida en módulos por dominio. Se eligió por el tamaño del equipo (una persona), la escala esperada y la necesidad de operaciones atómicas entre áreas: activar un plan, registrar y revisar tocan varias tablas que tienen que cambiar juntas o no cambiar. Si esas condiciones cambian, los módulos se pueden separar en servicios. Antes de crecer, la capacidad se mide con una prueba de carga.

## 1.3 Para operar a escala

**Tabla 1.** Lo que suma la viabilidad técnica para operar con datos reales a escala.

| Qué | Por qué importa |
| --- | --- |
| Un ambiente de producción separado | Los datos reales van en un ambiente propio, separado del de la demostración. |
| Una restauración de la base, ensayada | Una copia que nunca se restauró no está probada: se ensaya antes de operar. |
| Una prueba de carga | Mide cuántos profesionales y personas sostiene la infraestructura antes de crecer. |
| La versión para iPhone | Suma a las personas que usan iPhone, con el mismo código de la app. |

# 2. Viabilidad económica

*Lo que cuesta se calcula con precios publicados. El precio de lista está definido; lo que ingresa depende de cuántos profesionales lo adoptan.*

> **La idea clave.** Un solo profesional con un área **cubre la infraestructura actual**. Sostener a BE entero (la infraestructura de prueba y de producción, el monotributo, Ingresos Brutos, el contador y el seguro, unos ARS 320.000 por mes) es otra cuenta: **pide 9 profesionales con un área, o 5 con las dos** (2.4). El costo que pesa no es el servidor: es el tiempo.

## 2.1 Lo que cuesta

![Figura 3: El costo mensual base de la infraestructura en la nube, con los planes configurados y los precios publicados (12/11/2026). No incluye almacenamiento adicional, correo, dominio ni impuestos](la-arma-la-herramienta)

**Tabla 2.** Cada concepto, su proveedor, su costo y cuándo entra.

| Concepto | Proveedor y plan | Costo | Cuándo |
| --- | --- | --- | --- |
| Servidor de la API | Render, servicio web Starter (0,5 CPU y 512 MB) | USD 7 por mes | Hoy |
| Base de datos | Render, PostgreSQL Basic-256mb | USD 6 por mes, más el almacenamiento | Hoy |
| Recordatorios | Render, tarea programada Starter, tres veces por día | Por tiempo de ejecución, con un mínimo de USD 1 por mes | Hoy |
| Website | Render, sitio estático | Sin costo | Hoy |
| Avisos al teléfono | Servicio de avisos de Expo | Sin costo | Hoy |
| Ambiente de producción | Render: la API en Starter y una base de 1 GB con 5 GB de disco, con el correo gratuito y un .com.ar | Unos USD 28,50 por mes en total | Al operar con datos reales |
| Dominio propio | NIC Argentina, .com.ar | ARS 8.500 por año | Al operar con datos reales |
| Correo de la cuenta | Un proveedor de correo transaccional: Brevo, el que BE ya admite (también Postmark) | Gratis hasta 300 correos por día; USD 9 por mes hasta 5.000 | Al operar con datos reales |
| Tienda de Android | Google Play, cuenta de desarrollador | USD 25, una sola vez | Al publicar en la tienda |

Costo base hoy: unos USD 14 por mes, unos ARS 22.750 a ARS 1.625 por dólar (cotización del 3/12/2026). Para operar con datos reales, el ambiente de producción recomendado cuesta unos USD 28,50 por mes en total (unos ARS 46.300). A eso se suman, una sola vez, USD 25 de Google Play (ARS 40.625). Son precios publicados, sin impuestos: pagados con tarjeta en dólares llevan un 51 % más sobre ese precio (IVA y percepciones), y así los cuentan 2.3 a 2.5, junto con la comisión del medio de cobro, Ingresos Brutos y el costo fijo de la empresa.

## 2.2 Lo que puede ingresar

Lo que paga el profesional no es solo orden. Cada revisión se la presenta a la persona con los gráficos de su propia historia, en la consulta, en PDF y en imágenes, y eso eleva cómo la persona percibe su trabajo. Es parte del valor que el profesional ofrece, y por eso es parte de lo que paga.

Los precios están definidos (13/12/2026), por mes, cada 10 personas acompañadas, como precio final: BE factura como monotributista, así que no suma IVA. Antropometría va incluida en cualquier suscripción. La persona usa la app sin costo:

**Tabla 3.** Los precios de BE para profesionales (precio final).

| Lo que usa el profesional | Por mes, cada 10 personas, precio final |
| --- | --- |
| Nutrición, con Antropometría | ARS 40.000 |
| Entrenamiento, con Antropometría | ARS 40.000 |
| Nutrición y Entrenamiento, con Antropometría | ARS 70.000 (ARS 10.000 menos que contratarlas por separado: 40.000 + 40.000 = 80.000) |

Antropometría no se contrata aparte. El precio es por bloques de 10 personas para que las promociones beneficien a quien acompaña a más gente; las promociones por cantidad de personas y por meses suscriptos se validan en el piloto, sobre este precio de lista. Con el precio de un área de Nutrición o Entrenamiento (ARS 40.000), tres escenarios muestran el orden de magnitud. Son precios finales. No son proyecciones.

![Figura 4: Ingreso bruto e infraestructura por mes en tres escenarios, en miles de pesos. Con 30 profesionales, la infraestructura supone una base más grande y el correo pago](la-arma-la-herramienta)

**Tabla 4.** Los tres escenarios y su lectura.

| Profesionales que pagan | Ingreso bruto por mes | Infraestructura por mes, a precio publicado | Lectura |
| --- | --- | --- | --- |
| 1 (un área, 10 personas) | ARS 40.000 | unos ARS 22.750 (USD 14) | Uno solo cubre la infraestructura actual, con ARS 17.250 de diferencia. |
| 10 | ARS 400.000 (10 × 40.000) | unos ARS 22.750 (USD 14) | La infraestructura deja de ser el problema. |
| 30 | ARS 1.200.000 (30 × 40.000) | unos ARS 76.400 (USD 47), con la base Basic-1gb y el correo pago | El costo que pesa es el tiempo de trabajo. |

## 2.3 Lo que deja cada profesional

BE factura como monotributista: el precio es final y no suma IVA; a confirmar con el contador. Por eso el IVA de la comisión de Mercado Pago y el de los honorarios son un costo: un monotributista no los descuenta. Lo que se paga en dólares con tarjeta (los servidores, las herramientas de desarrollo, Google Play y los anuncios) lleva un 51 % de impuestos sobre el precio en dólares, IVA y percepciones juntos. Todos los importes están en pesos constantes de diciembre de 2026, a ARS 1.625 por dólar (cotización del 3/12/2026), y no incluyen un sueldo para mí.

Cada porcentaje se calcula sobre el precio de lista de su columna: el de un área (ARS 40.000) o el de las dos (ARS 70.000).

**Tabla 5.** Lo que deja un bloque de 10 personas por mes, después del cobro y del costo de atenderlo.

| Concepto | Un área | Las dos áreas | Base del cálculo |
| --- | --- | --- | --- |
| Precio de lista | ARS 40.000 | ARS 70.000 | Por mes, cada 10 personas, precio final |
| Comisión de Mercado Pago (5,4 % más IVA) | − 2.614 (6,5 %) | − 4.574 (6,5 %) | 5,4 % del precio de lista, más el 21 % de IVA sobre la comisión |
| Costo de atenderlo (USD 0,5) | − 1.227 (3,1 %) | − 1.227 (1,8 %) | Base de datos, fotos y servidor para un profesional con 10 personas en cada área: USD 0,5 × 1.625, con el 51 % de impuestos |
| **Lo que deja** | **ARS 36.159 (90,4 %)** | **ARS 64.199 (91,7 %)** | Margen sobre el precio de lista |

Con la promoción para fundadores (los profesionales del piloto que se suscriben primero), un 12,5 % menos que el precio de lista, un área cuesta ARS 35.000: la comisión es de ARS 2.287 y el bloque deja ARS 31.486, el 90,0 % de esos 35.000. Ingresos Brutos no se descuenta por bloque: en la Ciudad de Buenos Aires, el régimen simplificado es una cuota fija por mes que se paga junto con el monotributo, y entra en el costo fijo. El costo de atender a cada profesional es una estimación, a partir de la infraestructura de 2.1.

## 2.4 El costo fijo y el punto de equilibrio

El **costo fijo** es lo que BE paga por mes aunque no haya ningún profesional: unos **ARS 320.000**.

**Tabla 6.** El costo fijo, partida por partida.

| Partida | ARS por mes | De dónde sale |
| --- | --- | --- |
| Contador | 116.160 | Honorarios de ARS 96.000 más el 21 % de IVA, que un monotributista no descuenta; estimado, sin presupuesto todavía |
| Servidores de prueba y de producción | 104.284 | USD 14 + USD 28,50 = USD 42,50, a ARS 1.625 por dólar, con el 51 % de impuestos de pagar en dólares con tarjeta |
| Monotributo | 49.527 | Categoría A de servicios, cuadro de ARCA desde el 1/8/2026 |
| Ingresos Brutos | 30.025 | Cuota fija del régimen simplificado de la Ciudad de Buenos Aires (AGIP, Resolución 285/2026) |
| Seguro de responsabilidad civil y ciberseguro | 20.000 | Estimado, sin cotización |
| **Total** | **319.996** | **Unos ARS 320.000** |

El contador y los servidores son dos tercios del total. Los honorarios y el encuadre de Ingresos Brutos son lo primero que se confirma con el contador. Las herramientas de desarrollo no están: la cuenta supone que se dan de baja al cerrar el piloto (Tabla 8).

**Tabla 7.** Cuántos profesionales cubren el costo fijo, según lo que contratan.

| Plan | Deja cada bloque por mes | Profesionales para cubrir el costo fijo |
| --- | --- | --- |
| Un área (ARS 40.000) | ARS 36.159 | 9 (319.996 ÷ 36.159 = 8,8) |
| Las dos áreas (ARS 70.000) | ARS 64.199 | 5 (319.996 ÷ 64.199 = 5,0) |
| Un área con la promoción para fundadores (ARS 35.000) | ARS 31.486 | 11 (319.996 ÷ 31.486 = 10,2) |

La palanca más barata son los bloques: el buyer persona acompaña a unas 30 personas (21), y 9 bloques alcanzan, por ejemplo, con 7 profesionales, 2 de ellos con dos bloques. Las promociones se definen con el piloto; la de fundadores es la primera que se prueba. Si retiro un monto fijo, el equilibrio sube: cada ARS 100.000 por mes pide casi 3 profesionales más (100.000 ÷ 36.159 = 2,8).

**Tabla 8.** Qué mueve el equilibrio: cuántos profesionales con un área cubren el costo fijo con cada supuesto. Entre paréntesis, la cuenta sin redondear.

| Supuesto | Costo fijo por mes | Deja cada bloque | Profesionales |
| --- | --- | --- | --- |
| La cuenta de la Tabla 7 | ARS 319.996 | ARS 36.159 | 9 (8,8) |
| Ingresos Brutos al 3 % de lo facturado, si el contador encuadra la actividad en el régimen general (sin contar un honorario mayor) | ARS 289.971 | ARS 34.959 | 9 (8,3) |
| El contador factura sin IVA (factura C) | ARS 299.836 | ARS 36.159 | 9 (8,3) |
| Lo que se paga en dólares lleva solo el IVA (el resumen de la tarjeta se paga con dólares propios) | ARS 299.278 | ARS 36.403 | 9 (8,2) |
| Lo que se paga en dólares lleva el 56 % de impuestos | ARS 323.450 | ARS 36.118 | 9 (9,0) |
| Ya soy monotributista por otra actividad y no cambio de categoría (sin la cuota del monotributo ni la de Ingresos Brutos) | ARS 240.444 | ARS 36.159 | 7 (6,6) |
| Las herramientas de desarrollo siguen, a la mitad | ARS 467.221 | ARS 36.159 | 13 (12,9) |
| Las herramientas de desarrollo siguen enteras (USD 120 por mes, con el 51 %: ARS 294.450) | ARS 614.446 | ARS 36.159 | 17 (17,0) |

En casi todos los supuestos el equilibrio queda en 9. Lo que lo mueve de verdad es seguir pagando las herramientas de desarrollo y la situación fiscal de partida.

## 2.5 La inversión inicial, la caja y el recupero

La inversión inicial es lo que hay que poner hasta que los primeros profesionales pagan: lo legal, la empresa en orden y los primeros meses de costo fijo, de diciembre de 2026 a marzo de 2027. Son unos ARS 4,20 millones de gasto, con ARS 330.000 de cobros en febrero y marzo: hay que financiar unos **ARS 3,87 millones**.

**Tabla 9.** Lo que cuesta arrancar, de diciembre de 2026 a marzo de 2027, con impuestos.

| Concepto | ARS | Base del cálculo |
| --- | --- | --- |
| Abogado: textos legales, contrato con los profesionales e inscripción ante la AAIP | 1.815.000 | 1.500.000 más IVA; estimado, sin presupuesto todavía |
| Herramientas de desarrollo (suscripciones), de enero a marzo | 883.350 | USD 120 por mes, con el 51 %: 294.450 por mes |
| Contador, de diciembre a marzo | 464.640 | 96.000 más IVA por mes: 116.160 |
| Servidores de prueba y de producción, de enero a marzo | 312.852 | USD 42,50 por mes, con el 51 %: 104.284 por mes |
| Monotributo e Ingresos Brutos, de enero a marzo | 238.656 | 49.527 + 30.025 por mes |
| Anuncios: una prueba chica en Instagram | 150.000 | Tope debitado de la tarjeta, con impuestos; solo si el piloto convierte |
| Marca en el INPI: denominativa y mixta, clases 9 y 42 | 149.600 | 4 solicitudes de 37.400 |
| Google Play, cuenta de desarrollador | 61.344 | USD 25, con el 51 % |
| Seguro, febrero y marzo | 40.000 | 20.000 por mes, estimado sin cotización |
| Respaldo de la clave de firma | 30.000 | Dos memorias USB, estimado |
| Depósito del software en la DNDA | 25.000 | Estimado |
| Comisión de Mercado Pago sobre los primeros cobros | 21.562 | 5,4 % más IVA sobre 330.000 |
| Dominio .com.ar, un año | 8.500 | NIC Argentina |
| **Gasto total** | **4.200.504** | |
| Cobros de los primeros profesionales | − 330.000 | 145.000 en febrero y 185.000 en marzo, con los del piloto en la promoción para fundadores |
| **A financiar** | **3.870.504** | Con 6 profesionales pagando a fines de marzo |

El abogado es el 43 % del gasto total (1.815.000 de 4.200.504). Sin las herramientas de desarrollo ni los anuncios, el gasto baja a ARS 3.167.154 y hay que financiar ARS 2.837.154. Las tasas del INPI, la DNDA y NIC Argentina no llevan IVA.

**La caja para los primeros seis meses.** De diciembre de 2026 a mayo de 2027, con 6 profesionales pagando a fines de marzo, hay que tener unos **ARS 3,92 millones**: los ARS 3,87 millones a financiar hasta marzo y ARS 51.252 que faltan en abril. Mayo ya da positivo, con ARS 12.583. Con un colchón de tres meses de costo fijo (ARS 959.988), por si el piloto se atrasa, la caja recomendada es de unos **ARS 4,88 millones**.

**El recupero.** Desde abril de 2027, BE suma **2 profesionales por mes** y pierde el **3 % de sus profesionales por mes**. Los 3 profesionales del piloto que se suscriben primero pagan la promoción para fundadores hasta julio de 2027, y las herramientas de desarrollo se dan de baja al cerrar marzo. Cuánto tarda en volver lo invertido depende de cuántos profesionales pagan a fines de marzo:

**Tabla 10.** Cuándo se recupera la inversión, según cuántos profesionales pagan a fines de marzo de 2027.

| Pagan a fines de marzo | A financiar | Primer mes con resultado positivo | La inversión se recupera |
| --- | --- | --- | --- |
| 4 | ARS 4.043.416 | Junio de 2027 | En 15 meses, en junio de 2028 |
| 6 | ARS 3.870.504 | Mayo de 2027 | En 13 meses, en abril de 2028 |
| 8 | ARS 3.795.731 | Abril de 2027 | En 12 meses, en marzo de 2028 |

Con 6, en abril de 2027 hay unos 7,8 profesionales y el mes todavía da negativo; desde mayo da positivo. A los 12 meses faltan unos ARS 554.000 para cubrir la inversión, y a los 13 sobran unos ARS 60.000. Si las herramientas de desarrollo siguen a la mitad, el recupero con 6 pasa a 17 meses.

La proyección supone una sola persona y ningún sueldo. Pasados unos 12 profesionales (en julio de 2027, si a fines de marzo pagan 6), el soporte pide ayuda, y cada ARS 100.000 por mes de ayuda pide casi 3 profesionales más. Pasados unos 25 bloques por mes, BE deja la categoría A del monotributo y la cuota sube: la proyección no lo incluye.

**El desarrollo no está en la cuenta.** Lo hice yo: unas 500 horas en 10 semanas, del 16/9 al 27/11/2026, que no se cobran (ver el diagrama de Gantt, 18). Tampoco está lo que ya se pagó para construirlo (la infraestructura de prueba y las herramientas de desarrollo de esos meses), ni lo que depende de una decisión: la SAS y la marca en las clases 41 y 44 (ARS 149.600).

## 2.6 Lo que esta cuenta no incluye

> **Lo que está en la cuenta.** - La infraestructura en la nube, con precios publicados.
> - El ingreso bruto, con el precio de un área de Nutrición o Entrenamiento (ARS 40.000), precio final y sin promociones.
> - En 2.3 a 2.5: la comisión de Mercado Pago, los impuestos de lo que se paga en dólares, Ingresos Brutos, el costo de atender a cada profesional, el costo fijo de la empresa, la inversión inicial y el recupero.

> **Lo que no está, y pesa más.** - El tiempo de desarrollo y de soporte: unas 500 horas de desarrollo, que no se cobran en esta etapa.
> - Un sueldo para mí.

> **Fuera de estos números: las instituciones.** Gimnasios, clubes, centros de salud y empresas pueden contratar BE como servicio: el plan Institución, con profesionales sin límite y descuento por cantidad desde las 100 personas; la implementación a medida, unos ARS 400.000 por sede, y el acompañamiento completo con equipo propio. Es una línea para después del piloto, descripta en el Acta (03, «Análisis de mercado»). Ningún número de este documento la cuenta: si llega, suma sobre el equilibrio, no lo reemplaza.

La conclusión es que la infraestructura no es una barrera. La clave es cuántos profesionales adoptan BE, y eso lo mide el piloto.

# 3. Viabilidad operativa

*Cómo se hace hoy cada actividad que BE necesita para funcionar, y quién la hace.*

> **La idea clave.** El riesgo operativo principal es que **hoy todo depende de mí**. Para pocos profesionales es manejable; para crecer, el soporte y la habilitación tienen que repartirse o automatizarse.

## 3.1 Cada actividad, hoy

**Tabla 11.** Las actividades de operación y cómo se hacen.

| Actividad | Cómo se hace |
| --- | --- |
| Habilitar profesionales | Administración observa, verifica o rechaza, suspende y rehabilita a cada profesional por área, con un fundamento registrado y segundo factor obligatorio. BE no certifica matrículas. |
| Dar de alta a un profesional real | Administración verifica la matrícula fuera de BE y lo da de alta con su fundamento. El profesional no se autodeclara. |
| Sumar a una persona | Invitación de un solo uso con link, código o QR. |
| Recuperar el acceso | Desde la app o el website; sin un proveedor de correo configurado, la recuperación es asistida desde Administración. |
| Distribuir la app | Se descarga desde el website y se instala en el teléfono; publicarla en Google Play es el paso siguiente. |
| Dar soporte | Ayuda y contacto dentro de BE, en la app y en el website. |
| Que el profesional aprenda solo | Editores simples (el borrador se guarda solo y el plan se activa con «Revisar y activar…») y un manual por rol. |

## 3.2 Todo pasa por una persona

![Figura 5: Las actividades que hoy dependen de mí. Las que van en azul noche son las primeras que conviene repartir o automatizar para crecer](la-arma-la-herramienta)

> **Texto de la figura:**
> - **Desarrollar**Código, pruebas y despliegue de los tres canales.
> - **Habilitar profesionales**Verificar la matrícula y dar de alta, con su fundamento.
> - **Operar la infraestructura**Render, la base, los recordatorios y sus costos.
> - **Dar soporte**Ayuda, contacto y recuperar el acceso asistido.
> - **Yo**hoy, todo pasa por mí
> - **Distribuir la app**Publicar cada versión y acompañar la instalación.
> - **Vender**Presentar BE, validar las promociones y cobrar.
> - **Cuidar los datos**Permisos, copias y la revisión legal.
> - **Diseñar**Decidir qué entra en BE y qué queda afuera.

## 3.3 Si yo no estoy

Hoy todo pasa por mí: el código, las cuentas y la clave de firma de la app. El repositorio tiene un solo administrador, las cuentas de Render y de Google Play son mías, y la clave de firma nunca sale de mi computadora. Si no puedo trabajar, nadie más puede desplegar un arreglo ni publicar una versión nueva de la app. Lo que permite que otra persona tome BE es que está documentado de punta a punta: requisitos, casos de uso, diagramas, decisiones registradas y pruebas que corren solas. Antes del primer dato real se suman tres cosas (be-como-empresa-legal, 6.8 y 13): el respaldo cifrado de la clave de firma en dos lugares, con su contraseña en un gestor; una persona de confianza con acceso de emergencia a Render, al repositorio y a ese respaldo, y una restauración de la copia de la base, ensayada (Tabla 1).

## 3.4 Cuándo se reparte cada tarea

La operativa no tiene que resolverse toda de entrada: cada tarea cambia de manos cuando la cantidad de profesionales lo pide. Los cortes de 20 y de 50 profesionales son una referencia para planificar, no un cálculo; el piloto dice cuánto pide de verdad cada tarea.

**Tabla 12.** Quién hace cada tarea, según la etapa.

| Tarea | Hoy: el piloto, de 5 a 8 profesionales | Con unos 20 profesionales | Con 50 o más, o con instituciones |
| --- | --- | --- | --- |
| Habilitar profesionales | Yo | Yo, con un procedimiento escrito | Un segundo administrador |
| Recuperar el acceso | Yo, de forma asistida desde Administración | El correo lo resuelve solo | El correo |
| Distribuir la app | Desde el website | Google Play | Google Play y la App Store |
| Dar soporte | Yo | Preguntas frecuentes y un horario de atención | Una persona de soporte |
| Operar la infraestructura | Yo | Yo, con alertas automáticas | Yo, con una persona de respaldo con acceso de emergencia |

> **La idea clave.** Con pocos profesionales, que todo pase por mí es manejable. Lo primero que se reparte es lo que más tiempo pide: el soporte y la habilitación.

# 4. Viabilidad legal

*BE trata datos de salud, que la Ley 25.326 considera sensibles. Lo que ya resuelve el producto y lo que se completa con asesoramiento legal.*

> **La idea clave.** BE implementa los controles técnicos que pide la ley para datos de salud. Este capítulo **no reemplaza la opinión de un abogado**: ordena lo que hace el producto y las preguntas para esa revisión.

## 4.1 Lo que pide la ley y lo que hace BE

**Tabla 13.** Los artículos de la Ley 25.326 que tocan a BE, lo que hace el producto y lo que se valida con asesoramiento legal.

| Lo que pide la ley | Qué hace BE | A validar con un abogado |
| --- | --- | --- |
| Consentimiento libre, expreso e informado (art. 5) | La persona acepta el vínculo y, en un acto aparte, autoriza cada área; puede retirar el permiso. Queda registrado. | Los textos finales del consentimiento y de los términos. |
| Nadie está obligado a dar datos sensibles (art. 7) | La persona decide qué área autoriza. | Que ningún dato de salud sea condición para usar BE. |
| Datos de salud en manos de profesionales de la salud (art. 8) | Cada profesional ve solo lo que la persona autorizó en su área. | Cómo encuadran los entrenadores, que no son profesionales de la salud, y el rol de BE como prestador del servicio (art. 25). |
| Seguridad de los datos (art. 9) | Autorización por área en cada operación, registro de quién hizo qué y segundo factor para Administración; el profesional entra con su contraseña o con Google, con límite de intentos. | Si alcanza. |
| Acceso en 10 días corridos; rectificación y supresión en 5 días hábiles (arts. 14 y 16) | La persona descarga sus datos y pide su supresión desde la app; las correcciones quedan registradas sin borrar lo anterior. | Los plazos y el procedimiento. |
| Inscripción de las bases de datos (art. 21) | La inscripción de la base ante la Agencia de Acceso a la Información Pública (AAIP) es lo primero del plan legal: el ambiente de prueba ya aloja unos pocos casos reales, fuera de las cuentas de la evaluación, y la base todavía no está inscripta. | Si corresponde inscribirla ante la autoridad de control. |
| Transferencia internacional (art. 12) | Los datos se alojan en Frankfurt, en la Unión Europea, que la autoridad de control considera con protección adecuada. Los proveedores tienen sede en los Estados Unidos. | Si hacen falta cláusulas contractuales con cada proveedor. |

La demostración usa datos sintéticos. El ambiente de prueba aloja además unos pocos casos reales, de la prueba con conocidos, que las cuentas de la evaluación no ven; con el piloto, los datos reales van en el ambiente de producción, separado.

## 4.2 Antes de operar con datos reales

1. **Revisión legal**: Un abogado revisa consentimiento, términos, encuadre de los entrenadores e inscripción de la base.
2. **Ambiente de producción**: Separado del de la demostración, con la restauración de una copia ensayada.
3. **Abrir de a poco**: Pocos profesionales primero, para encontrar las faltas antes de crecer.
4. **Consentimiento expreso para datos de salud**: Los textos finales del consentimiento, revisados, en la app y en el website, con su versión registrada.
5. **Inscripción ante la AAIP**: La base de datos de producción, inscripta antes de recibir su primer dato.

**Las licencias.** El código de BE es propio, con todos los derechos reservados (Ley 11.723 de Propiedad Intelectual). Los datos de terceros conservan sus licencias: Open Food Facts (ODbL) y wger (CC BY-SA) piden atribución y que lo derivado se comparta igual, y los de USDA son de dominio público. BE muestra la fuente de cada alimento y de cada ejercicio importados.

*Figura 6: Lo que tiene que pasar, en orden, antes de abrir BE a datos reales a escala.*

Cada paso habilita al siguiente: no tiene sentido abrir un ambiente de producción sin los textos legales cerrados. A esto se suman las reglas propias de Google Play para apps que tratan datos de salud, que se revisan al publicar la app en la tienda.

## 4.3 El calendario

**Tabla 14.** Cuándo se hace cada cosa. Son fechas propuestas: cada etapa empieza cuando la anterior está cumplida.

| Cuándo | Qué |
| --- | --- |
| Diciembre de 2026 | **Lo legal.** Un abogado valida los textos (consentimiento para datos de salud según la Ley 25.326, términos, contrato con los profesionales y transferencia internacional: los servidores siguen en Frankfurt, Unión Europea) y se inscribe la base ante la AAIP. En paralelo, pruebas acompañadas con 2 o 3 profesionales conocidos, sin cobro y con pocas personas. |
| Enero de 2027 | **La empresa.** Ambiente de producción separado del de prueba, con su propia base de datos y una restauración ensayada; contador y monotributo; dominio propio (por ejemplo, bebettereveryday.com.ar, a confirmar) y un correo con ese dominio. **Marca** en el INPI (búsqueda de antecedentes y registro en las clases de software y de servicios) y **depósito del software** (Ley 11.723). |
| Febrero y marzo de 2027 | **El piloto.** 5 a 8 profesionales con sus personas, durante 8 semanas, en producción y con el cobro por Mercado Pago, cuando la gente vuelve al gimnasio y a la consulta después del verano. |
| Fin de marzo de 2027 | **Las promociones.** Por cantidad de personas y por meses suscriptos, con lo que muestre el piloto. El precio de lista ya está definido. |

**Lo que hay que resolver con el contador.** La empresa de enero empieza con una consulta. No pretendemos tener las respuestas; sí tener claras las preguntas:

1. **La suscripción.** ¿Qué categoría del monotributo corresponde a una suscripción mensual de software? ¿Una factura C electrónica por mes y por profesional?
2. **Mercado Pago.** ¿Cómo se concilia cada factura con su cobro? ¿Qué retenciones hace Mercado Pago y cómo se recuperan?
3. **Ingresos Brutos.** ¿Alcanza con la Ciudad de Buenos Aires o corresponde el Convenio Multilateral si hay profesionales de otras provincias?
4. **El exterior.** Si paga un profesional de otro país, ¿es exportación de servicios?
5. **Las instituciones.** La implementación a medida y el acompañamiento con equipo propio, ¿se facturan como la suscripción o son otra actividad?
6. **Los gastos en dólares.** Los pagos a Render, Google y Apple: ¿qué percepciones llevan y se pueden computar?
7. **Los colaboradores.** Si se suman profesionales para el acompañamiento completo, ¿cómo se los contrata?
8. **El salto.** ¿Con cuánta facturación conviene pasar a responsable inscripto o constituir la SAS?
9. **Los beneficios.** ¿BE puede entrar en el Régimen de Promoción de la Economía del Conocimiento? ¿Qué pide?
10. **El seguro.** ¿Qué seguro de responsabilidad conviene para un software que trata datos de salud?

# 5. Conclusión

*Las cuatro respuestas en una tabla, y la pregunta que el código no puede responder.*

> **La idea clave.** Lo que ninguna dimensión técnica responde es **cuántos profesionales adoptan BE con el precio de lista**: lo responde el piloto con profesionales, que además valida las promociones.

## 5.1 El veredicto, dimensión por dimensión

**Tabla 15.** La viabilidad de BE.

| Dimensión | Respuesta | Por qué |
| --- | --- | --- |
| Técnica | Viable | Está construido y verificado: 184 tablas, 401 operaciones y 577 archivos de prueba automáticos que corren en cada cambio. |
| Económica | Viable en costos, con precio definido | La infraestructura base cuesta unos USD 14 por mes, y la de producción, unos USD 28,50; con el precio de un área, un solo profesional cubre la infraestructura de prueba de hoy, y la de producción pide dos profesionales. Sostener a BE entero pide 9 profesionales con un área (2.4). |
| Operativa | Viable para pocos profesionales | Depende de una sola persona; para crecer hay que repartir el soporte y la habilitación. |
| Legal | Viable con condiciones | Los controles técnicos están en el producto; se completa con asesoramiento legal antes de operar con datos reales. |

El próximo paso no es una función nueva: es el piloto con profesionales (19, 20 y 21), en febrero y marzo de 2027, después de la revisión legal de diciembre y del ambiente de producción de enero (4.3). Mientras tanto, 2 o 3 profesionales conocidos lo van a probar acompañados.

> **Fuentes.** 1. El repositorio de BE: prisma/schema.prisma, prisma/migrations, docs/api/openapi.json y render.yaml (los planes configurados).
> 2. Precios de Render según «Render Pricing in 2026» (kuberns.com/blogs/render-pricing) y «Render.com in Mid-2026» (jwatte.com/blog/render-com-platform-review), consultados el 12/11/2026. La página oficial render.com/pricing no muestra los montos como texto; render.com/docs/cronjobs confirma el mínimo de USD 1 por mes de la tarea programada (13/11/2026).
> 3. Expo. «Push notifications FAQ». docs.expo.dev/push-notifications/faq (consultado el 12/11/2026).
> 4. Resolución 5/2024 de la Secretaría Legal y Técnica, según El Litoral (consultado el 12/11/2026). No se pudo confirmar en nic.ar si el arancel cambió después.
> 5. Brevo. «Transactional email». brevo.com/products/transactional-email (consultado el 15/12/2026).
> 6. Google. «Get started with Play Console». support.google.com/googleplay/android-developer/answer/6112435 (consultado el 12/11/2026).
> 7. Ley 25.326 de Protección de los Datos Personales, artículos 2, 5, 7, 8, 9, 12, 14, 16, 21 y 25. argentina.gob.ar/normativa/nacional/64790/texto (consultado el 12/11/2026).
> 8. Disposición 60/2016 de la Dirección Nacional de Protección de Datos Personales, modificada por la Resolución 34/2019 de la Agencia de Acceso a la Información Pública. argentina.gob.ar/aaip/datospersonales/transferencias-internacionales (consultado el 12/11/2026).
> 9. Tipo de cambio: ARS 1.625 por dólar, la cotización del 3/12/2026, la misma de «21 Buyer persona» y de «22 Benchmarking».
> 10. Propuesta de producción de BE (13/11/2026): Render, la API en Starter y una base de 1 GB con 5 GB de disco, con el correo gratuito y un .com.ar.
> 11. Los montos de la empresa: ARCA, cuadro del monotributo desde el 1/8/2026 (categoría A de servicios); AGIP, Resolución 285/2026, anexo I (Ingresos Brutos, régimen simplificado, categoría A); INPI, Resolución 75/2026 (la tasa de cada solicitud de marca); Mercado Pago, comisiones de las suscripciones. Se confirman el día de cada trámite.
> 12. Las cuentas de 2.3 a 2.5: EVIDENCIA/VIABILIDAD-ANEXO-A/numeros-del-anexo-a.mjs, en el repositorio de BE. Es el mismo modelo de números del plan de lanzamiento de BE.
