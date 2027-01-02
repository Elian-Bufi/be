'use client';

/**
 * La mesa de una toma nueva, a pantalla entera: las medidas en el orden en que se toman, con lo que dio cada una la vez pasada; al
 * costado, dónde se mide la que sigue y las cuentas que van saliendo.
 * - **Se escribe de corrido.** Con Enter se pasa a la siguiente. Un número que se aleja mucho se pregunta ahí mismo: con otro Enter queda.
 * - **Se puede dejar para después.** Lo que se guarda sin registrar no es parte de la historia. Si se empezó otra desde otro lado, se
 *   dice, y se puede pasar a esa.
 * - **Nada se da por hecho antes de que BE lo confirme,** y si se guardó desde otro lado se elige con cuál se sigue. Si allá además se
 *   registró, lo escrito acá queda en la mesa: se puede seguir como otra toma.
 * - No va en la dirección: con algo escrito, «atrás» pregunta como cualquier otra salida.
 * - **Si la sesión vence a mitad de la carga, lo escrito no se pierde:** queda copiado en la pestaña (copia-de-la-mesa.ts) y, al volver a
 *   entrar, la mesa lo ofrece. Se sigue con eso o se descarta: nada se pone ni se guarda solo.
 */
import { COPY_ANTROPOMETRIA, COPY_DESDE_EL_INICIO, edadPropuesta, type EvaluacionAntropometricaApi, type MetodoApi } from '@be/domain';
import dynamic from 'next/dynamic';
import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { figuraDelSexo } from '../../../../pro/advisees/anthropometry/figura-del-sexo';
import { FECHA_DE_TOMA_FUTURA } from '../../../../pro/advisees/anthropometry/rechazos-de-antropometria';
import { useLaToma } from '../../../datos/antropometria';
import { useLosMetodos, type Seguidos } from '../../../datos/calculos';
import { useGuardarLaToma, useParaLaMesa, type LaTomaNoSePudo, type ParaLaMesa } from '../../../datos/toma-nueva';
import { textoDelPorQue } from '../../../datos/usar-estante';
import { Falla } from '../../../piezas/falla';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { elDiaCivil } from '../../lectura';
import { useFicha } from '../usar-ficha';
import { useSesion } from '../../../../../lib/sesion';
import { borrarLaCopia, guardarLaCopia, leerLaCopia, loDistinto, tieneAlgo, type CopiaDeLaMesa } from './copia-de-la-mesa';
import { conSuUnidad, loPregunta, loPreguntoDeLaEdad, seAleja } from './controles';
import type { Sexo } from './cuentas';
import { DatosDeLaToma } from './datos-de-la-toma';
import { figuraDeLosMetodos, lasDe } from './lectura';
import { AlLado, DondeSeMide } from './al-lado-de-la-mesa';
import {
  conCualesEmpieza,
  conOtroProtocolo,
  conQueConversion,
  cuantasVeces,
  desdeLoGuardado,
  elContenido,
  elInstante,
  elMomentoDe,
  elOrden,
  esFutura,
  GRUPOS,
  laFirma,
  laMasCompleta,
  laUltimaEdad,
  lasDelCatalogo,
  lasPropias,
  lasQueSeSiguen,
  laUnidad,
  laVezPasada,
  loDelProtocolo,
  loQueAdmite,
  loQueVale,
  losRenglones,
  losValores,
  sinLosVacios,
  type Antes,
  type LoDeLaMesa,
  type Lugar,
  type Renglon,
} from './mesa';
import { QueSeMide } from './que-se-mide';
import { RegistrarLaToma } from './registrar-la-toma';
import { GrupoDeRenglones } from './renglones-de-la-mesa';
import { TodoLoQueVaSaliendo } from './todo-lo-que-va-saliendo';
import type { LoLeido } from './usar-lo-leido';

/** Cómo terminó: quedó en la historia, quedó para seguirla, o se deja lo de acá y se mira la que se registró desde otro lado. */
export type ComoQuedo = { readonly registrada: string; readonly seguidos: Seguidos | null } | { readonly paraDespues: number } | { readonly deAlla: string };
/** Trae el cuerpo en 3D: recién cuando se lo pide. */
const ComoSeToma = dynamic(() => import('../../../medir/como-se-toma').then((m) => m.ComoSeToma), { ssr: false });
type Abierta = 'que-se-mide' | 'datos' | 'todo' | 'registrar' | 'donde' | 'como';

