/**
 * «Hoy entreno en otro lado»: dónde, con qué cuenta, y la sesión de hoy armada con eso. Lo que se puede hacer ahí queda como
 * está; lo que no, va con otro que trabaja el mismo músculo, y la persona elige cuál. Empieza con el circuito de siempre: los
 * cambios se guardan en el registro de hoy antes de entrar a la sesión. El plan no se toca.
 *
 * La cuenta está en `otro-lado.ts`. Lo que eligió de lugar y de cosas queda en el teléfono (`otro-lado-en-el-telefono.ts`).
 */
import { type BorradorDeEjecucion, type Ocurrencia, type PrescripcionConObjetivos, type Resultado, todasLasPaginas } from '@be/domain';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useFichasDeEjercicios, type EstadoDeLasFichas } from '../../fichas-de-ejercicios';
import { falloDe } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import type { Ir } from '../../navegacion';
import { otroLadoEnElTelefono } from '../../otro-lado-en-el-telefono';
import { AvisoDeEntrenamientoEnCurso, MOTIVO_ANTES_DE_INICIAR, useAbrirOcurrencia } from '../../pantallas/entrenamiento';
import { recordarEjercicioDeLaVersion, sePuedeSustituir, TEXTOS_DE_LA_SUSTITUCION } from '../../sustitucion-de-ejercicio';
import { Boton } from '../boton';
import { Fichas } from '../formularios/controles';
import { Hoja } from '../hoja';
import { ImagenRedonda } from '../imagen-redonda';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { Falla, useAntesDeEmpezar, type Pendiente } from './acciones';
import { laUltimaVez, type RegistroDelEjercicio } from './dia';
import { fotoDe } from './ejercicio';
import type { AlPerderLaSesion } from './lecturas';
import {
  apoyoSinBanco,
  cambiosDelBorrador,
  cambiosParaOtroLado,
  cosasDe,
  dejarElDelPlan,
  elegirElLugar,
  elegirOtro,
  losQueNoSeSaben,
  loQueHay,
  LUGARES,
  marcarLaCosa,
  motivoDeOtroLado,
  OTRO_LADO_NUEVO,
  otroLadoGuardado,
  TEXTOS_DE_OTRO_LADO as T,
  volverACambiarlo,
  type Cambio,
  type Cosa,
  type Elegidos,
  type Lugar,
  type OtroLado,
} from './otro-lado';

