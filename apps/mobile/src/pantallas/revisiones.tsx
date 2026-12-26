/**
 * APK · Tus revisiones (REV-A; DL-134): las revisiones que tus profesionales registraron sobre vos, completas y sin notas
 * ocultas (08 §6.2; 08:495). Opciones A de la propuesta, tomadas el 2026-10-16 con el mandato de Dirección:
 * - **Completas:** el período, la interpretación, el resultado, el fundamento, la próxima acción, quién y cuándo.
 * - **Desde que se registran,** con su aplicación a la vista: «Todavía no se aplicó» o desde cuándo se aplicó.
 * - **Con el vínculo en pausa o terminado, siguen ahí:** son tu historia (08 §14.3). Sin el A3 vigente, la API no las da
 *   (403), como «Tu historial» (08:406).
 * - Sin juicios ni puntajes: el resultado se dice con su nombre y con lo que significa para tu plan (REG-06-117 y 125).
 * Se abren desde «Plan» de Nutrición o de Entrenamiento, o desde la novedad de una revisión.
 */
import { COPY_REVISIONES_PROPIAS, ETIQUETA_DE_RESULTADO, NOMBRE_DEL_GRAFICO_DE_LA_REVISION, type InformeParaLasSalidas, type Resultado, type Revision, type RevisionDeEntrenamiento } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../api';
import { Cargando, ErrorConReintento, EstadoDeCarga, VerMas } from '../estados';
import { dia } from '../formato';
import { Icono } from '../icono';
import { useListaPaginada } from '../lista';
import { InformeDeLaRevision } from '../informe-de-la-revision';
import { pantallasDelRecap } from '../informe-en-la-app';
import { useSesionPerdida, type Ir, type Salida } from '../navegacion';
import { RELLENO_DE_LA_TARJETA } from '../receta-de-vidrio';
import { RecapDelInforme } from '../recap-del-informe';
import { cambiaElPlan, tarjetaDeRevision, tituloDeLaRevision } from '../revision-en-tarjeta';
import { Aviso, Dato, Insignia, Parrafo, Seccion, SuperficieTocable, Titulo, estilosPorTema } from '../ui';

export type AreaDeRevision = 'NUTRICION' | 'ENTRENAMIENTO';
type RevisionPropia = Revision | RevisionDeEntrenamiento;
type PaginaDeRevisiones = { readonly data: readonly RevisionPropia[]; readonly page: { readonly nextCursor: string | null; readonly hasMore: boolean } };

const textoDelArea = (area: AreaDeRevision) => (area === 'NUTRICION' ? 'Nutrición' : 'Entrenamiento');

/** El A3 revocado: la API responde 403 ACTION_FORBIDDEN y se dice por qué, sin mostrar nada. */
const sinA3 = (r: Resultado<unknown>): boolean => !r.ok && r.tipo === 'API' && r.codigo === 'ACTION_FORBIDDEN';

/**
 * El nombre de un gráfico adjunto: el de su tarjeta; uno de Analizar (DL-227), el título del armado o, si es uno del
 * registro de la web, el texto de siempre para un gráfico sin nombre en la app (la nota dice qué se ve).
 */
const nombreDelGrafico = (g: NonNullable<Revision['attachedCharts']>[number]): string =>
  g.chart === 'ANALYSIS' ? (g.graph?.kind === 'CUSTOM' ? g.graph.title : COPY_REVISIONES_PROPIAS.graficoSinNombre) : (NOMBRE_DEL_GRAFICO_DE_LA_REVISION[g.chart]?.titulo ?? COPY_REVISIONES_PROPIAS.graficoSinNombre);

