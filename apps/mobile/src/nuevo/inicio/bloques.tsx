/**
 * Lo que Inicio avisa o resume, además del día: los mismos bloques del Inicio de siempre, con sus mismas lecturas, sus
 * mismas reglas y sus mismos textos, en el dibujo de la versión nueva.
 *
 * - **Para responder:** solo lo que espera otra persona (un formulario, un pedido de hábitos, un hábito nuevo). También va
 *   en la cabecera, como un botón ámbar. Una comida o una sesión sin anotar no va acá.
 * - **Falta un paso:** un vínculo aceptado que todavía no puede ver nada. Si una lectura falla, no se muestra: no se afirma
 *   lo que no se sabe.
 * - **Compartir, completá tus datos, chequeo de fotos:** cada uno con su «Ahora no», que lo guarda y no vuelve a insistir.
 * - **El tope de una sesión:** se avisa una vez, con «Entendido».
 * - **Tu última medida y tu actividad:** dos cifras, con su fecha y su cambio.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  COPY,
  COPY_ANTROPOMETRIA,
  COPY_COMPARTIR,
  COPY_DATOS_DEL_PERFIL,
  COPY_ENTRENAMIENTO,
  COPY_FORMULARIOS,
  COPY_FORMULARIOS_V2,
  COPY_FOTOS_DE_CHEQUEO,
  COPY_HABITOS,
  COPY_VINCULO,
  datosDelPerfilQueFaltan,
  numero,
  ultimaToma,
  type EvolucionResponse,
  type Resultado,
  type UltimaToma,
} from '@be/domain';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { marcaDeLaTarjeta } from '../../compartir';
import { faltaAutorizarAlguno, hayEntreProfesionales, seMuestraLaTarjeta } from '../../compartir-en-el-telefono';
import { useEntrenamientoLocal } from '../../entrenamiento-en-curso';
import { dia as diaDe, fechaCivil } from '../../formato';
import { chequeoEnInicio, CLAVE_DE_LAS_FOTOS, claveDelChequeoPospuesto, pospuestoDesdeHoy } from '../../fotos-de-chequeo-en-el-telefono';
import { actividadDeInicio, medidaDeInicio, seDibujaParaResponder } from '../../inicio-de-hoy';
import { useLecturaRecordada, type LecturaRecordada } from '../../lecturas';
import { leerPendientes, medidaDestacada, PENDIENTES_EN_INICIO, type ActividadDeEntrenamiento } from '../../lecturas-de-inicio';
import { leerMiEvolucion } from '../../lecturas-de-las-zonas';
import type { Ir } from '../../navegacion';
import { marcaDeCompletarTusDatos } from '../../pantallas/inicio-datos-del-perfil';
import { pasosPorProfesional, pasosQueFaltan, type PasoDelProfesional } from '../../pasos-del-acceso';
import { enCursoEnElTelefono } from '../../sesion-en-curso';
import { TEXTOS_DE_LA_SESION } from '../../textos-de-la-sesion';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { usePedidoEnLaCabecera } from '../pedido-en-la-cabecera';
import { faltaElA3 } from '../perfil/lecturas';
import { FilasParaResponder, useParaResponder } from '../perfil/para-responder';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { textoDeLaFalla, type AlPerderLaSesion, type Falla } from './sesion';
import { queHacerConLaRecordada } from './tope-al-volver';
import { paraQueSonLosQueFaltan } from './sin-plan';

export { faltaElA3 };

// ─── Los estados de una lectura ─────────────────────────────────────────────────────────────────

/** Mientras llega una lectura: una línea quieta, sin saltos. */
export function Verificando() {
  return (
    <Texto clase="nota" color="tenue">
      Verificando…
    </Texto>
  );
}

/** Una lectura que falló: se dice y se puede reintentar, sin tocar lo demás. */
export function NoSePudo({ falla, reintentar }: { falla: Falla; reintentar: () => void }) {
  return (
    <View style={estilos.estado}>
      <Texto clase="nota" color="tenue">
        {textoDeLaFalla(falla)}
      </Texto>
      <Boton texto={COPY.reintentar} icono="actualizar" alTocar={reintentar} style={estilos.botonSuelto} />
    </View>
  );
}

