/**
 * DL-191 (REC-09) · el comando de la semilla del Recetario de BE. Lo corre a mano quien opera la base, nunca la API al
 * arrancar ni una migración:
 *
 *   node apps/api/dist/nutricion/comando-del-recetario.js revisar
 *   node apps/api/dist/nutricion/comando-del-recetario.js sembrar --confirmo-escritura --operador "<quién lo corre>"
 *
 * - `revisar` no toca la base: lee las 150 recetas de los manifiestos y dice cuántas hay y si tienen la forma esperada.
 * - `sembrar` escribe lo que falta (idempotente: otra corrida no cambia nada) y dice qué creó, qué ya estaba y qué no
 *   entró porque un alimento del catálogo no está disponible. Lee `DATABASE_URL` y `APP_ENV`.
 * - `fotos` (ABM del Recetario, 2026-12-01) asocia las fotos de una carpeta a las recetas sembradas por su código
 *   (`R001-avena.jpg` a R001; ver `fotos-del-recetario.ts`), a nombre de una cuenta administradora vigente. Sin
 *   `--confirmo-escritura` va en seco; es idempotente y no cambia una foto distinta salvo `--reemplazar`:
 *     node apps/api/dist/nutricion/comando-del-recetario.js fotos --carpeta <dir> --administrador <correo> --operador "<quién>" [--confirmo-escritura]
 * - **Solo una base local** (localhost, 127.0.0.1 o ::1). Contra otra base pide además `--base-remota-autorizada`: cargar
 *   el recetario en el entorno de test lo decide Dirección (encargo del 2026-11-22), no quien programa.
 * Se corre desde la raíz del repositorio (lee los manifiestos de `EVIDENCIA/`), después de `npm run build:api`.
 */
import { PrismaClient } from '@prisma/client';
import { cargarFotosDelRecetario, ErrorDeLasFotos, type OpcionesDeLasFotos } from './fotos-del-recetario';
import { leerSemillaDelRecetario, sembrarRecetario } from './semilla-del-recetario';

const AYUDA = [
  'Uso (desde la raíz del repositorio, después de npm run build:api):',
  '  revisar                                               lee las 150 recetas sin tocar la base',
  '  sembrar --confirmo-escritura --operador "<quién>"     escribe lo que falta en la base de DATABASE_URL',
  '  fotos --carpeta <dir> --administrador <correo> --operador "<quién>" [--procedencia generada-por-ia|aportada]',
  '        [--autoria "<texto>"] [--reemplazar] [--confirmo-escritura]',
  '                                                        asocia R001-….jpg|png|webp a la receta sembrada R001;',
  '                                                        sin --confirmo-escritura, en seco (no toca la base)',
  'Contra una base que no es local, además: --base-remota-autorizada (lo decide Dirección).',
].join('\n');

export class ErrorDelComando extends Error {}

