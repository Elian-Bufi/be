/**
 * «Mis hábitos», en la versión nueva: lo que la persona contó de su sueño, su día y su semana, quiénes lo ven y quién pidió
 * verlo. Las reglas son las de siempre (`../../habitos-en-el-telefono.ts`, con sus pruebas).
 *
 * - **Se cambia tocando,** como en un formulario respondido: la respuesta se abre en su hoja y abajo aparece «Guardar». La
 *   primera vez se cuentan de a una pregunta.
 * - **Lo que pide otra persona va primero, en ámbar,** con dos respuestas del mismo peso. El «Sí» muestra antes el texto que
 *   se acepta, por capas (DL-246).
 * - Nada es obligatorio, y la historia la ve solo la persona.
 */
import { COPY, COPY_ANTROPOMETRIA, COPY_FORMULARIOS, COPY_HABITOS, partesDelFormulario, SOLICITUD_DE_MIS_HABITOS, type CompartirHabitosRequest, type ProfesionalParaHabitos, type Resultado, type VersionDeHabitos } from '@be/domain';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useCambiosSinGuardar } from '../../cambios-sin-guardar';
import { useAccionConfirmada } from '../../dialogo';
import { dia } from '../../formato';
import { armarRespuestas, BORRADOR_VACIO, borradorDeRespuestas, camposQueSeVen, mismoBorrador, problemasAntesDeEnviar, rechazoV2, reducirBorrador, type EventoDeBorrador } from '../../formulario-v2';
import {
  aQuienesPreguntarSinPedido,
  areasEnPalabras,
  elSiPideElTexto,
  estadoEnPalabras,
  exitoDeCompartir,
  exitoDeLaRespuesta,
  marcadosAlCambiar,
  marcadosAlCompartir,
  ofrecidosAlCompartir,
  paraQueLeSirven,
  pedidoDeCompartir,
  pedidoEnviable,
  pedidosEnOrden,
  pideElTexto,
  quienesLosReciben,
  rechazoDeCompartir,
  rechazoDeLaRespuesta,
  respuestaAlPedido,
  seAvisaQueSoloElLosVe,
  type ActoDeCompartir,
  type MisHabitos,
  type PedidoDeAcceso,
  type RespuestaAUnPedido,
} from '../../habitos-en-el-telefono';
import { falloDe, useClaveDeIntento, type Fallo } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Interruptor } from '../campo';
import { HojaDeConfirmacion } from '../confirmar';
import { Hoja } from '../hoja';
import { faltaElA3, NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { Avatar } from '../perfil/avatar';
import { TextoLegal } from '../perfil/texto-legal';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useCambiarUna } from './cambiar-una';
import type { FormularioEnCurso } from './la-pregunta';
import { cambiosEntre, claveDelPaso, pasosDelFormulario, respuestasParaTocar } from './recorrido';
import { ListaDeRespuestas } from './respuestas';
import { UnaPorUna } from './una-por-una';

const A = COPY_HABITOS.apk;

interface Comun {
  readonly d: MisHabitos;
  readonly token: string;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly avisar: (tipo: 'exito' | 'info', texto: string) => void;
  readonly releer: () => void;
}