export function HojaDeOtroLado({
  visible,
  ocurrencia: o,
  ejercicios,
  fichas,
  registros,
  pendiente,
  identidadId,
  token,
  sesionPerdida,
  accesoRetirado,
  ir,
  alSaltear,
  alCerrar,
}: {
  readonly visible: boolean;
  readonly ocurrencia: Ocurrencia;
  readonly ejercicios: readonly PrescripcionConObjetivos[];
  readonly fichas: EstadoDeLasFichas;
  readonly registros: readonly RegistroDelEjercicio[];
  readonly pendiente: Pendiente | null;
  readonly identidadId: string;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly accesoRetirado: (r: Resultado<unknown>) => boolean;
  readonly ir: Ir;
  readonly alSaltear: () => void;
  readonly alCerrar: () => void;
}) {
  const [donde, setDonde] = useState<OtroLado>(OTRO_LADO_NUEVO);
  const [elegidos, setElegidos] = useState<Elegidos>({});
  const [falta, setFalta] = useState<string | null>(null);
  useEffect(() => {
    let sigue = true;
    void otroLadoEnElTelefono.leer(identidadId).then((texto) => (sigue && texto ? setDonde(otroLadoGuardado(texto)) : undefined));
    return () => void (sigue = false);
  }, [identidadId]);

  const { r: catalogo, cargar } = useLecturaRecordada(
    token,
    'entrenamiento-catalogo',
    useCallback(() => todasLasPaginas(({ cursor }) => api.paginaDelCatalogoDeEjercicios(token, cursor ?? null)), [token]),
    sesionPerdida,
  );
  const filas = catalogo?.ok ? catalogo.datos.data : null;
  const yaHechos = useMemo(() => new Set(registros.flatMap((r) => r.exercises.map((e) => e.performedExerciseName))), [registros]);
  const cambios = useMemo(() => (filas ? cambiosParaOtroLado({ ejercicios, catalogo: filas, hay: loQueHay(donde), elegidos, yaHechos }) : []), [ejercicios, filas, donde, elegidos, yaHechos]);
  const quedan = ejercicios.filter((p) => !cambios.some((c) => c.prescriptionId === p.prescriptionId));
  const sinSaber = filas ? losQueNoSeSaben(ejercicios, filas) : [];
  // Las fotos de todo lo que se ofrece, así «Otro» no espera.
  const deLoOfrecido = useFichasDeEjercicios(token, [...new Set(cambios.flatMap((c) => c.opciones.map((e) => e.exerciseId)))].sort().slice(0, 50), sesionPerdida, visible);
  const fotoDeLoOfrecido = (id: string): string | null => (deLoOfrecido.tipo === 'listas' ? (deLoOfrecido.fichas.get(id)?.image?.mediaId ?? null) : null);
  const lugar = LUGARES.find((l) => l.codigo === donde.lugar)!;
  const cosas = cosasDe(donde.lugar);

  function cambiarDonde(nuevo: OtroLado) {
    setDonde(nuevo);
    // Con otras cosas a mano, las opciones son otras: se vuelve a la primera de cada uno.
    setElegidos({});
    setFalta(null);
    void otroLadoEnElTelefono.guardar(identidadId, JSON.stringify(nuevo));
  }
  function cambiarElegidos(nuevos: Elegidos) {
    setElegidos(nuevos);
    setFalta(null);
  }

  /** Con el registro de hoy recién abierto: sus ejercicios cambiados, todos en un solo pedido. */
  const conLosCambios = async (b: BorradorDeEjecucion): Promise<BorradorDeEjecucion | string | null> => {
    const nuevos = cambiosDelBorrador(b, cambios);
    if (!nuevos) return b;
    if (!sePuedeSustituir(b)) return TEXTOS_DE_LA_SUSTITUCION.cambioLaSesion;
    const r = await api.guardarBorradorDeEjecucion(token, b.draftId, { expectedVersion: b.version, changes: { ...nuevos, ...(b.reason ? {} : { reason: motivoDeOtroLado(donde) }) } });
    if (sesionPerdida(r)) return null;
    if (!r.ok) {
      if (accesoRetirado(r)) return null;
      return r.tipo === 'API' && r.codigo === 'EXERCISE_REFERENCE_INVALID' ? TEXTOS_DE_LA_SUSTITUCION.noSePuedeRegistrar : falloDe(r).mensaje;
    }
    for (const c of cambios) if (c.por) recordarEjercicioDeLaVersion(c.por.versionId, c.por.exerciseId);
    return r.datos.data;
  };
  const irYCerrar: Ir = (ruta) => {
    alCerrar();
    ir(ruta);
  };
  const { abriendo, fallo, abrir, otraEnCurso } = useAbrirOcurrencia({ ocurrencia: o, token, sesionPerdida, accesoRetirado, ir: irYCerrar, preparar: conLosCambios });
  const { antes, salteando, problema } = useAntesDeEmpezar({ pendiente, token, sesionPerdida, alSaltear });

  async function empezar() {
    if (cambios.length === ejercicios.length && cambios.every((c) => !c.por)) return setFalta(T.noQuedaNinguno);
    if (await antes()) await abrir();
  }

  return (
    <Hoja
      visible={visible}
      titulo={T.titulo}
      nota={T.nota(o.plannedSession.label)}
      alCerrar={alCerrar}
      pie={
        <View style={estilos.pie}>
          <Falla texto={falta ?? fallo ?? problema} />
          {cambios.some((c) => c.por) ? (
            <Texto clase="nota" color="tenue">
              {T.leQueda(motivoDeOtroLado(donde))}
            </Texto>
          ) : null}
          <Boton texto={T.empezar(lugar.en)} etiqueta={`${T.empezar(lugar.en)}: ${o.plannedSession.label}`} tipo="principal" alto="grande" icono="empezar" alTocar={() => void empezar()} ocupado={abriendo || salteando} deshabilitado={!filas} />
        </View>
      }
    >
      <View style={estilos.adentro}>
        {otraEnCurso ? <AvisoDeEntrenamientoEnCurso enCurso={otraEnCurso} token={token} sesionPerdida={sesionPerdida} ir={irYCerrar} alTerminar={() => void abrir()} motivo={MOTIVO_ANTES_DE_INICIAR} /> : null}
        <Fichas nombre={T.donde} rol="radio" opciones={LUGARES.map((l) => ({ codigo: l.codigo, texto: l.texto, elegida: l.codigo === donde.lugar }))} alTocar={(l) => cambiarDonde(elegirElLugar(donde, l as Lugar))} />
        {cosas ? (
          <View style={estilos.grupo}>
            <Texto clase="nombre" accessibilityRole="header">
              {T.conQue}
            </Texto>
            <Fichas nombre={T.conQue} rol="checkbox" opciones={cosas.map((c) => ({ codigo: c.codigo, texto: c.texto, elegida: (donde.tengo[donde.lugar] ?? []).includes(c.codigo) }))} alTocar={(c) => cambiarDonde(marcarLaCosa(donde, c as Cosa))} />
            {(donde.tengo[donde.lugar] ?? []).length === 0 ? (
              <Texto clase="nota" color="tenue">
                {T.sinNada}
              </Texto>
            ) : null}
          </View>
        ) : (
          <Texto clase="nota" color="tenue">
            {T.loQueSuele(donde.lugar)}
          </Texto>
        )}
        {!catalogo ? (
          <Texto clase="nota" color="tenue" accessibilityLiveRegion="polite">
            {T.buscando}
          </Texto>
        ) : !catalogo.ok ? (
          <View style={estilos.grupo}>
            <Falla texto={T.noSePudoLeer} />
            <Boton texto={T.reintentar} alTocar={() => void cargar()} style={estilos.suelto} />
          </View>
        ) : null}
        {cambios.length > 0 ? (
          <View style={estilos.grupo}>
            <Texto clase="seccion" accessibilityRole="header" accessibilityLiveRegion="polite">
              {T.cuantosCambian(cambios.filter((c) => c.por).length)}
            </Texto>
            <View>
              {cambios.map((c) => (
                <UnCambio
                  key={c.prescriptionId}
                  cambio={c}
                  mediaId={c.por ? fotoDeLoOfrecido(c.por.exerciseId) : fotoDe(fichas, ejercicios.find((p) => p.prescriptionId === c.prescriptionId)!)}
                  ultima={c.por ? (laUltimaVez({ exerciseVersionId: c.por.versionId, exerciseName: c.por.name }, registros)?.texto ?? null) : null}
                  conApoyo={c.por !== null && apoyoSinBanco(c.por, loQueHay(donde))}
                  quieto={abriendo || salteando}
                  token={token}
                  sesionPerdida={sesionPerdida}
                  alPedirOtro={() => cambiarElegidos(elegirOtro(elegidos, c))}
                  alDejar={() => cambiarElegidos(dejarElDelPlan(elegidos, c))}
                  alCambiar={() => cambiarElegidos(volverACambiarlo(elegidos, c))}
                />
              ))}
            </View>
          </View>
        ) : null}
        {filas && quedan.length > 0 ? (
          <View style={estilos.grupo}>
            <Texto clase="seccion" accessibilityRole="header">
              {cambios.length === 0 ? T.seHaceEntera : T.cuantosQuedan(quedan.length)}
            </Texto>
            <View style={estilos.fotos} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {quedan.map((p) => (
                <ImagenRedonda key={p.prescriptionId} token={token} mediaId={fotoDe(fichas, p)} sesionPerdida={sesionPerdida} diametro={44} icono="entrenamiento" />
              ))}
            </View>
            <Texto clase="nota" color="tenue">
              {quedan.map((p) => p.exerciseName).join(', ')}
            </Texto>
            {sinSaber.length > 0 ? <Texto clase="nota">{T.noSabemos(sinSaber)}</Texto> : null}
          </View>
        ) : null}
      </View>
    </Hoja>
  );
}

