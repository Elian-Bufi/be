/**
 * El schema desplegado coincide con el 06 y sostiene sus garantías aunque el código se equivoque.
 * T-06-01 Identidad BE · T-06-02 Estado operativo · T-06-24 / REG-06-18 par temporal · INV-06-22 · 08 §12.2 · 08 §29
 */
import {
  ALCANCES,
  CATALOGO_DE_TEXTOS,
  DIMENSIONES_DE_AUTORIZACION,
  EstadoDeAlcanceDeVinculo,
  EstadoDeHabilitacion,
  EstadoDeSolicitudDeVinculo,
  EstadoDeVerificacionProfesional,
  EstadoOperativoDeCuenta,
  ESTADO_INICIAL_DE_CUENTA,
  Finalidad,
  SituacionDeConsentimiento,
} from '@be/domain';
import { Prisma, PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { PREFIJO_DEL_CERROJO_DE_CORREO } from '../../apps/api/src/identidad/correo-de-acceso';
import { RAIZ } from './soporte';

const prisma = new PrismaClient();
afterAll(() => prisma.$disconnect());

type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
const PROCEDENCIA = { fuente: 'PROPIA', casoDeUso: 'PRUEBA', operacion: 'SCHEMA', superficie: null, requestId: null };

/** Ejecuta dentro de una transacción que siempre se revierte. */
async function sinPersistir(fn: (tx: Tx) => Promise<void>): Promise<void> {
  const REVERTIR = new Error('revertir');
  await expect(
    prisma.$transaction(async (tx) => {
      await fn(tx);
      throw REVERTIR;
    }),
  ).rejects.toBe(REVERTIR);
}

describe('Deriva — schema.prisma y las migraciones describen la misma base', () => {
  // Las claves foráneas, índices y enums de la migración también están en schema.prisma. Si no, el próximo
  // `migrate diff` los borraría sin avisar (revisión de máquinas y base, hallazgo 5). La sombra es una base propia:
  // una sombra acotada a un schema se compara contra `public` y da una diferencia falsa.
  it('migrate diff desde las migraciones hasta schema.prisma es vacío (--exit-code 0)', async () => {
    const base = new URL(process.env.DATABASE_URL as string);
    const nombre = `${base.pathname.slice(1)}_sombra_diff`.replace(/[^a-z0-9_]/gi, '_');
    await prisma.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${nombre}"`);
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${nombre}"`);
    try {
      const sombra = new URL(base.toString());
      sombra.pathname = `/${nombre}`;
      sombra.searchParams.delete('schema');
      const cli = join(RAIZ, 'node_modules', 'prisma', 'build', 'index.js');
      const argumentos = ['migrate', 'diff', '--from-migrations', join(RAIZ, 'prisma', 'migrations'), '--to-schema-datamodel', join(RAIZ, 'prisma', 'schema.prisma')];
      // Con diferencias, --exit-code sale con 2 y execFileSync lanza con el diff en la salida.
      execFileSync(process.execPath, [cli, ...argumentos, '--shadow-database-url', sombra.toString(), '--exit-code'], { env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'] });
    } finally {
      await prisma.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${nombre}"`);
    }
  });
});

describe('Funciones SQL que Prisma no modela', () => {
  // `migrate diff` no compara funciones: si `be_bloquear_lo_que_corta` faltara o cambiara, la prueba de deriva
  // seguiría vacía. Acá se verifica que exista con su firma y que tome los seis bloqueos del PDP en el orden único de
  // prisma/concurrencia.ts, cada uno en modo compartido (migración 20261003000000; P2028).
  it('be_bloquear_lo_que_corta existe, recibe (actor, titular) y bloquea en el orden único, en modo compartido', async () => {
    const [funcion] = await prisma.$queryRaw<{ argumentos: string; resultado: string; lenguaje: string; cuerpo: string }[]>`
      SELECT pg_get_function_identity_arguments(p.oid) AS "argumentos", pg_get_function_result(p.oid) AS "resultado",
             l.lanname AS "lenguaje", p.prosrc AS "cuerpo"
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace JOIN pg_language l ON l.oid = p.prolang
       WHERE n.nspname = current_schema() AND p.proname = 'be_bloquear_lo_que_corta'`;
    expect(funcion).toBeDefined();
    expect(funcion!.argumentos).toBe('p_actor uuid, p_titular uuid');
    expect(funcion!.resultado).toBe('integer');
    expect(funcion!.lenguaje).toBe('plpgsql');
    const sentencias = (funcion!.cuerpo.match(/PERFORM[^;]+/g) ?? []).map((x) => x.replace(/\s+/g, ' ').trim());
    const tablas = sentencias.map((x) => x.match(/FROM "([a-z_]+)"/)![1]);
    expect(tablas).toEqual(['identidad', 'verificacion_profesional', 'habilitacion', 'alcance_de_vinculo', 'consentimiento', 'acto_registrable']);
    expect(sentencias.every((x) => /FOR SHARE( OF [a-z]+)?$/.test(x))).toBe(true);
  });

  // DL-138: el disparador que impide que un correo quede en dos identidades toma el mismo cerrojo transaccional que el
  // código (`apps/api/src/identidad/correo-de-acceso.ts`). Si la clave cambiara de un lado solo, las altas simultáneas con
  // el mismo correo dejarían de ordenarse y la segunda saldría con un 500 en vez del 409 preciso.
  it('be_metodo_de_acceso_sin_identidad_paralela toma el cerrojo del correo con la clave del código, antes de mirar, y dispara en cada alta de un método', async () => {
    const [funcion] = await prisma.$queryRaw<{ cuerpo: string }[]>`
      SELECT p.prosrc AS "cuerpo" FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = current_schema() AND p.proname = 'be_metodo_de_acceso_sin_identidad_paralela'`;
    expect(funcion).toBeDefined();
    const cuerpo = funcion!.cuerpo.replace(/\s+/g, ' ');
    expect(cuerpo).toContain(`PERFORM pg_advisory_xact_lock(hashtextextended('${PREFIJO_DEL_CERROJO_DE_CORREO}' || v_correo, 0))`);
    expect(cuerpo.indexOf('pg_advisory_xact_lock')).toBeLessThan(cuerpo.indexOf('IF EXISTS'));
    const [disparador] = await prisma.$queryRaw<{ definicion: string }[]>`
      SELECT pg_get_triggerdef(t.oid) AS "definicion" FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
       WHERE c.relname = 'metodo_de_acceso' AND t.tgname = 'metodo_de_acceso_sin_identidad_paralela'`;
    expect(disparador!.definicion).toMatch(/BEFORE INSERT ON .*metodo_de_acceso FOR EACH ROW/);
  });
});

describe('Schema vs 06 — TEST-RUN-003 migration deploy', () => {
  it('TEST-RUN-003: las migraciones de WP-01, WP-02 y WP-03 quedaron aplicadas por migrate deploy', async () => {
    const filas = await prisma.$queryRaw<{ migration_name: string }[]>`
      SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    expect(filas.map((f) => f.migration_name)).toEqual(
      expect.arrayContaining([
        '20260916180000_identidad',
        '20260918200000_identidad_y_sesiones',
        '20260919200000_wp03_valores_de_enum',
        '20260919200100_vinculo_consentimiento_y_pdp',
      ]),
    );
  });

  it('T-06-02: el enum de la base es exactamente el conjunto cerrado de @be/domain (06 §5.7.2)', async () => {
    const filas = await prisma.$queryRaw<{ valor: string }[]>`
      SELECT e.enumlabel AS valor FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'EstadoOperativoDeCuenta' ORDER BY e.enumsortorder`;
    expect(filas.map((f) => f.valor)).toEqual(Object.values(EstadoOperativoDeCuenta));
  });

  it.each([
    ['Alcance', [...ALCANCES]],
    ['Finalidad', Object.values(Finalidad)],
    ['EstadoDeVerificacionProfesional', Object.values(EstadoDeVerificacionProfesional)],
    ['EstadoDeHabilitacion', Object.values(EstadoDeHabilitacion)],
    ['EstadoDeSolicitudDeVinculo', Object.values(EstadoDeSolicitudDeVinculo)],
    ['EstadoDeAlcanceDeVinculo', Object.values(EstadoDeAlcanceDeVinculo)],
    ['SituacionDeConsentimiento', Object.values(SituacionDeConsentimiento)],
    ['DimensionDeAutorizacion', [...DIMENSIONES_DE_AUTORIZACION]],
  ])('WP-03 · el enum %s de la base es exactamente el conjunto de @be/domain (06 §6.8, §7; RF-021)', async (tipo, valores) => {
    const filas = await prisma.$queryRaw<{ valor: string }[]>`
      SELECT e.enumlabel AS valor FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = ${tipo} ORDER BY e.enumsortorder`;
    expect(filas.map((f) => f.valor)).toEqual(valores);
  });

  it('T-06-01/T-06-02/T-06-24: columnas de identidad del 06 §5.4.2 con nulabilidad y defaults', async () => {
    const columnas = await prisma.$queryRaw<{ columna: string; nulable: string; tipo: string; defecto: string | null }[]>`
      SELECT column_name AS columna, is_nullable AS nulable, udt_name AS tipo, column_default AS defecto
      FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'identidad'
      ORDER BY column_name`;
    expect(columnas).toEqual([
      { columna: 'autoria_de_creacion_id', nulable: 'NO', tipo: 'uuid', defecto: null },
      { columna: 'estado_operativo_de_cuenta', nulable: 'NO', tipo: 'EstadoOperativoDeCuenta', defecto: `'${ESTADO_INICIAL_DE_CUENTA}'::"EstadoOperativoDeCuenta"` },
      { columna: 'id', nulable: 'NO', tipo: 'uuid', defecto: 'gen_random_uuid()' },
      { columna: 'momento_de_ocurrencia', nulable: 'YES', tipo: 'timestamptz', defecto: null },
      { columna: 'momento_de_registro', nulable: 'NO', tipo: 'timestamptz', defecto: 'CURRENT_TIMESTAMP' },
      { columna: 'procedencia', nulable: 'NO', tipo: 'jsonb', defecto: null },
    ]);
  });

  it('los estados son enums, nunca booleanos: no hay columnas boolean en el schema', async () => {
    const [{ cantidad }] = await prisma.$queryRaw<{ cantidad: bigint }[]>`
      SELECT count(*) AS cantidad FROM information_schema.columns
      WHERE table_schema = current_schema() AND data_type = 'boolean'`;
    expect(Number(cantidad)).toBe(0);
  });

  it('REG-06-18: ocurrencia desconocida queda NULL; el registro no se copia en su lugar', async () => {
    await sinPersistir(async (tx) => {
      const identidad = await tx.identidad.create({ data: { autoriaDeCreacionId: '00000000-0000-4000-8000-000000000000', procedencia: PROCEDENCIA } });
      expect(identidad.momentoDeOcurrencia).toBeNull();
      expect(identidad.momentoDeRegistro).toBeInstanceOf(Date);
      expect(identidad.estadoOperativoDeCuenta).toBe('OPERATIVA');
    });
  });

  it('T-06-02: un valor fuera del conjunto cerrado es rechazado por la base', async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO identidad (autoria_de_creacion_id, procedencia, estado_operativo_de_cuenta) VALUES (gen_random_uuid(), '{}'::jsonb, 'ACTIVA')`,
      ),
    ).rejects.toThrow(/invalid input value for enum/);
  });
});

describe('INV-06-22 — exactamente un Perfil propio por Identidad', () => {
  it('INV-06-22: una Identidad sin Perfil propio no puede confirmarse (constraint trigger diferido)', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.identidad.create({ data: { autoriaDeCreacionId: '00000000-0000-4000-8000-000000000000', procedencia: PROCEDENCIA } });
      }),
    ).rejects.toThrow(/INV-06-22/);
  });

  it('INV-06-22: un segundo Perfil propio para la misma Identidad viola el índice único', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        const identidad = await tx.identidad.create({ data: { autoriaDeCreacionId: '00000000-0000-4000-8000-000000000000', procedencia: PROCEDENCIA } });
        await tx.perfilPropio.create({ data: { identidadId: identidad.id } });
        await tx.perfilPropio.create({ data: { identidadId: identidad.id } });
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});