/** «2 medidas distintas de lo guardado (Peso y Cintura)», «1 medida escrita (Peso)», «la nota o el momento de la toma». */
const loQueQuedo = (medidas: readonly string[], nombreDe: (clave: string) => string, hayGuardada: boolean): string => {
  const n = medidas.length;
  if (n === 0) return 'la nota o el momento de la toma';
  const nombres = medidas.slice(0, n > 3 ? 2 : 3).map(nombreDe);
  const cuales = n > 3 ? `${nombres.join(', ')} y ${n - 2} más` : nombres.length === 1 ? nombres[0]! : `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]!}`;
  return `${n === 1 ? `1 medida ${hayGuardada ? 'distinta de lo guardado' : 'escrita'}` : `${n} medidas ${hayGuardada ? 'distintas de lo guardado' : 'escritas'}`} (${cuales})`;
};

const nuevaMesa = (sus: ParaLaMesa, ultima: EvaluacionAntropometricaApi | null, deLaUltima: readonly string[], catalogo: readonly MetodoApi[], sexo: Sexo, zona: string): LoDeLaMesa | null => {
  const deAntes = ultima?.measurements[0]?.protocol.protocolVersionId;
  const vigentes = sus.protocolos.filter((p) => p.status === 'CURRENT');
  const protocolo = vigentes.find((p) => p.versionId === deAntes) ?? vigentes[0] ?? sus.protocolos[0];
  if (!protocolo) return null;
  const deSiempre = catalogo.filter((m) => sus.metodosDeSiempre.includes(m.methodId)).map((m) => m.output.metric);
  return {
    ...elMomentoDe(new Date().toISOString(), zona),
    protocolo: protocolo.versionId,
    origen: 'DIRECT_CAPTURE',
    contexto: '',
    elegidas: conCualesEmpieza(deLaUltima, deSiempre, loDelProtocolo(protocolo.content), sexo),
    otras: lasPropias(ultima?.measurements ?? [], loQueAdmite(protocolo.content)),
    unidades: Object.fromEntries((ultima?.measurements ?? []).map((m) => [m.metric, m.magnitude.unit])),
    escritos: {},
  };
};