export function PantallaDeRevisiones({ token, area, salir, ir }: { token: string; area: AreaDeRevision; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const [bloqueada, setBloqueada] = useState(false);
  const pedir = useCallback(
    async (cursor?: string): Promise<Resultado<PaginaDeRevisiones>> => {
      const r: Resultado<PaginaDeRevisiones> =
        area === 'NUTRICION' ? await api.consultarMisRevisionesNutricionales(token, { cursor }) : await api.consultarMisRevisionesDeEntrenamiento(token, { cursor });
      setBloqueada(sinA3(r));
      return r;
    },
    [token, area],
  );
  const lista = useListaPaginada(pedir, sesionPerdida);

  return (
    <>
      <Titulo>{`${COPY_REVISIONES_PROPIAS.titulo} · ${textoDelArea(area)}`}</Titulo>
      <Parrafo tenue>{COPY_REVISIONES_PROPIAS.explicacion}</Parrafo>
      {bloqueada ? <Aviso tipo="info" titulo={COPY_REVISIONES_PROPIAS.sinA3} /> : <EstadoDeCarga estado={lista.estado} onReintentar={lista.recargar} />}
      {lista.estado.tipo === 'listo' && lista.estado.items.length === 0 ? <Parrafo>{COPY_REVISIONES_PROPIAS.vacio}</Parrafo> : null}
      {lista.estado.tipo === 'listo' ? lista.estado.items.map((r) => <TarjetaDeLaRevision key={r.reviewId} r={r} onPress={() => ir({ nombre: 'revision', area, id: r.reviewId })} />) : null}
      <VerMas estado={lista.estado} onVerMas={lista.verMas} />
    </>
  );
}

/**
 * Una revisión en la lista (crítica de Elián del 15/12; las cuentas, en `revision-en-tarjeta.ts`): la fecha y la flecha;
 * el resultado como etiqueta neutra, con lo que significa; el período que miró tu profesional; la primera oración de lo
 * que observó, en hasta dos renglones; quién la registró y, si la trae, «Con informe»; «Se aplicó el…» solo si cambia el
 * plan. Se toca entera y TalkBack la lee en una frase, como las filas de «Tu historial».
 */
function TarjetaDeLaRevision({ r, onPress }: { r: RevisionPropia; onPress: () => void }) {
  const t = tarjetaDeRevision(r);
  return (
    <SuperficieTocable accessibilityRole="button" accessibilityLabel={t.paraLeer} onPress={onPress} style={estilos.tarjeta} encima={(presionada) => presionada && estilos.presionada}>
      <View style={estilos.contenido} accessible={false} importantForAccessibility="no-hide-descendants">
        <View style={estilos.cabeza}>
          <Text style={estilos.titulo}>{t.titulo}</Text>
          <Icono nombre="derecha" tamano={20} tono="tenue" />
        </View>
        <View style={estilos.lineaDelResultado}>
          <Insignia texto={t.resultado} />
          <Text style={estilos.queSignifica} android_hyphenationFrequency="none">
            {t.enPocasPalabras}
          </Text>
        </View>
        <Text style={estilos.periodo}>{t.periodo}</Text>
        {t.observo ? (
          <Text style={estilos.observo} numberOfLines={2} android_hyphenationFrequency="none">
            {t.observo}
          </Text>
        ) : null}
        <View style={estilos.pie}>
          <Text style={estilos.profesional} numberOfLines={1}>
            {t.profesional}
          </Text>
          {t.conInforme ? (
            <View style={estilos.marca}>
              <Icono nombre="resumen" tamano={15} tono="tenue" />
              <Text style={estilos.profesional}>{COPY_REVISIONES_PROPIAS.conInforme}</Text>
            </View>
          ) : null}
        </View>
        {t.aplicacion ? <Text style={estilos.profesional}>{t.aplicacion}</Text> : null}
      </View>
    </SuperficieTocable>
  );
}

export function PantallaDeRevision({ token, area, id, salir }: { token: string; area: AreaDeRevision; id: string; salir: (m: Salida) => void; /** Los usa la versión nueva. */ ir?: Ir; subir?: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const [estado, setEstado] = useState<{ tipo: 'cargando' } | { tipo: 'listo'; r: RevisionPropia } | { tipo: 'error'; sinConexion: boolean } | { tipo: 'sin-a3' } | { tipo: 'no-disponible' }>({
    tipo: 'cargando',
  });
  const cargar = useCallback(async () => {
    setEstado({ tipo: 'cargando' });
    const r = area === 'NUTRICION' ? await api.consultarMiRevisionNutricional(token, id) : await api.consultarMiRevisionDeEntrenamiento(token, id);
    if (sesionPerdida(r)) return;
    if (r.ok) setEstado({ tipo: 'listo', r: r.datos.data });
    else if (sinA3(r)) setEstado({ tipo: 'sin-a3' });
    else if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') setEstado({ tipo: 'no-disponible' });
    else setEstado({ tipo: 'error', sinConexion: r.tipo === 'RED' });
  }, [token, area, id, sesionPerdida]);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  // DL-237: si la revisión trae su informe (`report`), se lee aparte (API-INF-07). Si no se puede leer, la revisión se ve
  // como siempre.
  const [leido, setLeido] = useState<{ tipo: 'cargando' } | { tipo: 'listo'; informe: InformeParaLasSalidas } | { tipo: 'fallo'; sinConexion: boolean } | null>(null);
  const [enElRecap, setEnElRecap] = useState(false);
  const [intento, setIntento] = useState(0);
  const conInforme = estado.tipo === 'listo' && Boolean(estado.r.report);
  useEffect(() => {
    // Otra revisión (o ninguna con informe): lo de la anterior no se muestra nunca.
    setLeido(conInforme ? { tipo: 'cargando' } : null);
    setEnElRecap(false);
    if (!conInforme) return;
    let vigente = true;
    void api.consultarElInformeDeMiRevision(token, id).then((r) => {
      if (!vigente || sesionPerdida(r)) return;
      setLeido(r.ok ? { tipo: 'listo', informe: r.datos.data } : { tipo: 'fallo', sinConexion: r.tipo === 'RED' });
    });
    return () => {
      vigente = false;
    };
  }, [conInforme, token, id, intento, sesionPerdida]);
  const informe = leido?.tipo === 'listo' ? leido.informe : null;

  if (estado.tipo === 'cargando') return <Cargando forma="lista" />;
  if (estado.tipo === 'error') return <ErrorConReintento sinConexion={estado.sinConexion} onReintentar={() => void cargar()} />;
  if (estado.tipo === 'sin-a3') return <Aviso tipo="info" titulo={COPY_REVISIONES_PROPIAS.sinA3} />;
  if (estado.tipo === 'no-disponible') return <Aviso tipo="info" titulo={COPY_REVISIONES_PROPIAS.noDisponible} />;
  const r = estado.r;
  return (
    <>
      {/* Pedido del 15/12: el mismo título que la tarjeta, con la fecha y sin la hora. */}
      <Titulo>{tituloDeLaRevision(r.recordedAt)}</Titulo>
      <Dato etiqueta="Área" valor={textoDelArea(area)} />
      <Dato etiqueta="Profesional" valor={r.author.displayName} />
      <Dato etiqueta="Período revisado" valor={`${dia(`${r.period.start}T12:00:00Z`)} al ${dia(`${r.period.end}T12:00:00Z`)}`} />
      {/* Crítica de Elián del 15/12: la misma estructura, con aire entre las secciones y los textos sin guiones. */}
      <View style={estilos.lectura}>
        {leido?.tipo === 'cargando' ? <Cargando forma="lista" /> : null}
        {leido?.tipo === 'fallo' ? <ErrorConReintento sinConexion={leido.sinConexion} onReintentar={() => setIntento((n) => n + 1)} /> : null}
        {informe && enElRecap ? <RecapDelInforme informe={informe} alCerrar={() => setEnElRecap(false)} /> : null}
        {informe && !enElRecap ? (
          <InformeDeLaRevision
            informe={informe}
            enResumen={r.interpretation}
            queSignifica={COPY_REVISIONES_PROPIAS.queSignifica[informe.decision.result]}
            alCompartir={pantallasDelRecap(informe).length > 0 ? () => setEnElRecap(true) : null}
          />
        ) : null}
        {/* Sin informe, o si no se pudo leer, la revisión como siempre (con los gráficos adjuntos y sus notas, DL-220). */}
        {informe || leido?.tipo === 'cargando' ? null : (
          <>
            <Seccion titulo="Qué observó">
              <Parrafo lectura>{r.interpretation}</Parrafo>
            </Seccion>
            <Seccion titulo="Resultado">
              <Text style={estilos.resultado}>{ETIQUETA_DE_RESULTADO[r.result]}</Text>
              <Parrafo tenue lectura>{COPY_REVISIONES_PROPIAS.queSignifica[r.result]}</Parrafo>
            </Seccion>
            <Seccion titulo="Por qué">
              <Parrafo lectura>{r.rationale}</Parrafo>
            </Seccion>
            {/* DL-220 (REV-A): los gráficos que tu profesional adjuntó, con su nombre, su período y su nota. La app no los
                dibuja: la nota dice qué vio en cada uno. Las revisiones de antes no traen ninguno y no muestran nada. */}
            {r.attachedCharts && r.attachedCharts.length > 0 ? (
              <Seccion titulo={COPY_REVISIONES_PROPIAS.graficosAdjuntos}>
                {r.attachedCharts.map((g, i) => (
                  <View key={`${g.chart}-${i}`} style={estilos.grafico}>
                    <Text style={estilos.tituloDelGrafico}>{nombreDelGrafico(g)}</Text>
                    <Text style={estilos.tenue}>{`${dia(`${g.period.start}T12:00:00Z`)} al ${dia(`${g.period.end}T12:00:00Z`)}`}</Text>
                    {g.note.trim() ? <Parrafo lectura>{g.note}</Parrafo> : null}
                  </View>
                ))}
              </Seccion>
            ) : null}
            <Seccion titulo="Lo que sigue">
              <Parrafo lectura>{r.nextAction.description}</Parrafo>
              {r.nextAction.nextReviewAt ? <Dato etiqueta="Próxima revisión" valor={dia(`${r.nextAction.nextReviewAt}T12:00:00Z`)} /> : null}
            </Seccion>
          </>
        )}
      </View>
      {/* Como en la tarjeta: «Se aplicó el…» solo si el resultado cambia el plan; con Mantener no se aplicó nada a la vista. */}
      {cambiaElPlan(r.result) ? (
        <View style={estilos.pieDelDetalle}>
          <Text style={estilos.tenue}>{r.application ? COPY_REVISIONES_PROPIAS.aplicadaEl(dia(r.application.appliedAt)) : COPY_REVISIONES_PROPIAS.sinAplicar}</Text>
        </View>
      ) : null}
    </>
  );
}

const estilos = estilosPorTema((COLOR) => ({
  // La tarjeta de la lista: la forma de las tarjetas de Inicio (radio 16, el relleno de la receta) y los tamaños de las
  // filas de «Tu historial» (título 16/22 en negrita, detalle 13/18 en `tenue`).
  tarjeta: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 16, padding: RELLENO_DE_LA_TARJETA, marginVertical: 6, minHeight: 48 },
  presionada: { opacity: 0.7 },
  contenido: { gap: 2 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titulo: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '800', color: COLOR.texto },
  lineaDelResultado: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 },
  queSignifica: { flexShrink: 1, fontSize: 15, lineHeight: 21, color: COLOR.texto },
  periodo: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: COLOR.tenue },
  observo: { fontSize: 15, lineHeight: 21, color: COLOR.texto, marginTop: 4 },
  pie: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, marginTop: 6 },
  profesional: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: COLOR.tenue },
  marca: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // El detalle: la misma estructura, con más aire entre las secciones (se suma al margen de cada una).
  lectura: { gap: 8, marginTop: 8 },
  tenue: { fontSize: 13, color: COLOR.tenue, marginTop: 4 },
  resultado: { fontSize: 18, fontWeight: '700', color: COLOR.texto, marginBottom: 4 },
  pieDelDetalle: { marginTop: 8 },
  grafico: { borderWidth: 1, borderColor: COLOR.borde, borderRadius: 12, padding: 12, marginBottom: 8 },
  tituloDelGrafico: { fontSize: 16, fontWeight: '700', color: COLOR.texto },
}));