/** Sin el consentimiento de datos de salud, lo propio no se lee: no es un error ni «sin datos», y los datos siguen guardados. */
/** `principal`: es lo único para hacer en la pantalla. */
export function SinA3({ texto, principal = false, ir }: { texto: string; principal?: boolean; ir: Ir }) {
  return (
    <View style={estilos.estado}>
      <Texto clase="nota" color="tenue">
        {texto}
      </Texto>
      <Boton texto={COPY_ANTROPOMETRIA.irAPrivacidad} tipo={principal ? 'principal' : 'secundario'} alTocar={() => ir({ nombre: 'privacidad' })} style={estilos.botonSuelto} />
    </View>
  );
}

/** Se volvió a pedir lo que ya se ve y no se pudo: queda lo leído antes, con el aviso. */
export function SinActualizar({ visible, reintentar }: { visible: boolean; reintentar: () => void }) {
  if (!visible) return null;
  return (
    <Aviso titulo="No pudimos actualizar" texto="Ves lo último que leímos en esta sesión." icono="actualizar">
      <Boton texto={COPY.reintentar} alTocar={reintentar} />
    </Aviso>
  );
}

// ─── Para responder ─────────────────────────────────────────────────────────────────────────────

export function ParaResponder({ token, sesionPerdida, ir }: { token: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const pendientes = useLecturaRecordada(token, 'inicio-pendientes', useCallback(() => leerPendientes(api, token), [token]), sesionPerdida);
  const p = pendientes.r?.ok ? pendientes.r.datos : null;
  const filas = useParaResponder({ token, sesionPerdida, ir, formularios: p ? { lista: p.pendientes, sinA3: p.sinA3 } : null });
  const seDibuja = filas !== undefined && p !== null && seDibujaParaResponder(filas);
  const listas = seDibuja ? filas : [];
  const cuenta = seDibuja ? (p.hayMas ? T.masDe(PENDIENTES_EN_INICIO) : numero(filas.length)) : '';
  // En la cabecera: con uno solo, lleva directo a eso; con varios, abre la lista.
  const [hoja, setHoja] = useState(false);
  const vivo = useRef(listas);
  vivo.current = listas;
  usePedidoEnLaCabecera(
    seDibuja
      ? {
          texto: listas.length === 1 && !p.hayMas ? T.paraResponder : `${cuenta} para responder`,
          etiqueta: `${T.paraResponder}: ${cuenta}`,
          alTocar: () => {
            const unica = vivo.current.length === 1 ? vivo.current[0].abrir : null;
            if (unica) unica();
            else setHoja(true);
          },
        }
      : null,
  );
  if (!seDibuja) return null;
  return (
    <Seccion titulo={T.paraResponder} alLado={<Cuenta texto={cuenta} />}>
      {p.sinA3 && p.pendientes.length > 0 ? <SinA3 texto={COPY_FORMULARIOS.necesitaA3} ir={ir} /> : null}
      <FilasParaResponder filas={listas} />
      <SinActualizar visible={pendientes.sinActualizar} reintentar={() => void pendientes.cargar()} />
      <Hoja visible={hoja} titulo={T.paraResponder} alCerrar={() => setHoja(false)}>
        <FilasParaResponder filas={listas.map((f) => ({ ...f, abrir: f.abrir ? () => (setHoja(false), f.abrir?.()) : null }))} />
      </Hoja>
    </Seccion>
  );
}

function Cuenta({ texto }: { texto: string }) {
  return (
    <View style={estilos.cuenta} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Texto clase="notaFuerte" color="senal">
        {texto}
      </Texto>
    </View>
  );
}

// ─── Los avisos ─────────────────────────────────────────────────────────────────────────────────

export function AccesoIncompleto({ token, sesionPerdida, ir }: { token: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const [faltan, setFaltan] = useState<readonly PasoDelProfesional[]>([]);
  useEffect(() => {
    let vigente = true;
    void Promise.all([api.consultarVinculos(token, { state: 'ACEPTADO' }), api.consultarRequisitoA3(token)]).then(([v, a3]) => {
      if (!vigente || sesionPerdida(v) || sesionPerdida(a3) || !v.ok || !a3.ok) return;
      setFaltan(pasosPorProfesional(pasosQueFaltan(v.datos.data, a3.datos.data.currentConsent?.state === 'ACTIVE')));
    });
    return () => {
      vigente = false;
    };
  }, [token, sesionPerdida]);
  if (faltan.length === 0) return null;
  return (
    <>
      {faltan.map(({ vinculo: v, que, areas }) => (
        <Aviso
          key={v.relationshipId}
          senal
          icono="acceso"
          titulo={COPY_VINCULO.inicioAccesoIncompletoTitulo}
          texto={que === 'autorizar' ? COPY_VINCULO.inicioFaltaAutorizar(v.professional.displayName, areas.join(' y ')) : COPY_VINCULO.inicioFaltaElTratamiento(v.professional.displayName, areas.join(' y '))}
        >
          <Boton texto={COPY_VINCULO.completarElPaso} tipo="senal" icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'vinculo', id: v.relationshipId })} />
        </Aviso>
      ))}
    </>
  );
}

