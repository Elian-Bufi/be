/**
 * Imágenes en WebP (pedido de Dirección del 2026-12-02) · el comando de los medios. Lo corre a mano quien opera la base,
 * nunca la API al arrancar ni una migración. Se corre desde la raíz del repositorio, después de `npm run build:api`:
 *
 *   node apps/api/dist/medios/comando-de-medios.js a-webp
 *   node apps/api/dist/medios/comando-de-medios.js a-webp --finalidad ejercicio --confirmo-escritura --operador "<quién>"
 *   node apps/api/dist/medios/comando-de-medios.js a-webp-deshacer --finalidad ejercicio
 *   node apps/api/dist/medios/comando-de-medios.js a-webp-deshacer --medio <id> --confirmo-escritura --operador "<quién>"
 *
 * - `a-webp` pasa a WebP las fotos de comida y las imágenes de ejercicio de antes que siguen en JPEG
 *   (`conversion-a-webp.ts`: el mismo medio, con su recodificación como rastro; ninguna referencia cambia). La imagen de
 *   una receta no se toca (REC-D02): el informe dice cuántas quedan en JPEG.
 *   - **En seco por omisión, y sin descargar ninguna foto:** lee solo los metadatos de la base (cantidad, bytes y tipo) y
 *     estima el ahorro con un factor fijo y declarado (`AHORRO_ESTIMADO`, ~42 %), separado por finalidad: la comida de la
 *     persona, el ejercicio (o catálogo) y otras. Sin `--finalidad`, informa todas.
 *   - **Con escritura, `--finalidad` es obligatoria:** `comida` (las fotos de comida de las personas,
 *     EVIDENCIA_DE_INGESTA), `ejercicio` o su sinónimo `catalogo` (REFERENCIA_DE_EJERCICIO: las imágenes de los ejercicios
 *     de BE y de los profesionales), o las dos separadas por coma; también se aceptan los nombres del enum. La conversión
 *     de las fotos de comida de las personas la decide Elián.
 *   - **El original no se pierde:** queda al lado («original/<medio>») y la recodificación anota dónde. Es idempotente: lo
 *     que ya está en WebP no se toca, lo deshecho no se vuelve a convertir, y otra corrida sigue desde donde quedó.
 * - `a-webp-deshacer` vuelve a poner el original de las recodificaciones elegidas (`--finalidad` o `--medio <id>[,<id>…]`;
 *   con escritura, una de las dos es obligatoria). En seco dice cuáles restauraría, sin descargar nada. Los bytes vuelven
 *   dentro de la base y el original se borra de al lado. Borrar los originales sin deshacer será otro subcomando
 *   (`a-webp-borrar-originales`), más adelante: hasta entonces la conversión no achica la base.
 * - Escribir pide `--confirmo-escritura` y `--operador`.
 * - **`APP_ENV`** tiene que ser development, test o production, como en los otros comandos que escriben (administración,
 *   curaduría). Con development, solo una base local: development es la base de la PC.
 * - **Solo una base local** (localhost, 127.0.0.1 o ::1). Contra otra base pide además `--base-remota-autorizada` y
 *   `--operador`, también en seco: lo decide Dirección.
 * - `--lote <n>` (de 1 a 50; 10 por omisión): cuántos medios se leen por consulta. `--salida json`: el informe en JSON.
 * Lee `DATABASE_URL` y `APP_ENV`, y no imprime la URL.
 */
import { PrismaClient } from '@prisma/client';
import { esBaseLocal } from '../nutricion/comando-del-recetario';
import {
  convertirMediosAWebp,
  deshacerConversionAWebp,
  estimarConversionAWebp,
  LOTE_MAXIMO,
  LOTE_POR_OMISION,
  type EstimacionDeLaConversion,
  type FinalidadConvertible,
  type GrupoDeFinalidad,
  type InformeDeLaConversion,
  type InformeDeLaReversion,
} from './conversion-a-webp';

