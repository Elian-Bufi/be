/**
 * «Ya la hice»: registrar una sesión del plan que se hizo sin la app, en una sola pantalla. Llega con todo tildado: la
 * persona destilda lo que no hizo, cambia lo que fue distinto y dice cuándo fue. El botón está siempre a la vista, con lo que
 * va a quedar registrado arriba.
 *
 * - **Sin inventar nada:** lo que no se cambia queda «como el plan», y así lo ve el profesional. Una serie a la que el plan no
 *   le da un número pide lo que se hizo. En otro día la hora se elige: no viene puesta.
 * - **«Hice otra cosa en su lugar»** no toca los ejercicios: se cuenta en la nota, y volver recupera lo que se había marcado.
 * - Las reglas, el borrador, el envío y el aviso de salir sin registrar son los de siempre (`pantallas/registro-rapido.tsx`).
 */
import { COPY_ENTRENAMIENTO, rotulosDeLasSeries, seMuestraElEsfuerzoDeLaSerie, tipoDeSerie, type PrescripcionConObjetivos } from '@be/domain';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { partesParaMostrar } from '../../bloques-en-la-sesion';
import type { RegistroRapidoAbierto, RegistroRapidoParaDibujar } from '../../dibujo-del-registro-rapido';
import { ejerciciosDeLaSesion, useFichasDeEjercicios } from '../../fichas-de-ejercicios';
import { fechaLarga } from '../../formato';
import { estadoParaElLector } from '../../para-el-lector';
import { PantallaDeRegistroRapido } from '../../pantallas/registro-rapido';
import {
  armarRegistro,
  claveDeSerie,
  diaFijo,
  diasParaElegir,
  elegir,
  escribir,
  estadoEnElFinal,
  franjaDe,
  franjasDisponibles,
  horaQueSigue,
  horasDisponibles,
  lineaDelPlan,
  ESPACIO_SIN_CORTE,
  marcarSerie,
  seAnotaLaDuracion,
  textoAntesDeRegistrar,
  tieneAlgoEscrito,
  textoDeHora,
  TEXTOS_DEL_REGISTRO_RAPIDO as T,
  type Franja,
  type Respuestas,
} from '../../registro-rapido';
import { unidadDelEjercicio } from '../../series-de-la-sesion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton, type ConPuntero } from '../boton';
import { Campo } from '../campo';
import { Columnas } from '../columnas';
import { Hoja } from '../hoja';
import { ImagenRedonda } from '../imagen-redonda';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { EsperaDeLaSesionNueva } from '../sesion/espera';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import {
  comoQuedaElEjercicio,
  dejarloComoElPlan,
  duroLoDelPlan,
  filaParaEditar,
  hayParaCopiar,
  igualEnLasQueSiguen,
  loQueQueda,
  losQueSeAnotan,
  TEXTOS_A_MANO,
  tiempoEscrito,
  tiempoPedido,
  tildarEjercicio,
  volverAlPlan,
} from './a-mano';
import { Falla } from './acciones';
import { fotoDe } from './ejercicio';
import { DibujoDeLaCasilla, EditorDeSerie, FilaDeSerie } from './serie-escrita';

const Y = {
  paraQue: 'Para una sesión que hiciste sin la app.',
  // Decir «lo que no toques queda como el plan» cuando el plan trae rangos no era cierto: esos hay que anotarlos.
  sinTocar: 'Lo que no toques queda como el plan.',
  algunosSeAnotan: 'En los que dicen «Anotar», contá lo que hiciste. Los demás quedan como el plan.',
  todosSeAnotan: 'Anotá lo que hiciste en cada ejercicio.',
  faltaAnotar: (n: number, yLaHora: boolean) => `Te falta anotar ${n === 1 ? 'un ejercicio' : `${n} ejercicios`}${yLaHora ? ' y elegir la hora' : ''}.`,
  queHiciste: 'Qué hiciste',
  otraCosa: 'Hice otra cosa en su lugar',
  volverAlPlan: 'Hice la del plan',
  explicacionDeOtraCosa: 'Los ejercicios del plan quedan sin registrar. Contá qué hiciste en la nota: la ve tu profesional.',
  tildarTodos: 'Tildar todos',
  destildarTodos: 'Destildar todos',
  sinLaHora: 'Elegí a qué hora fue.',
  ayudaDeLasSeries: 'Tocá la serie que fue distinta. Lo que no escribas queda con lo que pide el plan.',
  ayudaSiSeAnota: 'Anotá lo que hiciste en cada serie.',
  ayudaPorTiempo: (n: number) => (n === 1 ? 'Anotá cuánto duró.' : 'Anotá cuánto duró cada serie.'),
  todasComoElPlan: 'Todas como el plan',
  elPlan: 'el plan',
  igualEnLasQueSiguen: 'Igual en las que siguen',
  listo: 'Listo',
} as const;