function UnCambio({
  cambio: c,
  mediaId,
  ultima,
  conApoyo,
  quieto,
  token,
  sesionPerdida,
  alPedirOtro,
  alDejar,
  alCambiar,
}: {
  readonly cambio: Cambio;
  readonly mediaId: string | null;
  readonly ultima: string | null;
  readonly conApoyo: boolean;
  readonly quieto: boolean;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alPedirOtro: () => void;
  readonly alDejar: () => void;
  readonly alCambiar: () => void;
}) {
  const nombre = c.por?.name ?? c.nombre;
  const detalle = c.por ? T.enLugarDe(c.nombre) : c.opciones.length > 0 ? T.quedaElDelPlan(c.falta) : T.sinParecido(c.falta);
  return (
    <View style={estilos.cambio}>
      <View style={estilos.fila} accessible accessibilityLabel={[nombre, detalle, conApoyo ? T.apoyo : null, ultima ? T.laUltima(ultima) : null].filter(Boolean).join('. ')}>
        <ImagenRedonda token={token} mediaId={mediaId} sesionPerdida={sesionPerdida} diametro={56} icono="entrenamiento" />
        <View style={estilos.textos}>
          <Texto clase="nombre">{nombre}</Texto>
          <Texto clase="nota" color="tenue">
            {detalle}
          </Texto>
          {conApoyo ? <Texto clase="nota">{T.apoyo}</Texto> : null}
          {ultima ? <Texto clase="nota">{T.laUltima(ultima)}</Texto> : null}
        </View>
      </View>
      {c.opciones.length > 0 ? (
        <View style={estilos.botones}>
          {c.por && c.opciones.length > 1 ? <Boton texto={T.otro} etiqueta={T.otroParaLeer(c.nombre)} alto="chico" icono="actualizar" alTocar={alPedirOtro} deshabilitado={quieto} /> : null}
          {c.por ? <Boton texto={T.dejarElDelPlan} etiqueta={T.dejarParaLeer(c.nombre)} alto="chico" alTocar={alDejar} deshabilitado={quieto} /> : <Boton texto={T.cambiarlo} etiqueta={T.cambiarloParaLeer(c.nombre)} alto="chico" alTocar={alCambiar} deshabilitado={quieto} />}
        </View>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  adentro: { gap: ESPACIO.grande },
  pie: { gap: ESPACIO.chico },
  grupo: { gap: ESPACIO.medio },
  suelto: { alignSelf: 'flex-start' },
  cambio: { gap: ESPACIO.chico, paddingVertical: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  // Debajo del nombre, alineados con él: la foto queda sola en su columna.
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico, paddingLeft: 56 + ESPACIO.medio },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
}));