const BASES_LOCALES = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** Si la base de `DATABASE_URL` es local. Una URL que no se entiende no es local. */
export function esBaseLocal(url: string): boolean {
  try {
    return BASES_LOCALES.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

async function principal(): Promise<number> {
  const [accion, ...resto] = process.argv.slice(2);
  const raiz = process.cwd();
  if (!accion || accion === '--ayuda' || accion === 'ayuda') {
    process.stdout.write(`${AYUDA}\n`);
    return accion ? 0 : 1;
  }
  if (accion === 'revisar') {
    const recetas = leerSemillaDelRecetario(raiz);
    const codigos = new Set(recetas.map((r) => r.codigo));
    const nombres = new Set(recetas.map((r) => r.nombre));
    process.stdout.write(`${recetas.length} recetas (${codigos.size} códigos y ${nombres.size} nombres distintos), ${recetas.reduce((n, r) => n + r.ingredientes.length, 0)} ingredientes. No se tocó la base.\n`);
    return recetas.length === codigos.size && codigos.size === nombres.size ? 0 : 1;
  }
  if (accion === 'fotos') return fotos(resto);
  if (accion !== 'sembrar') throw new ErrorDelComando(`Acción desconocida: ${accion.slice(0, 40)}\n${AYUDA}`);
  const marcas = new Set(resto.filter((a) => a.startsWith('--')));
  const i = resto.indexOf('--operador');
  const operador = i >= 0 ? (resto[i + 1] ?? '').trim() : '';
  if (!marcas.has('--confirmo-escritura')) throw new ErrorDelComando(`Falta --confirmo-escritura: sembrar escribe en la base.\n${AYUDA}`);
  if (!operador || operador.startsWith('--')) throw new ErrorDelComando(`Falta --operador: queda en la procedencia de cada receta.\n${AYUDA}`);
  const url = process.env.DATABASE_URL ?? '';
  if (!url) throw new ErrorDelComando('Falta DATABASE_URL.');
  if (!esBaseLocal(url) && !marcas.has('--base-remota-autorizada')) {
    throw new ErrorDelComando('La base no es local. Cargar el recetario en otro entorno lo decide Dirección: si ya lo decidió, sumá --base-remota-autorizada.');
  }
  const prisma = new PrismaClient();
  try {
    const informe = await sembrarRecetario(prisma, leerSemillaDelRecetario(raiz), { operador, comando: 'comando-del-recetario sembrar', appEnv: process.env.APP_ENV ?? null, momento: new Date().toISOString() });
    process.stdout.write(
      [
        `Creadas: ${informe.creadas.length}${informe.creadas.length ? ` (${informe.creadas.join(', ')})` : ''}.`,
        `Ya estaban: ${informe.yaEstaban.length}.`,
        `Sin cargar porque un alimento no está disponible: ${informe.conProblemas.length}${informe.conProblemas.length ? ` (${informe.conProblemas.map((p) => `${p.codigo}: ingrediente ${p.ingredientes.join(', ')}`).join('; ')})` : ''}.`,
      ].join('\n') + '\n',
    );
    return informe.conProblemas.length === 0 ? 0 : 1;
  } finally {
    await prisma.$disconnect();
  }
}

/** El valor de una opción (`--carpeta <dir>`), o `null` si falta o si lo que sigue es otra opción. */
export function valorDe(argumentos: readonly string[], opcion: string): string | null {
  const i = argumentos.indexOf(opcion);
  const valor = i >= 0 ? argumentos[i + 1] : undefined;
  return valor === undefined || valor.startsWith('--') || !valor.trim() ? null : valor.trim();
}

/** Las opciones de `fotos`, validadas: lo que falta o no se entiende es un error del comando, con la ayuda. */
export function opcionesDeFotos(argumentos: readonly string[], url: string): Omit<OpcionesDeLasFotos, 'corrida'> & { readonly operador: string } {
  const marcas = new Set(argumentos.filter((a) => a.startsWith('--')));
  const conocidas = new Set(['--carpeta', '--administrador', '--operador', '--procedencia', '--autoria', '--confirmo-escritura', '--reemplazar', '--base-remota-autorizada']);
  const desconocida = [...marcas].find((m) => !conocidas.has(m));
  if (desconocida) throw new ErrorDelComando(`Opción desconocida: ${desconocida.slice(0, 40)}\n${AYUDA}`);
  const carpeta = valorDe(argumentos, '--carpeta');
  if (!carpeta) throw new ErrorDelComando(`Falta --carpeta: la carpeta con las fotos (R001-….jpg, R002-….png…).\n${AYUDA}`);
  const administrador = valorDe(argumentos, '--administrador');
  if (!administrador) throw new ErrorDelComando(`Falta --administrador: el correo de la cuenta administradora a cuyo nombre quedan las fotos.\n${AYUDA}`);
  const operador = valorDe(argumentos, '--operador');
  if (!operador) throw new ErrorDelComando(`Falta --operador: queda en la procedencia de cada foto.\n${AYUDA}`);
  const procedencia = valorDe(argumentos, '--procedencia') ?? 'generada-por-ia';
  if (procedencia !== 'generada-por-ia' && procedencia !== 'aportada') throw new ErrorDelComando(`--procedencia es generada-por-ia (por omisión) o aportada.\n${AYUDA}`);
  const autoria = valorDe(argumentos, '--autoria');
  if (autoria && autoria.length > 120) throw new ErrorDelComando('--autoria tiene hasta 120 caracteres.');
  if (!url) throw new ErrorDelComando('Falta DATABASE_URL.');
  if (!esBaseLocal(url) && !marcas.has('--base-remota-autorizada')) {
    throw new ErrorDelComando('La base no es local. Cargar las fotos en otro entorno lo decide Dirección: si ya lo decidió, sumá --base-remota-autorizada.');
  }
  return { carpeta, administrador, operador, procedencia, autoria, escribir: marcas.has('--confirmo-escritura'), reemplazar: marcas.has('--reemplazar') };
}

async function fotos(argumentos: readonly string[]): Promise<number> {
  const o = opcionesDeFotos(argumentos, process.env.DATABASE_URL ?? '');
  const prisma = new PrismaClient();
  try {
    const informe = await cargarFotosDelRecetario(prisma, {
      ...o,
      corrida: { operador: o.operador, comando: 'comando-del-recetario fotos', appEnv: process.env.APP_ENV ?? null, momento: new Date().toISOString() },
    });
    const lista = (l: readonly string[]) => (l.length ? ` (${l.join(', ')})` : '');
    process.stdout.write(
      [
        o.escribir ? `Cargadas: ${informe.cargadas.length}${lista(informe.cargadas)}.` : `En seco (sin --confirmo-escritura no se tocó la base). Se cargarían: ${informe.seCargarian.length}${lista(informe.seCargarian)}.`,
        `Ya tenían esa foto: ${informe.yaEstaban.length}${lista(informe.yaEstaban)}.`,
        `Con otra foto, sin tocar${o.reemplazar ? '' : ' (para cambiarla: --reemplazar)'}: ${informe.conOtraFoto.length}${lista(informe.conOtraFoto)}.`,
        `Sin receta sembrada con ese código: ${informe.sinReceta.length}${lista(informe.sinReceta)}.`,
        `Archivos que no nombran una receta: ${informe.ignorados.length}${lista(informe.ignorados)}.`,
        `Códigos con más de un archivo (no se cargan): ${informe.repetidos.length}${lista(informe.repetidos)}.`,
        `Con problemas: ${informe.conProblemas.length}${informe.conProblemas.length ? ` (${informe.conProblemas.map((p) => `${p.codigo}: ${p.motivo}`).join('; ')})` : ''}.`,
      ].join('\n') + '\n',
    );
    return informe.conProblemas.length === 0 && informe.repetidos.length === 0 ? 0 : 1;
  } catch (e) {
    if (e instanceof ErrorDeLasFotos) throw new ErrorDelComando(e.message);
    throw e;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  principal()
    .then((codigo) => process.exit(codigo))
    .catch((e: unknown) => {
      if (e instanceof ErrorDelComando) {
        process.stderr.write(`${e.message}\n`);
        process.exit(1);
      }
      // Sin el detalle de la base: un mensaje de Prisma puede nombrar la URL o el host.
      process.stderr.write(`Falla inesperada: ${e instanceof Error ? e.name : 'error'}. Cada receta es una transacción: lo creado quedó, y otra corrida sigue desde ahí.\n`);
      process.exit(2);
    });
}