export function YaLaHiceNueva(props: ComponentProps<typeof PantallaDeRegistroRapido>) {
  return <PantallaDeRegistroRapido {...props} dibujo={(d) => <Dibujo d={d} />} />;
}

function Dibujo({ d }: { readonly d: RegistroRapidoParaDibujar }) {
  useTituloFijo(T.yaLaHice, true);
  if (d.tipo === 'cargando') return <EsperaDeLaSesionNueva tipo="leyendo" reintentar={() => undefined} />;
  if (d.tipo === 'retirado') return <EsperaDeLaSesionNueva tipo="retirada" reintentar={() => undefined} />;
  if (d.tipo === 'error') {
    return (
      <Aviso titulo="No pudimos traer la sesión" texto={d.sinConexion ? 'Parece que no hay conexión. Probá de nuevo.' : T.sinPlanDeLaSerie} icono={d.sinConexion ? 'sin-conexion' : 'aviso'}>
        <Boton texto="Reintentar" icono="actualizar" alTocar={d.reintentar} />
      </Aviso>
    );
  }
  return <Abierto d={d} />;
}

function Abierto({ d }: { readonly d: RegistroRapidoAbierto }) {
  const { ctx, respuestas: r, hacer, token, sesionPerdida, ir, listo, preguntaElEsfuerzo } = d;
  const fichas = useFichasDeEjercicios(token, ejerciciosDeLaSesion(ctx.sesion), sesionPerdida);
  // Lo marcado antes de «Hice otra cosa»: volver no lo pierde.
  const delPlan = useRef<Respuestas | null>(null);
  const distinto = r.eleccion === 'distinto';
  const conSeries = ctx.sesion.prescriptions.filter((p) => p.sets.length > 0);

  // Registrada: la sesión registrada es la que la muestra, con la pregunta del esfuerzo y la nota.
  const executionId = listo?.executionId ?? null;
  useEffect(() => {
    if (executionId) ir({ nombre: 'ejecucion-de-entrenamiento', id: executionId, aviso: COPY_ENTRENAMIENTO.sesionRegistrada, ...(preguntaElEsfuerzo ? { esfuerzo: { minutos: null } } : {}) }, 'reemplazar');
  }, [executionId, ir, preguntaElEsfuerzo]);

  const armado = armarRegistro(ctx, r, new Date());
  const faltaLaHora = r.dia !== ctx.hoy && r.hora === null;
  // El texto de siempre habla de pasos que acá no hay.
  const aviso = d.aviso ? (d.aviso.texto === T.faltaUnaSerie ? T.faltaTildar : d.aviso.texto) : null;
  const faltan = distinto ? 0 : conSeries.filter((p) => comoQuedaElEjercicio(p, r.ejercicios[p.prescriptionId]).estado === 'falta-anotar').length;
  const nota = aviso ?? (faltan > 0 ? Y.faltaAnotar(faltan, faltaLaHora) : faltaLaHora ? Y.sinLaHora : armado.ok ? textoAntesDeRegistrar(armado.resumen) : null);
  const seAnotan = losQueSeAnotan(conSeries).length;
  const bajada = `${Y.paraQue}${distinto ? '' : ` ${seAnotan === 0 ? Y.sinTocar : seAnotan === conSeries.length ? Y.todosSeAnotan : Y.algunosSeAnotan}`}`;
  usePieDeLaPantalla(
    d.yaRegistrada
      ? { nota, botones: [{ texto: T.verElRegistro }] }
      : d.conDatos
        ? { nota, botones: [{ texto: T.irAEntrenamiento }] }
        : { nota, conError: d.aviso?.tipo === 'error', botones: [{ texto: d.ocupado || listo ? T.registrando : T.registrar, ocupado: d.ocupado || listo !== null }] },
    [d.yaRegistrada ? hacer.verElRegistro : d.conDatos ? hacer.irAEntrenamiento : hacer.registrar],
  );

  const todos = conSeries.every((p) => estadoEnElFinal(p, r.ejercicios[p.prescriptionId]).estado !== 'sin-registrar');
  const cambiado = d.cambiando ? (ctx.sesion.prescriptions.find((p) => p.prescriptionId === d.cambiando) ?? null) : null;
  const fila = (p: PrescripcionConObjetivos) => <Ejercicio key={p.prescriptionId} p={p} d={d} mediaId={fotoDe(fichas, p)} />;

  return (
    <View style={estilos.pantalla}>
      <View style={estilos.cabeza}>
        <Texto clase="pantalla">{d.etiqueta}</Texto>
        <Texto clase="nota" color="tenue">
          {diaFijo(ctx) ? `${fechaLarga(ctx.fecha)}. ${bajada}` : bajada}
        </Texto>
      </View>
      <Columnas
        parte="56%"
        separacion={ESPACIO.grande}
        primera={
          <>
            {diaFijo(ctx) ? null : <QueDia d={d} />}
            <Seccion titulo={distinto ? T.nota.replace(' (opcional)', '') : Y.queHiciste} primera={diaFijo(ctx)} alLado={distinto || conSeries.length < 2 ? null : <Boton texto={todos ? Y.destildarTodos : Y.tildarTodos} alto="chico" alTocar={() => hacer.cambiar(conSeries.reduce((x, p) => tildarEjercicio(ctx, x, p.prescriptionId, !todos), r))} />}>
              {distinto ? (
                <>
                  <Texto clase="nota" color="tenue">
                    {Y.explicacionDeOtraCosa}
                  </Texto>
                  <Nota d={d} />
                </>
              ) : (
                <View>
                  {partesParaMostrar({ prescriptions: [...ctx.sesion.prescriptions], exerciseGroups: ctx.sesion.exerciseGroups ?? [] }, 'resumen').map((parte) =>
                    parte.tipo === 'suelto' ? (
                      fila(parte.ejercicio.prescripcion)
                    ) : (
                      <View key={parte.encabezado.groupId} style={estilos.bloque}>
                        <View accessible accessibilityLabel={parte.encabezado.etiqueta} style={estilos.cabezaDelBloque}>
                          <Texto clase="notaFuerte">{parte.encabezado.nombre}</Texto>
                          {parte.encabezado.detalle ? (
                            <Texto clase="nota" color="tenue">
                              {parte.encabezado.detalle}
                            </Texto>
                          ) : null}
                        </View>
                        {parte.ejercicios.map((e) => fila(e.prescripcion))}
                      </View>
                    ),
                  )}
                </View>
              )}
              {conSeries.length === 0 ? null : (
                <Boton
                  texto={distinto ? Y.volverAlPlan : Y.otraCosa}
                  alTocar={() => {
                    if (!distinto) delPlan.current = r;
                    const { dia, hora, nota: escrita } = r;
                    hacer.cambiar(distinto ? { ...(delPlan.current ?? elegir(ctx, r, 'todo')), dia, hora, nota: escrita } : elegir(ctx, r, 'distinto'));
                  }}
                />
              )}
            </Seccion>
          </>
        }
        segunda={
          <>
            <AQueHora d={d} />
            {distinto ? null : (
              <Seccion titulo="Una nota">
                <Nota d={d} />
              </Seccion>
            )}
            <Texto clase="nota" color="tenue">
              {COPY_ENTRENAMIENTO.confirmarEsDefinitivo}
            </Texto>
          </>
        }
      />
      {cambiado ? <LasSeries key={cambiado.prescriptionId} p={cambiado} d={d} aviso={d.aviso?.tipo === 'error' ? aviso : null} /> : null}
    </View>
  );
}

