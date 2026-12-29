/**
 * La sesión ya registrada: la que abre «Finalizar» y la de cada sesión de «Tu historial». Arriba, qué se hizo y qué
 * músculos trabajaron; después, las dos preguntas opcionales (qué tan duro fue y la nota para el profesional), que se
 * guardan aparte: la sesión ya quedó. Abajo, lo registrado serie por serie, con la foto de cada ejercicio, y los tiempos.
 *
 * Todo lo de siempre está: el registro que rige, el original y las correcciones, el motivo, cómo se cargó, los tiempos con
 * su calidad y «Corregir registro». Sin festejos ni juicios: cuenta lo que pasó.
 */
import {
  COPY_ENTRENAMIENTO,
  COPY_ENTRENAMIENTO_POR_SERIE,
  COPY_REGISTRO_POR_NIVELES,
  ETIQUETA_DE_CALIDAD_DE_TIEMPO,
  etiquetaDeCondicionRegistrada,
  EXPLICACION_DE_CALIDAD,
  registroVigente,
  rotuloPorIndice,
  seCargoComoElPlan,
  textoDeDescanso,
  textoDeDuracion,
  type DuracionApi,
  type EjecucionDeEntrenamiento,
  type RegistroDeEjecucion,
  type Resultado,
  type TiemposDeSesion,
} from '@be/domain';
import { createContext, useCallback, useContext, useEffect, useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../../api';
import type { EsfuerzoParaDibujar, NotaParaDibujar } from '../../dibujo-de-la-sesion';
import { etiquetaDelPunto, filasDeLaEscala, minutosDelCronometro, POR_FILA, TEXTOS_DEL_ESFUERZO } from '../../esfuerzo-de-la-sesion';
import { useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { fecha, fechaCivil, fechaLarga, hora } from '../../formato';
import { useSesionPerdida } from '../../navegacion';
import { FRASES_PARA_TU_PROFE, TEXTOS_DE_LA_NOTA } from '../../nota-para-tu-profe';
import { textoDelNivelDelRegistro, textoDeSerie, type PantallaDeEjecucionDeEntrenamiento } from '../../pantallas/entrenamiento';
import { EsfuerzoDeLaSesion } from '../../pantallas/esfuerzo-de-la-sesion';
import { NotaParaTuProfe } from '../../pantallas/nota-para-tu-profe';
import { estadoParaElLector } from '../../para-el-lector';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Columnas } from '../columnas';
import { Icono } from '../icono';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { useEjerciciosCambiados } from './cambiados';
import { EsperaDeLaSesionNueva } from './espera';
import { FotoEnElEscenario } from './foto';
import { DosCuerpos, musculosDeVarios } from './musculos';

const buscarPorNombre = (token: string) => (texto: string) => api.buscarEjercicios(token, texto, null);

export function SesionRegistradaNueva({ token, id, avisoInicial, esfuerzo, salir, ir }: ComponentProps<typeof PantallaDeEjecucionDeEntrenamiento>) {
  const sesionPerdida = useSesionPerdida(salir);
  const [r, setR] = useState<Resultado<{ data: EjecucionDeEntrenamiento }> | null>(null);
  const [t, setT] = useState<Resultado<{ data: TiemposDeSesion }> | null>(null);

  const cargar = useCallback(async () => {
    setR(null);
    const res = await api.consultarEjecucionDeEntrenamiento(token, id);
    if (sesionPerdida(res)) return;
    setR(res);
  }, [token, id, sesionPerdida]);
  const cargarTiempos = useCallback(async () => {
    setT(null);
    const res = await api.tiemposDeLaEjecucion(token, id);
    if (sesionPerdida(res)) return;
    setT(res);
  }, [token, id, sesionPerdida]);
  useEffect(() => {
    void cargar();
    void cargarTiempos();
  }, [cargar, cargarTiempos]);

  if (!r) return <EsperaDeLaSesionNueva tipo="leyendo" reintentar={() => void cargar()} />;
  if (!r.ok) return <EsperaDeLaSesionNueva tipo="error" reintentar={() => void cargar()} />;
  const x = r.datos.data;
  return (
    <View style={estilos.pantalla}>
      <Columnas
        separacion={ESPACIO.grande}
        primera={
          <>
            <Cabeza x={x} aviso={avisoInicial ?? null} duracion={t?.ok ? t.datos.data.session.withoutPauses : null} token={token} sesionPerdida={sesionPerdida} />
            {/* Va antes que la nota: es la pregunta del plan, de un toque; la nota es opcional (DL-198). */}
            {esfuerzo ? <EsfuerzoDeLaSesion key={x.executionId} token={token} executionId={x.executionId} delCronometro={esfuerzo.minutos} sesionPerdida={sesionPerdida} Dibujo={ElEsfuerzo} /> : null}
            <LoQueYaConto.Provider value={loQueYaConto(registroVigente(x))}>
              <NotaParaTuProfe token={token} executionId={x.executionId} zona={x.timeZone} fechaDeLaSesion={x.date} sesionPerdida={sesionPerdida} Dibujo={LaNota} />
            </LoQueYaConto.Provider>
          </>
        }
        segunda={
          <>
            <LoRegistrado x={x} token={token} sesionPerdida={sesionPerdida} />
            <LosTiempos t={t} x={x} reintentar={() => void cargarTiempos()} />
            <Boton texto={COPY_ENTRENAMIENTO.corregirRegistro} icono="corregido" alTocar={() => ir({ nombre: 'corregir-ejecucion', id: x.executionId })} />
          </>
        }
      />
    </View>
  );
}

type AlPerderla = (r: Resultado<unknown>) => boolean;
type Registrado = RegistroDeEjecucion['exercises'][number];

const seHizo = (e: Registrado): boolean => (e.sets?.length ?? 0) > 0 || e.executionSummary !== null;

/** Qué ejercicio es cada uno: el del plan o, si se cambió, el que se hizo (`null` si no se pudo saber cuál es). */
function useEjercicioDeCadaUno(x: EjecucionDeEntrenamiento, registro: RegistroDeEjecucion, token: string): (prescriptionId: string) => string | null {
  const cambiados = useEjerciciosCambiados(
    registro.exercises.filter((e) => e.substituted).map((e) => ({ prescriptionId: e.prescriptionId, versionId: e.performedExerciseVersionId, nombre: e.performedExerciseName })),
    buscarPorNombre(token),
  );
  return (prescriptionId) => {
    const cambiado = cambiados.get(prescriptionId);
    return cambiado ? cambiado.exerciseId : (x.plannedSession.prescriptions.find((p) => p.prescriptionId === prescriptionId)?.exerciseId ?? null);
  };
}

// ─── Arriba: qué se hizo ────────────────────────────────────────────────────────────────────────

function Cabeza({ x, aviso, duracion, token, sesionPerdida }: { x: EjecucionDeEntrenamiento; aviso: string | null; duracion: DuracionApi | null; token: string; sesionPerdida: AlPerderla }) {
  // El nombre de la sesión queda en la cabecera: acá no se repite.
  useTituloFijo(x.plannedSession.label, true);
  const minutos = minutosDelCronometro(duracion);
  const registro = registroVigente(x);
  const ejercicioDe = useEjercicioDeCadaUno(x, registro, token);
  const hechos = registro.exercises.filter(seHizo);
  const ids = hechos.map((e) => ejercicioDe(e.prescriptionId)).filter((e): e is string => e !== null);
  const lectura = useFichasDeEjercicios(token, ids, sesionPerdida);
  const fichas = lectura.tipo === 'listas' ? lectura.fichas : null;
  const musculos = fichas ? musculosDeVarios(ids.flatMap((i) => fichas.get(i) ?? [])) : null;
  const rotulos = hechos.flatMap((e) => seriesConSuRotulo(x, e).map((s) => s.rotulo));
  const series = rotulos.filter((s) => s.numero !== null).length;
  const calentamiento = rotulos.length - series;
  const cifras: readonly (readonly [string, string])[] = [
    ...(hechos.length > 0 ? [[String(hechos.length), hechos.length === 1 ? 'ejercicio' : 'ejercicios'] as const] : []),
    ...(series > 0 ? [[String(series), series === 1 ? 'serie' : 'series'] as const] : []),
    // Una que no se hizo no lleva su duración como un logro: los tiempos que quedaron marcados están más abajo.
    ...(minutos !== null && hechos.length > 0 ? [[String(minutos), duracion?.quality === 'ESTIMATED' ? 'min sin pausas, estimados' : 'min sin pausas'] as const] : []),
  ];
  return (
    <View style={estilos.cabeza}>
      <View style={estilos.recien}>
        {aviso ? <Icono nombre="tilde" tamano={24} color="exito" /> : null}
        <Texto clase="pantalla" accessibilityRole="header">
          {aviso ?? conMayuscula(fechaLarga(x.date))}
        </Texto>
      </View>
      <Texto clase="nota" color="tenue">
        {[aviso ? `${fechaCivil(x.date)}, ${hora(x.occurredAt, x.timeZone)}` : `A las ${hora(x.occurredAt, x.timeZone)}`, etiquetaDeCondicionRegistrada(registro), textoDelNivelDelRegistro(registro)].filter(Boolean).join(' · ')}
      </Texto>
      {registro.reason && !loQueYaConto(registro) ? <Texto clase="lectura">{`Motivo: ${registro.reason}`}</Texto> : null}
      {cifras.length > 0 ? (
        <View style={estilos.cifras} accessible accessibilityLabel={cifras.map((c) => c.join(' ')).join(', ')}>
          {cifras.map(([valor, que]) => (
            <View key={que}>
              <Texto clase="cifraGrande">{valor}</Texto>
              <Texto clase="nota" color="tenue">
                {que}
              </Texto>
            </View>
          ))}
        </View>
      ) : null}
      {calentamiento > 0 ? (
        <Texto clase="nota" color="tenue">
          {calentamiento === 1 ? 'Más una de calentamiento.' : `Más ${calentamiento} de calentamiento.`}
        </Texto>
      ) : null}
      {musculos ? (
        <View style={estilos.cuerpos}>
          <DosCuerpos musculos={musculos} alto={190} separacion={2} token={token} sesionPerdida={sesionPerdida} />
          <View style={estilos.crece}>
            <Texto clase="nota" color="tenue">
              Trabajaste
            </Texto>
            <Texto clase="nombre">{musculos.texto}</Texto>
            {musculos.textoDeLosQueAcompanan ? (
              <Texto clase="nota" color="tenue">
                {`Acompañaron: ${musculos.textoDeLosQueAcompanan}`}
              </Texto>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

// ─── Qué tan duro fue ───────────────────────────────────────────────────────────────────────────

function ElEsfuerzo(e: EsfuerzoParaDibujar) {
  const T = TEXTOS_DEL_ESFUERZO;
  if (e.guardado) return <Aviso titulo={T.guardado} texto={e.guardado.valor !== null ? T.elegido(e.guardado.valor) : null} icono="tilde" />;
  return (
    <Seccion titulo={T.pregunta}>
      <View style={estilos.escala} accessibilityRole="radiogroup" accessibilityLabel={T.escala}>
        {filasDeLaEscala().map((fila) => (
          <View key={fila[0]} style={estilos.filaDeLaEscala}>
            {fila.map((v) => {
              const elegida = v === e.valor;
              return (
                <Pressable
                  key={v}
                  accessibilityRole="radio"
                  accessibilityLabel={etiquetaDelPunto(v)}
                  {...estadoParaElLector({ checked: elegida, selected: elegida, disabled: e.guardando })}
                  onPress={() => e.hacer.elegir(v)}
                  disabled={e.guardando}
                  style={({ pressed }) => [estilos.punto, elegida && estilos.puntoElegido, (pressed || e.guardando) && estilos.apretado]}
                >
                  <Texto clase="boton" color={elegida ? 'fondo' : 'tinta'}>
                    {v}
                  </Texto>
                </Pressable>
              );
            })}
            {/* La fila corta guarda el lugar de las que faltan: todas las opciones miden lo mismo. */}
            {Array.from({ length: POR_FILA - fila.length }, (_, i) => (
              <View key={`hueco-${i}`} style={estilos.crece} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden />
            ))}
          </View>
        ))}
      </View>
      <Texto clase={e.elegida ? 'nombre' : 'nota'} color={e.elegida ? 'tinta' : 'tenue'}>
        {e.elegida ?? T.aclaracionCorta}
      </Texto>
      {e.conCampo ? (
        <Campo etiqueta={T.minutos} ayuda={e.ayudaDeLosMinutos} value={e.minutos} onChangeText={e.hacer.escribirMinutos} keyboardType="number-pad" maxLength={3} editable={!e.guardando} error={e.errorDeLosMinutos} autoFocus />
      ) : (
        <View style={estilos.entreDos}>
          <Texto clase="nota" color="tenue" style={estilos.crece}>
            {e.duracion.texto}
          </Texto>
          <Boton texto={e.duracion.enlace} etiqueta={e.duracion.enlaceParaLeer} alto="chico" alTocar={e.hacer.mostrarCampo} deshabilitado={e.guardando} />
        </View>
      )}
      {e.noSeGuardo ? <Aviso titulo={T.noSeGuardo} texto={e.noSeGuardo.motivo} icono="aviso" senal /> : null}
      <View style={estilos.dos}>
        {e.noSeGuardo && !e.noSeGuardo.reintentable ? null : (
          <Boton texto={e.guardando ? T.guardando : e.noSeGuardo ? T.reintentar : T.guardar} tipo="principal" alTocar={e.hacer.guardar} ocupado={e.guardando} deshabilitado={e.valor === null} style={estilos.crece} />
        )}
        <Boton texto={T.saltear} alTocar={e.hacer.saltear} deshabilitado={e.guardando} style={estilos.crece} />
      </View>
    </Seccion>
  );
}

// ─── La nota para el profesional ────────────────────────────────────────────────────────────────

/**
 * Lo que la persona ya contó al registrarla («Ya la hice» tiene su nota): va acá, con lo demás que le contó, y no se le
 * vuelve a pedir. El motivo de una que no se hizo no es una nota: queda arriba, con lo que pasó.
 */
const loQueYaConto = (r: RegistroDeEjecucion): string | null => (r.sessionCondition === 'NOT_COMPLETED' ? null : r.reason?.trim() || null);
const LoQueYaConto = createContext<string | null>(null);

function LaNota(n: NotaParaDibujar) {
  const T = TEXTOS_DE_LA_NOTA;
  const contado = useContext(LoQueYaConto);
  const [quiereSumar, setQuiereSumar] = useState(false);
  return (
    <Seccion titulo={T.pregunta}>
      {contado !== null || n.enviadas.length > 0 ? (
        <View style={estilos.enviadas}>
          <Texto clase="notaFuerte" color="tenue">
            {T.leContaste}
          </Texto>
          {contado !== null ? (
            <View style={estilos.enviada}>
              <Texto clase="lectura">{contado}</Texto>
              <Texto clase="nota" color="tenue">
                Al registrarla
              </Texto>
            </View>
          ) : null}
          {n.enviadas.map((e) => (
            <View key={e.id} style={estilos.enviada}>
              <Texto clase="lectura">{e.texto}</Texto>
              <Texto clase="nota" color="tenue">
                {e.cuando}
              </Texto>
            </View>
          ))}
        </View>
      ) : null}
      {n.lecturaFallo ? (
        <Aviso titulo={T.noSePudoLeer} icono="aviso">
          <Boton texto={T.reintentar} alTocar={n.hacer.leer} />
        </Aviso>
      ) : null}
      {n.componiendo && (contado === null || n.enviadas.length > 0 || quiereSumar) ? (
        <>
          <Texto clase="nota" color="tenue">
            {T.opcional}
          </Texto>
          <View style={estilos.envuelve} accessibilityLabel={T.frases}>
            {FRASES_PARA_TU_PROFE.map((f) => (
              <Boton key={f} texto={f} alto="chico" elegido={n.frases.includes(f)} alTocar={() => n.hacer.alternar(f)} style={estilos.solo} />
            ))}
          </View>
          <Campo etiqueta={T.escribir} ayuda={T.quedan(n.quedan)} value={n.escrito} onChangeText={n.hacer.escribir} multiline maxLength={280} error={n.quedan < 0 ? T.quedan(n.quedan) : null} />
          {n.noSeMando ? <Aviso titulo={T.noSeMando} texto={n.noSeMando.motivo} icono="aviso" senal /> : null}
          {n.noSeMando && !n.noSeMando.reintentable ? null : (
            <Boton texto={n.mandando ? T.mandando : n.noSeMando ? T.reintentar : T.mandar} alTocar={n.hacer.mandar} ocupado={n.mandando} deshabilitado={!n.sePuedeMandar} />
          )}
        </>
      ) : (
        <Boton texto={T.otraMas} icono="mas" alTocar={() => (n.componiendo ? setQuiereSumar(true) : n.hacer.contarOtra())} />
      )}
    </Seccion>
  );
}

// ─── Lo registrado, serie por serie ─────────────────────────────────────────────────────────────

/** Las series con su nombre: el calentamiento se dice así y una salteada no renumera las que siguen (DL-178). */
function seriesConSuRotulo(x: EjecucionDeEntrenamiento, e: Registrado) {
  const series = e.sets ?? [];
  const rotulo = rotuloPorIndice([...(x.plannedSession.prescriptions.find((p) => p.prescriptionId === e.prescriptionId)?.sets ?? []), ...series]);
  return series.map((s) => ({ serie: s, rotulo: rotulo(s.setIndex) }));
}

const conMayuscula = (t: string): string => t.charAt(0).toLocaleUpperCase('es-AR') + t.slice(1);

function LoRegistrado({ x, token, sesionPerdida }: { x: EjecucionDeEntrenamiento; token: string; sesionPerdida: AlPerderla }) {
  const compu = useEsCompu();
  const [original, setOriginal] = useState(false);
  const vigente = registroVigente(x);
  const vista = x.effectiveView;
  const correccion = vista.kind === 'CORRECTED' ? (x.corrections.find((c) => c.correctionId === vista.correctionId) ?? null) : null;
  if (vigente.exercises.length === 0 && !vigente.sessionSummary && !correccion) return null;
  return (
    <Seccion titulo="Lo que registraste" primera={compu}>
      {correccion ? (
        <Aviso
          titulo={correccion.authorRole === 'PROFESSIONAL' ? COPY_ENTRENAMIENTO.corregidoPorElProfesional : COPY_ENTRENAMIENTO.corregidoPorVos}
          texto={`${fecha(correccion.recordedAt)} · ${correccion.reason}`}
          icono="corregido"
        >
          <Boton texto={original ? 'Ocultar el original' : 'Ver el original'} alto="chico" alTocar={() => setOriginal((v) => !v)} />
        </Aviso>
      ) : null}
      {correccion && original ? (
        <View style={estilos.original}>
          <Texto clase="notaFuerte" color="tenue">{`${COPY_ENTRENAMIENTO.registroOriginal} · ${fecha(x.recordedAt)}`}</Texto>
          <Texto clase="nota" color="tenue">
            {[etiquetaDeCondicionRegistrada(x.original), textoDelNivelDelRegistro(x.original), x.original.reason ? `Motivo: ${x.original.reason}` : null].filter(Boolean).join(' · ')}
          </Texto>
          <Ejercicios x={x} registro={x.original} token={token} sesionPerdida={sesionPerdida} />
        </View>
      ) : null}
      <Ejercicios x={x} registro={vigente} token={token} sesionPerdida={sesionPerdida} />
      {correccion ? null : (
        <Texto clase="nota" color="tenue">
          {`Registrado el ${fecha(x.recordedAt)}`}
        </Texto>
      )}
      {x.corrections.length > 1 ? (
        <View style={estilos.enviadas}>
          <Texto clase="notaFuerte" color="tenue">
            {COPY_ENTRENAMIENTO.historialDeCorrecciones}
          </Texto>
          {x.corrections.map((c) => (
            <Texto key={c.correctionId} clase="nota" color="tenue">
              {`${fecha(c.recordedAt)} · ${c.author.displayName} · ${c.reason}`}
            </Texto>
          ))}
        </View>
      ) : null}
    </Seccion>
  );
}

function Ejercicios({ x, registro, token, sesionPerdida }: { x: EjecucionDeEntrenamiento; registro: RegistroDeEjecucion; token: string; sesionPerdida: AlPerderla }) {
  const ejercicioDe = useEjercicioDeCadaUno(x, registro, token);
  const ids = registro.exercises.map((e) => ejercicioDe(e.prescriptionId)).filter((e): e is string => e !== null);
  const lectura = useFichasDeEjercicios(token, ids, sesionPerdida);
  const fichas = lectura.tipo === 'listas' ? lectura.fichas : null;
  return (
    <View>
      {registro.sessionSummary ? <Texto clase="lectura">{registro.sessionSummary.description}</Texto> : null}
      {registro.exercises.map((e) => {
        const ejercicio = ejercicioDe(e.prescriptionId);
        return (
          <View key={e.prescriptionId} style={estilos.ejercicio}>
            <FotoEnElEscenario token={token} mediaId={(ejercicio ? fichas?.get(ejercicio)?.image?.mediaId : null) ?? null} sesionPerdida={sesionPerdida} diametro={56} />
            <View style={estilos.delEjercicio}>
              <Texto clase="nombre">{e.performedExerciseName}</Texto>
              {e.substituted ? (
                <Texto clase="nota" color="tenue">
                  {`En lugar de: ${e.prescribedExerciseName}`}
                </Texto>
              ) : null}
              {seriesConSuRotulo(x, e).map(({ serie, rotulo }) => {
                const texto = `${conMayuscula(textoDeSerie(serie))}${seCargoComoElPlan(serie) ? ` · ${COPY_REGISTRO_POR_NIVELES.comoElPlan}` : ''}`;
                return (
                  <View key={serie.setIndex} style={estilos.serie} accessible accessibilityLabel={`${rotulo.largo}: ${texto}`}>
                    <Texto clase="datoChico" color="tenue" style={estilos.numero}>
                      {rotulo.corto}
                    </Texto>
                    <Texto clase="nota" style={estilos.crece}>
                      {texto}
                    </Texto>
                  </View>
                );
              })}
              {e.executionSummary ? <Texto clase="nota">{e.executionSummary.description}</Texto> : null}
              {seHizo(e) ? null : (
                <Texto clase="nota" color="tenue">
                  Sin series registradas
                </Texto>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ─── Los tiempos ────────────────────────────────────────────────────────────────────────────────

/** Los tiempos marcados, cada uno con su calidad (API-TIE-03). Una sesión sin tiempos sigue sin tiempos: no se calcula. */
function LosTiempos({ t, x, reintentar }: { t: Resultado<{ data: TiemposDeSesion }> | null; x: EjecucionDeEntrenamiento; reintentar: () => void }) {
  const [abiertos, setAbiertos] = useState(false);
  const [calidades, setCalidades] = useState(false);
  const e = COPY_ENTRENAMIENTO_POR_SERIE;
  if (!t) return null;
  const sinTiempos = t.ok ? t.datos.data.state === 'NOT_STARTED' : t.tipo === 'API' && t.codigo === 'RESOURCE_NOT_FOUND';
  if (sinTiempos)
    return (
      <Seccion titulo={e.tiemposDeLaSesion}>
        <Texto clase="nota" color="tenue">
          Esta sesión no tiene tiempos marcados.
        </Texto>
      </Seccion>
    );
  if (!t.ok)
    return (
      <Seccion titulo={e.tiemposDeLaSesion}>
        <Aviso titulo="No pudimos traer los tiempos" icono={t.tipo === 'RED' ? 'sin-conexion' : 'aviso'}>
          <Boton texto={e.reintentar} alTocar={reintentar} />
        </Aviso>
      </Seccion>
    );
  const d = t.datos.data;
  const nombreDe = (prescriptionId: string): string => x.plannedSession.prescriptions.find((p) => p.prescriptionId === prescriptionId)?.exerciseName ?? 'Ejercicio';
  return (
    <Seccion titulo={e.tiemposDeLaSesion}>
      {d.state === 'LEFT_INCOMPLETE' ? (
        <Texto clase="nota" color="tenue">
          Se dejó incompleta: no se afirma cuándo terminó.
        </Texto>
      ) : null}
      <View>
        <Tiempo que={e.transcurrido} cuanto={textoDeDuracion(d.session.elapsed)} />
        <Tiempo que={e.pausas} cuanto={textoDeDuracion(d.session.pauses)} />
        <Tiempo que={e.sinPausas} cuanto={textoDeDuracion(d.session.withoutPauses)} />
      </View>
      <Boton texto={abiertos ? 'Ocultar el detalle' : 'Ver ejercicio por ejercicio'} icono="reloj" alTocar={() => setAbiertos((v) => !v)} />
      {abiertos ? (
        <View>
          {d.exercises.map((y) => (
            <Tiempo key={y.prescriptionId} que={nombreDe(y.prescriptionId)} cuanto={textoDeDuracion(y.duration)} />
          ))}
          {d.unassigned.ms !== null && d.unassigned.ms > 0 ? <Tiempo que={e.sinEjercicioAsignado} cuanto={textoDeDuracion(d.unassigned)} /> : null}
          {d.rests.map((y) => (
            <Tiempo key={y.restId} que={`${COPY_ENTRENAMIENTO.descanso} · ${nombreDe(y.prescriptionId)} · ${COPY_ENTRENAMIENTO.serie} ${y.setIndex}`} cuanto={textoDeDescanso(y)} />
          ))}
          {d.timedSets.map((y) => (
            <Tiempo key={y.timingId} que={`${nombreDe(y.prescriptionId)} · ${COPY_ENTRENAMIENTO.serie} ${y.setIndex}`} cuanto={`${e.duracionMedida}: ${textoDeDuracion(y.duration)}`} />
          ))}
        </View>
      ) : null}
      <Texto clase="nota" color="tenue">
        {e.noSonMinutosDeEsfuerzo}
      </Texto>
      <Boton texto="Qué dice cada calidad" icono="ayuda" alto="chico" alTocar={() => setCalidades((v) => !v)} style={estilos.solo} />
      {calidades ? (
        <View style={estilos.enviadas}>
          {CALIDADES.map((c) => (
            <Texto key={c} clase="nota" color="tenue">
              {`${conMayuscula(ETIQUETA_DE_CALIDAD_DE_TIEMPO[c])}: ${EXPLICACION_DE_CALIDAD[c]}`}
            </Texto>
          ))}
        </View>
      ) : null}
    </Seccion>
  );
}

const CALIDADES = ['MEASURED', 'ESTIMATED', 'INCOMPLETE', 'NO_DATA', 'INVALID'] as const;

function Tiempo({ que, cuanto }: { que: string; cuanto: string }) {
  return (
    <View style={estilos.tiempo} accessible accessibilityLabel={`${que}: ${cuanto}`}>
      <Texto clase="nota" color="tenue">
        {que}
      </Texto>
      <Texto clase="notaFuerte">{cuanto}</Texto>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande, marginTop: -6 },
  crece: { flex: 1 },
  solo: { alignSelf: 'flex-start' },
  cabeza: { gap: 6 },
  recien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 28, rowGap: ESPACIO.chico, marginTop: ESPACIO.chico },
  cuerpos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal, marginTop: ESPACIO.medio, paddingVertical: ESPACIO.medio, paddingHorizontal: ESPACIO.medio, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  escala: { gap: ESPACIO.chico },
  filaDeLaEscala: { flexDirection: 'row', gap: 6 },
  punto: { flex: 1, minHeight: 48, borderRadius: RADIO.control, borderWidth: 1, borderColor: C.bordeBoton, alignItems: 'center', justifyContent: 'center' },
  puntoElegido: { backgroundColor: C.tinta, borderColor: C.tinta },
  apretado: { opacity: 0.7 },
  entreDos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  dos: { flexDirection: 'row', gap: ESPACIO.chico },
  envuelve: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  enviadas: { gap: 6 },
  enviada: { gap: 2, paddingLeft: ESPACIO.medio, borderLeftWidth: 2, borderLeftColor: C.linea },
  original: { gap: 6, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea },
  ejercicio: { flexDirection: 'row', gap: ESPACIO.medio, paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.linea },
  delEjercicio: { flex: 1, gap: 3, justifyContent: 'center' },
  serie: { flexDirection: 'row', alignItems: 'baseline', gap: ESPACIO.chico },
  numero: { minWidth: 14, textAlign: 'right' },
  tiempo: { gap: 1, paddingVertical: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.linea },
}));