export function PantallaDeMisHabitosNueva({ token, salir, ir, subir }: { token: string; salir: (m: Salida) => void; ir: Ir; subir: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const habitos = useLecturaRecordada(token, 'mis-habitos', useCallback(() => api.misHabitos(token), [token]), sesionPerdida);
  const pedidos = useLecturaRecordada(token, 'pedidos-de-acceso', useCallback(() => api.pedidosDeAccesoAMisHabitos(token), [token]), sesionPerdida);
  const [aviso, setAviso] = useState<{ readonly tipo: 'exito' | 'info'; readonly texto: string; readonly n: number } | null>(null);
  const cargar = habitos.cargar;
  const cargarPedidos = pedidos.cargar;
  const releer = useCallback(() => {
    void cargar();
    void cargarPedidos();
  }, [cargar, cargarPedidos]);
  const avisar = useCallback(
    (tipo: 'exito' | 'info', texto: string) => {
      setAviso((a) => ({ tipo, texto, n: (a?.n ?? 0) + 1 }));
      subir();
    },
    [subir],
  );
  useTituloFijo(A.titulo, true);
  useAyudaDeLaPantalla(null);
  const { r } = habitos;
  if (r === null) return <Verificando />;
  if (!r.ok)
    return faltaElA3(r) ? (
      <Aviso titulo={COPY_FORMULARIOS.necesitaA3} icono="candado">
        <Boton texto={COPY_ANTROPOMETRIA.irAPrivacidad} tipo="principal" alTocar={() => ir({ nombre: 'privacidad' })} />
      </Aviso>
    ) : (
      <NoSePudo falla={r} reintentar={releer} />
    );
  const comun: Comun = { d: r.datos.data, token, sesionPerdida, avisar, releer };
  const esperando = pedidos.r?.ok ? pedidosEnOrden(pedidos.r.datos.data) : [];
  return (
    <LoQueContaste
      {...comun}
      subir={subir}
      arriba={
        <>
          <SinActualizar visible={habitos.sinActualizar} reintentar={releer} />
          {aviso ? (
            <View key={aviso.n} accessibilityLiveRegion="polite">
              <Aviso titulo={aviso.texto} icono={aviso.tipo === 'exito' ? 'tilde' : 'info'} />
            </View>
          ) : null}
        </>
      }
      preguntas={
        <>
          {esperando.map((p) => (
            <UnPedido key={p.accessRequestId} {...comun} pedido={p} />
          ))}
          {/* Quien pidió verlos ya tiene su pregunta en el pedido: no se le pregunta dos veces. */}
          {aQuienesPreguntarSinPedido(comun.d, esperando).map((p) => (
            <UnoNuevo key={p.professional.identityId} {...comun} p={p} />
          ))}
        </>
      }
      abajo={<QuienesLosVen {...comun} />}
    />
  );
}

// ─── Lo que contó: se lee, se toca y se guarda (API-HBT-01 y 02) ────────────────────────────────────

function LoQueContaste({ d, token, sesionPerdida, avisar, releer, subir, arriba, preguntas, abajo }: Comun & { readonly subir: () => void; readonly arriba: ReactNode; readonly preguntas: ReactNode; readonly abajo: ReactNode }) {
  const version = d.current?.version ?? null;
  // La lectura llega con objetos nuevos en cada dibujo: lo vigente cambia cuando cambia su versión.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const vigente = useMemo(() => ({ secciones: [d.section], base: borradorDeRespuestas([d.section], d.current?.answers ?? []), respuestas: d.current?.answers ?? [] }), [version]);
  const { secciones, base } = vigente;
  const [borrador, despachar] = useReducer(reducirBorrador, base);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [problema, setProblema] = useState<{ readonly titulo: string; readonly lineas: readonly string[]; readonly incierto: boolean } | null>(null);
  const [enviando, setEnviando] = useState(false);
  /** La primera vez, de a una: el paso que se ve. */
  const [contando, setContando] = useState<string | null>(null);
  const clave = useClaveDeIntento();
  const enCurso = useRef(false);
  const guardado = useRef(false);

  // Entró otra versión. Si no había nada propio, o es la que se acaba de guardar, se muestra esa; si no, lo escrito queda y
  // se compara con la nueva.
  const baseAnterior = useRef(base);
  useEffect(() => {
    if (baseAnterior.current === base) return;
    if (guardado.current || mismoBorrador(borrador, baseAnterior.current)) despachar({ tipo: 'cargar', valores: base });
    guardado.current = false;
    baseAnterior.current = base;
  }, [base, borrador]);

  const respuestas = armarRespuestas(secciones, SOLICITUD_DE_MIS_HABITOS, borrador).respuestas;
  const cambios = cambiosEntre(secciones, vigente.respuestas, respuestas);
  useCambiosSinGuardar(cambios.length > 0 ? 'tus hábitos' : null);

  const limpiarError = (fieldCode: string) => setErrores((e) => (Object.keys(e).some((k) => k === fieldCode || k.startsWith(`${fieldCode}/`)) ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== fieldCode && !k.startsWith(`${fieldCode}/`))) : e));
  const editar = (ev: EventoDeBorrador) => {
    // Cambiar algo después de un resultado incierto es otro intento: la clave anterior no se reusa con otro pedido.
    if (problema?.incierto) clave.descartar();
    if (problema) setProblema(null);
    despachar(ev);
  };
  const partes = partesDelFormulario(secciones, SOLICITUD_DE_MIS_HABITOS);
  const f: FormularioEnCurso = { secciones, solicitud: SOLICITUD_DE_MIS_HABITOS, partes, borrador, respuestas, errores, editar, limpiarError, ponerErrores: setErrores };
  const una = useCambiarUna(f);
  const pasos = pasosDelFormulario(partes, camposQueSeVen(secciones, SOLICITUD_DE_MIS_HABITOS, borrador), null);

  const descartar = () => {
    despachar({ tipo: 'cargar', valores: base });
    setErrores({});
    setProblema(null);
    clave.descartar();
  };

  async function guardar() {
    if (enCurso.current) return;
    const armadas = armarRespuestas(secciones, SOLICITUD_DE_MIS_HABITOS, borrador);
    const antes = problemasAntesDeEnviar(secciones, SOLICITUD_DE_MIS_HABITOS, armadas);
    if (antes) {
      setErrores({ ...antes.errores });
      setProblema({ titulo: antes.titulo, lineas: antes.lineas, incierto: false });
      return subir();
    }
    enCurso.current = true;
    setEnviando(true);
    setProblema(null);
    const r = await api.registrarMisHabitos(token, { expectedVersion: version, answers: [...armadas.respuestas] }, clave.actual());
    enCurso.current = false;
    clave.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r)) return;
    if (r.ok) {
      guardado.current = true;
      avisar('exito', A.guardados);
      return releer();
    }
    if (r.tipo === 'API' && r.codigo === 'VERSION_CONFLICT') {
      avisar('info', A.cambiaronMientras);
      return releer();
    }
    if (faltaElA3(r)) return releer();
    const desenlace = rechazoV2(r, d.section.fields, armadas, { desdePropuesta: false, esCorreccion: false });
    subir();
    if (desenlace?.tipo === 'por-campo') {
      setErrores({ ...desenlace.errores });
      return setProblema({ titulo: desenlace.resumen, lineas: desenlace.lineas, incierto: false });
    }
    if (desenlace?.tipo === 'dato-no-aceptado') return setProblema({ titulo: desenlace.mensaje, lineas: [], incierto: false });
    const fallo = falloDe(r);
    setProblema({ titulo: fallo.mensaje, lineas: [], incierto: fallo.tipo === 'incierto' });
  }

  const vacio = d.current === null && respuestas.length === 0;
  /** Recién contados y sin guardar: primero lo suyo, y a quién mostrárselo después. */
  const recienContados = d.current === null && !vacio;
  const irA = (paso: string | null) => {
    setContando(paso);
    subir();
  };
  usePieDeLaPantalla(
    contando !== null || cambios.length === 0
      ? null
      : {
          nota: d.current ? (cambios.length === 1 ? 'Cambiaste 1 respuesta' : `Cambiaste ${cambios.length} respuestas`) : null,
          botones: [
            { texto: 'Descartar', deshabilitado: enviando },
            { texto: problema?.incierto ? COPY.reintentar : 'Guardar', etiqueta: A.guardar, ocupado: enviando },
          ],
        },
    [descartar, () => void guardar()],
  );
  if (contando !== null)
    return (
      <>
        <UnaPorUna f={f} pasos={pasos} clave={contando} cargadaDesde={null} alCambiar={una.abrir} irA={irA} alTerminar={() => irA(null)} textoDelFinal="Listo" alSalir={() => irA(null)} />
        {una.hoja}
      </>
    );
  return (
    <View style={estilos.pantalla}>
      {arriba}
      {recienContados ? null : preguntas}
      {problema ? <Aviso titulo={problema.titulo} texto={problema.lineas.join('\n') || null} icono="aviso" /> : null}
      <Seccion primera>
        {vacio ? (
          <>
            <Texto clase="lectura" color="tenue">
              {A.sinHabitos}
            </Texto>
            <Boton texto={A.contarlos} tipo="principal" alto="grande" alTocar={() => (pasos[0] ? irA(claveDelPaso(pasos[0])) : undefined)} />
          </>
        ) : (
          <>
            <Texto clase="lectura" color="tenue">
              {d.current ? `${A.vigentesDesde(dia(d.current.recordedAt), d.current.origin)} Tocá lo que haya cambiado.` : 'Así queda lo que contaste. Falta guardarlo.'}
            </Texto>
            <ListaDeRespuestas partes={respuestasParaTocar(secciones, SOLICITUD_DE_MIS_HABITOS, respuestas, d.current ? vigente.respuestas : null)} conTitulos={false} alTocar={una.abrir} />
          </>
        )}
      </Seccion>
      {recienContados ? preguntas : null}
      {abajo}
      {d.history.length > 0 ? <LoDeAntes d={d} /> : null}
      {una.hoja}
    </View>
  );
}

