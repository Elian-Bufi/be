/**
 * Evolución: «En el tiempo · Medidas · Fotos». La raíz lee el año, decide qué pestaña, qué toma y qué medida se miran, y nada
 * más. La toma es la misma en las dos primeras pestañas.
 *
 * - **Es el año, no los últimos tres meses:** se junta de a tramos (`anio.ts`), sin cambiar nada en el servidor.
 * - Desde Inicio se puede pedir una vista y una medida (DL-117): es un pedido de una sola vez; después manda lo que se elija.
 * - Con el consentimiento de datos de salud retirado no se lee nada (DL-115), y se dice que los datos siguen guardados.
 * - «Revisiones» aparece cuando las revisiones se vean en la app (`REVISIONES_EN_LA_APP`): hoy llegan por fuera.
 */
import { COPY_ANTROPOMETRIA, COPY_FOTOS_DE_CHEQUEO, COPY_REVISIONES_PROPIAS, CUANDO_EN_LA_APP, evolucionDeEjemplo, nombreDeMetrica, tomasDelPeriodo, type Resultado } from '@be/domain';
import { memo, useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import type { FamiliaDeLaFigura } from '../../composicion-de-la-figura';
import { familiaDelSitio } from '../../disposicion-de-la-toma';
import { vacioDeLosDatosDeLaEvolucion } from '../../ejemplos-en-el-telefono';
import { sexoDeLasFormulas } from '../../figura-de-la-persona';
import { fechaCivil } from '../../formato';
import { CLAVE_DE_LAS_FOTOS } from '../../fotos-de-chequeo-en-el-telefono';
import { memoria, useLecturaRecordada, useSeleccionRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida, type VistaDeEvolucion } from '../../navegacion';
import { conNombresPorFecha } from '../../nombres-de-las-tomas';
import { REVISIONES_EN_LA_APP } from '../../revisiones-en-la-app';
import { resumenDe } from '../../serie-de-la-medida';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Ejemplo } from '../ejemplo';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { Pestanas } from '../pestanas';
import { Aviso, Renglon } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { leerMiAnio, type DatosDeEvolucion } from './anio';
import type { ContraQue } from './comparar';
import { FotosDeChequeo, SinLasFotos } from './fotos';
import { HojaDeLaMedida } from './medida';
import { MedidasDelCuerpo } from './medidas';
import { EnElTiempo } from './tiempo';

export type PestanaDeEvolucion = 'TIEMPO' | 'MEDIDAS' | 'FOTOS' | 'REVISIONES';

const CLAVE = {
  pestana: 'evolucion:pestana',
  toma: 'evolucion:toma',
  medida: 'evolucion:medida',
  sitio: 'evolucion:sitio',
  familia: 'evolucion:familia',
  contra: 'evolucion:contra',
} as const;

/** Lo que pide otra pantalla, en elecciones: una medida con lugar en el cuerpo abre la lámina; las demás, el tiempo. */
export function eleccionesDelPedido({ vista, metrica }: { readonly vista?: VistaDeEvolucion; readonly metrica?: string }): readonly (readonly [string, string | null])[] {
  if (!vista && !metrica) return [];
  const familia = metrica ? familiaDelSitio(metrica) : null;
  const elecciones: (readonly [string, string | null])[] = [[CLAVE.pestana, vista === 'ultima' || familia ? 'MEDIDAS' : 'TIEMPO']];
  if (vista === 'ultima') elecciones.push([CLAVE.toma, null]);
  if (metrica && familia) elecciones.push([CLAVE.sitio, metrica], [CLAVE.familia, familia]);
  else if (metrica) elecciones.push([CLAVE.medida, metrica]);
  return elecciones;
}

