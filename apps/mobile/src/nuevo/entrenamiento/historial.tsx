/**
 * Entrenamiento · Historial: doce semanas en bloques, uno por sesión, y debajo las sesiones. No depende del plan de ahora
 * (DL-096): lo que la persona registró sigue siendo suyo aunque el vínculo haya terminado. Es de solo lectura; cada sesión,
 * con su original y sus correcciones, está en su propia pantalla.
 *
 * Una semana sin nada es «sin registro»: no dice que no se entrenó.
 */
import { COPY_ENTRENAMIENTO, CUANDO_EN_LA_APP, cuentaDeSeries, etiquetaDeCondicionRegistrada, registroVigente, type MiActividad } from '@be/domain';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { filasDelHistorialDeEjemplo } from '../../ejemplos-en-el-telefono';
import { dia as diaDe, diaYMes, fechaLarga } from '../../formato';
import { filaDeSesion, TEXTOS_DEL_HISTORIAL } from '../../historial-en-filas';
import type { Ir } from '../../navegacion';
import { estadoParaElLector } from '../../para-el-lector';
import { agendaDeLasSemanas } from '../../semanas-de-entrenamiento';
import { TEXTOS_DE_LA_VUELTA } from '../../textos-de-la-vuelta';
import { volverAHoy, type DondeSeVe } from '../../volver-a-hoy';
import { Boton, BotonRedondo, type ConPuntero } from '../boton';
import { Columnas } from '../columnas';
import { Ejemplo } from '../ejemplo';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { deLaSemana, rotuloDeLaSemana, semanasEnBloques, SEMANAS_DEL_HISTORIAL_NUEVO, type SemanaEnBloques } from './dia';
import { useAgenda, useHistorial, useMisActividades, usePlanes, type AlPerderLaSesion, type Ejecucion } from './lecturas';
import { RenglonDeActividad, useOtraActividad } from './hice-otra-actividad';

const DE_A_CUANTAS = 12;

type DelHistorial = { readonly date: string } & ({ readonly sesion: Ejecucion; readonly otra: null } | { readonly sesion: null; readonly otra: MiActividad });