/** Las versiones anteriores, con su fecha y de dónde salieron: las ve solo la persona. */
function LoDeAntes({ d }: { readonly d: MisHabitos }) {
  const [abierta, setAbierta] = useState<VersionDeHabitos | null>(null);
  const [mostrada, setMostrada] = useState<VersionDeHabitos | null>(null);
  return (
    <Seccion titulo={A.historia}>
      <View>
        {d.history.map((v) => (
          <Renglon
            key={v.habitsVersionId}
            titulo={A.versionDe(dia(v.recordedAt), v.origin)}
            alTocar={() => {
              setMostrada(v);
              setAbierta(v);
            }}
          />
        ))}
      </View>
      <Texto clase="nota" color="tenue">
        {A.laHistoriaEsTuya}
      </Texto>
      <Hoja visible={abierta !== null} titulo={mostrada ? A.versionDe(dia(mostrada.recordedAt), mostrada.origin) : ''} alCerrar={() => setAbierta(null)}>
        {mostrada ? <ListaDeRespuestas partes={respuestasParaTocar([d.section], SOLICITUD_DE_MIS_HABITOS, mostrada.answers, null)} conTitulos={false} /> : null}
      </Hoja>
    </Seccion>
  );
}

// ─── El texto que se acepta ───────────────────────────────────────────────────────────