const AYUDAS: Readonly<Record<PestanaDeEvolucion, { readonly titulo: string; readonly pasos: readonly { readonly titulo: string; readonly texto: string }[] }>> = {
  TIEMPO: {
    titulo: 'Cómo leer tu año',
    pasos: [
      { titulo: 'El aro es un año', texto: 'Cada punto violeta es una toma, en su fecha. Arriba está la que mirás. El punto celeste de la línea es hoy.' },
      { titulo: 'Cambiá de toma', texto: 'Tocá un punto, girá el aro con el dedo o usá las flechas de abajo.' },
      { titulo: 'Cambiá de medida', texto: 'Tocá una de la lista y pasa al centro, con su valor en esa toma y su cambio desde la primera del año.' },
      { titulo: 'Los cortes', texto: 'Si a una toma le falta una medida, la línea se corta ahí. No se inventa un valor entre dos tomas.' },
    ],
  },
  MEDIDAS: {
    titulo: 'Cómo leer tus medidas',
    pasos: [
      { titulo: 'Cada medida en su lugar', texto: 'Las cintas y los puntos marcan dónde se tomó. Tocá una medida, o su lugar en el cuerpo, y abajo sale su año.' },
      { titulo: 'El cambio', texto: 'La flecha dice para dónde fue, no si está bien o mal. Abajo elegís si se compara con la primera toma o con la anterior.' },
      { titulo: 'Los pliegues de la espalda', texto: 'Van con el punto hueco: se miden atrás y la figura está de frente.' },
      { titulo: 'Lo que calculan las fórmulas', texto: `${COPY_ANTROPOMETRIA.explicacionDeComparabilidad}` },
      { titulo: 'Lo que puede no verse', texto: 'BE muestra una medición por día y por medida. Una anulada, o con correcciones que no se pueden ordenar, no aparece.' },
    ],
  },
  FOTOS: {
    titulo: 'Cómo comparar tus fotos',
    pasos: [
      { titulo: 'La misma pose', texto: 'Elegí la pose y, con las flechas, las dos fechas que querés ver.' },
      { titulo: 'Una sobre otra', texto: 'Con «Una sobre otra» corrés la línea con el dedo: a la izquierda, la de antes; a la derecha, la de ahora.' },
      { titulo: 'Son tuyas', texto: 'Las ve solo quien vos elijas, y las podés borrar cuando quieras.' },
    ],
  },
  REVISIONES: {
    titulo: 'Tus revisiones',
    pasos: [
      { titulo: 'Por área', texto: 'Cada profesional registra las suyas: las de Nutrición y las de Entrenamiento van por separado.' },
      { titulo: 'Qué traen', texto: 'Lo que tu profesional vio, qué decidió y cuándo es la próxima.' },
    ],
  },
};

export function PantallaDeEvolucionNueva({ token, salir, ir, vista, metrica, subir }: { token: string; salir: (m: Salida) => void; ir: Ir; vista?: VistaDeEvolucion; metrica?: string; subir?: () => void }) {
  // El pedido se fija como elección antes del primer dibujo; después manda lo que elija la persona.
  useState(() => {
    for (const [clave, valor] of eleccionesDelPedido({ vista, metrica })) memoria.recordarSeleccion<string | null>(token, clave, valor);
    return null;
  });
  const sesionPerdida = useSesionPerdida(salir);
  const [pestana, setPestana] = useSeleccionRecordada<PestanaDeEvolucion>(token, CLAVE.pestana, 'TIEMPO');
  const anio = useLecturaRecordada(token, 'mi-evolucion:ultimo-anio', useCallback(() => leerMiAnio(api, token), [token]), sesionPerdida);
  const { sexoDelPerfil } = useSexoDelPerfil(token, sesionPerdida);
  const fotos = useLecturaRecordada(token, CLAVE_DE_LAS_FOTOS, useCallback(() => api.misFotosDeChequeo(token), [token]), sesionPerdida);
  // Con la función apagada en la API, la pestaña no va: no lleva a ningún lado.
  const conFotos = !noEstan(fotos.r);
  const pestanas = [
    { valor: 'TIEMPO', texto: 'En el tiempo' },
    { valor: 'MEDIDAS', texto: 'Medidas' },
    ...(conFotos ? [{ valor: 'FOTOS', texto: 'Fotos' } as const] : []),
    ...(REVISIONES_EN_LA_APP ? [{ valor: 'REVISIONES', texto: 'Revisiones' } as const] : []),
  ] as const;
  // Cada pestaña empieza por arriba, como en Entrenamiento y en Nutrición.
  const elegirPestana = (p: PestanaDeEvolucion) => {
    setPestana(p);
    subir?.();
  };
  const visible: PestanaDeEvolucion = pestanas.some((p) => p.valor === pestana) ? pestana : 'TIEMPO';
  useTituloFijo(COPY_ANTROPOMETRIA.miEvolucion, true);
  useAyudaDeLaPantalla(AYUDAS[visible]);
  const { r } = anio;
  return (
    <View style={estilos.pantalla}>
      <Pestanas etiqueta={COPY_ANTROPOMETRIA.queVer} opciones={pestanas} valor={visible} alElegir={elegirPestana} />
      {visible === 'TIEMPO' || visible === 'MEDIDAS' ? (
        <>
          <SinActualizar visible={anio.sinActualizar} reintentar={() => anio.cargar()} />
          {r === null ? <Verificando /> : null}
          {r && !r.ok ? faltaElA3(r) ? <SinA3 texto={COPY_ANTROPOMETRIA.evolucionNecesitaA3} ir={ir} /> : <NoSePudo falla={r} reintentar={() => anio.cargar()} /> : null}
          {r?.ok ? <ElAnio datos={r.datos} token={token} pestana={visible} sexoDelPerfil={sexoDelPerfil} /> : null}
        </>
      ) : null}
      {visible === 'FOTOS' ? <LasFotos token={token} lectura={fotos} sexoDelPerfil={sexoDelPerfil} sesionPerdida={sesionPerdida} ir={ir} /> : null}
      {visible === 'REVISIONES' ? (
        <View>
          <Renglon titulo="Nutrición" detalle={COPY_REVISIONES_PROPIAS.entrada} alTocar={() => ir({ nombre: 'revisiones', area: 'NUTRICION' })} />
          <Renglon titulo="Entrenamiento" detalle={COPY_REVISIONES_PROPIAS.entrada} alTocar={() => ir({ nombre: 'revisiones', area: 'ENTRENAMIENTO' })} />
        </View>
      ) : null}
    </View>
  );
}

