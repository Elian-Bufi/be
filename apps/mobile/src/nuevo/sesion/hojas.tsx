/**
 * Las hojas de la sesión: lo que se abre desde sus cuatro herramientas y las preguntas cortas. La lógica es la de siempre;
 * acá está solo el dibujo.
 *
 * - **La vez pasada**: lo registrado la última vez, serie por serie. **Más**: cambiar el ejercicio, la rutina, el descanso y los tiempos.
 * - **Series**: todas las del ejercicio, para ir a una, corregirla o deshacerla, y lo que no se usa en cada serie.
 * - **Rutina**: la sesión entera, con el avance de cada ejercicio y sus bloques.
 * - **Técnica**: la foto grande, los músculos, los consejos y lo que dejó escrito el profesional.
 * - **Descanso**: los ajustes. **Esfuerzo**: qué es y todos los valores. **¿Cuántas hiciste?**: cuando el plan da un rango.
 */
import { cardioDe, cardioEnPalabras, COPY_ENTRENAMIENTO, COPY_ENTRENAMIENTO_POR_SERIE, numero, tiempoDeLaSerie, type NotacionDelEsfuerzo, type PrescripcionConObjetivos, type Resultado } from '@be/domain';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AVISOS_SEGUN_DONDE } from '../../avisos-segun-donde';
import { partesParaMostrar } from '../../bloques-en-la-sesion';
import { consejosDeTecnica } from '../../consejos-de-tecnica';
import { lineaDeLaVezPasadaDelEjercicio } from '../../la-vez-pasada-en-la-sesion';
import type { AccionesDeLaSesion, SesionParaDibujar } from '../../dibujo-de-la-sesion';
import type { EstadoDelDialogoDeRepeticiones } from '../../dialogo-de-repeticiones';
import { textosDelEsfuerzo } from '../../esfuerzo-en-la-app';
import { estadoParaElLector } from '../../para-el-lector';
import { TEXTOS_DEL_RANGO } from '../../repeticiones-en-rango';
import { renglonesDelEjercicio, TEXTOS_DE_LA_RUTINA } from '../../rutina-en-la-sesion';
import { nombreDeLaFila, textoDeTiempo, type FilaDeLaTabla } from '../../series-de-la-sesion';
import { TEXTOS_DE_LA_SESION } from '../../textos-de-la-sesion';
import { TEXTOS_DEL_CARDIO } from '../../cronometro-del-cardio';
import { TEXTOS_DEL_DESCANSO } from '../../textos-del-descanso';
import { TEXTOS_DEL_PULIDO } from '../../textos-del-pulido';
import { textoDeEstadoDeFila } from '../../textos-del-guardado';
import { Boton } from '../boton';
import { Campo, Interruptor } from '../campo';
import { CreditoDelCuerpo, EjercicioALaVista } from '../cuerpo/a-la-vista';
import { Fichas } from '../formularios/controles';
import { Hoja } from '../hoja';
import { Icono } from '../icono';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { BARRAS, llevaDiscos, type LoQueCarga } from './barra';
import { EstadoDelRegistro } from './envio';
import { FotoEnElEscenario } from './foto';
import { DosCuerpos, type MusculosDelEjercicio } from './musculos';
import { filaEscritaDe, loQuePideElPlan, loRegistrado, nombreDeLaSerie, opcionesDelEsfuerzo, renglonesJuntos, type SerieDeAntes } from './serie';

import { elegirLaBarra, useBarra } from './usar-barra';

type AlPerder = (r: Resultado<unknown>) => boolean;

// ─── Las series del ejercicio ───────────────────────────────────────────────────────────────────