function LoQueSeAcepta({ texto }: { readonly texto: MisHabitos['text'] }) {
  return (
    <View style={estilos.textos}>
      <Texto clase="nota" color="tenue">
        {A.leeAntes}
      </Texto>
      <TextoLegal texto={{ id: texto.id, text: texto.text, textHash: texto.textHash, effectiveFrom: texto.effectiveFrom }} />
      {texto.approval === 'PENDING_APPROVAL' ? (
        <Texto clase="nota" color="tenue">
          {A.textoPropuesto}
        </Texto>
      ) : null}
    </View>
  );
}

const ElError = ({ fallo }: { readonly fallo: Fallo | null }) =>
  fallo ? (
    <Texto clase="nota" color="error" accessibilityRole="alert">
      {fallo.mensaje}
    </Texto>
  ) : null;

// ─── Quién lo pide ────────────────────────────────────────────────────────────────────

/** El marco de lo que espera otra persona: quién es, qué quiere y dos respuestas del mismo peso. */
function LoQueEspera({ token, persona, dice, detalle, si, no, ocupado, fallo, reintentar }: { readonly token: string; readonly persona: { readonly identityId: string; readonly displayName: string }; readonly dice: string; readonly detalle: readonly string[]; readonly si: () => void; readonly no: (() => void) | null; readonly ocupado: 'si' | 'no' | null; readonly fallo: Fallo | null; readonly reintentar: () => void }) {
  return (
    <View style={estilos.espera}>
      <View style={estilos.quien}>
        <Avatar token={token} identidad={persona.identityId} nombre={persona.displayName} diametro={44} />
        <Texto clase="nombre" accessibilityRole="header" style={estilos.crece}>
          {dice}
        </Texto>
      </View>
      {detalle.map((t) => (
        <Texto key={t} clase="nota" color="tenue">
          {t}
        </Texto>
      ))}
      <ElError fallo={fallo} />
      {fallo?.tipo === 'incierto' ? (
        <Boton texto={COPY.reintentar} alTocar={reintentar} ocupado={ocupado !== null} />
      ) : (
        <View style={estilos.dos}>
          <Boton texto={A.pedidoSi} etiqueta={`${A.pedidoSi}: ${persona.displayName}`} alTocar={si} ocupado={ocupado === 'si'} deshabilitado={ocupado !== null} style={estilos.parejo} />
          {no ? <Boton texto={A.pedidoNo} etiqueta={`${A.pedidoNo}: ${persona.displayName}`} alTocar={no} ocupado={ocupado === 'no'} deshabilitado={ocupado !== null} style={estilos.parejo} /> : null}
        </View>
      )}
    </View>
  );
}