const AYUDA = [
  'Uso (desde la raíz del repositorio, después de npm run build:api):',
  '  a-webp [--finalidad <lista>] [--confirmo-escritura] [--operador "<quién>"] [--lote <n>] [--salida json]',
  '        pasa a WebP las fotos de comida y las imágenes de ejercicio que siguen en JPEG (las de receta no: REC-D02);',
  '        el original queda guardado al lado («original/<medio>») y se puede volver atrás con a-webp-deshacer.',
  '        Sin --confirmo-escritura, en seco: no descarga ninguna foto; estima con los metadatos de la base, por finalidad.',
  '        Con --confirmo-escritura, --finalidad es obligatoria.',
  '  a-webp-deshacer [--finalidad <lista>] [--medio <id>[,<id>…]] [--confirmo-escritura] [--operador "<quién>"] [--lote <n>] [--salida json]',
  '        vuelve a poner el original de las recodificaciones elegidas; con --confirmo-escritura pide --finalidad o --medio.',
  '  --finalidad: comida (fotos de comida de las personas; lo decide Elián), ejercicio o catalogo (imágenes de ejercicios),',
  '        o las dos separadas por coma; también EVIDENCIA_DE_INGESTA y REFERENCIA_DE_EJERCICIO.',
  '  Escribir pide --operador. APP_ENV: development, test o production (development, solo con una base local).',
  '  Contra una base que no es local, además --base-remota-autorizada y --operador (también en seco).',
].join('\n');

export class ErrorDelComandoDeMedios extends Error {}

export type AccionDeMedios = 'a-webp' | 'a-webp-deshacer';
export const ACCIONES: readonly AccionDeMedios[] = ['a-webp', 'a-webp-deshacer'];
export const AMBIENTES = ['development', 'test', 'production'] as const;

export interface OpcionesDelComando {
  readonly accion: AccionDeMedios;
  readonly escribir: boolean;
  readonly operador: string | null;
  /** Las elegidas con `--finalidad`, o null. */
  readonly finalidades: readonly FinalidadConvertible[] | null;
  /** Solo `a-webp-deshacer`: los elegidos con `--medio`, o null. */
  readonly medios: readonly string[] | null;
  readonly lote: number;
  readonly json: boolean;
  readonly appEnv: (typeof AMBIENTES)[number];
}

/** Lo que se escribe en `--finalidad` y la finalidad del medio (el enum `FinalidadDeMedio`) que nombra. */
const NOMBRES_DE_FINALIDAD: Readonly<Record<string, FinalidadConvertible>> = {
  comida: 'EVIDENCIA_DE_INGESTA',
  ejercicio: 'REFERENCIA_DE_EJERCICIO',
  catalogo: 'REFERENCIA_DE_EJERCICIO',
  evidencia_de_ingesta: 'EVIDENCIA_DE_INGESTA',
  referencia_de_ejercicio: 'REFERENCIA_DE_EJERCICIO',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MEDIOS_MAXIMOS = 500;

const CONOCIDAS: Readonly<Record<AccionDeMedios, ReadonlySet<string>>> = {
  'a-webp': new Set(['--confirmo-escritura', '--base-remota-autorizada', '--operador', '--lote', '--salida', '--finalidad']),
  'a-webp-deshacer': new Set(['--confirmo-escritura', '--base-remota-autorizada', '--operador', '--lote', '--salida', '--finalidad', '--medio']),
};
const CON_VALOR = new Set(['--operador', '--lote', '--salida', '--finalidad', '--medio']);

function finalidadesDe(valor: string): FinalidadConvertible[] {
  const elegidas = new Set<FinalidadConvertible>();
  for (const crudo of valor.split(',')) {
    const nombre = crudo.trim().toLowerCase();
    if (!nombre) continue;
    if (nombre === 'receta' || nombre === 'receta_referencia') {
      throw new ErrorDelComandoDeMedios('La imagen de una receta no se convierte (REC-D02: lo de antes no se reescribe; sus variantes WebP se generan la primera vez que se piden).');
    }
    const finalidad = NOMBRES_DE_FINALIDAD[nombre];
    if (!finalidad) throw new ErrorDelComandoDeMedios(`--finalidad no conoce «${crudo.trim().slice(0, 40)}»: comida, ejercicio (o catalogo), o las dos separadas por coma.\n${AYUDA}`);
    elegidas.add(finalidad);
  }
  if (elegidas.size === 0) throw new ErrorDelComandoDeMedios(`Falta el valor de --finalidad.\n${AYUDA}`);
  return [...elegidas];
}

function mediosDe(valor: string): string[] {
  const ids = [...new Set(valor.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean))];
  if (ids.length === 0) throw new ErrorDelComandoDeMedios(`Falta el valor de --medio.\n${AYUDA}`);
  if (ids.length > MEDIOS_MAXIMOS) throw new ErrorDelComandoDeMedios(`--medio admite hasta ${MEDIOS_MAXIMOS} ids por corrida.`);
  const malo = ids.find((x) => !UUID.test(x));
  if (malo) throw new ErrorDelComandoDeMedios(`--medio espera ids de medio (UUID): «${malo.slice(0, 40)}» no lo es.`);
  return ids;
}