export function CompartirConTusProfesionales({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const vista = useSyncExternalStore(marcaDeLaTarjeta.suscribir, () => marcaDeLaTarjeta.vista(identidadId));
  useEffect(() => {
    void marcaDeLaTarjeta.leer(identidadId);
  }, [identidadId]);
  if (vista !== false) return null;
  return <ParaCompartirTodo token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />;
}

function ParaCompartirTodo({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const lectura = useLecturaRecordada(token, 'compartir-todo', useCallback(() => api.loQueSePuedeCompartir(token), [token]), sesionPerdida);
  const vista = useSyncExternalStore(marcaDeLaTarjeta.suscribir, () => marcaDeLaTarjeta.vista(identidadId));
  const propuesta = lectura.r?.ok ? lectura.r.datos.data : null;
  if (!propuesta || faltaAutorizarAlguno(propuesta) || !seMuestraLaTarjeta(propuesta, vista)) return null;
  const C = COPY_COMPARTIR;
  const entreEllos = hayEntreProfesionales(propuesta);
  return (
    <Aviso titulo={entreEllos ? C.tarjeta.titulo : 'Compartí lo que falta'} texto={`${entreEllos ? C.tarjeta.cuerpo : 'Con eso se planifica teniendo en cuenta todo lo tuyo. Vos elegís, y lo podés cambiar cuando quieras.'} ${C.nuncaSeComparte}`} icono="asesorados">
      <Boton
        texto={entreEllos ? C.tarjeta.compartirTodo : 'Elegir qué compartir'}
        tipo="principal"
        alTocar={() => {
          void marcaDeLaTarjeta.marcar(identidadId);
          ir({ nombre: 'compartir-todo' });
        }}
      />
      <Boton texto={C.tarjeta.ahoraNo} alTocar={() => void marcaDeLaTarjeta.marcar(identidadId)} />
    </Aviso>
  );
}

export function CompletaTusDatos({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const cerrada = useSyncExternalStore(marcaDeCompletarTusDatos.suscribir, () => marcaDeCompletarTusDatos.vista(identidadId));
  useEffect(() => {
    void marcaDeCompletarTusDatos.leer(identidadId);
  }, [identidadId]);
  if (cerrada !== false) return null;
  return <ParaCompletarTusDatos token={token} identidadId={identidadId} sesionPerdida={sesionPerdida} ir={ir} />;
}

function ParaCompletarTusDatos({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const lectura = useLecturaRecordada(token, 'perfil-propio', useCallback(() => api.consultarPerfilPropio(token), [token]), sesionPerdida);
  const perfil = lectura.r?.ok ? lectura.r.datos.data : null;
  const faltan = perfil ? datosDelPerfilQueFaltan(perfil) : [];
  if (faltan.length === 0) return null;
  const C = COPY_DATOS_DEL_PERFIL;
  return (
    <Aviso titulo={C.tarjeta.titulo(faltan.length)} texto={paraQueSonLosQueFaltan(faltan)} icono="persona">
      <Boton texto={C.tarjeta.completar} icono="derecha" iconoAlFinal alTocar={() => ir({ nombre: 'cuenta', seccion: 'datos' })} />
      <Boton texto={C.tarjeta.ahoraNo} alTocar={() => void marcaDeCompletarTusDatos.marcar(identidadId)} />
    </Aviso>
  );
}

/**
 * Las últimas sesiones de las que ya se leyó el aviso: solo su identificador. En un navegador no queda guardado nada del
 * entrenamiento, y sin esto el aviso volvía cada vez que se abría la app.
 */
const LEIDAS = 'be.tope-de-la-sesion.leidas';
const leidasDelTope = (): Promise<string[]> => AsyncStorage.getItem(LEIDAS).then((v) => (v ? v.split(',') : []), () => []);
const recordarQueSeLeyo = async (ids: readonly string[]): Promise<void> => {
  const antes = await leidasDelTope();
  await AsyncStorage.setItem(LEIDAS, [...new Set([...ids, ...antes])].slice(0, 10).join(',')).catch(() => undefined);
};

/** La última sesión que corrió en este aparato: solo su identificador. */
const LA_QUE_CORRIO = 'be.tope-de-la-sesion.la-que-corrio';

/** La que se cerró por el tope mientras el aparato ya no la tenía (un navegador, al volver a entrar): la confirma el servidor. */
function useElTopeAlVolver(token: string | undefined): readonly [string | null, () => void] {
  const almacen = useEntrenamientoLocal();
  const corre = enCursoEnElTelefono(almacen.sesiones())?.draftId ?? null;
  const [cual, setCual] = useState<string | null>(null);
  useEffect(() => {
    if (corre) void AsyncStorage.setItem(LA_QUE_CORRIO, corre).catch(() => undefined);
  }, [corre]);
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    void (async () => {
      const id = await AsyncStorage.getItem(LA_QUE_CORRIO).catch(() => null);
      // Si el aparato la tiene, avisa él.
      if (!id || !vigente || almacen.sesiones().some((s) => s.draftId === id)) return;
      const que = await queHacerConLaRecordada(id, { enCurso: () => api.sesionEnCurso(token), tiempos: (d) => api.tiemposDelBorrador(token, d) });
      if (que === 'olvidar') await AsyncStorage.removeItem(LA_QUE_CORRIO).catch(() => undefined);
      if (vigente && que === 'avisar' && !(await leidasDelTope()).includes(id)) setCual(id);
    })();
    return () => {
      vigente = false;
    };
  }, [almacen, token]);
  return [cual, () => setCual(null)];
}

/** Una sesión que se cerró sola por el tope de tiempo: se avisa una vez. En la sesión misma, solo el de esa. */
export function AvisoDelTope({ draftId, token }: { readonly draftId?: string; readonly token?: string }) {
  const almacen = useEntrenamientoLocal();
  const [alVolver, yaSeLeyo] = useElTopeAlVolver(token);
  const pendientes = almacen.cerradasPorElTopeSinAvisar().filter((s) => draftId === undefined || s.draftId === draftId);
  const cuales = pendientes.map((s) => s.draftId).join(',');
  // Hasta saber cuáles se leyeron no se dibuja: no aparece y desaparece.
  const [miradas, setMiradas] = useState('');
  useEffect(() => {
    if (cuales === '') return;
    let vigente = true;
    void leidasDelTope().then((leidas) => {
      if (!vigente) return;
      for (const id of cuales.split(',')) if (leidas.includes(id)) almacen.marcarAvisoDelTope(id);
      setMiradas(cuales);
    });
    return () => {
      vigente = false;
    };
  }, [almacen, cuales]);
  const delAparato = cuales !== '' && miradas === cuales;
  if (!delAparato && alVolver === null) return null;
  return (
    <Aviso titulo={TEXTOS_DE_LA_SESION.cierrePorTope} icono="reloj">
      <Boton
        texto={TEXTOS_DE_LA_SESION.entendido}
        alTocar={() => {
          void recordarQueSeLeyo([...(delAparato ? cuales.split(',') : []), ...(alVolver ? [alVolver] : [])]);
          yaSeLeyo();
          for (const s of pendientes) almacen.marcarAvisoDelTope(s.draftId);
        }}
      />
    </Aviso>
  );
}

export function ChequeoDeFotos({ token, identidadId, sesionPerdida, ir }: { token: string; identidadId: string; sesionPerdida: AlPerderLaSesion; ir: Ir }) {
  const { r } = useLecturaRecordada(token, CLAVE_DE_LAS_FOTOS, useCallback(() => api.misFotosDeChequeo(token), [token]), sesionPerdida);
  const clave = claveDelChequeoPospuesto(identidadId);
  // `undefined` mientras se lee la marca de «Ahora no»: hasta saberlo, no se dibuja (no aparece y desaparece).
  const [pospuesto, setPospuesto] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    AsyncStorage.getItem(clave).then(
      (v) => vigente && setPospuesto(v),
      () => vigente && setPospuesto(null),
    );
    return () => {
      vigente = false;
    };
  }, [clave]);
  if (!r?.ok || pospuesto === undefined) return null;
  const datos = r.datos.data;
  const toca = chequeoEnInicio(datos.checkIns, datos.today, pospuesto);
  if (!toca) return null;
  const C = COPY_FOTOS_DE_CHEQUEO;
  const posponer = () => {
    const hasta = pospuestoDesdeHoy(datos.today);
    setPospuesto(hasta);
    AsyncStorage.setItem(clave, hasta).catch(() => undefined);
  };
  return (
    <Aviso titulo={C.titulo} texto={toca.ultimo !== null && toca.dias !== null ? C.inicio.ultimo(fechaCivil(toca.ultimo), toca.dias) : C.inicio.primero} icono="camara">
      <Boton texto={C.nuevoChequeo} icono="camara" alTocar={() => ir({ nombre: 'fotos-de-chequeo' })} />
      <Boton texto={C.inicio.ahoraNo} alTocar={posponer} />
    </Aviso>
  );
}