function UnPedido({ pedido, ...comun }: Comun & { readonly pedido: PedidoDeAcceso }) {
  const { d, token, sesionPerdida, avisar, releer } = comun;
  const nombre = pedido.professional.displayName;
  const [conTexto, setConTexto] = useState(false);
  const [enviando, setEnviando] = useState<RespuestaAUnPedido | null>(null);
  const [fallo, setFallo] = useState<{ readonly fallo: Fallo; readonly respuesta: RespuestaAUnPedido } | null>(null);
  const clave = useClaveDeIntento();
  const enCurso = useRef(false);
  async function responder(respuesta: RespuestaAUnPedido) {
    if (enCurso.current) return;
    // Otra respuesta que la del intento incierto es otro intento: no reusa la clave.
    if (fallo && fallo.respuesta !== respuesta) clave.descartar();
    enCurso.current = true;
    setEnviando(respuesta);
    setFallo(null);
    const r = await api.responderPedidoDeAcceso(token, pedido.accessRequestId, respuestaAlPedido(d, pedido, respuesta), clave.actual());
    enCurso.current = false;
    clave.registrar(r);
    setEnviando(null);
    if (sesionPerdida(r)) return;
    const motivo = r.ok ? null : rechazoDeLaRespuesta(r, respuesta);
    if (r.ok || motivo || faltaElA3(r)) {
      setConTexto(false);
      if (r.ok) avisar('exito', exitoDeLaRespuesta(pedido, respuesta));
      else if (motivo) avisar('info', motivo);
      return releer();
    }
    setFallo({ fallo: falloDe(r), respuesta });
  }
  return (
    <>
      <LoQueEspera
        token={token}
        persona={pedido.professional}
        dice={A.pedidoDe(nombre, pedido.scope.label)}
        detalle={[`${paraQueLeSirven(pedido)} ${A.pedidoEl(dia(pedido.requestedAt))}`, `${A.loQueVeria} ${A.esTuDecision}`]}
        si={() => (elSiPideElTexto(d, pedido.professional.identityId) ? setConTexto(true) : void responder('si'))}
        no={() => void responder('no')}
        ocupado={enviando}
        fallo={conTexto ? null : (fallo?.fallo ?? null)}
        reintentar={() => (fallo ? void responder(fallo.respuesta) : undefined)}
      />
      <HojaParaAceptar visible={conTexto} titulo={`Compartir tus hábitos con ${nombre}`} d={d} aviso={seAvisaQueSoloElLosVe(d, pedido.professional.identityId) ? A.soloEl(nombre) : null} enviando={enviando !== null} fallo={fallo?.fallo ?? null} alCerrar={() => setConTexto(false)} alAceptar={() => void responder('si')} />
    </>
  );
}