/** Las opciones de la acción, validadas contra la base de `url` y `APP_ENV`: lo que falta o no se entiende es un error, con la ayuda. */
export function opcionesDelComando(accion: string, argumentos: readonly string[], entorno: { readonly url: string; readonly appEnv: string | undefined }): OpcionesDelComando {
  if (!(ACCIONES as readonly string[]).includes(accion)) throw new ErrorDelComandoDeMedios(`Acción desconocida: ${accion.slice(0, 40)}\n${AYUDA}`);
  const a = accion as AccionDeMedios;
  const valores = new Map<string, string>();
  const marcas = new Set<string>();
  for (let i = 0; i < argumentos.length; i++) {
    const x = argumentos[i]!;
    if (!CONOCIDAS[a].has(x)) throw new ErrorDelComandoDeMedios(`${x.startsWith('--') ? 'Opción desconocida' : 'Argumento inesperado'}: ${x.slice(0, 40)}\n${AYUDA}`);
    if (!CON_VALOR.has(x)) {
      marcas.add(x);
      continue;
    }
    const valor = argumentos[i + 1];
    if (valor === undefined || valor.startsWith('--') || !valor.trim()) throw new ErrorDelComandoDeMedios(`Falta el valor de ${x}.\n${AYUDA}`);
    if (valores.has(x)) throw new ErrorDelComandoDeMedios(`${x} va una sola vez (para varias, separalas por coma).`);
    valores.set(x, valor.trim());
    i++;
  }
  const escribir = marcas.has('--confirmo-escritura');
  const operador = valores.get('--operador') ?? null;
  if (operador && operador.length > 120) throw new ErrorDelComandoDeMedios('--operador tiene hasta 120 caracteres.');
  const lote = valores.has('--lote') ? Number(valores.get('--lote')) : LOTE_POR_OMISION;
  if (!Number.isInteger(lote) || lote < 1 || lote > LOTE_MAXIMO) throw new ErrorDelComandoDeMedios(`--lote va de 1 a ${LOTE_MAXIMO}.`);
  const salida = valores.get('--salida');
  if (salida !== undefined && salida !== 'json') throw new ErrorDelComandoDeMedios(`--salida solo admite json.\n${AYUDA}`);
  const finalidades = valores.has('--finalidad') ? finalidadesDe(valores.get('--finalidad')!) : null;
  const medios = valores.has('--medio') ? mediosDe(valores.get('--medio')!) : null;
  // APP_ENV, como los otros comandos que escriben (administración, curaduría): uno de los tres ambientes, también en seco.
  const appEnv = entorno.appEnv ?? '';
  if (!(AMBIENTES as readonly string[]).includes(appEnv)) throw new ErrorDelComandoDeMedios('APP_ENV tiene que ser development, test o production.');
  if (!entorno.url) throw new ErrorDelComandoDeMedios('Falta DATABASE_URL.');
  const local = esBaseLocal(entorno.url);
  if (!local && appEnv === 'development') {
    throw new ErrorDelComandoDeMedios('Con APP_ENV=development, solo una base local: development es la base de la PC. Para test o producción, corré con su APP_ENV.');
  }
  if (!local && !marcas.has('--base-remota-autorizada')) {
    throw new ErrorDelComandoDeMedios('La base no es local. Tocar las imágenes de otro entorno lo decide Dirección: si ya lo decidió, sumá --base-remota-autorizada y --operador.');
  }
  if ((escribir || !local) && !operador) throw new ErrorDelComandoDeMedios(`Falta --operador: queda en el rastro de cada imagen.\n${AYUDA}`);
  if (escribir && a === 'a-webp' && !finalidades) {
    throw new ErrorDelComandoDeMedios(
      `Con --confirmo-escritura hay que elegir qué convertir con --finalidad: ejercicio (o catalogo), comida (las fotos de comida de las personas; lo decide Elián) o las dos (ejercicio,comida). Corré primero en seco para ver los números.\n${AYUDA}`,
    );
  }
  if (escribir && a === 'a-webp-deshacer' && !finalidades && !medios) {
    throw new ErrorDelComandoDeMedios(`Con --confirmo-escritura hay que elegir qué deshacer: --finalidad o --medio <id>[,<id>…]. Corré primero en seco para ver cuáles.\n${AYUDA}`);
  }
  return { accion: a, escribir, operador, finalidades, medios, lote, json: salida === 'json', appEnv: appEnv as OpcionesDelComando['appEnv'] };
}