// ─── Tu última medida y tu actividad ────────────────────────────────────────────────────────────

const resumenes = new WeakMap<EvolucionResponse['data'], UltimaToma | null>();
function resumenDe(datos: EvolucionResponse['data']): UltimaToma | null {
  let resumen = resumenes.get(datos);
  if (resumen === undefined) {
    resumen = ultimaToma(datos);
    resumenes.set(datos, resumen);
  }
  return resumen;
}

function Caja({ titulo, icono, children, alTocar, paraLeer }: { titulo: string; icono: 'antropometria' | 'linea-de-tiempo'; children: ReactNode; alTocar?: () => void; paraLeer?: string }) {
  return (
    <View style={estilos.caja}>
      <View style={estilos.cabezaDeCaja}>
        <Icono nombre={icono} tamano={18} color="tenue" />
        <Texto clase="notaFuerte" color="tenue" accessibilityRole="header" style={estilos.tituloDeCaja}>
          {titulo}
        </Texto>
      </View>
      {children}
      {alTocar ? <Boton texto="Ver" etiqueta={paraLeer ? `Ver. ${paraLeer}` : `Ver ${titulo}`} alto="chico" icono="derecha" iconoAlFinal alTocar={alTocar} style={estilos.puerta} /> : null}
    </View>
  );
}

