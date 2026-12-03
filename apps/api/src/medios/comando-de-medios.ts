/**
 * Imágenes en WebP (pedido de Dirección del 2026-12-02) · el comando de los medios. Lo corre a mano quien opera la base,
 * nunca la API al arrancar ni una migración. Se corre desde la raíz del repositorio, después de `npm run build:api`:
 *
 *   node apps/api/dist/medios/comando-de-medios.js a-webp
 *   node apps/api/dist/medios/comando-de-medios.js a-webp --confirmo-escritura --operador "<quién lo corre>"
 *
 * - `a-webp` pasa a WebP las fotos de comida y las imágenes de ejercicio de antes que siguen en JPEG
 *   (`conversion-a-webp.ts`: el mismo medio, con su recodificación como rastro; ninguna referencia cambia). La imagen de
 *   una receta no se toca (REC-D02): el informe dice cuántas quedan en JPEG. **En seco por omisión:** dice cuántos convertiría, cuántos bytes
 *   pesan hoy y cuántos pesarían, sin tocar la base. Escribe solo con `--confirmo-escritura` y `--operador`. Es idempotente:
 *   lo que ya está en WebP no se toca, y otra corrida sigue desde donde quedó.
 * - **Solo una base local** (localhost, 127.0.0.1 o ::1). Contra otra base pide además `--base-remota-autorizada` y
 *   `--operador`, también en seco: leer las fotos de las personas fuera del servidor lo decide Dirección.
 * - `--lote <n>` (de 1 a 50; 10 por omisión): cuántos medios se leen por consulta. `--salida json`: el informe en JSON.
 * Lee `DATABASE_URL` y `APP_ENV`, y no los imprime.
 */
import { PrismaClient } from '@prisma/client';
import { esBaseLocal } from '../nutricion/comando-del-recetario';
import { convertirMediosAWebp, LOTE_MAXIMO, LOTE_POR_OMISION, type InformeDeLaConversion } from './conversion-a-webp';

const AYUDA = [
  'Uso (desde la raíz del repositorio, después de npm run build:api):',
  '  a-webp [--confirmo-escritura] [--operador "<quién>"] [--lote <n>] [--salida json]',
  '        pasa a WebP las fotos de comida y las imágenes de ejercicio que siguen en JPEG (las de receta no: REC-D02);',
  '        sin --confirmo-escritura, en seco (no toca la base)',
  '        escribir pide --operador; contra una base que no es local, además --base-remota-autorizada (también en seco)',
].join('\n');

export class ErrorDelComandoDeMedios extends Error {}

export interface OpcionesDelComando {
  readonly escribir: boolean;
  readonly operador: string | null;
  readonly lote: number;
  readonly json: boolean;
}

const CONOCIDAS = new Set(['--confirmo-escritura', '--base-remota-autorizada', '--operador', '--lote', '--salida']);
const CON_VALOR = new Set(['--operador', '--lote', '--salida']);

/** Las opciones de `a-webp`, validadas contra la base de `url`: lo que falta o no se entiende es un error, con la ayuda. */
export function opcionesDeAWebp(argumentos: readonly string[], url: string): OpcionesDelComando {
  const valores = new Map<string, string>();
  const marcas = new Set<string>();
  for (let i = 0; i < argumentos.length; i++) {
    const a = argumentos[i]!;
    if (!CONOCIDAS.has(a)) throw new ErrorDelComandoDeMedios(`${a.startsWith('--') ? 'Opción desconocida' : 'Argumento inesperado'}: ${a.slice(0, 40)}\n${AYUDA}`);
    if (!CON_VALOR.has(a)) {
      marcas.add(a);
      continue;
    }
    const valor = argumentos[i + 1];
    if (valor === undefined || valor.startsWith('--') || !valor.trim()) throw new ErrorDelComandoDeMedios(`Falta el valor de ${a}.\n${AYUDA}`);
    valores.set(a, valor.trim());
    i++;
  }
  const escribir = marcas.has('--confirmo-escritura');
  const operador = valores.get('--operador') ?? null;
  if (operador && operador.length > 120) throw new ErrorDelComandoDeMedios('--operador tiene hasta 120 caracteres.');
  const lote = valores.has('--lote') ? Number(valores.get('--lote')) : LOTE_POR_OMISION;
  if (!Number.isInteger(lote) || lote < 1 || lote > LOTE_MAXIMO) throw new ErrorDelComandoDeMedios(`--lote va de 1 a ${LOTE_MAXIMO}.`);
  const salida = valores.get('--salida');
  if (salida !== undefined && salida !== 'json') throw new ErrorDelComandoDeMedios(`--salida solo admite json.\n${AYUDA}`);
  if (!url) throw new ErrorDelComandoDeMedios('Falta DATABASE_URL.');
  const local = esBaseLocal(url);
  if (!local && !marcas.has('--base-remota-autorizada')) {
    throw new ErrorDelComandoDeMedios('La base no es local. Convertir las imágenes de otro entorno lo decide Dirección: si ya lo decidió, sumá --base-remota-autorizada y --operador.');
  }
  if ((escribir || !local) && !operador) throw new ErrorDelComandoDeMedios(`Falta --operador: queda en el rastro de cada imagen convertida.\n${AYUDA}`);
  return { escribir, operador, lote, json: salida === 'json' };
}