describe('08 §12.2 — catálogo de textos versionados', () => {
  it('el catálogo de la base es idéntico al de @be/domain, y cada hash es el SHA-256 del texto', async () => {
    const filas = await prisma.versionDeTexto.findMany({ orderBy: { id: 'asc' } });
    const esperado = [...CATALOGO_DE_TEXTOS].sort((a, b) => a.id.localeCompare(b.id));
    expect(filas.map((f) => ({ id: f.id, tipo: f.tipo, finalidad: f.finalidad, hash: f.hash, texto: f.texto, vigenteDesde: f.vigenteDesde.toISOString() }))).toEqual(
      esperado.map((v) => ({ id: v.id, tipo: v.tipo, finalidad: v.finalidad, hash: v.hash, texto: v.texto, vigenteDesde: v.vigenteDesde })),
    );
    for (const f of filas) expect(createHash('sha256').update(f.texto, 'utf8').digest('hex')).toBe(f.hash);
  });

  it('una versión publicada no se reescribe ni se borra', async () => {
    const id = CATALOGO_DE_TEXTOS[0].id;
    await expect(prisma.$executeRawUnsafe(`UPDATE version_de_texto SET texto = 'otro' WHERE id = '${id}'`)).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRawUnsafe(`DELETE FROM version_de_texto WHERE id = '${id}'`)).rejects.toThrow(/append-only/);
  });
});