function Cifra({ valor, unidad }: { valor: string; unidad: string }) {
  return (
    <Texto clase="cifra">
      {valor}
      <Texto clase="nota" color="tenue">{` ${unidad}`}</Texto>
    </Texto>
  );
}

/** «23 oct» no se parte entre dos renglones. */
const sinPartirLaFecha = (texto: string): string => texto.replace(/(\d{1,2}) (?=(?:ene|feb|mar|abr|may|jun|jul|ago|sep|sept|oct|nov|dic)\b)/g, '$1\u00a0');

/** `yaPideLaSalud`: arriba ya se dijo que falta el permiso de datos de salud. Una vez alcanza: la caja no se dibuja. */
export function UltimaMedida({ token, sesionPerdida, yaPideLaSalud, ir }: { token: string; sesionPerdida: AlPerderLaSesion; yaPideLaSalud: boolean; ir: Ir }) {
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, 'mi-evolucion:ultimos-90', useCallback(() => leerMiEvolucion(api, token), [token]), sesionPerdida);
  const toma = r?.ok ? resumenDe(r.datos) : null;
  const destacada = toma ? medidaDestacada(toma) : null;
  if (r && faltaElA3(r) && yaPideLaSalud) return null;
  if (toma && destacada) {
    const m = medidaDeInicio(destacada, toma.medidas.includes(destacada));
    return (
      <Caja titulo={m.titulo} icono="antropometria" paraLeer={m.paraLeer} alTocar={() => ir({ nombre: 'mi-evolucion', vista: 'evolucion', metrica: destacada.metrica })}>
        <Cifra valor={m.valor} unidad={m.unidad} />
        {m.deCuando ? (
          <Texto clase="nota" color="tenue">
            {sinPartirLaFecha(m.deCuando)}
          </Texto>
        ) : null}
        <Texto clase="nota" color="tenue">
          {sinPartirLaFecha(m.cambio)}
        </Texto>
        <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      </Caja>
    );
  }
  if (toma) {
    const texto = `${COPY_ANTROPOMETRIA.tuUltimaToma}: ${fechaCivil(toma.fecha)}`;
    return (
      <Caja titulo={T.mediciones} icono="antropometria" paraLeer={texto} alTocar={() => ir({ nombre: 'mi-evolucion', vista: 'ultima' })}>
        <Texto clase="nota" color="tenue">
          {texto}
        </Texto>
      </Caja>
    );
  }
  return (
    <Caja titulo={T.mediciones} icono="antropometria">
      {!r ? <Verificando /> : faltaElA3(r) ? <SinA3 texto={COPY_ANTROPOMETRIA.evolucionNecesitaA3} ir={ir} /> : !r.ok ? <NoSePudo falla={r} reintentar={() => void cargar()} /> : <Texto clase="nota" color="tenue">{COPY_ANTROPOMETRIA.sinMediciones}</Texto>}
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
    </Caja>
  );
}