/** Las fotos de chequeo en su propia pantalla: adonde llevan Inicio y Perfil. Es lo mismo que la pestaña. */
export function PantallaDeFotosNueva({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { sexoDelPerfil } = useSexoDelPerfil(token, sesionPerdida);
  const fotos = useLecturaRecordada(token, CLAVE_DE_LAS_FOTOS, useCallback(() => api.misFotosDeChequeo(token), [token]), sesionPerdida);
  useTituloFijo(COPY_FOTOS_DE_CHEQUEO.titulo, false);
  useAyudaDeLaPantalla(AYUDAS.FOTOS);
  return (
    <View style={estilos.pantalla}>
      <LasFotos token={token} lectura={fotos} sexoDelPerfil={sexoDelPerfil} sesionPerdida={sesionPerdida} ir={ir} />
    </View>
  );
}

type LecturaDeLasFotos = ReturnType<typeof useLecturaRecordada<Awaited<ReturnType<typeof api.misFotosDeChequeo>> extends Resultado<infer T> ? T : never>>;

const noEstan = (r: Resultado<unknown> | null): boolean => r !== null && !r.ok && r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND';

function LasFotos({ token, lectura: { r, cargar }, sexoDelPerfil, sesionPerdida, ir }: { token: string; lectura: LecturaDeLasFotos; sexoDelPerfil: ReturnType<typeof useSexoDelPerfil>['sexoDelPerfil']; sesionPerdida: (r: Resultado<unknown>) => boolean; ir: Ir }) {
  if (r === null) return <Verificando />;
  if (r.ok) return <FotosDeChequeo token={token} datos={r.datos.data} sexoDelPerfil={sexoDelPerfil} sesionPerdida={sesionPerdida} recargar={() => cargar()} />;
  if (faltaElA3(r) || noEstan(r)) return <SinLasFotos sinA3={faltaElA3(r)} ir={ir} />;
  return <NoSePudo falla={r} reintentar={() => cargar()} />;
}

/** DL-208: la figura sigue el sexo del perfil. `undefined` mientras se lee; `null` si no lo dijo o no se pudo leer. */
function useSexoDelPerfil(token: string, sesionPerdida: (r: Resultado<unknown>) => boolean) {
  const { r } = useLecturaRecordada(token, 'perfil-propio', useCallback(() => api.consultarPerfilPropio(token), [token]), sesionPerdida);
  return { sexoDelPerfil: r === null ? undefined : r.ok ? (r.datos.data.sex ?? null) : null };
}

const ElAnio = memo(function ElAnio({ datos, token, pestana, sexoDelPerfil }: { datos: DatosDeEvolucion; token: string; pestana: 'TIEMPO' | 'MEDIDAS'; sexoDelPerfil: ReturnType<typeof useSexoDelPerfil>['sexoDelPerfil'] }) {
  const [pedida, setPedida] = useSeleccionRecordada<string | null>(token, CLAVE.toma, null);
  const [medida, setMedida] = useSeleccionRecordada<string | null>(token, CLAVE.medida, null);
  const [sitio, setSitio] = useSeleccionRecordada<string | null>(token, CLAVE.sitio, null);
  const [familia, setFamilia] = useSeleccionRecordada<FamiliaDeLaFigura>(token, CLAVE.familia, 'PERIMETROS');
  const [contra, setContra] = useSeleccionRecordada<ContraQue>(token, CLAVE.contra, 'PRIMERA');
  const [abierta, setAbierta] = useState<string | null>(null);
  // Las tomas por su fecha, nunca «T1» (AV2-20).
  const tomas = useMemo(() => conNombresPorFecha(tomasDelPeriodo(datos)), [datos]);
  if (vacioDeLosDatosDeLaEvolucion(datos) === 'vacio' || tomas.length === 0) return <SinMediciones datos={datos} />;
  const elegida = tomas.findIndex((t) => t.evaluacionId === pedida);
  const indice = elegida < 0 ? tomas.length - 1 : elegida;
  const { evaluacionId } = tomas[indice]!;
  return (
    <>
      {pestana === 'TIEMPO' ? (
        <EnElTiempo datos={datos} tomas={tomas} indice={indice} alElegirLaToma={setPedida} medida={medida} alElegirLaMedida={setMedida} abrir={setAbierta} />
      ) : (
        <MedidasDelCuerpo
          datos={datos}
          tomas={tomas}
          indice={indice}
          alElegirLaToma={setPedida}
          familia={familia}
          alElegirLaFamilia={setFamilia}
          sitio={sitio}
          alElegirElSitio={setSitio}
          contra={contra}
          alElegirContraQue={setContra}
          sexoDelPerfil={sexoDelPerfil}
          sexoDeLasTomas={sexoDeLasFormulas([tomas[indice]!, ...[...tomas].reverse()].flatMap((t) => resumenDe(datos, t.evaluacionId) ?? []))}
          abrir={setAbierta}
        />
      )}
      <Texto clase="nota" color="tenue">
        {`${COPY_ANTROPOMETRIA.periodo}: ${fechaCivil(datos.period.start)} — ${fechaCivil(datos.period.end)}`}
      </Texto>
      {abierta ? <HojaDeLaMedida key={abierta} datos={datos} metrica={abierta} nombre={nombreDeMetrica(abierta)} tomas={tomas} evaluacionId={evaluacionId} alCerrar={() => setAbierta(null)} /> : null}
    </>
  );
});

/** Todavía no hay ninguna toma: quién las carga y, debajo, cómo se va a ver (DL-211). */
function SinMediciones({ datos }: { datos: DatosDeEvolucion }) {
  const hoy = useDiaDeLaApi();
  const ejemplo = useMemo(() => evolucionDeEjemplo(hoy).data, [hoy]);
  const tomas = useMemo(() => conNombresPorFecha(tomasDelPeriodo(ejemplo)), [ejemplo]);
  const nada = () => undefined;
  return (
    <View style={estilos.pantalla}>
      <Aviso titulo={COPY_ANTROPOMETRIA.sinMediciones} texto="Las mediciones las registra el profesional con el que tenés un vínculo activo en Antropometría." icono="antropometria">
        <Texto clase="nota" color="tenue">{`${COPY_ANTROPOMETRIA.periodo}: ${fechaCivil(datos.period.start)} — ${fechaCivil(datos.period.end)}`}</Texto>
      </Aviso>
      <Ejemplo cuando={CUANDO_EN_LA_APP.mediciones}>
        <EnElTiempo datos={ejemplo} tomas={tomas} indice={tomas.length - 1} alElegirLaToma={nada} medida={null} alElegirLaMedida={nada} abrir={nada} />
      </Ejemplo>
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.normal },
}));