function Nota({ d }: { readonly d: RegistroRapidoAbierto }) {
  const distinto = d.respuestas.eleccion === 'distinto';
  return (
    <Campo
      etiqueta={T.nota}
      ayuda={distinto ? T.ayudaDeLaNotaDistinto : T.ayudaDeLaNota}
      value={d.respuestas.nota}
      multiline
      maxLength={1000}
      onChangeText={(nota) => d.hacer.cambiar({ ...d.respuestas, nota })}
    />
  );
}

// ─── Cuándo ──────────────────────────────────────────────────────────────────────────────────────

function Opciones<V extends string | number>({ nombre, opciones, valor, alElegir }: { readonly nombre: string; readonly opciones: readonly { readonly valor: V; readonly texto: string }[]; readonly valor: V | null; readonly alElegir: (v: V) => void }) {
  return (
    <View style={estilos.opciones} accessibilityRole="radiogroup" accessibilityLabel={nombre}>
      {opciones.map((o) => (
        <Boton key={o.valor} texto={o.texto} alto="chico" elegido={o.valor === valor} alTocar={() => alElegir(o.valor)} />
      ))}
    </View>
  );
}

function QueDia({ d }: { readonly d: RegistroRapidoAbierto }) {
  const { ctx, respuestas: r, hacer } = d;
  return (
    <Seccion titulo={T.cuando} primera>
      <Opciones nombre={T.cuando} opciones={diasParaElegir(ctx)} valor={r.dia} alElegir={(dia) => hacer.cambiar({ ...r, dia, hora: horaQueSigue(r.hora, dia, new Date()) })} />
    </Seccion>
  );
}