export function Actividad({ lectura, yaPideLaSalud, ir }: { lectura: LecturaRecordada<ActividadDeEntrenamiento>; yaPideLaSalud: boolean; ir: Ir }) {
  const { r, cargar, sinActualizar } = lectura;
  if (r && faltaElA3(r) && yaPideLaSalud) return null;
  let contenido: ReactNode;
  if (!r) contenido = <Verificando />;
  else if (faltaElA3(r)) contenido = <SinA3 texto={COPY_ENTRENAMIENTO.historialNecesitaA3} ir={ir} />;
  else if (!r.ok) contenido = <NoSePudo falla={r} reintentar={() => void cargar()} />;
  else {
    // Lo hecho y lo no hecho por separado, de la misma lectura que «Tu historial».
    const a = actividadDeInicio(r.datos);
    contenido = a.vacia ? (
      <Texto clase="nota" color="tenue">
        {a.texto}
      </Texto>
    ) : (
      <View accessible accessibilityLabel={a.paraLeer} style={estilos.estado}>
        {a.realizadas !== null ? <Cifra valor={numero(a.realizadas)} unidad={a.unidad} /> : null}
        <Texto clase="nota" color="tenue">
          {a.detalle.replace(new RegExp(`${T.treintaDias}$`), `últimos ${T.treintaDias}`)}
        </Texto>
      </View>
    );
  }
  return (
    // La cuenta sale de «Tu historial»: la puerta lleva ahí, si hay algo para ver.
    <Caja titulo={T.actividad} icono="linea-de-tiempo" paraLeer="Tu historial de entrenamiento" alTocar={r?.ok && !actividadDeInicio(r.datos).vacia ? () => ir({ nombre: 'historial-de-entrenamiento', desde: { nombre: 'inicio' } }) : undefined}>
      {contenido}
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
    </Caja>
  );
}

const estilos = estilosPorTema((C) => ({
  estado: { gap: ESPACIO.chico },
  botonSuelto: { alignSelf: 'flex-start' },
  // Las dos cajas miden lo mismo de alto: su puerta va al pie, a la misma altura en las dos.
  puerta: { alignSelf: 'flex-start', marginTop: 'auto' },
  cuenta: { minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: ESPACIO.chico, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.senalBorde, backgroundColor: C.senalVelo },
  caja: { flexGrow: 1, flexBasis: 150, gap: ESPACIO.minimo, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  cabezaDeCaja: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, marginBottom: ESPACIO.minimo },
  tituloDeCaja: { flex: 1 },
}));