describe('08 §29 — historia por adición', () => {
  /** Inserta una fila sintética y trata de modificarla en la misma transacción (que se revierte siempre). */
  const FILAS: Record<string, string> = {
    registro_de_auditoria: `INSERT INTO registro_de_auditoria (operacion, resultado) VALUES ('PRUEBA', 'EXITO')`,
    registro_de_supresion: `INSERT INTO registro_de_supresion (categoria, sujeto_id, fundamento, ejecutor, momento_de_ocurrencia)
      VALUES ('PRUEBA', gen_random_uuid(), 'prueba sintética', 'PRUEBA', now())`,
    registro_de_idempotencia: `INSERT INTO registro_de_idempotencia (operacion, ambito, clave, huella, estado_http, cuerpo)
      VALUES ('PRUEBA', 'PRUEBA', gen_random_uuid()::text, 'x', 201, '{}'::jsonb)`,
  };

  it.each(Object.keys(FILAS).flatMap((t) => [[t, 'UPDATE'], [t, 'DELETE']]))('%s: %s es rechazado por la base', async (tabla, operacion) => {
    const sentencia = operacion === 'UPDATE' ? `UPDATE ${tabla} SET id = id` : `DELETE FROM ${tabla}`;
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(FILAS[tabla]);
        await tx.$executeRawUnsafe(sentencia);
      }),
    ).rejects.toThrow(/append-only/);
  });

  it.each([
    'evento_de_dominio',
    'registro_de_auditoria',
    'registro_de_supresion',
    'solicitud_de_cierre_de_cuenta',
    'acto_registrable',
    'identidad',
    'version_de_texto',
    'perfil_propio',
    'metodo_de_acceso',
    'credencial_local',
    'sesion',
    'control_de_sesion',
    'registro_de_idempotencia',
    // WP-03
    'perfil_profesional',
    'verificacion_profesional',
    'habilitacion',
    'evento_de_verificacion',
    'solicitud_de_vinculo',
    'vinculo',
    'alcance_de_vinculo',
    'consentimiento',
    'version_de_consentimiento',
    'evento_de_vinculo',
    'decision_de_acceso',
    // PF-02 · DL-102
    'cita_de_respuesta_en_evaluacion_de_entrenamiento',
    // DL-009 y DL-040 (2026-10-15): las versiones del perfil propio
    'version_de_perfil_propio',
    // DL-133 (2026-10-16): las novedades y sus lecturas
    'novedad',
    'lectura_de_novedad',
    // DL-135 (2026-10-16): los resultados de la TVCC-30
    'resultado_tvcc30',
    // DL-136 (2026-10-16): las invitaciones de vínculo y cómo terminó cada una
    'invitacion_de_vinculo',
    'resolucion_de_invitacion',
    // DL-243 (2026-12-18): el grupo de invitaciones (un solo código para varias áreas) y cómo terminó
    'grupo_de_invitaciones',
    'resolucion_de_grupo_de_invitaciones',
    // DL-140 (2026-10-16): las notas de coordinación, sus destinatarios y lo que citan
    'nota_de_coordinacion',
    'destinatario_de_nota',
    'referencia_de_nota',
    // DL-141 (2026-10-17): el ítem externo de cada importado, y los nombres alternativos con sus retiros
    'item_externo_de_catalogo',
    'nombre_alternativo_de_ejercicio',
    'retiro_de_nombre_alternativo_de_ejercicio',
    'nombre_alternativo_de_alimento',
    'retiro_de_nombre_alternativo_de_alimento',
    // DL-147 (2026-10-19): las reanudaciones de las sesiones del website
    'reanudacion_de_sesion',
    // DL-262 (2026-12-26): las claves de conexión (se quitan con UPDATE; no se borran ni se truncan) y las sesiones que abrieron
    'clave_de_conexion',
    'sesion_de_conexion',
    // DL-081 (2026-11-02): el catálogo de zonas y las zonas de cada ejercicio
    'zona_muscular',
    'asignacion_de_zonas_de_ejercicio',
    'zona_de_ejercicio',
    // DL-197 (2026-11-25): la clasificación de los ejercicios, historia por adición
    'clasificacion_de_ejercicio',
    // DL-198 (2026-11-25): el 1RM de referencia y el esfuerzo de la sesión, de solo agregar
    'uno_rm_de_referencia',
    // DL-199 (2026-11-26): lo que decide Administración sobre las Plantillas de BE
    'decision_sobre_plantilla_de_be',
    'esfuerzo_de_sesion_de_entrenamiento',
    // DL-164 (2026-11-04): la propuesta del profesional (se resuelve con UPDATE; no se borra ni se trunca)
    'propuesta_de_respuesta_de_formulario',
    // DL-165 D-9 (2026-11-05, FR-10): los hábitos de la persona, la autorización para compartirlos y su lista
    'habitos_de_la_persona',
    'autorizacion_de_habitos',
    'destinatario_de_habitos',
    // DL-265 (2026-12-27): lo que la persona hizo fuera del plan (de solo agregar)
    'otra_actividad',
    // DL-261 (2026-12-26): el chequeo semanal (se reescribe con UPDATE) y lo que la persona responde (de solo agregar)
    'chequeo_semanal',
    'respuesta_de_chequeo_semanal',
    // DL-165, ronda 2.1 (2026-11-06, FR-14): los pedidos de acceso a los hábitos (se resuelven con UPDATE; no se borran ni se truncan)
    'pedido_de_acceso_a_habitos',
    // Decisión de Dirección del 2026-11-13 (API-PLN-03): los rangos del plan (se reescriben con UPDATE; no se borran ni se truncan)
    'rangos_de_plan_nutricional',
    // DL-179 (2026-11-18): las citas de la evaluación de Nutrición
    'cita_de_respuesta_en_evaluacion_nutricional',
    // DL-185 (2026-11-19): los formularios vinculados a la evaluación (se desvinculan con UPDATE; no se borran ni se truncan)
    'vinculo_de_formulario_en_evaluacion',
    // DL-209 (2026-12-02): el registro diario de la persona, de solo agregar
    'registro_diario',
    // DL-210 (2026-12-02): el pedido para ser profesional y su resolución, de solo agregar
    'pedido_para_ser_profesional',
    'resolucion_de_pedido_para_ser_profesional',
  ])(
    'TRUNCATE %s es rechazado (esquivaría los triggers de fila)',
    async (tabla) => {
      await expect(prisma.$executeRawUnsafe(`TRUNCATE ${tabla} CASCADE`)).rejects.toThrow(/append-only/);
    },
  );
});