const kb = (bytes: number): string => `${(bytes / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} kB`;

/** El informe en castellano: lo convertido (o lo que se convertiría), lo salteado con su motivo y lo que falló. */
export function informeEnTexto(r: InformeDeLaConversion): string {
  const ahorro = r.bytesAntes > 0 ? Math.round((1 - r.bytesDespues / r.bytesAntes) * 100) : 0;
  const porMotivo = (l: readonly { motivo: string }[]) => {
    const cuenta = new Map<string, number>();
    for (const x of l) cuenta.set(x.motivo, (cuenta.get(x.motivo) ?? 0) + 1);
    return [...cuenta].map(([m, n]) => `${m}: ${n}`).join(', ');
  };
  const releidos = r.convertidos.filter((c) => c.confirmadoAlReleer).map((c) => c.mediaId);
  return [
    r.escribir ? 'Con escritura.' : 'En seco (sin --confirmo-escritura no se tocó la base).',
    `Ya estaban en WebP: ${r.yaEnWebp}. En JPEG, revisados: ${r.revisados}.`,
    `Imágenes de receta en JPEG, sin tocar: ${r.recetasSinTocar} (REC-D02: lo de antes no se reescribe; sus variantes WebP se generan la primera vez que se piden).`,
    `${r.escribir ? 'Convertidos' : 'Se convertirían'}: ${r.convertidos.length}, de ${kb(r.bytesAntes)} a ${kb(r.bytesDespues)} (−${ahorro} %).` +
      (releidos.length ? ` De esos, ${releidos.length} confirmados al releer (se perdió la confirmación del COMMIT): ${releidos.join(', ')}.` : ''),
    `Salteados: ${r.salteados.length}${r.salteados.length ? ` (${porMotivo(r.salteados)}: ${r.salteados.map((s) => s.mediaId).join(', ')})` : ''}.`,
    `Fallidos: ${r.fallidos.length}${r.fallidos.length ? ` (${porMotivo(r.fallidos)}: ${r.fallidos.map((f) => f.mediaId).join(', ')})` : ''}.`,
    r.escribir ? 'Otra corrida no cambia lo convertido y vuelve a intentar lo demás.' : 'Para convertir, repetí con --confirmo-escritura --operador "<quién>".',
  ].join('\n');
}

async function principal(): Promise<number> {
  const [accion, ...resto] = process.argv.slice(2);
  if (!accion || accion === '--ayuda' || accion === 'ayuda') {
    process.stdout.write(`${AYUDA}\n`);
    return accion ? 0 : 1;
  }
  if (accion !== 'a-webp') throw new ErrorDelComandoDeMedios(`Acción desconocida: ${accion.slice(0, 40)}\n${AYUDA}`);
  const o = opcionesDeAWebp(resto, process.env.DATABASE_URL ?? '');
  const prisma = new PrismaClient();
  try {
    const informe = await convertirMediosAWebp(prisma, {
      escribir: o.escribir,
      lote: o.lote,
      corrida: { operador: o.operador, comando: 'comando-de-medios a-webp', appEnv: process.env.APP_ENV ?? null, momento: new Date().toISOString() },
      ...(o.json ? {} : { alAvanzar: (linea: string) => process.stdout.write(`${linea}\n`) }),
    });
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
      process.stderr.write(`Falla inesperada: ${e instanceof Error ? e.name : 'error'}. Cada imagen es una transacción: lo convertido quedó, y otra corrida sigue desde ahí.\n`);
      process.exit(2);
    });
}