function HojaParaAceptar({ visible, titulo, d, aviso, enviando, fallo, alCerrar, alAceptar }: { readonly visible: boolean; readonly titulo: string; readonly d: MisHabitos; readonly aviso: string | null; readonly enviando: boolean; readonly fallo: Fallo | null; readonly alCerrar: () => void; readonly alAceptar: () => void }) {
  return (
    <Hoja visible={visible} titulo={titulo} alCerrar={() => (enviando ? undefined : alCerrar())} pie={<Boton texto={fallo?.tipo === 'incierto' ? COPY.reintentar : A.aceptoYComparto} tipo="principal" alto="grande" ocupado={enviando} alTocar={alAceptar} />}>
      <Texto clase="lectura">{A.loQueVeria}</Texto>
      {aviso ? <Texto clase="lectura">{aviso}</Texto> : null}
      <Texto clase="nota" color="tenue">
        {A.esTuDecision}
      </Texto>
      <LoQueSeAcepta texto={d.text} />
      <ElError fallo={fallo} />
    </Hoja>
  );
}

// ─── Quiénes los ven (API-HBT-03 y 04) ──────────────────────────────────────────────────

/** Manda con quiénes se comparten, con una clave por intento: si no se sabe si llegó, el reintento manda lo mismo. */
function useEnvioDeCompartir({ d, token, sesionPerdida, avisar, releer, alTerminar }: Comun & { readonly alTerminar: () => void }) {
  const clave = useClaveDeIntento();
  const [enviando, setEnviando] = useState(false);
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const enCurso = useRef(false);
  const ultimo = useRef<{ readonly pedido: CompartirHabitosRequest; readonly acto: ActoDeCompartir } | null>(null);
  const enviar = async (pedido: CompartirHabitosRequest, acto: ActoDeCompartir) => {
    if (enCurso.current) return;
    ultimo.current = { pedido, acto };
    enCurso.current = true;
    setEnviando(true);
    setFallo(null);
    const r = await api.compartirMisHabitos(token, pedido, clave.actual());
    enCurso.current = false;
    clave.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r)) return;
    const motivo = r.ok ? null : rechazoDeCompartir(r);
    if (r.ok || motivo || faltaElA3(r)) {
      alTerminar();
      if (r.ok) avisar('exito', exitoDeCompartir(d, acto));
      else if (motivo) avisar('info', motivo);
      return releer();
    }
    setFallo(falloDe(r));
  };
  return { enviando, fallo, enviar, reintentar: () => (ultimo.current ? void enviar(ultimo.current.pedido, ultimo.current.acto) : undefined), incierto: fallo?.tipo === 'incierto' };
}