describe('DL-164 — la propuesta del profesional: lo que la base garantiza aunque el código se equivoque (migración 20261104120200)', () => {
  /**
   * Lo mínimo para una Solicitud de formulario, directo en la base: dos identidades, su vínculo, una plantilla con una
   * versión de P0 y la Solicitud. Todo dentro de la transacción de cada oráculo, que termina rechazada: nada persiste
   * (INV-06-22 es un constraint trigger diferido: sin confirmar, no se evalúa).
   */
  async function solicitudSintetica(tx: Tx, pro?: { id: string }, ase?: { id: string }) {
    const AUTORIA = '00000000-0000-4000-8000-000000000000';
    pro ??= await tx.identidad.create({ data: { autoriaDeCreacionId: AUTORIA, procedencia: PROCEDENCIA } });
    ase ??= await tx.identidad.create({ data: { autoriaDeCreacionId: AUTORIA, procedencia: PROCEDENCIA } });
    const vinculo =
      (await tx.vinculo.findUnique({ where: { profesionalId_asesoradoId: { profesionalId: pro.id, asesoradoId: ase.id } } })) ??
      (await tx.vinculo.create({ data: { profesionalId: pro.id, asesoradoId: ase.id } }));
    const plantilla = await tx.plantillaDeFormulario.create({
      data: {
        clave: `FRM-SCHEMA-${randomUUID().slice(0, 8)}`,
        versiones: {
          create: {
            version: '1',
            nombre: 'Prueba del schema',
            proposito: 'Oráculo de la base (DL-164)',
            contenido: { sections: [{ sectionCode: 's', title: 'S', fields: [{ fieldCode: 'x', label: 'X', dataType: 'NUMBER', unit: null, category: 'HABITOS_Y_CONTEXTO', helpText: null }] }] },
            procedencia: { rotulo: 'Sintético de prueba.' },
          },
        },
      },
      include: { versiones: true },
    });
    const version = plantilla.versiones[0]!;
    const solicitud = await tx.solicitudDeFormulario.create({
      data: { profesionalId: pro.id, asesoradoId: ase.id, vinculoId: vinculo.id, templateVersionId: version.id, proposito: 'Prueba', alcance: 'NUTRICION', camposSolicitados: ['x'], camposRequeridos: [] },
    });
    return { pro, ase, version, solicitud };
  }
  const CONTENIDO = { format: 2, answers: [{ fieldCode: 'x', answer: { type: 'NUMBER', number: 1, unit: null } }] };
  const CONTENIDO_SQL = JSON.stringify(CONTENIDO);
  async function propuestaSintetica(tx: Tx) {
    const s = await solicitudSintetica(tx);
    const propuesta = await tx.propuestaDeRespuestaDeFormulario.create({ data: { solicitudId: s.solicitud.id, profesionalId: s.pro.id, contenido: CONTENIDO, procedencia: PROCEDENCIA } });
    return { ...s, propuesta };
  }
  /**
   * Resolver como lo hace la API: estado final, respuestas borradas y cuándo (D-6). Con clock_timestamp() y no now(): now()
   * es la hora de inicio de la transacción, anterior a cargada_en, y el CHECK resuelta_despues cortaría antes que la regla.
   */
  const resolver = (tx: Tx, id: string) => tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET estado = 'RETIRADA', contenido = NULL, resuelta_en = clock_timestamp() WHERE id = ${id}::uuid`;
  /** La transacción entera queda rechazada por la regla: nada persiste. */
  const rechaza = (fn: (tx: Tx) => Promise<unknown>, regla: RegExp) => expect(prisma.$transaction(fn)).rejects.toThrow(regla);

  it('una propuesta no se borra (append-only, 08 §29); resolverla sí es un UPDATE que la base admite', async () => {
    await rechaza(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await tx.$executeRaw`DELETE FROM propuesta_de_respuesta_de_formulario WHERE id = ${propuesta.id}::uuid`;
    }, /append-only/);
    await sinPersistir(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await resolver(tx, propuesta.id);
      expect(await tx.propuestaDeRespuestaDeFormulario.findUniqueOrThrow({ where: { id: propuesta.id } })).toMatchObject({ estado: 'RETIRADA', contenido: null, version: 1 });
    });
  });

  it('una resuelta no cambia más: ni vuelve a PENDIENTE ni recupera respuestas (D-6)', async () => {
    await rechaza(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await resolver(tx, propuesta.id);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET estado = 'PENDIENTE', contenido = ${CONTENIDO_SQL}::jsonb, resuelta_en = NULL WHERE id = ${propuesta.id}::uuid`;
    }, /una propuesta resuelta \(RETIRADA\) no cambia más/);
    await rechaza(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await resolver(tx, propuesta.id);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET resuelta_en = clock_timestamp() WHERE id = ${propuesta.id}::uuid`;
    }, /una propuesta resuelta \(RETIRADA\) no cambia más/);
  });

  it('una pendiente tiene respuestas: sin la lista o con la lista vacía, la base la rechaza (D-6)', async () => {
    for (const contenido of ['{"format":2}', '{"format":2,"answers":[]}']) {
      await rechaza(async (tx) => {
        const s = await solicitudSintetica(tx);
        await tx.$executeRaw`INSERT INTO propuesta_de_respuesta_de_formulario (solicitud_id, profesional_id, contenido, procedencia)
          VALUES (${s.solicitud.id}::uuid, ${s.pro.id}::uuid, ${contenido}::jsonb, '{}'::jsonb)`;
      }, /propuesta_de_respuesta_de_formulario_con_respuestas/);
    }
  });

  it('reemplazar avanza la versión de a uno (es el token de `expectedVersion`); resolver no la cambia', async () => {
    await rechaza(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET version = version + 2, cargada_en = now() WHERE id = ${propuesta.id}::uuid`;
    }, /reemplazar la propuesta avanza su versión de a uno/);
    await rechaza(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET contenido = ${CONTENIDO_SQL}::jsonb WHERE id = ${propuesta.id}::uuid`;
    }, /reemplazar la propuesta avanza su versión de a uno/);
    await rechaza(async (tx) => {
      const { propuesta } = await propuestaSintetica(tx);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET estado = 'RECHAZADA', contenido = NULL, resuelta_en = clock_timestamp(), version = version + 1 WHERE id = ${propuesta.id}::uuid`;
    }, /resolver la propuesta no cambia su versión/);
  });

  it('una propuesta no cambia de Solicitud ni de profesional', async () => {
    await rechaza(async (tx) => {
      const { propuesta, pro, ase } = await propuestaSintetica(tx);
      const otra = await solicitudSintetica(tx, pro, ase);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET solicitud_id = ${otra.solicitud.id}::uuid, version = version + 1 WHERE id = ${propuesta.id}::uuid`;
    }, /una propuesta no cambia de Solicitud ni de profesional/);
    await rechaza(async (tx) => {
      const { propuesta, ase } = await propuestaSintetica(tx);
      await tx.$executeRaw`UPDATE propuesta_de_respuesta_de_formulario SET profesional_id = ${ase.id}::uuid, version = version + 1 WHERE id = ${propuesta.id}::uuid`;
    }, /una propuesta no cambia de Solicitud ni de profesional/);
  });

  it('nace PENDIENTE, la carga el profesional de la Solicitud, una sola pendiente por Solicitud y ninguna sobre una respondida (D-3; REG-06-210)', async () => {
    await rechaza(async (tx) => {
      const s = await solicitudSintetica(tx);
      await tx.propuestaDeRespuestaDeFormulario.create({ data: { solicitudId: s.solicitud.id, profesionalId: s.pro.id, contenido: Prisma.DbNull, estado: 'RETIRADA', resueltaEn: new Date(), procedencia: PROCEDENCIA } });
    }, /una propuesta de respuesta nace PENDIENTE/);
    await rechaza(async (tx) => {
      const s = await solicitudSintetica(tx);
      await tx.propuestaDeRespuestaDeFormulario.create({ data: { solicitudId: s.solicitud.id, profesionalId: s.ase.id, contenido: CONTENIDO, procedencia: PROCEDENCIA } });
    }, /la propuesta la carga el profesional de la Solicitud/);
    await rechaza(async (tx) => {
      const { solicitud, pro } = await propuestaSintetica(tx);
      await tx.$executeRaw`INSERT INTO propuesta_de_respuesta_de_formulario (solicitud_id, profesional_id, contenido, procedencia)
        VALUES (${solicitud.id}::uuid, ${pro.id}::uuid, ${CONTENIDO_SQL}::jsonb, '{}'::jsonb)`;
    }, /Key \(solicitud_id\)=\([0-9a-f-]+\) already exists/); // Postgres nombra la clave, no el índice parcial «_una_pendiente»
    await rechaza(async (tx) => {
      const s = await solicitudSintetica(tx);
      await tx.respuestaDeFormulario.create({
        data: { solicitudId: s.solicitud.id, asesoradoId: s.ase.id, templateVersionId: s.version.id, contenido: { answers: [{ fieldCode: 'x', value: 1, unit: null, profileSourceRef: null, provenance: 'SELF_REPORTED' }] }, procedencia: PROCEDENCIA },
      });
      await tx.propuestaDeRespuestaDeFormulario.create({ data: { solicitudId: s.solicitud.id, profesionalId: s.pro.id, contenido: CONTENIDO, procedencia: PROCEDENCIA } });
    }, /una Solicitud respondida no admite propuestas/);
  });

  it('la transcripción de una Respuesta nombra una propuesta de esa Solicitud y de ese profesional (D-4)', async () => {
    const transcripcion = (proposalId: string, professionalId: string): Prisma.InputJsonObject => ({ professionalId, proposalId, loadedAt: '2026-11-04T10:00:00.000Z', confirmedAt: '2026-11-05T10:00:00.000Z', correctedFieldCodes: [] });
    const respuesta = (s: { solicitud: { id: string }; ase: { id: string }; version: { id: string } }, t: Prisma.InputJsonObject) => ({
      solicitudId: s.solicitud.id,
      asesoradoId: s.ase.id,
      templateVersionId: s.version.id,
      contenido: { answers: [{ fieldCode: 'x', value: 1, unit: null, profileSourceRef: null, provenance: 'SELF_REPORTED' }] },
      procedencia: PROCEDENCIA,
      transcripcion: t,
    });
    // La propuesta de otra Solicitud del mismo profesional y la misma persona: ajena igual.
    await rechaza(async (tx) => {
      const conPropuesta = await propuestaSintetica(tx);
      const otra = await solicitudSintetica(tx, conPropuesta.pro, conPropuesta.ase);
      await tx.respuestaDeFormulario.create({ data: respuesta(otra, transcripcion(conPropuesta.propuesta.id, conPropuesta.pro.id)) });
    }, /la transcripción nombra una propuesta de esta Solicitud y de ese profesional/);
    // La propuesta correcta, pero a nombre de otro profesional.
    await rechaza(async (tx) => {
      const s = await propuestaSintetica(tx);
      await tx.respuestaDeFormulario.create({ data: respuesta(s, transcripcion(s.propuesta.id, s.ase.id)) });
    }, /la transcripción nombra una propuesta de esta Solicitud y de ese profesional/);
    // Incompleta (sin `confirmedAt`): el CHECK de la forma.
    await rechaza(async (tx) => {
      const s = await propuestaSintetica(tx);
      const { confirmedAt: _omitida, ...incompleta } = transcripcion(s.propuesta.id, s.pro.id);
      await tx.respuestaDeFormulario.create({ data: respuesta(s, incompleta) });
    }, /respuesta_de_formulario_transcripcion_completa/);
    // La correcta pasa, y la Respuesta nombra a su propuesta.
    await sinPersistir(async (tx) => {
      const s = await propuestaSintetica(tx);
      const r = await tx.respuestaDeFormulario.create({ data: respuesta(s, transcripcion(s.propuesta.id, s.pro.id)) });
      expect(r.transcripcion).toMatchObject({ proposalId: s.propuesta.id, professionalId: s.pro.id });
    });
  });
});

describe('T-06-24 — una sesión no termina antes de empezar', () => {
  it('CHECK sesion_cierre_coherente: la base rechaza una finalización anterior al inicio', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        const identidad = await tx.identidad.create({ data: { autoriaDeCreacionId: '00000000-0000-4000-8000-000000000000', procedencia: PROCEDENCIA } });
        await tx.perfilPropio.create({ data: { identidadId: identidad.id } });
        const inicio = new Date('2026-09-18T12:00:00Z');
        const sesion = await tx.sesion.create({
          data: { identidadId: identidad.id, momentoDeOcurrencia: inicio, expiraEn: new Date('2026-09-19T00:00:00Z'), versionDeControl: 0 },
        });
        await tx.$executeRaw`UPDATE "sesion" SET "estado" = 'FINALIZADA', "momento_de_finalizacion" = ${new Date('2026-09-18T11:59:59Z')} WHERE "id" = ${sesion.id}::uuid`;
      }),
    ).rejects.toThrow(/sesion_cierre_coherente/);
  });
});