function AQueHora({ d }: { readonly d: RegistroRapidoAbierto }) {
  const { ctx, respuestas: r, hacer } = d;
  const [elegida, setElegida] = useState<Franja | null>(null);
  const esHoy = r.dia === ctx.hoy;
  const ahora = new Date();
  const franjas = franjasDisponibles(r.dia, ahora);
  // Hoy, sin elegir, es «recién». Una parte del día que en el día elegido todavía no llegó deja de estar elegida.
  const pedida = franjaDe(r.hora) ?? elegida;
  const franja = pedida && franjas.some((f) => f.valor === pedida) ? pedida : null;
  const opciones = [...(esHoy ? [{ valor: 'recien' as const, texto: T.recien }] : []), ...franjas.map((f) => ({ valor: f.valor, texto: f.texto }))];
  return (
    <Seccion titulo={T.aQueHora}>
      <Opciones<Franja | 'recien'>
        nombre={T.aQueHora}
        opciones={opciones}
        valor={franja ?? (esHoy ? 'recien' : null)}
        alElegir={(v) => {
          setElegida(v === 'recien' ? null : v);
          if (v === 'recien' || franjaDe(r.hora) !== v) hacer.cambiar({ ...r, hora: null });
        }}
      />
      {franja ? <Opciones nombre="La hora" opciones={horasDisponibles(franja, r.dia, ahora).map((h) => ({ valor: h, texto: textoDeHora(h) }))} valor={r.hora} alElegir={(hora) => hacer.cambiar({ ...r, hora })} /> : null}
      {r.hora === null && (franja || !esHoy) ? (
        <Texto clase="nota" color="tenue">
          {esHoy ? T.sinHoraHoy : T.faltaLaHora}
        </Texto>
      ) : null}
    </Seccion>
  );
}

// ─── Los ejercicios ──────────────────────────────────────────────────────────────────────────────