export function HistorialDeEntrenamiento({ hoy, identidadId, token, sesionPerdida, ir, dondeSeVe }: { readonly hoy: string; readonly identidadId: string; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir; /** Adónde lleva «Ir a Entrenamiento» si no hay nada: a la otra pestaña, o a la zona. */ readonly dondeSeVe: DondeSeVe }) {
  const compu = useEsCompu();
  const { r, cargar, sinActualizar } = useHistorial(token, hoy, sesionPerdida);
  const { agenda } = useAgenda(token, hoy, sesionPerdida);
  const { actividades, quienes, llego: llegaronLasOtras, cargar: cargarOtras } = useMisActividades(token, hoy, sesionPerdida);
  const otra = useOtraActividad({ token, hoy, quienes, recargar: cargarOtras, sesionPerdida });
  const [semana, setSemana] = useState<string | null>(null);
  const [cuantas, setCuantas] = useState(DE_A_CUANTAS);
  const sesiones = useMemo(() => (r?.ok ? [...r.datos.data.executions].sort((a, b) => (a.date === b.date ? (a.occurredAt < b.occurredAt ? 1 : -1) : a.date < b.date ? 1 : -1)) : []), [r]);
  const bloques = useMemo(() => semanasEnBloques({ hoy, sesiones: sesiones.map((e) => ({ date: e.date, hecha: filaDeSesion(e).hecha })), agenda: agenda ? agendaDeLasSemanas(agenda) : null, otras: actividades ?? [] }), [hoy, sesiones, agenda, actividades]);
  // Las sesiones y lo de afuera del plan, en una sola lista: de lo más nuevo a lo más viejo y, en el mismo día, la sesión primero.
  const enOrden = useMemo<readonly DelHistorial[]>(
    () => [...sesiones.map((e) => ({ date: e.date, sesion: e, otra: null })), ...(actividades ?? []).map((a) => ({ date: a.date, sesion: null, otra: a }))].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [sesiones, actividades],
  );

  if (!r) return <Verificando />;
  if (faltaElA3(r)) return <SinA3 texto={COPY_ENTRENAMIENTO.historialNecesitaA3} ir={ir} />;
  if (!r.ok) return <NoSePudo falla={r} reintentar={() => void cargar()} />;
  const planes = <TusPlanes identidadId={identidadId} token={token} sesionPerdida={sesionPerdida} ir={ir} primera={compu} />;
  // Con alguna otra actividad hay algo para mostrar: no se dice «vacío» antes de saberlo.
  if (sesiones.length === 0 && !llegaronLasOtras) return <Verificando />;
  if (sesiones.length === 0 && !actividades?.length && !otra.aviso) {
    const t = TEXTOS_DE_LA_VUELTA.vacios.sinSesionesEnElPeriodo;
    return (
      <View style={estilos.pantalla}>
        <Aviso titulo={t.titulo} texto={t.queAparece} icono="entrenamiento">
          <Texto clase="nota" color="tenue">
            {t.siguientePaso}
          </Texto>
          <Boton texto={t.accion} alTocar={() => volverAHoy('entrenamiento', dondeSeVe)} style={estilos.suelto} />
        </Aviso>
        <Ejemplo cuando={CUANDO_EN_LA_APP.sesiones}>
          {filasDelHistorialDeEjemplo(hoy).map((f) => (
            <Renglon key={f.id} titulo={f.titulo} detalle={[f.fecha, f.detalle].filter(Boolean).join(' · ')} />
          ))}
        </Ejemplo>
        {planes}
      </View>
    );
  }

  const suyas = deLaSemana(enOrden, semana);
  const alaVista = semana ? suyas : suyas.slice(0, cuantas);
  return (
    <View style={estilos.pantalla}>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      <Columnas
        separacion={ESPACIO.grande}
        primera={
          <>
            <Semanas bloques={bloques} elegida={semana} elegir={(lunes) => setSemana((s) => (s === lunes ? null : lunes))} />
            {compu ? planes : null}
          </>
        }
        segunda={
          <>
            <Seccion titulo={semana ? `Semana del ${diaYMes(semana)}` : 'Las últimas'} primera={compu} alLado={semana ? <Boton texto="Ver todas" alto="chico" alTocar={() => setSemana(null)} /> : null}>
              {semana ? <DeSemanaEnSemana bloques={bloques} elegida={semana} elegir={setSemana} /> : null}
              {otra.aviso}
              {alaVista.map((x) => (x.sesion ? <UnaSesion key={x.sesion.executionId} e={x.sesion} ir={ir} /> : <RenglonDeActividad key={x.otra.activityId} a={x.otra} conFecha abrir={otra.abrir} />))}
              {!semana && suyas.length > cuantas ? <Boton texto="Ver más" alTocar={() => setCuantas((n) => n + DE_A_CUANTAS)} style={estilos.suelto} /> : null}
              {!semana && suyas.length <= cuantas ? (
                <Texto clase="nota" color="tenue">
                  {TEXTOS_DEL_HISTORIAL.periodo}
                </Texto>
              ) : null}
            </Seccion>
            {compu ? null : planes}
          </>
        }
      />
      {otra.hoja}
    </View>
  );
}

/** Las flechas para ir a la semana de al lado: los bloques son angostos para el dedo. */
function DeSemanaEnSemana({ bloques, elegida, elegir }: { readonly bloques: readonly SemanaEnBloques[]; readonly elegida: string; readonly elegir: (lunes: string) => void }) {
  const i = bloques.findIndex((b) => b.lunes === elegida);
  const anterior = bloques[i - 1];
  const siguiente = bloques[i + 1];
  return (
    <View style={estilos.deSemanaEnSemana}>
      <BotonRedondo icono="izquierda" etiqueta="La semana anterior" borde deshabilitado={!anterior} alTocar={() => anterior && elegir(anterior.lunes)} />
      <BotonRedondo icono="derecha" etiqueta="La semana siguiente" borde deshabilitado={!siguiente} alTocar={() => siguiente && elegir(siguiente.lunes)} />
      <Texto clase="nota" color="tenue" style={estilos.queTuvo} accessibilityLiveRegion="polite">
        {bloques[i]?.paraLeer.split(': ')[1] ?? ''}
      </Texto>
    </View>
  );
}