export function CargarToma({ leido, sexoElegido, alQuedar, alCerrar }: { leido: LoLeido; /** Si se eligió para quién son las ecuaciones, en los cálculos. */ sexoElegido: Sexo | null; alQuedar: (como: ComoQuedo) => void; alCerrar: (releer: boolean) => void }) {
  const { token, sesionPerdida, id: personaId, hoy, zona, tablero } = useFicha();
  const raiz = useId();
  const ultima = leido.tomas[leido.tomas.length - 1] ?? null;
  const paraEmpezar = useParaLaMesa(token, personaId, sesionPerdida);
  const metodos = useLosMetodos(token, sesionPerdida);
  const suUltima = useLaToma(token, ultima?.id ?? null, sesionPerdida);
  const { guardando, seguirDespues, registrar, traer } = useGuardarLaToma(token, personaId, sesionPerdida);

  /** Lo que se leyó al entrar. Hasta que llega no hay mesa; después no cambia, aunque se vuelva a leer. */
  const [leidoAlEntrar, setLeidoAlEntrar] = useState<{ readonly sus: ParaLaMesa; readonly entera: EvaluacionAntropometricaApi | null } | null>(null);
  // Lo que quedó de una visita anterior se ve un instante, antes de que se vuelva a pedir: con eso no se arma nada.
  const [deAntes] = useState([paraEmpezar.lectura, suUltima.lectura]);
  const [mesa, setMesa] = useState<LoDeLaMesa | null>(null);
  /** Lo que hay guardado en BE: con esa versión se guarda la próxima. */
  const [guardada, setGuardada] = useState<EvaluacionAntropometricaApi | null>(null);
  const [firma, setFirma] = useState('');
  const [alla, setAlla] = useState<EvaluacionAntropometricaApi | null>(null);
  /** La misma toma, registrada desde otro lado con otras medidas. */
  const [registradaAlla, setRegistradaAlla] = useState<EvaluacionAntropometricaApi | null>(null);
  const [paraTodos, setParaTodos] = useState<1 | 2>(1);
  const [activo, setActivo] = useState<Lugar | null>(null);
  /** A dónde tiene que ir el foco cuando ya esté dibujado. */
  const [va, setVa] = useState<Lugar | null>(null);
  const [enElCampo, setEnElCampo] = useState(false);
  /** Los que se alejan y ya se contestó que están bien. */
  const [aceptados, setAceptados] = useState<Readonly<Record<string, number>>>({});
  const [preguntado, setPreguntado] = useState<string | null>(null);
  const [seReviso, setSeReviso] = useState(false);
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [falta, setFalta] = useState<LaTomaNoSePudo | null>(null);
  const [sexoDeAca, setSexoDeAca] = useState<Sexo | null>(null);
  const identidadId = useSesion().sesion?.identidadId ?? null;
  /** Lo que quedó escrito y sin guardar de una vez anterior en esta pestaña. Se ofrece; mientras no se decide, no se toca. */
  const [copia, setCopia] = useState<CopiaDeLaMesa | null>(() => (identidadId ? leerLaCopia(identidadId, personaId, Date.now()) : null));

  const sabido = useMemo(() => sexoElegido ?? figuraDeLosMetodos(leido.evolucion) ?? figuraDelSexo(tablero.adviseeProfile?.sex ?? null), [sexoElegido, leido.evolucion, tablero]);
  const sexo = sexoDeAca ?? sabido ?? leido.figura;
  const sexoSabido = sexoDeAca !== null || sabido !== null;
  const conversion = useMemo(() => conQueConversion(leido.medidas), [leido.medidas]);
  const catalogo = useMemo(() => (metodos.lectura.tipo === 'lista' ? metodos.lectura.valor : []), [metodos.lectura]);
  const { sus = null, entera = null } = leidoAlEntrar ?? {};
  const [recien, recienLaUltima] = [deAntes.includes(paraEmpezar.lectura) ? null : paraEmpezar.lectura, deAntes.includes(suUltima.lectura) ? null : suUltima.lectura];
  const listo = recien?.tipo === 'lista' && metodos.lectura.tipo !== 'cargando' && (ultima === null || (recienLaUltima !== null && recienLaUltima.tipo !== 'cargando'));
  if (listo && leidoAlEntrar === null) setLeidoAlEntrar({ sus: recien.valor, entera: recienLaUltima?.tipo === 'lista' ? recienLaUltima.valor : null });
  const admiteDe = (version: string) => loQueAdmite(sus?.protocolos.find((p) => p.versionId === version)?.content);

  // Se arma una vez, con lo que se leyó al entrar: después manda lo que se escribe.
  if (sus && mesa === null) {
    const nueva = nuevaMesa(sus, entera, [...(ultima?.metricas ?? [])], catalogo, sexo, zona);
    if (nueva) {
      const conLoSuyo = sus.empezada ? desdeLoGuardado(sus.empezada, nueva, admiteDe, zona) : nueva;
      setMesa(conLoSuyo);
      setGuardada(sus.empezada);
      setFirma(laFirma(conLoSuyo));
    }
  }

  const admite = useMemo(() => loQueAdmite(sus?.protocolos.find((p) => p.versionId === mesa?.protocolo)?.content), [sus, mesa?.protocolo]);
  const renglones = useMemo(() => (mesa ? losRenglones(mesa, admite) : []), [mesa, admite]);
  const valores = useMemo(() => (mesa ? losValores(mesa, renglones) : {}), [mesa, renglones]);
  const siguen = useMemo(() => {
    const deSiempre = lasDe(leido.medidas, 'calculos').map((m) => m.clave);
    return lasQueSeSiguen(deSiempre.length > 0 ? deSiempre : catalogo.filter((m) => sus?.metodosDeSiempre.includes(m.methodId)).map((m) => m.output.metric), catalogo, { sexo, conversion });
  }, [leido.medidas, catalogo, sus, sexo, conversion]);

  // La mesa llega con el foco en lo primero que falta.
  const hayMesa = mesa !== null;
  useEffect(() => {
    if (hayMesa) setVa((v) => v ?? { clave: '', vez: 0 });
  }, [hayMesa]);
  // Lo escrito y sin guardar se copia en la pestaña. Con lo guardado al día, o sin nada escrito, no queda copia.
  const paraCopiar = mesa && copia === null && laFirma(mesa) !== firma && tieneAlgo(mesa) ? mesa : null;
  const seCopia = mesa !== null && copia === null;
  useEffect(() => {
    if (!identidadId || !seCopia) return;
    if (paraCopiar) guardarLaCopia(identidadId, personaId, { mesa: paraCopiar, cuando: new Date().toISOString(), base: guardada ? { id: guardada.evaluationId, version: String(guardada.version) } : null });
    else borrarLaCopia(identidadId, personaId);
  }, [identidadId, personaId, seCopia, paraCopiar, guardada]);
  const soltarLaCopia = () => {
    if (identidadId) borrarLaCopia(identidadId, personaId);
  };
  // Mientras no se decide qué hacer con lo que quedó, la mesa muestra lo guardado y no se escribe: así lo nuevo no queda sin copia ni lo
  // pisa «Seguir con eso».
  const sinDecidir = copia !== null;
  const distinto = useMemo(() => (copia && mesa ? loDistinto(copia.mesa, mesa) : null), [copia, mesa]);
  // Una copia igual a lo guardado no ofrece nada: el guardado llegó y lo que se cortó fue la respuesta.
  const copiaDeMas = distinto !== null && distinto.medidas.length === 0 && !distinto.algoMas;
  useEffect(() => {
    if (!copiaDeMas) return;
    if (identidadId) borrarLaCopia(identidadId, personaId);
    setCopia(null);
  }, [copiaDeMas, identidadId, personaId]);
  const quedo = (como: ComoQuedo) => {
    soltarLaCopia();
    alQuedar(como);
  };
  const primero = mesa ? (renglones.find((r) => loQueVale(mesa.escritos[r.clave], r.grupo).valor === null) ?? renglones[0]) : undefined;
  const elCampo = (l: Lugar): string => `${raiz}-${l.clave.replace(/[^\w-]/g, '_')}-${l.vez}`;
  useEffect(() => {
    if (!va) return;
    const a = va.clave === '' ? (primero ? { clave: primero.clave, vez: 0 } : null) : va;
    if (a) document.getElementById(elCampo(a))?.focus();
    // Solo cuando se pide ir: escribir no mueve el foco.
  }, [va]);

  const titulo = guardada ? 'Seguir la toma' : 'Nueva toma';
  if (!mesa) {
    const falla = recien?.tipo === 'falla' ? recien.motivo : null;
    return (
      <div className="be-tomanueva">
        <Ventana titulo={titulo} ancho="grande" alCerrar={() => alCerrar(false)}>
          {falla ? <Falla texto={textoDelPorQue(falla, 'lo que hace falta para cargarla')} reintentar={paraEmpezar.releer} /> : sus ? <Falla texto="No hay ningún protocolo vigente con el que cargar una toma." /> : <LaMesaQueViene />}
        </Ventana>
      </div>
    );
  }

  const cambiar = (como: (m: LoDeLaMesa) => LoDeLaMesa) => {
    if (!sinDecidir) setMesa((m) => m && como(m));
  };
  const momento = elInstante(mesa.dia, mesa.hora, zona);
  const laEdad = laUltimaEdad(leido.evolucion, momento);
  const antesDe = (r: Renglon): Antes | null => {
    return r.clave === 'edad' ? laEdad : laVezPasada(leido.medidas, r.metrica, laUnidad(mesa, r), momento);
  };
  const propuesta = edadPropuesta(laEdad ? { edad: laEdad.valor, fecha: laEdad.dia } : null, mesa.dia);

  const vecesDe = (clave: string, enCurso: Lugar | null = enElCampo ? activo : null): number => {
    const r = renglones.find((x) => x.clave === clave);
    return r ? cuantasVeces(mesa, r, paraTodos, enCurso) : 0;
  };
  const escribir = ({ clave, vez }: Lugar, texto: string) => {
    setFalta(null);
    cambiar((m) => {
      const suyas = [...(m.escritos[clave] ?? [])];
      while (suyas.length <= vez) suyas.push('');
      suyas[vez] = texto;
      return { ...m, escritos: { ...m.escritos, [clave]: suyas } };
    });
  };
  const ir = (a: Lugar) => {
    setActivo(a);
    setVa({ ...a });
  };
  /** Lo que se pregunta de un número que llama la atención, y cómo se dice en la lista antes de registrar. */
  const loQueSeAleja = (r: Renglon): { readonly pregunta: string; readonly dice: string } | null => {
    const { valor } = loQueVale(mesa.escritos[r.clave], r.grupo);
    if (valor === null || aceptados[r.clave] === valor) return null;
    const antes = antesDe(r);
    const conUnidad = conSuUnidad(valor, laUnidad(mesa, r));
    if (r.clave === 'edad') {
      const pregunta = loPreguntoDeLaEdad(valor, propuesta && laEdad ? { edad: propuesta.edad, deLaToma: elDiaCivil(laEdad.dia, hoy) } : null);
      return pregunta ? { pregunta, dice: `${conUnidad}${antes ? `; el ${elDiaCivil(antes.dia, hoy)}, ${conSuUnidad(antes.valor, laUnidad(mesa, r))}` : ''}` } : null;
    }
    return antes && seAleja(valor, antes.valor) ? { pregunta: loPregunta(valor, laUnidad(mesa, r), antes.valor), dice: `${conUnidad}; antes, ${conSuUnidad(antes.valor, laUnidad(mesa, r))}` } : null;
  };
  const aceptar = (r: Renglon) => {
    const { valor } = loQueVale(mesa.escritos[r.clave], r.grupo);
    if (valor !== null) setAceptados((a) => ({ ...a, [r.clave]: valor }));
  };
  const alTeclear = (e: KeyboardEvent<HTMLInputElement>, r: Renglon, vez: number) => {
    const paso = e.key === 'Enter' ? (e.shiftKey ? -1 : 1) : e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (paso === 0 || e.nativeEvent.isComposing) return;
    e.preventDefault();
    // Con la tecla apretada se pasarían todas las medidas de largo.
    if (e.repeat && e.key === 'Enter') return;
    if (e.key === 'Enter' && paso === 1 && loQueSeAleja(r)) {
      if (preguntado !== r.clave) return setPreguntado(r.clave);
      aceptar(r);
    }
    setPreguntado(null);
    const orden = elOrden(renglones, (c) => vecesDe(c, null));
    const sigue = orden[orden.findIndex((l) => l.clave === r.clave && l.vez === vez) + paso];
    if (sigue) return ir(sigue);
    if (paso === 1) document.getElementById(`${raiz}-registrar`)?.focus();
  };

  const contenido = elContenido(mesa, renglones, zona);
  const cuantas = contenido.directMeasurements.length;
  const hayAlgo = cuantas > 0 || mesa.contexto.trim() !== '' || Object.values(mesa.escritos).some((v) => v.some((x) => x.trim() !== ''));
  const sinGuardar = falta?.enDuda || (laFirma(mesa) !== firma && (hayAlgo || guardada !== null));

  /** Lo que frena antes de mandar: algo que no se entiende, una fecha que todavía no llegó o nada medido. */
  const seFrena = (vacia: string): boolean => {
    setSeReviso(true);
    setFalta(null);
    const mal = renglones.flatMap((r) => {
      const f = loQueVale(mesa.escritos[r.clave], r.grupo).falta;
      return f ? [{ clave: r.clave, vez: f.vez }] : [];
    })[0];
    if (mal) {
      ir(mal);
      return true;
    }
    if (esFutura(mesa, zona, Date.now())) {
      setAbierta('datos');
      return true;
    }
    if (cuantas === 0) {
      setFalta({ noSePudo: vacia });
      return true;
    }
    return false;
  };
  const recibir = (r: Awaited<ReturnType<typeof seguirDespues>>) => {
    if (!r) return;
    if ('registrada' in r) return quedo(r);
    if ('alla' in r) {
      setAbierta(null);
      return setAlla(r.alla);
    }
    if ('registradaAlla' in r) {
      setAbierta(null);
      setAlla(null);
      return setRegistradaAlla(r.registradaAlla);
    }
    if ('noSePudo' in r) {
      setFalta(r);
      if (r.guardada) {
        setGuardada(r.guardada);
        setFirma(laFirma(mesa));
      }
      if (r.campo === 'momento') setAbierta('datos');
      return;
    }
    quedo({ paraDespues: r.guardada.measurements.length });
  };
  const dejarla = async () => {
    if (guardando || sinDecidir || seFrena(COPY_ANTROPOMETRIA.sinMedicionesParaGuardar)) return;
    recibir(await seguirDespues(guardada, contenido));
  };
  const alRegistrar = () => {
    if (!guardando && !sinDecidir && !seFrena(COPY_ANTROPOMETRIA.sinContenidoRegistrable)) setAbierta('registrar');
  };
  const cual = renglones.find((r) => r.clave === activo?.clave) ?? primero;
  const { protocolos } = sus!;
  const completa = laMasCompleta(leido.tomas, mesa.elegidas, mesa.dia);
  const leFaltan = completa?.medidas.filter((m) => !mesa.elegidas.includes(m)).length ?? 0;
  // Las empezadas que no son la que está en la mesa. Al dejar de seguir una empezada, ya no se sabe cuáles quedan.
  const otras = guardada ? [...sus!.otrasEmpezadas, ...(sus!.empezada ? [sus!.empezada] : [])].filter((o) => o.evaluationId !== guardada.evaluationId) : [];
  const cuando = (iso: string): string => {
    const { dia, hora } = elMomentoDe(iso, zona);
    return `${dia === hoy ? 'hoy' : elDiaCivil(dia, hoy)}, ${hora}`;
  };
  const seguirLaOtra = async (tomaId: string) => {
    if (guardando || sinDecidir) return;
    setFalta(null);
    const r = await traer(tomaId);
    if (!r) return;
    if ('noSePudo' in r) return setFalta(r);
    const suya = desdeLoGuardado(r.guardada, { ...mesa, unidades: {}, otras: [], escritos: {} }, admiteDe, zona);
    setMesa(suya);
    setGuardada(r.guardada);
    setFirma(laFirma(suya));
    setAceptados({});
    setSeReviso(false);
    setVa({ clave: '', vez: 0 });
  };
  const mismoProtocolo = entera === null || entera.measurements[0]?.protocol.protocolVersionId === mesa.protocolo;
  /** Los renglones de lo que quedó copiado, para decir sus medidas por el nombre. */
  const deLaCopia = copia ? losRenglones(copia.mesa, admiteDe(protocolos.some((p) => p.versionId === copia.mesa.protocolo) ? copia.mesa.protocolo : mesa.protocolo)) : [];

  return (
    <>
      <div className="be-tomanueva">
        <Ventana
          titulo={titulo}
          bajada={`${ultima && mesa.elegidas.length > 0 ? `En el orden en que se toman. «Antes» es la vez pasada` : 'En el orden en que se toman'}. Con Enter pasás a la siguiente.`}
          ancho="grande"
          enviando={guardando}
          sinGuardar={sinGuardar ? 'la toma' : null}
          enDuda={falta?.enDuda ?? false}
          alCerrar={() => {
            // Se cierra a propósito (si había algo sin guardar, la ventana ya preguntó): la copia no hace falta.
            if (copia === null) soltarLaCopia();
            alCerrar(falta?.enDuda ?? false);
          }}
          pie={
            <>
              <p className="be-nota be-tomanueva__pie">Podés registrar con lo que tengas. Lo que falte se dice; no se inventa.</p>
              <Cancelar />
              <button type="button" className="be-boton be-boton--quieto" aria-disabled={guardando || sinDecidir || undefined} onClick={() => void dejarla()}>
                {guardando && abierta === null ? 'Guardando…' : 'Seguir después'}
              </button>
              <button id={`${raiz}-registrar`} type="button" className="be-boton" aria-haspopup="dialog" aria-disabled={guardando || sinDecidir || undefined} onClick={alRegistrar}>
                {COPY_ANTROPOMETRIA.registrarEvaluacion}
              </button>
            </>
          }
        >
          {falta && abierta === null ? <Falla texto={falta.noSePudo} alCerrar={falta.enDuda ? undefined : () => setFalta(null)} /> : null}
          {copia && distinto && !copiaDeMas ? (
            <div className="be-aparte" role="alert">
              <p>
                Quedó sin guardar lo que estabas cargando {cuando(copia.cuando)}: {loQueQuedo(distinto.medidas, (clave) => deLaCopia.find((r) => r.clave === clave)?.nombre ?? clave, guardada !== null)}. Elegí qué hacer con eso para seguir cargando: mientras tanto se ve {guardada ? 'lo guardado' : 'la mesa vacía'}.
                {(copia.base?.id ?? null) !== (guardada?.evaluationId ?? null)
                  ? ` La toma sobre la que escribías ya no es la que está empezada: si seguís con lo de antes, se guarda ${guardada ? 'sobre la que hay ahora' : 'como una toma nueva'}.`
                  : (copia.base?.version ?? null) !== (guardada ? String(guardada.version) : null)
                    ? ' Desde entonces esta toma se guardó desde otro lado: si seguís con lo de antes, al guardar queda eso.'
                    : ''}
              </p>
              <button
                type="button"
                className="be-boton be-boton--secundario be-boton--compacto"
                onClick={() => {
                  // Con un protocolo que ya no se puede usar, se sigue con el de ahora: lo escrito es lo mismo.
                  setMesa(protocolos.some((p) => p.versionId === copia.mesa.protocolo) ? copia.mesa : { ...copia.mesa, protocolo: mesa.protocolo });
                  setCopia(null);
                  setAceptados({});
                  setSeReviso(false);
                  setVa({ clave: '', vez: 0 });
                }}
              >
                Seguir con eso
              </button>
              <button
                type="button"
                className="be-boton be-boton--quieto be-boton--compacto"
                onClick={() => {
                  soltarLaCopia();
                  setCopia(null);
                }}
              >
                Descartarlo
              </button>
            </div>
          ) : null}
          {alla ? (
            <div className="be-aparte" role="alert">
              <p>
                Mientras la cargabas, esta toma se guardó desde otro lado, con {alla.measurements.length === 1 ? '1 medida' : `${alla.measurements.length} medidas`}. No se pisó nada: elegí con cuál seguir.
              </p>
              <button
                type="button"
                className="be-boton be-boton--secundario be-boton--compacto"
                onClick={() => {
                  const deAlla = desdeLoGuardado(alla, mesa, admiteDe, zona);
                  setMesa(deAlla);
                  setGuardada(alla);
                  setFirma(laFirma(deAlla));
                  setAlla(null);
                }}
              >
                Traer la de allá
              </button>
              <button
                type="button"
                className="be-boton be-boton--secundario be-boton--compacto"
                onClick={() => {
                  setGuardada(alla);
                  setAlla(null);
                }}
              >
                Seguir con esta
              </button>
            </div>
          ) : null}
          {registradaAlla ? (
            <div className="be-aparte" role="alert">
              <p>
                Esta toma ya se registró desde otro lado, con {registradaAlla.measurements.length === 1 ? '1 medida' : `${registradaAlla.measurements.length} medidas`}, y no es igual a la de acá. Lo que escribiste no se guardó: sigue en esta pantalla.
              </p>
              <button
                type="button"
                className="be-boton be-boton--secundario be-boton--compacto"
                onClick={() => {
                  // Es otra: se crea una nueva, y hasta entonces no hay nada guardado.
                  setGuardada(null);
                  setFirma('');
                  setRegistradaAlla(null);
                }}
              >
                Seguir con esta como otra toma
              </button>
              <button type="button" className="be-boton be-boton--quieto be-boton--compacto" onClick={() => quedo({ deAlla: registradaAlla.evaluationId })}>
                Dejar esto y ver la registrada
              </button>
            </div>
          ) : null}
          {otras.length > 0 && !alla && !registradaAlla ? (
            <div className="be-aparte">
              <p>
                {otras.length === 1 ? 'Hay otra toma empezada y sin registrar.' : `Hay otras ${otras.length} tomas empezadas y sin registrar.`}
                {sinGuardar ? ' Para pasar a esa, dejá esta con «Seguir después».' : ''}
              </p>
              {sinGuardar
                ? null
                : otras.map((o) => (
                    <button key={o.evaluationId} type="button" className="be-boton be-boton--secundario be-boton--compacto" aria-disabled={guardando || undefined} onClick={() => void seguirLaOtra(o.evaluationId)}>
                      Seguir la de {cuando(o.occurredAt)}
                    </button>
                  ))}
            </div>
          ) : null}
          <div className="be-tomanueva__mesa">
            <AlLado
              leido={leido}
              mesa={mesa}
              renglones={renglones}
              valores={valores}
              cual={cual ? { renglon: cual, antes: antesDe(cual), veces: vecesDe(cual.clave) } : null}
              propuesta={propuesta}
              siguen={siguen}
              ecuaciones={{ sexo, conversion }}
              sexoSabido={sexoSabido}
              cuandoFue={`${mesa.dia === hoy ? 'hoy' : elDiaCivil(mesa.dia, hoy)}, ${mesa.hora}`}
              paraTodos={paraTodos}
              otroProtocolo={!mismoProtocolo}
              alMedir={(n) => {
                setParaTodos(n);
                if (n === 1) cambiar((m) => ({ ...m, escritos: sinLosVacios(m.escritos) }));
              }}
              alTocar={(clave) => ir({ clave, vez: 0 })}
              alCambiarLaUnidad={(clave, unidad) => cambiar((m) => ({ ...m, unidades: { ...m.unidades, [clave]: unidad } }))}
              alMedirOtraVez={(clave) => {
                const vez = Math.max(vecesDe(clave), mesa.escritos[clave]?.length ?? 1);
                cambiar((m) => ({ ...m, escritos: { ...m.escritos, [clave]: [...Array.from({ length: vez }, (_, i) => m.escritos[clave]?.[i] ?? ''), ''] } }));
                ir({ clave, vez });
              }}
              alAbrir={setAbierta}
            />
            <div className="be-tomanueva__medidas">
              {completa ? (
                <div className="be-tomanueva__completa">
                  <p className="be-nota">En la última se midió menos que en otras.</p>
                  <button
                    type="button"
                    className="be-boton be-boton--secundario be-boton--compacto"
                    onClick={() => {
                      cambiar((m) => ({ ...m, elegidas: [...new Set([...m.elegidas, ...completa.medidas])] }));
                      // El botón se va: el foco sigue en lo primero que falta.
                      setVa({ clave: '', vez: 0 });
                    }}
                  >
                    Medir lo del {elDiaCivil(completa.toma.dia, hoy)} ({leFaltan} más)
                  </button>
                </div>
              ) : null}
              {GRUPOS.map((g) => (
                <GrupoDeRenglones
                  key={g}
                  grupo={g}
                  paraTodos={paraTodos}
                  renglones={renglones.filter((r) => r.grupo === g)}
                  de={(r) => {
                    const vale = loQueVale(mesa.escritos[r.clave], r.grupo);
                    const seAleja = loQueSeAleja(r);
                    const escribiendo = enElCampo && activo?.clave === r.clave;
                    return {
                      escritos: mesa.escritos[r.clave] ?? [],
                      unidad: laUnidad(mesa, r),
                      veces: vecesDe(r.clave),
                      vale,
                      antes: antesDe(r),
                      seResta: mismoProtocolo,
                      hayTomas: ultima !== null,
                      falta: vale.falta && (seReviso || !escribiendo) ? vale.falta : null,
                      pregunta: seAleja && (preguntado === r.clave || !escribiendo) ? seAleja.pregunta : null,
                      propone: r.clave === 'edad' && vale.valor === null && !vale.falta && propuesta ? propuesta.edad : null,
                    };
                  }}
                  activa={cual?.clave ?? null}
                  idDe={elCampo}
                  deshabilitado={guardando || sinDecidir}
                  alEscribir={escribir}
                  alEntrar={(l) => {
                    setActivo(l);
                    setEnElCampo(true);
                  }}
                  alSalir={() => {
                    setEnElCampo(false);
                    setPreguntado(null);
                  }}
                  alTeclear={alTeclear}
                  alAceptar={aceptar}
                  alVerDonde={(clave) => {
                    setActivo({ clave, vez: 0 });
                    setAbierta('donde');
                  }}
                />
              ))}
              {leido.hayDeOtros ? <p className="be-nota">{COPY_DESDE_EL_INICIO.parcial.replace('en la tabla', 'en estos números')}</p> : null}
            </div>
          </div>
        </Ventana>
      </div>
      {abierta === 'que-se-mide' ? (
        <QueSeMide
          mesa={mesa}
          admiteDe={admiteDe}
          protocolos={protocolos}
          deLaAnterior={lasDelCatalogo([...(ultima?.metricas ?? [])])}
          otroQueAntes={(version) => entera !== null && entera.measurements[0]?.protocol.protocolVersionId !== version}
          sexo={sexo}
          alUsar={(nuevo) => {
            setAbierta(null);
            cambiar((m) => ({ ...(nuevo.protocolo === m.protocolo ? m : conOtroProtocolo(m, nuevo.protocolo, admiteDe(m.protocolo), admiteDe(nuevo.protocolo))), elegidas: nuevo.elegidas, ...(nuevo.otras ? { otras: nuevo.otras } : {}) }));
          }}
          alCerrar={() => setAbierta(null)}
        />
      ) : null}
      {abierta === 'datos' ? (
        <DatosDeLaToma
          mesa={mesa}
          diasConToma={leido.tomas.map((t) => t.dia)}
          leido={leido}
          error={falta?.campo === 'momento' ? falta.noSePudo : seReviso && esFutura(mesa, zona, Date.now()) ? FECHA_DE_TOMA_FUTURA : null}
          alUsar={(datos) => {
            setAbierta(null);
            setFalta(null);
            cambiar((m) => ({ ...m, ...datos }));
          }}
          alCerrar={() => setAbierta(null)}
        />
      ) : null}
      {abierta === 'todo' ? <TodoLoQueVaSaliendo valores={valores} siguen={siguen} ecuaciones={{ sexo, conversion }} sexoSabido={sexoSabido} alElegirElSexo={setSexoDeAca} alCerrar={() => setAbierta(null)} /> : null}
      {abierta === 'donde' && cual ? <DondeSeMide leido={leido} renglon={cual} antes={antesDe(cual)} unidad={laUnidad(mesa, cual)} alVerComo={() => setAbierta('como')} alCerrar={() => setAbierta(null)} /> : null}
      {abierta === 'como' && cual ? <ComoSeToma clave={cual.metrica} alCerrar={() => setAbierta(null)} /> : null}
      {abierta === 'registrar' ? (
        <RegistrarLaToma
          cuando={`${mesa.dia === hoy ? 'hoy' : `el ${elDiaCivil(mesa.dia, hoy)}`}, ${mesa.hora}`}
          cuantas={cuantas}
          sinMedir={renglones.filter((r) => loQueVale(mesa.escritos[r.clave], r.grupo).valor === null)}
          seAlejan={renglones.flatMap((r) => {
            const suyo = loQueSeAleja(r);
            return suyo ? [{ renglon: r, dice: suyo.dice }] : [];
          })}
          conRepeticiones={Object.values(mesa.escritos).some((v) => v.filter((x) => x.trim() !== '').length > 1)}
          valores={valores}
          ecuaciones={{ sexo, conversion }}
          sexoSabido={sexoSabido}
          alElegirElSexo={setSexoDeAca}
          siguen={siguen}
          venianDeAntes={lasDe(leido.medidas, 'calculos').length > 0}
          catalogo={catalogo}
          catalogoSeLeyo={metodos.lectura.tipo === 'lista'}
          guardando={guardando}
          falta={falta}
          alRegistrar={async (cuales) => {
            setFalta(null);
            recibir(await registrar(guardada, contenido, cuales));
          }}
          alCerrar={() => setAbierta(null)}
        />
      ) : null}
    </>
  );
}

function LaMesaQueViene() {
  return (
    <div className="be-tomanueva__que-viene" role="status" aria-busy="true">
      <span className="visualmente-oculto">Preparando la mesa…</span>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="be-espera" aria-hidden="true" />
      ))}
    </div>
  );
}