/** Un profesional que empezó a acompañarla después de compartir: no los recibe solo, se le pregunta a la persona. */
function UnoNuevo({ p, ...comun }: Comun & { readonly p: ProfesionalParaHabitos }) {
  const { d } = comun;
  const id = p.professional.identityId;
  const [conTexto, setConTexto] = useState(false);
  const [cual, setCual] = useState<'si' | 'no'>('si');
  const envio = useEnvioDeCompartir({ ...comun, alTerminar: () => setConTexto(false) });
  const sumar: ActoDeCompartir = { tipo: 'sumar', profesionalId: id };
  const noSumar: ActoDeCompartir = { tipo: 'no-sumar', profesionalId: id };
  const pedidoSi = pedidoDeCompartir(d, sumar);
  const pedidoNo = pedidoDeCompartir(d, noSumar);
  const mandar = (respuesta: 'si' | 'no') => {
    setCual(respuesta);
    void (respuesta === 'si' ? envio.enviar(pedidoSi, sumar) : envio.enviar(pedidoNo, noSumar));
  };
  return (
    <>
      <LoQueEspera
        token={comun.token}
        persona={p.professional}
        dice={A.nuevoPregunta(p.professional.displayName)}
        detalle={[`${areasEnPalabras(p)}. ${A.nuevoDetalle}`]}
        si={() => (pideElTexto(d, pedidoSi) ? setConTexto(true) : mandar('si'))}
        // Con nadie más que los reciba hoy no hay lista que mandar: no responder también lo deja sin verlos.
        no={pedidoEnviable(pedidoNo) ? () => mandar('no') : null}
        ocupado={envio.enviando ? cual : null}
        fallo={conTexto ? null : envio.fallo}
        reintentar={envio.reintentar}
      />
      <HojaParaAceptar visible={conTexto} titulo={`Compartir tus hábitos con ${p.professional.displayName}`} d={d} aviso={null} enviando={envio.enviando} fallo={envio.fallo} alCerrar={() => setConTexto(false)} alAceptar={() => (envio.incierto ? envio.reintentar() : mandar('si'))} />
    </>
  );
}

function QuienesLosVen(comun: Comun) {
  const { d, token, sesionPerdida, avisar, releer } = comun;
  const [eligiendo, setEligiendo] = useState(false);
  const retiro = useAccionConfirmada({
    sesionPerdida,
    alTerminar: () => {
      avisar('exito', A.dejasteDeCompartir);
      releer();
    },
    alRecargar: releer,
    propios: { VERSION_CONFLICT: { mensaje: A.cambioLaAutorizacion, tipo: 'actualizar' } },
  });
  const activa = d.sharing.status === 'ACTIVE';
  const { version } = d.sharing;
  const ofrecidos = ofrecidosAlCompartir(d);
  return (
    <Seccion titulo={A.quienesLosVen}>
      {activa ? (
        <>
          {quienesLosReciben(d).length === 0 ? (
            <Texto clase="lectura" color="tenue">
              {A.nadieLosVe}
            </Texto>
          ) : null}
          <View>
            {d.professionals.map((p) => (
              <Renglon key={p.professional.identityId} titulo={p.professional.displayName} detalle={`${areasEnPalabras(p)} · ${estadoEnPalabras(p, dia)}`} antes={<Avatar token={token} identidad={p.professional.identityId} nombre={p.professional.displayName} diametro={36} />} />
            ))}
          </View>
          <View style={estilos.dos}>
            <Boton texto={A.cambiarConQuienes} alTocar={() => setEligiendo(true)} style={estilos.parejo} />
            {version ? <Boton texto={A.dejarDeCompartir} tipo="peligro" alTocar={retiro.abrir} style={estilos.parejo} /> : null}
          </View>
        </>
      ) : (
        <>
          <Texto clase="lectura" color="tenue">
            {[d.sharing.status === 'WITHDRAWN' && d.sharing.withdrawnAt ? A.retiradaEl(dia(d.sharing.withdrawnAt)) : null, A.compartirApagado].filter(Boolean).join(' ')}
          </Texto>
          {ofrecidos.length === 0 ? (
            <Texto clase="nota" color="tenue">
              {A.sinProfesionales}
            </Texto>
          ) : (
            <Boton texto={A.compartir} icono="persona" alTocar={() => setEligiendo(true)} />
          )}
        </>
      )}
      <ElegirConQuienes key={`${version ?? ''}:${eligiendo}`} {...comun} visible={eligiendo} tipo={activa ? 'cambiar' : 'compartir'} alCerrar={() => setEligiendo(false)} />
      {version ? (
        <HojaDeConfirmacion
          visible={retiro.visible}
          titulo={A.dejarDeCompartirPregunta}
          texto={A.dejarDeCompartirEfecto}
          textoDeConfirmar={A.siDejarDeCompartir}
          textoMientras={A.retirando}
          enviando={retiro.enviando}
          fallo={retiro.fallo}
          alVolver={retiro.volver}
          alConfirmar={() => void retiro.ejecutar((claveDeIntento) => api.dejarDeCompartirMisHabitos(token, { expectedVersion: version }, claveDeIntento))}
          alActualizar={retiro.actualizar}
        />
      ) : null}
    </Seccion>
  );
}