const tamano = (bytes: number): string =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`
    : `${(bytes / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} kB`;
const kb = (bytes: number): string => `${(bytes / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} kB`;

const NOMBRE_DEL_GRUPO: Readonly<Record<GrupoDeFinalidad, string>> = {
  comida: 'Comida de la persona',
  ejercicio: 'Ejercicio o catálogo',
  otras: 'Otras',
};

/** El seco en castellano: por finalidad, lo que se convertiría y el ahorro estimado, sin haber descargado nada. */
export function estimacionEnTexto(e: EstimacionDeLaConversion): string {
  const ahorro = Math.round(e.factorDeAhorro * 100);
  const lineas = [
    'En seco: no se descargó ninguna foto ni se tocó la base. Los números salen de los metadatos (cantidad, bytes y tipo).',
    `El ahorro es una estimación con un factor fijo: −${ahorro} % (lo medido al pasar el JPEG de calidad 82 de antes a WebP). El real lo da la corrida con escritura.`,
  ];
  for (const g of e.grupos) {
    const cuales = g.finalidades.length ? ` (${g.finalidades.join(', ')})` : '';
    lineas.push(
      `${NOMBRE_DEL_GRUPO[g.grupo]}${cuales}: ${g.medios} en JPEG para convertir, ${tamano(g.bytesHoy)} → ~${tamano(g.bytesEstimados)}. Ya en WebP: ${g.yaEnWebp}.` +
        (g.deshechos ? ` Deshechas (no se vuelven a convertir): ${g.deshechos}.` : ''),
    );
  }
  lineas.push(
    `Total: ${e.medios}, ${tamano(e.bytesHoy)} → ~${tamano(e.bytesEstimados)}. Mientras los originales queden guardados al lado, la base no achica.`,
    `Imágenes de receta en JPEG, sin tocar: ${e.recetasSinTocar} (REC-D02: lo de antes no se reescribe; sus variantes WebP se generan la primera vez que se piden).`,
    'Para convertir: repetí con --finalidad ejercicio (o comida, o las dos) --confirmo-escritura --operador "<quién>". Las fotos de comida de las personas: lo decide Elián.',
  );
  return lineas.join('\n');
}

const porMotivo = (l: readonly { motivo: string }[]) => {
  const cuenta = new Map<string, number>();
  for (const x of l) cuenta.set(x.motivo, (cuenta.get(x.motivo) ?? 0) + 1);
  return [...cuenta].map(([m, n]) => `${m}: ${n}`).join(', ');
};

/** El informe de la conversión en castellano: lo convertido, dónde quedó el original, lo salteado con su motivo y lo que falló. */
export function informeEnTexto(r: InformeDeLaConversion): string {
  const ahorro = r.bytesAntes > 0 ? Math.round((1 - r.bytesDespues / r.bytesAntes) * 100) : 0;
  const releidos = r.convertidos.filter((c) => c.confirmadoAlReleer).map((c) => c.mediaId);
  return [
    `Con escritura, sobre ${r.finalidades.join(', ')}.`,
    `Ya estaban en WebP: ${r.yaEnWebp}. Deshechas antes, sin tocar: ${r.deshechosSinTocar}. En JPEG, revisados: ${r.revisados}.`,
    `Imágenes de receta en JPEG, sin tocar: ${r.recetasSinTocar} (REC-D02: lo de antes no se reescribe; sus variantes WebP se generan la primera vez que se piden).`,
    `Convertidos: ${r.convertidos.length}, de ${kb(r.bytesAntes)} a ${kb(r.bytesDespues)} (−${ahorro} %).` +
      (releidos.length ? ` De esos, ${releidos.length} confirmados al releer (se perdió la confirmación del COMMIT): ${releidos.join(', ')}.` : ''),
    r.convertidos.length
      ? `El original de cada uno quedó guardado al lado (original/<medio>), y su recodificación dice dónde: para volver atrás, a-webp-deshacer.`
      : 'No se guardó ningún original: no se convirtió nada.',
    `Salteados: ${r.salteados.length}${r.salteados.length ? ` (${porMotivo(r.salteados)}: ${r.salteados.map((s) => s.mediaId).join(', ')})` : ''}.`,
    `Fallidos: ${r.fallidos.length}${r.fallidos.length ? ` (${porMotivo(r.fallidos)}: ${r.fallidos.map((f) => f.mediaId).join(', ')})` : ''}.`,
    'Otra corrida no cambia lo convertido y vuelve a intentar lo demás.',
  ].join('\n');
}

/** El informe de deshacer en castellano. */
export function reversionEnTexto(r: InformeDeLaReversion): string {
  const releidos = r.restaurados.filter((x) => x.confirmadoAlReleer).map((x) => x.mediaId);
  return [
    r.escribir ? 'Con escritura.' : 'En seco: no se descargó ni se tocó nada.',
    `Recodificaciones elegidas, sin deshacer: ${r.elegidas}.`,
    `${r.escribir ? 'Restaurados' : 'Se restaurarían'}: ${r.restaurados.length}, de ${kb(r.restaurados.reduce((n, x) => n + x.bytesNuevos, 0))} a ${kb(r.restaurados.reduce((n, x) => n + x.bytesAnteriores, 0))}.` +
      (releidos.length ? ` De esos, ${releidos.length} confirmados al releer: ${releidos.join(', ')}.` : ''),
    `Salteados: ${r.salteados.length}${r.salteados.length ? ` (${porMotivo(r.salteados)}: ${r.salteados.map((s) => s.mediaId).join(', ')})` : ''}.`,
    `Fallidos: ${r.fallidos.length}${r.fallidos.length ? ` (${porMotivo(r.fallidos)}: ${r.fallidos.map((f) => f.mediaId).join(', ')})` : ''}.`,
    r.escribir
      ? 'Lo restaurado volvió a su original y no se vuelve a convertir; la miniatura WebP se queda (es la misma imagen).'
      : 'Para restaurar: repetí con --finalidad o --medio, --confirmo-escritura y --operador "<quién>".',
  ].join('\n');
}

async function principal(): Promise<number> {
  const [accion, ...resto] = process.argv.slice(2);
  if (!accion || accion === '--ayuda' || accion === 'ayuda') {
    process.stdout.write(`${AYUDA}\n`);
    return accion ? 0 : 1;
  }
  const o = opcionesDelComando(accion, resto, { url: process.env.DATABASE_URL ?? '', appEnv: process.env.APP_ENV });
  const corrida = { operador: o.operador, comando: `comando-de-medios ${o.accion}`, appEnv: o.appEnv, momento: new Date().toISOString() };
  const alAvanzar = o.json ? {} : { alAvanzar: (linea: string) => process.stdout.write(`${linea}\n`) };
  const prisma = new PrismaClient();
  try {
    if (o.accion === 'a-webp-deshacer') {
      const informe = await deshacerConversionAWebp(prisma, { escribir: o.escribir, finalidades: o.finalidades, medios: o.medios, lote: o.lote, corrida, ...alAvanzar });
      process.stdout.write(o.json ? `${JSON.stringify(informe)}\n` : `${reversionEnTexto(informe)}\n`);
      return informe.fallidos.length === 0 ? 0 : 1;
    }
    if (!o.escribir) {
      const estimacion = await estimarConversionAWebp(prisma, { finalidades: o.finalidades });
      process.stdout.write(o.json ? `${JSON.stringify({ seco: true, ...estimacion })}\n` : `${estimacionEnTexto(estimacion)}\n`);
      return 0;
    }
    const informe = await convertirMediosAWebp(prisma, { finalidades: o.finalidades!, lote: o.lote, corrida, ...alAvanzar });
    process.stdout.write(o.json ? `${JSON.stringify(informe)}\n` : `${informeEnTexto(informe)}\n`);
    return informe.fallidos.length === 0 ? 0 : 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  principal()
    .then((codigo) => process.exit(codigo))
    .catch((e: unknown) => {
      if (e instanceof ErrorDelComandoDeMedios) {
        process.stderr.write(`${e.message}\n`);
        process.exit(1);
      }
      // Sin el detalle de la base: un mensaje de Prisma puede nombrar la URL o el host.
      process.stderr.write(`Falla inesperada: ${e instanceof Error ? e.name : 'error'}. Cada imagen es una transacción: lo hecho quedó, y otra corrida sigue desde ahí.\n`);
      process.exit(2);
    });
}