function Ejercicio({ p, d, mediaId }: { readonly p: PrescripcionConObjetivos; readonly d: RegistroRapidoAbierto; readonly mediaId: string | null }) {
  const { ctx, respuestas: r, hacer, token, sesionPerdida } = d;
  const e = r.ejercicios[p.prescriptionId];
  const { estado, texto } = comoQuedaElEjercicio(p, e);
  const sinSeries = estado === 'sin-series';
  // Con todas sus series destildadas, no se hizo.
  const hecho = !sinSeries && estado !== 'sin-registrar';
  const falta = estado === 'falta-anotar';
  // Al lado del botón, «4 × 4–6 + 2 de calentamiento» no entra en un renglón: puede cortar antes del «+», nunca una palabra.
  const plan = lineaDelPlan(p, ctx.notacion).replaceAll(`${ESPACIO_SIN_CORTE}+`, ' +');
  const tieneError = Object.keys(d.errores).some((k) => k.startsWith(`${p.prescriptionId}:`));
  const adentro = (
    <>
      {sinSeries ? <View style={estilos.sinCasilla} /> : <DibujoDeLaCasilla marcada={hecho} />}
      <View style={!hecho && !sinSeries ? estilos.apagada : null}>
        <ImagenRedonda token={token} mediaId={mediaId} sesionPerdida={sesionPerdida} diametro={52} icono="entrenamiento" />
      </View>
      <View style={estilos.textos}>
        <Texto clase="nombre" color={hecho || sinSeries ? 'tinta' : 'tenue'}>
          {p.exerciseName}
        </Texto>
        <Texto clase="nota" color="tenue">
          {plan}
        </Texto>
        <Texto clase="nota" color={falta || tieneError ? 'senal' : estado === 'cambiado' ? 'tinta' : 'tenue'}>
          {hecho || sinSeries ? texto : 'No lo hice'}
        </Texto>
      </View>
    </>
  );
  return (
    <View style={estilos.fila}>
      {sinSeries ? (
        <View style={estilos.tocable}>{adentro}</View>
      ) : (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={[p.exerciseName, plan, hecho ? texto : null].filter(Boolean).join('. ')}
          {...estadoParaElLector({ checked: hecho })}
          onPress={() => hacer.cambiar(tildarEjercicio(ctx, r, p.prescriptionId, !hecho))}
          style={({ pressed, hovered }: ConPuntero) => [estilos.tocable, hovered && estilos.encima, pressed && estilos.apretado]}
        >
          {adentro}
        </Pressable>
      )}
      {hecho ? (
        <Boton
          texto={falta ? T.anotar : T.cambiar}
          etiqueta={falta ? T.anotarEjercicio(p.exerciseName) : T.cambiarEjercicio(p.exerciseName)}
          tipo={falta ? 'senal' : 'secundario'}
          alto="chico"
          alTocar={() => hacer.abrirCambio(p.prescriptionId)}
        />
      ) : null}
    </View>
  );
}