/** Con quiénes: un interruptor por profesional. Si lo elegido suma a alguien, el texto que se acepta aparece acá mismo. */
function ElegirConQuienes({ visible, tipo, alCerrar, ...comun }: Comun & { readonly visible: boolean; readonly tipo: 'compartir' | 'cambiar'; readonly alCerrar: () => void }) {
  const { d, token } = comun;
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(() => (tipo === 'compartir' ? marcadosAlCompartir(d) : marcadosAlCambiar(d)));
  const envio = useEnvioDeCompartir({ ...comun, alTerminar: alCerrar });
  const lista = tipo === 'compartir' ? ofrecidosAlCompartir(d) : d.professionals;
  const acto: ActoDeCompartir = { tipo, marcados };
  const pedido = pedidoDeCompartir(d, acto);
  const ninguno = pedido.professionalIds.length === 0;
  const conTexto = !ninguno && pideElTexto(d, pedido);
  const quieto = envio.enviando || envio.incierto;
  return (
    <Hoja
      visible={visible}
      titulo={tipo === 'compartir' ? A.compartir : A.cambiarConQuienes}
      alCerrar={() => (envio.enviando ? undefined : alCerrar())}
      pie={<Boton texto={envio.incierto ? COPY.reintentar : conTexto ? A.aceptoYComparto : A.guardarCambios} tipo="principal" alto="grande" ocupado={envio.enviando} deshabilitado={ninguno} alTocar={() => (envio.incierto ? envio.reintentar() : void envio.enviar(pedido, acto))} />}
    >
      <Texto clase="nota" color="tenue">
        {A.compartirQueEs}
      </Texto>
      <View>
        {lista.map((p) => {
          const id = p.professional.identityId;
          return (
            <Interruptor
              key={id}
              texto={p.professional.displayName}
              detalle={[areasEnPalabras(p), p.link === 'PAUSED' ? A.enPausa : null, p.sharing === 'NOT_ASKED' ? A.empezoDespues : null].filter(Boolean).join('. ')}
              prendido={marcados.has(id)}
              // Con el resultado incierto, el reintento tiene que mandar lo mismo.
              deshabilitado={quieto}
              antes={<Avatar token={token} identidad={id} nombre={p.professional.displayName} diametro={36} />}
              alCambiar={(v) =>
                setMarcados((m) => {
                  const nuevo = new Set(m);
                  if (v) nuevo.add(id);
                  else nuevo.delete(id);
                  return nuevo;
                })
              }
            />
          );
        })}
      </View>
      {ninguno ? (
        <Texto clase="nota" color="tenue">
          {tipo === 'compartir' ? 'Elegí al menos un profesional.' : A.eligiAlMenosUno}
        </Texto>
      ) : null}
      {conTexto ? <LoQueSeAcepta texto={d.text} /> : null}
      <ElError fallo={envio.fallo} />
    </Hoja>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  textos: { gap: ESPACIO.chico },
  crece: { flex: 1 },
  // Lo que espera otra persona, en ámbar.
  espera: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.senalBorde, backgroundColor: C.superficie },
  quien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
}));