export function HojaDeLasSeries({ visible, alCerrar, s, mirada, alIrA, alEscribirElTiempo }: { readonly visible: boolean; readonly alCerrar: () => void; readonly s: SesionParaDibujar; readonly mirada: FilaDeLaTabla | null; readonly alIrA: (fila: FilaDeLaTabla) => void; readonly alEscribirElTiempo: () => void }) {
  const [ayuda, setAyuda] = useState(false);
  const T = TEXTOS_DE_LA_SESION;
  const midiendo = s.reloj.enCurso;
  const sinRegistrar = s.filas.some((f) => f.estado === 'sin-registrar');
  const otraUnidad = s.unidad === 'kg' ? 'lb' : 'kg';
  return (
    <Hoja visible={visible} titulo="Las series" nota={s.sustitucion.ejecutado?.nombre ?? s.prescripcion.exerciseName} alCerrar={alCerrar} textoDeCerrar="Cerrar las series">
      <View>
        {s.filas.map((f) => {
          const hecha = f.estado !== 'sin-registrar';
          const plan = loQuePideElPlan(f, s.notacion, s.pideElEsfuerzo) ?? 'Sin indicar';
          const medida = f.registrada?.durationSeconds ? ` · ${tiempoDeLaSerie(f.registrada.durationSeconds)}` : '';
          const estado = textoDeEstadoDeFila(f);
          return (
            <View key={f.setIndex} style={estilos.serie}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${hecha ? 'Corregir' : 'Ir a'} ${nombreDeLaSerie(s.filas, f).toLowerCase()}. ${hecha ? `Registrada: ${loRegistrado(f, tiempoDeLaSerie)}` : plan}`}
                onPress={() => alIrA(f)}
                style={({ pressed }) => [estilos.laSerie, pressed && estilos.apretado]}
              >
                <View style={[estilos.numero, hecha && estilos.numeroHecho, !hecha && mirada?.setIndex === f.setIndex && estilos.numeroActual]}>
                  {hecha ? <Icono nombre="tilde" tamano={15} color="fondo" /> : <Texto clase="dato">{f.numero === null ? '·' : String(f.numero)}</Texto>}
                </View>
                <View style={estilos.textos}>
                  <Texto clase="nombre">{hecha ? `${loRegistrado(f, tiempoDeLaSerie)}${medida && f.registrada?.completedRepetitions !== null ? medida : ''}` : plan}</Texto>
                  <Texto clase="nota" color="tenue">
                    {[f.tipo === 'WARM_UP' ? 'Calentamiento' : nombreDeLaFila(f), hecha ? estado : mirada?.setIndex === f.setIndex ? 'es la que sigue' : null].filter(Boolean).join(' · ')}
                  </Texto>
                  {f.nota ? (
                    <Texto clase="nota" color="senal">
                      {f.nota}
                    </Texto>
                  ) : null}
                </View>
              </Pressable>
              {hecha ? <Boton texto="Deshacer" etiqueta={`Deshacer el registro de ${nombreDeLaSerie(s.filas, f).toLowerCase()}`} alTocar={() => s.hacer.tildar(f)} alto="chico" deshabilitado={s.ocupado} /> : null}
            </View>
          );
        })}
      </View>
      {s.sePuedeAgregar ? <Boton texto={T.agregarUnaSerie} icono="mas" alTocar={s.hacer.agregarSerie} /> : null}
      <View style={estilos.dePares}>
        {mirada && mirada.estado === 'sin-registrar' && !s.cardio ? (
          <>
            {s.reloj.disponible ? (
              <Boton
                texto={midiendo ? `Parar, ${midiendo.texto}` : 'Medir el tiempo'}
                etiqueta={midiendo ? `Parar el reloj de la serie. Lleva ${midiendo.minutos}` : `Medir el tiempo de ${nombreDeLaSerie(s.filas, mirada).toLowerCase()}`}
                alto="chico"
                style={estilos.deAPares}
                alTocar={() => {
                  s.hacer.relojDeLaSerie(midiendo?.setIndex ?? mirada.setIndex);
                  if (!midiendo) alCerrar();
                }}
              />
            ) : null}
            <Boton texto={T.escribirElTiempo} alto="chico" style={estilos.deAPares} alTocar={alEscribirElTiempo} />
          </>
        ) : null}
        {sinRegistrar && !s.cardio ? <Boton texto={T.cambiarUnidad(otraUnidad)} etiqueta={`Anotar la carga en ${otraUnidad === 'lb' ? 'libras' : 'kilos'}`} alto="chico" style={estilos.deAPares} alTocar={() => s.hacer.cambiarUnidad(otraUnidad)} /> : null}
        {s.enVivo ? (
          <Boton
            texto="El descanso"
            etiqueta={TEXTOS_DEL_DESCANSO.ajustesDelDescanso}
            icono="engranaje"
            alto="chico"
            style={estilos.deAPares}
            alTocar={() => {
              alCerrar();
              s.hacer.abrirAjustes(true);
            }}
          />
        ) : null}
      </View>
      {s.ejercicioMs !== null ? (
        <Texto clase="nota" color="tenue">
          {`${T.esteEjercicio}: ${textoDeTiempo(Math.floor(s.ejercicioMs / 1000))}`}
        </Texto>
      ) : null}
      <EstadoDelRegistro envio={s.envio} />
      <Boton texto={T.ayudaTitulo} icono="pregunta" alto="chico" alTocar={() => setAyuda((v) => !v)} />
      {ayuda ? (
        <View style={estilos.ayuda}>
          {AYUDA.map((t) => (
            <Texto key={t} clase="nota" color="tenue">
              {t}
            </Texto>
          ))}
        </View>
      ) : null}
    </Hoja>
  );
}

/** Cómo se registra en esta versión: lo mismo que hace la de siempre, dicho con lo que se ve acá. */
const AYUDA: readonly string[] = [
  'Arriba está lo que te pide tu entrenador. Los números de abajo son los que quedan registrados: cambialos con − y +, o tocá el número para escribirlo.',
  'Si el plan da un rango, como «6 a 8», al terminar la serie te preguntamos cuántas hiciste.',
  'Tu profesional ve si la serie salió como el plan o si la cambiaste.',
  'Medir el tiempo de una serie es opcional.',
  TEXTOS_DE_LA_SESION.ayudaGuardado,
];

// ─── La rutina ──────────────────────────────────────────────────────────────────────────────────

export function HojaDeLaRutina({ s, fotoDe, alCerrar }: { readonly s: SesionParaDibujar; readonly fotoDe: (p: PrescripcionConObjetivos) => string | null; readonly alCerrar: () => void }) {
  const T = TEXTOS_DE_LA_RUTINA;
  const uno = (p: PrescripcionConObjetivos) => {
    const cardio = cardioDe(p);
    const e = renglonesDelEjercicio(s.filasDe(p), s.notacion, cardio ? cardioEnPalabras(cardio) : null);
    const nombre = s.sustitucionDe(p).ejecutado?.nombre ?? p.exerciseName;
    const actual = p.prescriptionId === s.prescripcion.prescriptionId;
    const renglones = renglonesJuntos(e);
    return (
      <Pressable
        key={p.prescriptionId}
        accessibilityRole="button"
        accessibilityLabel={`${actual ? `${nombre}. ${T.ahora}` : T.pasarA(nombre)}. ${T.avanceParaLeer(e.avance.registradas, e.avance.planificadas)}. ${renglones.map((x) => x.paraLeer).join('. ')}`}
        {...estadoParaElLector({ selected: actual, disabled: s.pausada }, 'button')}
        disabled={s.pausada}
        onPress={() => s.hacer.pasarA(p.prescriptionId)}
        style={({ pressed }) => [estilos.ejercicio, actual && estilos.ejercicioActual, pressed && estilos.apretado]}
      >
        <FotoEnElEscenario token={s.token} mediaId={fotoDe(p)} sesionPerdida={s.sesionPerdida} diametro={52} />
        <View style={estilos.textos}>
          <Texto clase="nombre">{nombre}</Texto>
          {e.calentamiento ? (
            <Texto clase="nota" color="tenue">
              {e.calentamiento.registrado ? T.calentamientoRegistrado : T.calentamiento}
            </Texto>
          ) : null}
          {renglones.map((r) => (
            <View key={r.texto} style={estilos.renglonDeSerie}>
              {r.registrada ? <Icono nombre="tilde" tamano={13} color="entrenamiento1" /> : null}
              <Texto clase="nota" color="tenue" style={estilos.textoDeSerie}>
                {r.texto}
              </Texto>
            </View>
          ))}
        </View>
        <Texto clase="dato" color={e.avance.completo ? 'entrenamiento1' : 'tenue'}>
          {T.avance(e.avance.registradas, e.avance.planificadas)}
        </Texto>
      </Pressable>
    );
  };
  return (
    <Hoja visible={s.hoja?.tipo === 'rutina'} titulo={s.sesion.label} nota={[s.semana, s.pausada ? null : 'Tocá un ejercicio para pasar a él'].filter(Boolean).join('. ') || undefined} alCerrar={alCerrar} textoDeCerrar={T.cerrar}>
      {s.sesion.instructions ? (
        <Texto clase="nota" color="senal">
          {s.sesion.instructions}
        </Texto>
      ) : null}
      {s.pausada ? (
        <Texto clase="nota" color="tenue">
          {T.reanudaParaCambiar}
        </Texto>
      ) : null}
      {partesParaMostrar({ prescriptions: [...s.sesion.prescriptions], exerciseGroups: s.sesion.exerciseGroups ?? [] }).map((parte) =>
        parte.tipo === 'suelto' ? (
          uno(parte.ejercicio.prescripcion)
        ) : (
          <View key={parte.encabezado.groupId} style={estilos.bloque}>
            <View accessible accessibilityLabel={parte.encabezado.etiqueta}>
              <Texto clase="notaFuerte">{parte.encabezado.nombre}</Texto>
              {parte.encabezado.detalle ? (
                <Texto clase="nota" color="tenue">
                  {parte.encabezado.detalle}
                </Texto>
              ) : null}
            </View>
            {parte.ejercicios.map((x) => uno(x.prescripcion))}
          </View>
        ),
      )}
      <Boton texto={T.finalizar} alTocar={s.hacer.terminar} />
    </Hoja>
  );
}

// ─── La vez pasada ──────────────────────────────────────────────────────────────────────────────

/** Lo de la última vez va aparte y solo se abre a pedido: lo que guía es el plan (Elián, 2026-12-27). */
export function HojaDeLaVezPasada({ visible, alCerrar, s, nombre, antes }: { readonly visible: boolean; readonly alCerrar: () => void; readonly s: SesionParaDibujar; readonly nombre: string; readonly antes: readonly SerieDeAntes[] }) {
  const vez = lineaDeLaVezPasadaDelEjercicio(s.historia, { exerciseId: s.prescripcion.exerciseId, fechaDeLaSesion: s.fecha, hoy: s.hoy, sustituido: s.sustitucion.ejecutado !== null, notacion: s.notacion });
  const renglones = vez?.renglones ?? antes.map((x) => `${x.tipo === 'WARM_UP' ? 'Calentamiento' : 'Serie'} ${numero(x.orden, 0)} · ${loDeAntes(x)}`);
  return (
    <Hoja visible={visible} titulo="La vez pasada" nota={vez ? `${nombre}, ${vez.encabezado.split(' · ')[1] ?? ''}` : nombre} alCerrar={alCerrar} textoDeCerrar="Cerrar la vez pasada">
      {renglones.length > 0 ? (
        <View>
          {renglones.map((r) => (
            <View key={r} style={estilos.renglonDeAntes}>
              <Texto clase="lectura">{r}</Texto>
            </View>
          ))}
        </View>
      ) : (
        <Texto clase="lectura" color="tenue">
          {s.historia === null ? 'Todavía no pudimos leer tu historial.' : 'No lo registraste en los últimos 90 días.'}
        </Texto>
      )}
    </Hoja>
  );
}

const loDeAntes = (x: SerieDeAntes): string => {
  const partes = [x.carga ? `${numero(x.carga.value)} ${x.carga.unit}` : null, x.repeticiones === null ? null : `${numero(x.repeticiones, 0)} reps`, x.segundos === null ? null : tiempoDeLaSerie(x.segundos)].filter((p): p is string => p !== null);
  return partes.length > 0 ? partes.join(' × ') : 'sin dato';
};

// ─── Lo que se usa de vez en cuando ─────────────────────────────────────────────────────────────

export function HojaDeMas({ visible, alCerrar, s, alVerQueSeMide }: { readonly visible: boolean; readonly alCerrar: () => void; readonly s: SesionParaDibujar; readonly alVerQueSeMide: () => void }) {
  const despues = (hace: () => void) => () => {
    alCerrar();
    hace();
  };
  return (
    <Hoja visible={visible} titulo="Más" alCerrar={alCerrar}>
      <Boton texto="Cambiar el ejercicio" deshabilitado={!s.sePuedeSustituir} alTocar={despues(() => s.hacer.abrir({ tipo: 'sustituir', prescriptionId: s.prescripcion.prescriptionId }))} />
      <Boton texto="Ver la rutina entera" alTocar={despues(() => s.hacer.abrir({ tipo: 'rutina' }))} />
      {s.enVivo ? <Boton texto={TEXTOS_DEL_DESCANSO.ajustesDelDescanso} alTocar={despues(() => s.hacer.abrirAjustes(true))} /> : null}
      {s.enVivo ? <Boton texto="Qué tiempos se guardan" alTocar={alVerQueSeMide} /> : null}
    </Hoja>
  );
}

// ─── La técnica ─────────────────────────────────────────────────────────────────────────────────

/** Lo que el profesional dejó escrito de un ejercicio: su nota, la de cada serie y sus parámetros. */
export function indicacionesDelProfesional(p: PrescripcionConObjetivos, filas: readonly FilaDeLaTabla[]): readonly string[] {
  return [
    ...(p.note ? [p.note] : []),
    ...filas.flatMap((f) => (f.nota ? [`${nombreDeLaSerie(filas, f).split(' de ')[0]}: ${f.nota}`] : [])),
    ...p.professionalParameters.map((q) => `${q.label}: ${typeof q.value === 'number' ? numero(q.value) : q.value}${q.unit ? ` ${q.unit}` : ''}`),
  ];
}

export function HojaDeLaTecnica({
  visible,
  nombre,
  prescripcion: p,
  filas,
  mediaId,
  musculos,
  carga = null,
  token,
  sesionPerdida,
  alCerrar,
}: {
  readonly visible: boolean;
  /** El que se hace: con el ejercicio sustituido, los consejos y la foto son los del elegido. */
  readonly nombre: string;
  readonly prescripcion: PrescripcionConObjetivos;
  readonly filas: readonly FilaDeLaTabla[];
  readonly mediaId: string | null;
  readonly musculos: MusculosDelEjercicio | null;
  /** Lo que lleva en la serie que se mira. */
  readonly carga?: LoQueCarga | null;
  readonly token: string;
  readonly sesionPerdida: AlPerder;
  readonly alCerrar: () => void;
}) {
  const barra = useBarra();
  const consejos = consejosDeTecnica(nombre);
  const indicaciones = indicacionesDelProfesional(p, filas);
  return (
    <Hoja visible={visible} titulo={nombre} alCerrar={alCerrar} textoDeCerrar="Cerrar la técnica">
      <EjercicioALaVista nombre={nombre} mediaId={mediaId} musculos={musculos} carga={carga} token={token} sesionPerdida={sesionPerdida}>
        {(yaSeVen) =>
          musculos ? (
            <View style={estilos.musculos}>
              {yaSeVen ? null : <DosCuerpos musculos={musculos} alto={132} separacion={8} />}
              <View style={estilos.textos}>
                <Texto clase="notaFuerte">Trabaja</Texto>
                <Texto clase="lectura">{musculos.texto}</Texto>
                {musculos.textoDeLosQueAcompanan ? (
                  <>
                    <Texto clase="notaFuerte">Acompañan</Texto>
                    <Texto clase="lectura" color="tenue">
                      {musculos.textoDeLosQueAcompanan}
                    </Texto>
                  </>
                ) : null}
              </View>
            </View>
          ) : null
        }
      </EjercicioALaVista>
      {indicaciones.length > 0 ? (
        <View style={estilos.indicaciones}>
          <Texto clase="notaFuerte" color="senal" accessibilityRole="header">
            De tu profesional
          </Texto>
          {indicaciones.map((n) => (
            <Texto key={n} clase="lectura">
              {n}
            </Texto>
          ))}
        </View>
      ) : null}
      {consejos.length > 0 ? (
        <View style={estilos.consejos}>
          <Texto clase="notaFuerte" accessibilityRole="header">
            Para hacerlo bien
          </Texto>
          {consejos.map((c, i) => (
            <View key={c} style={estilos.consejo}>
              <Texto clase="dato" color="tenue">
                {String(i + 1)}
              </Texto>
              <Texto clase="lectura" style={estilos.textos}>
                {c}
              </Texto>
            </View>
          ))}
        </View>
      ) : null}
      {llevaDiscos(nombre) ? (
        <View style={estilos.consejos}>
          <Texto clase="notaFuerte" accessibilityRole="header">
            Tu barra
          </Texto>
          <Fichas nombre="Cuánto pesa tu barra" rol="radio" opciones={BARRAS.map((b) => ({ codigo: String(b), texto: `${b} kg`, etiqueta: `${b} kilos`, elegida: b === barra }))} alTocar={(codigo) => elegirLaBarra(BARRAS.find((b) => String(b) === codigo) ?? barra)} />
          <Texto clase="nota" color="tenue">
            Con ese peso contamos, en la sesión, los discos de cada lado.
          </Texto>
        </View>
      ) : null}
      <CreditoDelCuerpo nombre={nombre} />
    </Hoja>
  );
}

// ─── Los ajustes del descanso ───────────────────────────────────────────────────────────────────

export function HojaDelDescanso({ s }: { readonly s: SesionParaDibujar }) {
  const T = TEXTOS_DEL_DESCANSO;
  const cerrar = () => s.hacer.abrirAjustes(false);
  return (
    <Hoja visible={s.hojaDelDescanso} titulo="El descanso" alCerrar={cerrar} textoDeCerrar={T.cerrarLosAjustes}>
      <Texto clase="notaFuerte" color="tenue">
        Cuándo empieza
      </Texto>
      <View style={estilos.dos}>
        {(
          [
            ['automatico', T.alGuardarLaSerie],
            ['manual', T.loInicioYo],
          ] as const
        ).map(([valor, texto]) => (
          <Boton key={valor} texto={texto} elegido={s.ajustes.inicio === valor} alTocar={() => s.hacer.cambiarAjustes({ inicio: valor })} style={estilos.mitad} />
        ))}
      </View>
      <Texto clase="nota" color="tenue">
        {s.ajustes.inicio === 'automatico' ? 'Empieza solo al terminar cada serie. Llegar al recomendado no corta nada.' : T.comoFuncionaManual}
      </Texto>
      <Interruptor texto={T.vibrarAlLlegar} prendido={s.ajustes.vibrar} alCambiar={(vibrar) => s.hacer.cambiarAjustes({ vibrar })} />
      {AVISOS_SEGUN_DONDE.llegan && s.ajustes.vibrar ? (
        <>
          <Interruptor texto="También con el teléfono bloqueado" prendido={s.ajustes.tambienBloqueado} alCambiar={(tambienBloqueado) => s.hacer.cambiarAjustes({ tambienBloqueado })} />
          {s.ajustes.tambienBloqueado && s.permiso !== 'dado' ? (
            <>
              <Texto clase="nota" color="tenue">
                {s.permiso === 'negado' ? T.vibraSoloConLaAppAbierta : T.paraVibrarBloqueado}
              </Texto>
              {s.permiso === 'sin-pedir' ? <Boton texto={T.permitirAvisos} alTocar={s.hacer.permitirAvisos} /> : null}
            </>
          ) : null}
        </>
      ) : null}
      <Interruptor texto={TEXTOS_DEL_PULIDO.mantenerLaPantalla} detalle={TEXTOS_DEL_PULIDO.mantenerLaPantallaDetalle} prendido={s.pantallaEncendida} alCambiar={s.hacer.cambiarPantallaEncendida} />
      <Texto clase="nota" color="tenue">
        {T.ajustesEnEsteTelefono}
      </Texto>
    </Hoja>
  );
}

// ─── El esfuerzo ────────────────────────────────────────────────────────────────────────────────

export function HojaDelEsfuerzo({ visible, alCerrar, fila, s, notacion }: { readonly visible: boolean; readonly alCerrar: () => void; readonly fila: FilaDeLaTabla; readonly s: SesionParaDibujar; readonly notacion: NotacionDelEsfuerzo }) {
  const t = textosDelEsfuerzo(notacion);
  const opciones = opcionesDelEsfuerzo(fila, filaEscritaDe(s.escritas, fila.setIndex), notacion);
  const pedida = opciones.find((o) => o.pedida);
  return (
    <Hoja visible={visible} titulo={t.titulo} nota={`${t.ayuda}.`} alCerrar={alCerrar}>
      <Texto clase="nota" color="tenue">
        {`${t.ejemplo}.`}
      </Texto>
      <View style={estilos.valores}>
        {opciones.map((o) => (
          <Pressable
            key={o.valor}
            accessibilityRole="button"
            accessibilityLabel={`${t.columna} ${o.texto}${o.pedida ? ', el que pide el plan' : ''}`}
            {...estadoParaElLector({ selected: o.elegida }, 'button')}
            onPress={() => {
              s.hacer.escribir(fila.setIndex, 'rir', o.elegida ? '' : o.valor);
              alCerrar();
            }}
            style={({ pressed }) => [estilos.valor, o.pedida && estilos.pedida, o.elegida && estilos.elegida, pressed && estilos.apretado]}
          >
            <Texto clase="nombre" color={o.elegida ? 'fondo' : 'tinta'}>
              {o.texto}
            </Texto>
          </Pressable>
        ))}
      </View>
      <Texto clase="nota" color="tenue">
        {`${pedida ? `El de borde punteado (${pedida.texto}) es el que pide el plan. ` : ''}Si no elegís ninguno, queda el del plan.`}
      </Texto>
    </Hoja>
  );
}

// ─── ¿Cuántas hiciste? ──────────────────────────────────────────────────────────────────────────

export function HojaDelRango({ estado, hacer }: { readonly estado: EstadoDelDialogoDeRepeticiones | null; readonly hacer: AccionesDeLaSesion }) {
  const T = TEXTOS_DEL_RANGO;
  const [conCampo, setConCampo] = useState(false);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const clave = estado?.tipo === 'pregunta' ? `${estado.serie}:${estado.rango.min}:${estado.rango.max}` : (estado?.tipo ?? '');
  // Cada pregunta empieza limpia: sin el campo (salvo que el rango no entre en botones), sin texto y sin error.
  useEffect(() => {
    setConCampo(estado?.tipo === 'pregunta' && estado.opciones === null);
    setTexto('');
    setError(null);
    // Solo con otra pregunta: `estado` cambia de objeto en cada dibujo de la sesión.
  }, [clave]);
  const anotar = () => (texto.trim() === '' ? setError(T.faltaElNumero) : setError(hacer.escribirRango(texto)));
  if (estado?.tipo === 'aviso') {
    return (
      <Hoja visible titulo="Desde ahora no te preguntamos" nota={T.avisoNoPreguntarMas} alCerrar={hacer.entendidoElRango}>
        <Boton texto={T.entendido} tipo="principal" alTocar={hacer.entendidoElRango} />
      </Hoja>
    );
  }
  return (
    <Hoja visible={estado !== null} titulo={T.pregunta} nota={estado ? `${estado.serie}. ${T.delPlan(estado.rango)}` : undefined} alCerrar={hacer.cancelarRango} textoDeCerrar={T.cancelar}>
      {estado?.opciones && !conCampo ? (
        <>
          <View style={estilos.valores}>
            {estado.opciones.map((n) => (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={T.opcion(n)} onPress={() => hacer.responderRango(n)} style={({ pressed }) => [estilos.valor, estilos.valorAlto, pressed && estilos.apretado]}>
                <Texto clase="cifra">{String(n)}</Texto>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      {estado && conCampo ? (
        <>
          <Campo
            etiqueta={T.campo}
            value={texto}
            onChangeText={(t) => {
              setTexto(t);
              if (error) setError(null);
            }}
            keyboardType="number-pad"
            autoFocus
            maxLength={4}
            error={error}
            onSubmitEditing={anotar}
            returnKeyType="done"
          />
          <Boton texto={T.anotar} tipo="principal" alTocar={anotar} />
        </>
      ) : null}
      <View style={estilos.dePares}>
        {estado?.opciones && !conCampo ? <Boton texto={T.otraCantidad} alto="chico" style={estilos.deAPares} alTocar={() => setConCampo(true)} /> : null}
        <Boton texto={T.noPreguntarMas} alto="chico" style={estilos.deAPares} alTocar={hacer.noPreguntarMas} />
      </View>
    </Hoja>
  );
}

// ─── Escribir un tiempo ─────────────────────────────────────────────────────────────────────────

/** El tiempo de una serie: queda escrito en la fila, y se registra con ella. */
export function HojaDelTiempo({ visible, alCerrar, fila, s }: { readonly visible: boolean; readonly alCerrar: () => void; readonly fila: FilaDeLaTabla; readonly s: SesionParaDibujar }) {
  const escrito = filaEscritaDe(s.escritas, fila.setIndex).tiempo ?? '';
  return (
    <Hoja visible={visible} titulo="Cuánto duró" nota={nombreDeLaSerie(s.filas, fila)} alCerrar={alCerrar}>
      <Campo etiqueta="Tiempo de la serie" ayuda="Minutos y segundos (1:30) o solo segundos (45)." value={escrito} onChangeText={(t) => s.hacer.escribir(fila.setIndex, 'tiempo', t)} keyboardType="numbers-and-punctuation" autoFocus maxLength={8} onSubmitEditing={alCerrar} returnKeyType="done" />
      <Boton texto="Listo" tipo="principal" alTocar={alCerrar} />
    </Hoja>
  );
}

/** Cuánto duró el cardio: se registra al tocar el botón. */
export function HojaDelCardio({ visible, alCerrar, hacer, indicado, ocupado }: { readonly visible: boolean; readonly alCerrar: () => void; readonly hacer: AccionesDeLaSesion; readonly indicado: string; readonly ocupado: boolean }) {
  const T = TEXTOS_DEL_CARDIO;
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (visible) return;
    setTexto('');
    setError(null);
  }, [visible]);
  const registrar = () => {
    const e = hacer.escribirCardio(texto);
    setError(e);
    if (e === null) alCerrar();
  };
  return (
    <Hoja visible={visible} titulo={T.duracion} nota={`${T.indicado}: ${indicado}`} alCerrar={alCerrar}>
      <Campo
        etiqueta={T.duracion}
        ayuda={T.ayudaDeLaDuracion}
        error={error}
        value={texto}
        onChangeText={(t) => {
          setTexto(t);
          if (error) setError(null);
        }}
        keyboardType="numbers-and-punctuation"
        autoFocus
        maxLength={8}
        onSubmitEditing={registrar}
        returnKeyType="done"
      />
      <Boton texto={T.registrar} tipo="principal" ocupado={ocupado} alTocar={registrar} />
    </Hoja>
  );
}

/** Lo mismo que explica la versión de siempre, con los nombres de los botones de esta. */
export function HojaDeLosTiempos({ visible, alCerrar }: { readonly visible: boolean; readonly alCerrar: () => void }) {
  return (
    <Hoja visible={visible} titulo="Qué se mide y quién lo ve" alCerrar={alCerrar}>
      <Texto clase="lectura">Se guardan los momentos en que empezás, pausás, seguís y terminás la sesión, y los del descanso y el reloj de cada serie. Abrir la técnica, la rutina, el plan o el historial no se guarda.</Texto>
      <Texto clase="lectura">Los ven vos y el profesional de tu plan. No usamos ubicación, micrófono, cámara ni sensores.</Texto>
      <Texto clase="nota" color="tenue">
        {COPY_ENTRENAMIENTO_POR_SERIE.noSonMinutosDeEsfuerzo}
      </Texto>
    </Hoja>
  );
}

export const TEXTO_SIN_PLAN = COPY_ENTRENAMIENTO.planNoDisponible;

const estilos = estilosPorTema((C) => ({
  serie: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.linea, paddingVertical: 9 },
  laSerie: { flex: 1, minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  numero: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: C.lineaFuerte, borderStyle: 'dotted', alignItems: 'center', justifyContent: 'center' },
  numeroHecho: { backgroundColor: C.entrenamiento2, borderColor: C.entrenamiento2, borderStyle: 'solid' },
  numeroActual: { borderColor: C.accion, borderStyle: 'solid' },
  renglonDeSerie: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.minimo },
  textoDeSerie: { flexShrink: 1 },
  textos: { flex: 1, gap: 2 },
  renglonDeAntes: { minHeight: TOQUE, justifyContent: 'center', borderTopWidth: 1, borderTopColor: C.linea, paddingVertical: 9 },
  apretado: { opacity: 0.7 },
  ayuda: { gap: ESPACIO.chico },

  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: 10, paddingHorizontal: 10, marginHorizontal: -10, borderRadius: 18, borderWidth: 1, borderColor: 'transparent' },
  ejercicioActual: { borderColor: C.accion },
  bloque: { gap: 4, paddingTop: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.linea },


  musculos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  indicaciones: { gap: 4, padding: ESPACIO.medio, borderRadius: 16, borderWidth: 1, borderColor: C.senalBorde, backgroundColor: C.senalVelo },
  consejos: { gap: ESPACIO.chico },
  consejo: { flexDirection: 'row', gap: ESPACIO.medio, alignItems: 'baseline' },

  dos: { flexDirection: 'row', gap: ESPACIO.chico },
  mitad: { flex: 1 },
  dePares: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  deAPares: { flexGrow: 1, flexBasis: '46%', maxWidth: '100%' },
  valores: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  valor: { minWidth: 54, minHeight: 52, paddingHorizontal: 12, borderRadius: 26, borderWidth: 1, borderColor: C.bordeBoton, alignItems: 'center', justifyContent: 'center' },
  valorAlto: { flexGrow: 1, minHeight: 60, borderRadius: 30, backgroundColor: C.boton },
  pedida: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.tinta },
  elegida: { backgroundColor: C.tinta, borderColor: C.tinta, borderStyle: 'solid' },
}));
