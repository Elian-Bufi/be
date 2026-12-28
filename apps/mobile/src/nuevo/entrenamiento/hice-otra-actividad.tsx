/**
 * «Hice otra actividad» (DL-265): lo que la persona hizo fuera del plan. Se anota en una hoja, se ve en Hoy el mismo día y en
 * el Historial, siempre aparte de las sesiones. Tocarla la abre para corregirla o quitarla; quitarla se puede deshacer.
 *
 * - `useOtraActividad`: la hoja y el aviso de lo que se quitó, para la pantalla que la abra.
 * - `OtraCosaHoy`: el lugar en Hoy.
 * - `RenglonDeActividad`: una, en una lista.
 */
import { COPY_OTRA_ACTIVIDAD, textoDelEsfuerzoDeLaSesion, TOPES_DE_LA_ACTIVIDAD, type AnotarActividadRequest, type ClaseDeActividad, type MiActividad, type MiActividadResponse, type Resultado } from '@be/domain';
import { useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { api, nuevaClaveDeIdempotencia } from '../../api';
import { useSePierdeAlRecargar } from '../../cambios-sin-guardar';
import { crearAltaSinRepetir } from '../../clave-de-intento';
import { PUNTOS_DE_LA_ESCALA } from '../../esfuerzo-de-la-sesion';
import { fechaLarga } from '../../formato';
import { falloDe, useClaveDeIntento } from '../../intento';
import { Boton } from '../boton';
import { Campo, CampoConUnidad } from '../campo';
import { BotonDePaso, Fichas, Numeros } from '../formularios/controles';
import { Hoja } from '../hoja';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { Falla } from './acciones';
import { useMisActividades, type AlPerderLaSesion } from './lecturas';
import { detalleDeLaActividad, diasDeLaActividad, esLaMismaActividad, hayCambiosEnLaActividad, loAnotadoDe, loQueFalta, loQueSeAnota, moverMinutos, nombreParaVer, OPCIONES_DE_ACTIVIDAD, quienesLaVen, type LoAnotado } from './otra-actividad';

const CAMBIO_EN_OTRO_LADO = 'La cambiaste desde otro lado. Cerrá, mirá cómo quedó y volvé a probar.';

interface Quitada {
  readonly actividad: MiActividad;
  /** La versión con la que quedó: con ella se vuelve a poner. */
  readonly version: string;
}

export interface OtraActividadALaMano {
  readonly abrir: (a: MiActividad | null) => void;
  readonly hoja: ReactNode;
  /** «Yoga, quitada», con «Deshacer»; nada si no se quitó ninguna. */
  readonly aviso: ReactNode;
  /** La última que se guardó, para decir dónde quedó si no se ve en esa pantalla. */
  readonly guardada: AnotarActividadRequest | null;
}

export function useOtraActividad({ token, hoy, quienes, recargar, sesionPerdida }: { readonly token: string; readonly hoy: string; readonly quienes: readonly string[]; readonly recargar: () => Promise<void>; readonly sesionPerdida: AlPerderLaSesion }): OtraActividadALaMano {
  // Cada vez que se abre es otra hoja: arranca con lo que corresponde y no arrastra lo de la anterior.
  const [abierta, setAbierta] = useState<{ readonly n: number; readonly actividad: MiActividad | null } | null>(null);
  const [visible, setVisible] = useState(false);
  const [quitada, setQuitada] = useState<Quitada | null>(null);
  const [guardada, setGuardada] = useState<AnotarActividadRequest | null>(null);
  return {
    guardada,
    abrir: (actividad) => {
      setQuitada(null);
      setGuardada(null);
      setAbierta((x) => ({ n: (x?.n ?? 0) + 1, actividad }));
      setVisible(true);
    },
    hoja: abierta ? (
      <HojaDeActividad
        key={abierta.n}
        visible={visible}
        actividad={abierta.actividad}
        token={token}
        hoy={hoy}
        quienes={quienes}
        sesionPerdida={sesionPerdida}
        alCerrar={() => setVisible(false)}
        alTerminar={(q, g) => {
          setVisible(false);
          setQuitada(q);
          setGuardada(g);
          void recargar();
        }}
      />
    ) : null,
    aviso: quitada ? <SeQuito key={quitada.version} quitada={quitada} token={token} hoy={hoy} sesionPerdida={sesionPerdida} alVolver={() => { setQuitada(null); void recargar(); }} /> : null,
  };
}

/** Por qué no se guardó. Lo escrito sigue en la hoja. */
const problemaDe = (r: Resultado<unknown>): string => falloDe(r, { VERSION_CONFLICT: { mensaje: CAMBIO_EN_OTRO_LADO, tipo: 'actualizar' } }).mensaje;

/** La que quedó en duda después de un corte sobrevive a cerrar la ventana, y es de una sola sesión. */
const nuevaAlta = () => crearAltaSinRepetir<AnotarActividadRequest, MiActividadResponse>(nuevaClaveDeIdempotencia, esLaMismaActividad);
let alta = { token: '', anotar: nuevaAlta() };
const altaDe = (token: string) => (alta.token === token ? alta : (alta = { token, anotar: nuevaAlta() })).anotar;

function HojaDeActividad({
  visible,
  actividad,
  token,
  hoy,
  quienes,
  sesionPerdida,
  alCerrar,
  alTerminar,
}: {
  readonly visible: boolean;
  readonly actividad: MiActividad | null;
  readonly token: string;
  readonly hoy: string;
  readonly quienes: readonly string[];
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alCerrar: () => void;
  readonly alTerminar: (quitada: Quitada | null, guardada: AnotarActividadRequest | null) => void;
}) {
  const [alAbrir] = useState(() => loAnotadoDe(actividad, hoy));
  const [x, setX] = useState<LoAnotado>(alAbrir);
  const [haciendo, setHaciendo] = useState<'guardar' | 'quitar' | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const enCurso = useRef(false);
  const ventana = useRef({});
  const intento = useClaveDeIntento();
  const cambio = hayCambiosEnLaActividad(alAbrir, x);
  useSePierdeAlRecargar(visible && cambio);
  const falta = loQueFalta(x);
  const cuerpo = loQueSeAnota(x);

  const poner = (que: Partial<LoAnotado>) => {
    intento.descartar();
    setProblema(null);
    setX((a) => ({ ...a, ...que }));
  };

  async function hacer(que: 'guardar' | 'quitar') {
    if (enCurso.current) return;
    enCurso.current = true;
    setHaciendo(que);
    setProblema(null);
    const terminar = (r: Resultado<unknown>): boolean => {
      intento.registrar(r);
      enCurso.current = false;
      setHaciendo(null);
      if (sesionPerdida(r)) return false;
      if (!r.ok) setProblema(problemaDe(r));
      return r.ok;
    };
    if (que === 'quitar' && actividad) {
      const r = await api.quitarOtraActividad(token, actividad.activityId, { expectedVersion: actividad.version }, intento.actual());
      if (terminar(r) && r.ok) alTerminar({ actividad, version: r.datos.data.version }, null);
      return;
    }
    if (!cuerpo) return;
    const r = actividad
      ? await api.corregirOtraActividad(token, actividad.activityId, { ...cuerpo, expectedVersion: actividad.version }, intento.actual())
      : await altaDe(token)(ventana.current, cuerpo, {
          crear: (c, clave) => api.anotarOtraActividad(token, c, clave),
          corregir: ({ data }, c) => api.corregirOtraActividad(token, data.activityId, { ...c, expectedVersion: data.version }, nuevaClaveDeIdempotencia()),
        });
    if (!terminar(r)) return;
    AccessibilityInfo.announceForAccessibility('Guardada.');
    alTerminar(null, cuerpo);
  }

  return (
    <Hoja
      visible={visible}
      titulo={actividad ? nombreParaVer(actividad) : COPY_OTRA_ACTIVIDAD.titulo}
      nota={quienesLaVen(quienes)}
      alCerrar={() => (haciendo ? undefined : alCerrar())}
      pie={
        <View style={estilos.pie}>
          <Falla texto={problema} />
          {falta ? (
            <Texto clase="nota" color="tenue">
              {falta}
            </Texto>
          ) : null}
          <Boton texto={haciendo === 'guardar' ? 'Guardando…' : 'Guardar'} tipo="principal" alto="grande" ocupado={haciendo === 'guardar'} deshabilitado={!cuerpo || haciendo !== null || (actividad !== null && !cambio)} alTocar={() => void hacer('guardar')} />
        </View>
      }
    >
      <Parte titulo="Qué hiciste">
        <Fichas nombre="Qué hiciste" rol="radio" opciones={OPCIONES_DE_ACTIVIDAD.map((o) => ({ ...o, elegida: x.clase === o.codigo }))} alTocar={(c) => poner({ clase: c as ClaseDeActividad })} />
        {x.clase === 'OTHER' ? <Campo etiqueta="Cuál" value={x.nombre} onChangeText={(nombre) => poner({ nombre })} maxLength={TOPES_DE_LA_ACTIVIDAD.nombre} placeholder="Escalada, danza…" autoFocus={actividad === null} editable={!haciendo} /> : null}
      </Parte>
      <Parte titulo="Qué día">
        <Fichas
          nombre="Qué día"
          rol="radio"
          opciones={diasDeLaActividad(hoy, actividad?.date ?? null).map((d) => ({ codigo: d.fecha, texto: d.texto, etiqueta: d.paraLeer, elegida: d.fecha === x.fecha }))}
          alTocar={(fecha) => poner({ fecha })}
        />
      </Parte>
      <Parte titulo="Cuánto duró">
        <View style={estilos.conPasos}>
          <BotonDePaso sentido={-1} etiqueta="Cinco minutos menos" alTocar={() => poner({ minutos: moverMinutos(x.minutos, -1) })} />
          <View style={estilos.minutos}>
            <CampoConUnidad etiqueta="Cuánto duró" unidad="min" conError={false} keyboardType="number-pad" value={x.minutos} onChangeText={(minutos) => poner({ minutos })} maxLength={3} selectTextOnFocus editable={!haciendo} />
          </View>
          <BotonDePaso sentido={1} etiqueta="Cinco minutos más" alTocar={() => poner({ minutos: moverMinutos(x.minutos, 1) })} />
        </View>
      </Parte>
      <Parte titulo="Cuánto te costó (opcional)">
        <Numeros nombre="Cuánto te costó, de 0 a 10" numeros={PUNTOS_DE_LA_ESCALA} elegido={x.esfuerzo} tope={null} error={null} alTocar={(n) => poner({ esfuerzo: n === x.esfuerzo ? null : n })} />
        <Texto clase="nota" color="tenue" accessibilityLiveRegion="polite">
          {x.esfuerzo === null ? 'De 0, reposo, a 10, lo máximo.' : `${x.esfuerzo} · ${textoDelEsfuerzoDeLaSesion(x.esfuerzo)}. Tocalo de nuevo para sacarlo.`}
        </Texto>
      </Parte>
      <Campo etiqueta="Una nota (opcional)" value={x.nota} onChangeText={(nota) => poner({ nota })} maxLength={TOPES_DE_LA_ACTIVIDAD.nota} multiline editable={!haciendo} />
      {actividad ? <Boton texto={haciendo === 'quitar' ? 'Quitando…' : 'Quitarla'} tipo="peligro" ocupado={haciendo === 'quitar'} deshabilitado={haciendo !== null} alTocar={() => void hacer('quitar')} style={estilos.suelto} /> : null}
    </Hoja>
  );
}

function Parte({ titulo, children }: { readonly titulo: string; readonly children: ReactNode }) {
  return (
    <View style={estilos.parte}>
      <Texto clase="nombre" accessibilityRole="header">
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

/** Se quitó una: se puede volver atrás ahí mismo. */
function SeQuito({ quitada: { actividad, version }, token, hoy, sesionPerdida, alVolver }: { readonly quitada: Quitada; readonly token: string; readonly hoy: string; readonly sesionPerdida: AlPerderLaSesion; readonly alVolver: () => void }) {
  const [volviendo, setVolviendo] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const intento = useClaveDeIntento();
  async function deshacer() {
    const cuerpo = loQueSeAnota(loAnotadoDe(actividad, hoy));
    if (!cuerpo) return;
    setVolviendo(true);
    setProblema(null);
    const r = await api.corregirOtraActividad(token, actividad.activityId, { ...cuerpo, expectedVersion: version }, intento.actual());
    intento.registrar(r);
    setVolviendo(false);
    if (sesionPerdida(r)) return;
    if (r.ok) alVolver();
    else setProblema(problemaDe(r));
  }
  return (
    <View accessibilityLiveRegion="polite">
      <Aviso titulo={`${nombreParaVer(actividad)}, quitada`}>
        <Falla texto={problema} />
        <Boton texto="Deshacer" icono="deshacer" ocupado={volviendo} alTocar={() => void deshacer()} />
      </Aviso>
    </View>
  );
}

/** Una, en una lista: se toca para corregirla o quitarla. */
export function RenglonDeActividad({ a, conFecha, abrir }: { readonly a: MiActividad; readonly conFecha: boolean; readonly abrir: (a: MiActividad) => void }) {
  return <Renglon titulo={nombreParaVer(a)} detalle={[conFecha ? fechaLarga(a.date) : null, detalleDeLaActividad(a), conFecha ? COPY_OTRA_ACTIVIDAD.fueraDelPlan : null].filter(Boolean).join(' · ')} alTocar={() => abrir(a)} />;
}

/** En Hoy: lo que ya anotó hoy y el botón para sumar. Si no se pudo leer lo anotado, el botón está igual. */
export function OtraCosaHoy({ hoy, token, sesionPerdida, primera = false }: { readonly hoy: string; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly primera?: boolean }) {
  const { actividades, quienes, seOfrece, cargar } = useMisActividades(token, hoy, sesionPerdida);
  const { abrir, hoja, aviso, guardada } = useOtraActividad({ token, hoy, quienes, recargar: cargar, sesionPerdida });
  const deHoy = (actividades ?? []).filter((a) => a.date === hoy);
  if (!seOfrece) return null;
  return (
    <Seccion titulo={deHoy.length > 0 ? 'Hoy también' : '¿Hiciste otra cosa?'} primera={primera}>
      {deHoy.length > 0 ? (
        <View>
          {deHoy.map((a) => (
            <RenglonDeActividad key={a.activityId} a={a} conFecha={false} abrir={abrir} />
          ))}
        </View>
      ) : (
        <Texto clase="nota" color="tenue">
          {`${COPY_OTRA_ACTIVIDAD.bajada}: anotalo acá, aparte de tus sesiones.`}
        </Texto>
      )}
      {aviso}
      {guardada && guardada.date !== hoy ? (
        <Texto clase="nota" accessibilityLiveRegion="polite">
          {`Anotado: ${nombreParaVer(guardada)}, el ${fechaLarga(guardada.date).toLocaleLowerCase('es-AR')}. Está en Historial.`}
        </Texto>
      ) : null}
      <Boton texto={COPY_OTRA_ACTIVIDAD.titulo} icono="mas" alTocar={() => abrir(null)} style={estilos.suelto} />
      {hoja}
    </Seccion>
  );
}

const estilos = estilosPorTema(() => ({
  pie: { gap: ESPACIO.chico },
  parte: { gap: ESPACIO.chico },
  conPasos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  minutos: { width: 128 },
  suelto: { alignSelf: 'flex-start' },
}));