function UnaSesion({ e, ir }: { readonly e: Ejecucion; readonly ir: Ir }) {
  const f = filaDeSesion(e);
  const series = registroVigente(e).exercises.flatMap((x) => x.sets ?? []);
  // Hecha entera no se aclara: lo dice que tenga series. Lo demás, con sus palabras.
  const condicion = registroVigente(e).sessionCondition === 'COMPLETED' ? null : etiquetaDeCondicionRegistrada(registroVigente(e));
  return (
    <Renglon
      titulo={f.titulo}
      etiqueta={f.paraLeer}
      detalle={[fechaLarga(e.date), condicion, series.length > 0 ? cuentaDeSeries(series) : null, f.detalle].filter(Boolean).join(' · ')}
      alTocar={() => ir({ nombre: 'ejecucion-de-entrenamiento', id: e.executionId })}
    />
  );
}

/** Un bloque por sesión, apilados por semana. Una semana se toca para ver las suyas. */
function Semanas({ bloques, elegida, elegir }: { readonly bloques: readonly SemanaEnBloques[]; readonly elegida: string | null; readonly elegir: (lunes: string) => void }) {
  const compu = useEsCompu();
  const maximo = Math.max(3, ...bloques.map((b) => b.hechas + b.noSePudo + b.otras + (b.sinRegistro ?? 0)));
  const hayOtras = bloques.some((b) => b.otras > 0);
  const hayNoPudo = bloques.some((b) => b.noSePudo > 0);
  const haySinRegistro = bloques.some((b) => (b.sinRegistro ?? 0) > 0);
  return (
    <Seccion titulo="Sesiones por semana" primera alLado={<Texto clase="nota" color="tenue">{`${SEMANAS_DEL_HISTORIAL_NUEVO} semanas`}</Texto>}>
      <View style={estilos.semanas}>
        {bloques.map((b, i) => {
          const rotulo = rotuloDeLaSemana(i, bloques.length, b);
          return (
            <Pressable
              key={b.lunes}
              accessibilityRole="button"
              accessibilityLabel={b.paraLeer}
              {...estadoParaElLector({ selected: b.lunes === elegida }, 'button')}
              onPress={() => elegir(b.lunes)}
              style={({ pressed, hovered }: ConPuntero) => [estilos.semana, b.lunes === elegida && estilos.semanaElegida, hovered && estilos.encima, pressed && estilos.apretada]}
            >
              <View style={[estilos.pila, { height: maximo * (ALTO_DEL_BLOQUE + 3) }]}>
                {Array.from({ length: b.otras }, (_, k) => (
                  <View key={`o${k}`} style={[estilos.bloque, estilos.otra]} />
                ))}
                {Array.from({ length: b.sinRegistro ?? 0 }, (_, k) => (
                  <View key={`s${k}`} style={[estilos.bloque, estilos.sinRegistro]} />
                ))}
                {Array.from({ length: b.noSePudo }, (_, k) => (
                  <View key={`n${k}`} style={[estilos.bloque, estilos.noSePudo]} />
                ))}
                {Array.from({ length: b.hechas }, (_, k) => (
                  <View key={`h${k}`} style={[estilos.bloque, estilos.hecha, b.actual && estilos.deAhora]} />
                ))}
                {b.hechas + b.noSePudo + b.otras + (b.sinRegistro ?? 0) === 0 ? <View style={estilos.vacia} /> : null}
              </View>
              <View style={estilos.rotulo}>
                {rotulo ? (
                  <View style={[estilos.lugarDelRotulo, i === 0 ? estilos.alPrincipio : i === bloques.length - 1 ? estilos.alFinal : estilos.alMedio]}>
                    <Texto clase="datoChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1.1}>
                      {rotulo}
                    </Texto>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      {hayNoPudo || haySinRegistro || hayOtras ? (
        <View style={estilos.leyenda} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Muestra estilo={estilos.hecha} texto="hecha" />
          {hayNoPudo ? <Muestra estilo={estilos.noSePudo} texto="no pudiste" /> : null}
          {haySinRegistro ? <Muestra estilo={estilos.sinRegistro} texto="sin registro" /> : null}
          {hayOtras ? <Muestra estilo={estilos.otra} texto="otra actividad" /> : null}
        </View>
      ) : null}
      <Texto clase="nota" color="tenue">
        {`Tocá una semana para ver sus sesiones.${compu ? ' ' : '\n'}Una semana vacía es sin registro, no sin entrenar.`}
      </Texto>
    </Seccion>
  );
}

const Muestra = ({ estilo, texto }: { readonly estilo: object; readonly texto: string }) => (
  <View style={estilos.unaMuestra}>
    <View style={[estilos.bloque, estilos.muestra, estilo]} />
    <Texto clase="nota" color="tenue">
      {texto}
    </Texto>
  </View>
);

function TusPlanes({ identidadId, token, sesionPerdida, ir, primera }: { readonly identidadId: string; readonly token: string; readonly sesionPerdida: AlPerderLaSesion; readonly ir: Ir; readonly primera: boolean }) {
  const { r, cargar } = usePlanes(token, identidadId, sesionPerdida);
  const planes = r?.ok ? r.datos.data : [];
  return (
    <Seccion titulo={COPY_ENTRENAMIENTO.tusPlanes} primera={primera}>
      {!r ? <Verificando /> : null}
      {r && !r.ok ? <NoSePudo falla={r} reintentar={() => void cargar()} /> : null}
      {r?.ok && planes.length === 0 ? (
        <Texto clase="nota" color="tenue">
          {COPY_ENTRENAMIENTO.sinPlanesEnHistorial}
        </Texto>
      ) : null}
      {planes.map((v) => (
        <Renglon
          key={v.planId}
          titulo={v.professional.displayName}
          detalle={[v.activatedAt ? `Desde el ${diaDe(v.activatedAt)}` : null, v.isEffective ? 'Es el de ahora' : null].filter(Boolean).join(' · ') || undefined}
          alTocar={() => ir({ nombre: 'plan-de-entrenamiento', id: v.planId })}
        />
      ))}
    </Seccion>
  );
}

const ALTO_DEL_BLOQUE = 16;

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  suelto: { alignSelf: 'flex-start' },
  semanas: { flexDirection: 'row' },
  // Doce en el ancho del teléfono: cada una ocupa toda su columna, así que el dedo acierta aunque el bloque sea chico.
  semana: { flex: 1, paddingTop: ESPACIO.chico, paddingHorizontal: 2, borderRadius: 8, borderWidth: 1, borderColor: 'transparent' },
  semanaElegida: { borderColor: C.tinta },
  encima: { backgroundColor: C.velo },
  apretada: { opacity: 0.6 },
  pila: { justifyContent: 'flex-end', gap: 3 },
  bloque: { height: ALTO_DEL_BLOQUE, borderRadius: 5 },
  hecha: { backgroundColor: C.entrenamiento2 },
  deAhora: { backgroundColor: C.entrenamiento1 },
  noSePudo: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.entrenamiento2 },
  sinRegistro: { borderWidth: 1, borderColor: C.lineaFuerte },
  otra: { borderWidth: 2, borderColor: C.entrenamiento2 },
  vacia: { height: 2, borderRadius: 1, backgroundColor: C.lineaFuerte },
  rotulo: { height: 24, justifyContent: 'center' },
  // Más ancho que su columna, y el lugar es de la caja: en el navegador, un texto de un renglón no pasa del ancho de su padre.
  // Cada lugar dice el suyo entero: en el navegador, `left: undefined` no borra el `left` de otro estilo.
  lugarDelRotulo: { position: 'absolute', width: 64 },
  alPrincipio: { left: 0, alignItems: 'flex-start' },
  alMedio: { left: '50%', marginLeft: -32, alignItems: 'center' },
  alFinal: { right: 0, alignItems: 'flex-end' },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.normal },
  deSemanaEnSemana: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  queTuvo: { flex: 1, minWidth: 0 },
  unaMuestra: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  muestra: { width: 18, height: 12, borderRadius: 4 },
}));