/** Las series de un ejercicio, en una hoja: cada una con su casilla, y sus números al abrirla. */
function LasSeries({ p, d, aviso }: { readonly p: PrescripcionConObjetivos; readonly d: RegistroRapidoAbierto; readonly aviso: string | null }) {
  const { ctx, respuestas: r, hacer } = d;
  const notacion = ctx.notacion ?? 'RIR';
  const pide = ctx.pideElEsfuerzo !== false;
  const series = r.ejercicios[p.prescriptionId]?.series ?? {};
  const rotulos = rotulosDeLasSeries(p.sets);
  const queda = (n: number) => (series[n] ? loQueQueda(p, n, series[n], notacion, pide) : null);
  // Se abre en la que falta anotar o, si no falta ninguna, en la primera que cuenta.
  const [abierta, setAbierta] = useState<number | null>(() => (p.sets.find((s) => queda(s.setIndex)?.falta) ?? p.sets.find((s) => tipoDeSerie(s) !== 'WARM_UP') ?? p.sets[0])?.setIndex ?? null);
  const porTiempo = seAnotaLaDuracion(p);
  const alPlan = volverAlPlan(p, r.ejercicios[p.prescriptionId]);
  // Al pie, y no debajo de los números: en una ventana baja quedaba tapado y nadie sabía que estaba.
  const copiar = abierta !== null && hayParaCopiar(r, p, abierta) ? abierta : null;
  return (
    <Hoja
      visible
      titulo={p.exerciseName}
      nota={porTiempo && losQueSeAnotan([p]).length > 0 ? Y.ayudaPorTiempo(p.sets.length) : losQueSeAnotan([p]).length > 0 ? Y.ayudaSiSeAnota : Y.ayudaDeLasSeries}
      alCerrar={hacer.cerrarElCambio}
      pie={
        <View style={estilos.pie}>
          {alPlan ? (
            <Boton
              texto={alPlan === 'anotar' ? Y.todasComoElPlan : T.dejarComoElPlan}
              alTocar={() => (alPlan === 'anotar' ? hacer.cambiar(dejarloComoElPlan(ctx, r, p)) : hacer.dejarComoElPlan(p.prescriptionId))}
              style={estilos.parejo}
            />
          ) : null}
          {copiar !== null ? <Boton texto={Y.igualEnLasQueSiguen} alTocar={() => hacer.cambiar(igualEnLasQueSiguen(r, p, copiar))} style={estilos.parejo} /> : null}
          <Boton texto={Y.listo} tipo="principal" alTocar={() => hacer.listoElCambio(p.prescriptionId)} style={estilos.parejo} />
        </View>
      }
    >
      <Falla texto={aviso} />
      <View>
        {p.sets.map((s, i) => {
          const serie = series[s.setIndex];
          const q = queda(s.setIndex);
          const rotulo = rotulos[i];
          if (!serie || !q || !rotulo) return null;
          const errores = d.errores[claveDeSerie(p.prescriptionId, s.setIndex)];
          const esLaAbierta = abierta === s.setIndex;
          return (
            <FilaDeSerie
              key={s.setIndex}
              nombre={T.serie(rotulo.numero)}
              ejercicio={p.exerciseName}
              queda={q.falta && !esLaAbierta ? (porTiempo ? T.anotaLaDuracion : TEXTOS_A_MANO.falta) : q.texto}
              marca={q.comoElPlan || duroLoDelPlan(p, s.setIndex, serie) ? T.comoElPlan.toLowerCase() : q.falta && esLaAbierta && !tieneAlgoEscrito(serie.escrita) ? Y.elPlan : null}
              error={!esLaAbierta && errores ? (Object.values(errores)[0] ?? null) : null}
              marcada={serie.hecha}
              abierta={esLaAbierta}
              alMarcar={() => hacer.cambiar(marcarSerie(r, p.prescriptionId, s.setIndex, !serie.hecha))}
              alAbrir={() => setAbierta(esLaAbierta ? null : s.setIndex)}
            >
              <EditorDeSerie
                fila={filaParaEditar({ setIndex: s.setIndex, objetivo: s.target, planificada: true, tipo: tipoDeSerie(s), numero: rotulo.numero })}
                nombre={T.serie(rotulo.numero)}
                ejercicio={p}
                escrita={serie.escrita}
                unidad={unidadDelEjercicio(p)}
                notacion={notacion}
                conEsfuerzo={seMuestraElEsfuerzoDeLaSerie(pide, tipoDeSerie(s))}
                tiempo={porTiempo ? { valor: tiempoEscrito(serie.escrita, null), delPlan: tiempoPedido(p, s.setIndex) } : null}
                errores={errores}
                alEscribir={(campo, texto) => hacer.cambiar(escribir(r, p.prescriptionId, s.setIndex, campo, texto))}
              />

            </FilaDeSerie>
          );
        })}
      </View>
    </Hoja>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  cabeza: { gap: ESPACIO.minimo },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  bloque: { marginTop: ESPACIO.medio, paddingHorizontal: ESPACIO.medio, paddingTop: ESPACIO.medio, borderWidth: 1, borderColor: C.linea, borderRadius: RADIO.tarjeta },
  cabezaDelBloque: { gap: 2, paddingBottom: ESPACIO.chico },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, borderTopWidth: 1, borderTopColor: C.suave },
  tocable: { flex: 1, minWidth: 0, minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: ESPACIO.chico, borderRadius: RADIO.control },
  textos: { flex: 1, minWidth: 0, gap: 1 },
  sinCasilla: { width: 28 },
  // La foto del que no se hizo queda, apagada: se ve qué falta sin leer.
  apagada: { opacity: 0.45 },
  pie: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  encima: { backgroundColor: C.velo },
  apretado: { opacity: 0.6 },
}));
