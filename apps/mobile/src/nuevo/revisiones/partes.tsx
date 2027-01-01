/**
 * Cada parte de una revisión: lo que se mira y lo que se lee. En el teléfono, uno debajo del otro; en la computadora, lo que
 * se mira a la izquierda y lo que se lee a la derecha. Lo mismo sirve para «En partes» y para «Todo junto».
 */
import { type InformeParaLasSalidas } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { dia, fechaCorta, fechaCivilDeUnInstante } from '../../formato';
import { pantallasDelRecap } from '../../informe-en-la-app';
import type { Ir } from '../../navegacion';
import { cambiaElPlan } from '../../revision-en-tarjeta';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { useAltoDeLaVista } from '../medidas-del-marco';
import { Avatar } from '../perfil/avatar';
import { sinPartirLaMedida } from '../que-entre';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { ALTO_ALREDEDOR_DEL_ARO, AroDeLaEspera, AroDelPeriodo, lugarDelCentro, periodoParaLeer } from './aro';
import { LosAvances, LosCambios } from './cambios';
import { ImagenesParaCompartir } from './compartir/imagenes';
import { CintaDeLosDias, EvidenciaDelHallazgo, LosCambiosDelCuerpo, marcasEnLosRenglones } from './evidencia';
import { Letra } from './grafico';
import type { AlPerderLaSesion } from './lecturas';
import {
  avances,
  deDondeSaleLaFuerza,
  diasConRegistro,
  graficosAdjuntos,
  LO_QUE_DECIDIO,
  loQueCambia,
  loQueMiro,
  marcasDelInforme,
  NOMBRE_DEL_AREA,
  POR_QUE,
  proximaRevision,
  queSignificaHoy,
  tramoEscrito,
  type AreaDeLaRevision,
  type Parte,
  type RevisionPropia,
} from './relato';
import { TituloDeLaParte } from './titulo';

export interface LoDeLaRevision {
  readonly token: string;
  readonly area: AreaDeLaRevision;
  readonly r: RevisionPropia;
  readonly informe: InformeParaLasSalidas | null;
  readonly dias: ReadonlySet<string> | null;
  readonly hoy: string;
  readonly letra: string | null;
  readonly alElegirLetra: (letra: string | null) => void;
  /** Ir a la parte que cuenta una letra. */
  readonly irALaLetra: (letra: string) => void;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly ir: Ir;
  /** «Todo junto»: los títulos de adentro van más chicos, porque la frase ya está arriba. */
  readonly junto: boolean;
}

export function LaParte({ parte, ...p }: LoDeLaRevision & { readonly parte: Parte }) {
  switch (parte.tipo) {
    case 'decision':
      return <LaDecision {...p} />;
    case 'hallazgo':
      return <ElHallazgo {...p} hallazgo={parte.hallazgo} />;
    case 'observacion':
      return <LaObservacion {...p} />;
    case 'avance':
      return <ElAvance {...p} informe={p.informe!} />;
    case 'por-que':
      return <ElPorQue {...p} />;
    case 'proxima':
      return <LaProxima {...p} />;
  }
}

/**
 * Lo que se mira y lo que se lee. En la computadora el título va con lo que se lee; en el teléfono abre la parte, para saber
 * qué se está por mirar. Sin nada para mirar, lo que se lee ocupa el lugar.
 */
function DosLados({ titulo = null, mira, lee }: { titulo?: ReactNode; mira: ReactNode | null; lee: ReactNode }) {
  const compu = useEsCompu();
  if (mira === null) {
    return (
      <View style={estilos.lee}>
        {titulo}
        {lee}
      </View>
    );
  }
  const alLado = (
    <View style={estilos.lee}>
      {compu ? titulo : null}
      {lee}
    </View>
  );
  return (
    <View style={estilos.dosLados}>
      {compu ? null : titulo}
      <Columnas primera={mira} segunda={alLado} parte="56%" separacion={ESPACIO.normal} />
    </View>
  );
}

/** En la computadora, lo que hay arriba y abajo de un aro: la tira de partes y el aire. */
const FUERA_DEL_ARO = 84;
/** El más chico que deja leer lo que va adentro. */
const RADIO_MINIMO = 130;

/** Con menos diámetro libre, el nombre del profesional va debajo del aro: adentro se encimaría con las letras. */
const LUGAR_PARA_EL_NOMBRE = 146;

/** El radio de un aro. En la computadora sale del alto que queda, con sus letras adentro de la vista: entra entero o crece. */
function useRadio(telefono: number, grande: number): number {
  const esCompu = useEsCompu();
  const vista = useAltoDeLaVista() ?? 500;
  return esCompu ? Math.max(RADIO_MINIMO, Math.min(grande, Math.floor((vista - FUERA_DEL_ARO - ALTO_ALREDEDOR_DEL_ARO) / 2))) : telefono;
}

/** Un dibujo que necesita saber su ancho. */
function ConAncho({ children }: { children: (ancho: number) => ReactNode }) {
  const [ancho, setAncho] = useState(0);
  return <View onLayout={(e) => setAncho(Math.round(e.nativeEvent.layout.width))}>{ancho > 0 ? children(ancho) : null}</View>;
}

// ─── Lo que se decidió ─────────────────────────────────────────────────────────────────────

function LaDecision({ token, area, r, informe, dias, irALaLetra, junto }: LoDeLaRevision) {
  const compu = useEsCompu();
  const marcas = marcasDelInforme(informe, r.period);
  const tope = useRadio(136, 270);
  const registro = dias ? diasConRegistro(area, r.period, dias) : null;
  return (
    <DosLados
      mira={
        <View accessibilityLabel={periodoParaLeer(area, r.period, dias, marcas)}>
          <ConAncho>
            {(ancho) => {
              const libre = lugarDelCentro(r.period, ancho, tope, marcas.length > 0);
              const quien = (
                <>
                  <Texto clase="nombre" numberOfLines={2} maxFontSizeMultiplier={1.2} style={estilos.alMedio}>
                    {r.author.displayName}
                  </Texto>
                  <Texto clase="nota" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1.2}>
                    {NOMBRE_DEL_AREA[area]}
                  </Texto>
                </>
              );
              const adentro = libre >= LUGAR_PARA_EL_NOMBRE;
              return (
                <>
                  <AroDelPeriodo ancho={ancho} tope={tope} area={area} periodo={r.period} dias={dias} marcas={marcas} alTocarLaLetra={irALaLetra}>
                    <Avatar token={token} identidad={r.author.identityId} nombre={r.author.displayName} diametro={compu ? Math.min(104, Math.round(libre * 0.44)) : adentro ? 60 : 68} />
                    {adentro ? quien : null}
                  </AroDelPeriodo>
                  {adentro ? null : <View style={estilos.quien}>{quien}</View>}
                </>
              );
            }}
          </ConAncho>
        </View>
      }
      lee={
        <View style={estilos.lee}>
          <TituloDeLaParte frase={LO_QUE_DECIDIO[r.result]} junto={junto} />
          <Texto clase="lectura">{loQueMiro(r)}</Texto>
          {registro ? (
            <Texto clase="lectura" color="tenue">
              {registro.cuenta === null ? null : <Texto clase="nombre">{registro.cuenta}</Texto>}
              {`${registro.cuenta === null ? '' : ' '}${registro.texto}.`}
            </Texto>
          ) : null}
          {marcas.length > 0 ? (
            <Texto clase="nota" color="tenue">
              Las letras son lo que marcó en tus registros. Tocá una para ver qué vio ahí.
            </Texto>
          ) : null}
        </View>
      }
    />
  );
}

// ─── Lo que vio ────────────────────────────────────────────────────────────────────────────

function ElHallazgo(p: LoDeLaRevision & { hallazgo: Extract<Parte, { tipo: 'hallazgo' }>['hallazgo'] }) {
  const { hallazgo, letra, alElegirLetra, informe, junto } = p;
  const total = informe!.findings.length;
  const enRenglones = marcasEnLosRenglones(hallazgo);
  const marcas = hallazgo.signals.filter((s) => !enRenglones.has(s.letter));
  return (
    <DosLados
      titulo={
        <View style={estilos.titulo}>
          <Texto clase="nota" color="tenue">
            {total === 1 ? 'Lo que vio' : `Lo que vio · ${hallazgo.number} de ${total}`}
          </Texto>
          <Texto clase={junto || hallazgo.title.length > TITULO_LARGO ? 'pantalla' : 'cifraGrande'} accessibilityRole="header" accessibilityLiveRegion={junto ? 'none' : 'polite'}>
            {sinPartirLaMedida(hallazgo.title)}
          </Texto>
        </View>
      }
      mira={<EvidenciaDelHallazgo token={p.token} area={p.area} informe={informe!} hallazgo={hallazgo} dias={p.dias} letra={letra} alElegirLetra={alElegirLetra} sesionPerdida={p.sesionPerdida} />}
      lee={
        <>
          {hallazgo.explanation.trim() ? <Texto clase="lectura">{hallazgo.explanation}</Texto> : null}
          <LosCambiosDelCuerpo hallazgo={hallazgo} />
          {marcas.length > 0 ? (
            <View style={estilos.marcas}>
              {marcas.map((s) => (
                <Marca key={s.letter} senal={s} elegida={letra === s.letter} alTocar={() => alElegirLetra(letra === s.letter ? null : s.letter)} />
              ))}
            </View>
          ) : null}
        </>
      }
    />
  );
}

/** Desde cuántas letras el título de un hallazgo baja un escalón, para que el gráfico quede en la primera vista. */
const TITULO_LARGO = 44;

/** Una marca del profesional en la lista: su letra, cuándo y qué escribió. Con fecha, se toca y el gráfico la muestra. */
function Marca({ senal, elegida, alTocar }: { senal: Extract<Parte, { tipo: 'hallazgo' }>['hallazgo']['signals'][number]; elegida: boolean; alTocar: () => void }) {
  const cuando = senal.kind === 'RANGE' ? tramoEscrito(senal.start, senal.end) : senal.at.kind === 'DAY' ? `El ${fechaCorta(senal.at.date)}` : senal.at.kind === 'SESSION' ? 'En una sesión' : 'En una toma';
  const conFecha = senal.kind === 'RANGE' || senal.at.kind === 'DAY';
  const adentro = (
    <>
      <Letra letra={senal.letter} lado={26} />
      <View style={estilos.textoDeLaMarca}>
        <Texto clase="nombre">{senal.label?.trim() || cuando}</Texto>
        {senal.label?.trim() ? (
          <Texto clase="nota" color="tenue">
            {cuando}
          </Texto>
        ) : null}
      </View>
    </>
  );
  if (!conFecha) return <View style={estilos.marca}>{adentro}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${senal.letter}. ${senal.label?.trim() ? `${senal.label.trim()}. ` : ''}${cuando}`}
      accessibilityHint={elegida ? 'Vuelve a mostrar todo el gráfico' : 'Muestra esos días en el gráfico'}
      onPress={alTocar}
      style={({ pressed }) => [estilos.marca, estilos.marcaQueSeToca, elegida && estilos.marcaElegida, pressed && estilos.apretada]}
    >
      {adentro}
    </Pressable>
  );
}

function LaObservacion({ area, r, dias, junto }: LoDeLaRevision) {
  const adjuntos = graficosAdjuntos(r);
  return (
    <DosLados
      titulo={<TituloDeLaParte frase={{ antes: 'Lo que', realce: 'observó' }} junto={junto} />}
      mira={
        <View style={estilos.lee}>
          <CintaDeLosDias area={area} periodo={r.period} dias={dias} marcas={[]} letra={null} />
          {dias ? (
            <Texto clase="nota" color="tenue">
              {area === 'NUTRICION' ? 'Cada punto lleno es un día con comidas registradas.' : 'Cada punto lleno es un día con una sesión registrada.'}
            </Texto>
          ) : null}
        </View>
      }
      lee={
        <>
          <Texto clase="lectura">{r.interpretation}</Texto>
          {adjuntos.map((g, i) => (
            <View key={i} style={estilos.adjunto}>
              <Texto clase="nombre">{g.nombre}</Texto>
              <Texto clase="nota" color="tenue">
                {g.periodo}
              </Texto>
              {g.nota ? <Texto clase="lectura">{g.nota}</Texto> : null}
            </View>
          ))}
        </>
      }
    />
  );
}

// ─── Lo que avanzó ─────────────────────────────────────────────────────────────────────────

const COLOR_DEL_AVANCE = { cuerpo: 'antropometria2', fuerza: 'entrenamiento2', constancia: 'accion' } as const;

function ElAvance({ informe, junto }: LoDeLaRevision & { informe: InformeParaLasSalidas }) {
  const lista = avances(informe);
  const deDonde = deDondeSaleLaFuerza(informe);
  const conFechas = lista.filter((a) => a.desde && a.hasta);
  const unaSola = conFechas.length === lista.length && new Set(conFechas.map((a) => `${a.desde}|${a.hasta}`)).size === 1 ? conFechas[0]! : null;
  const filas = lista.map((a) => ({ clave: a.clave, nombre: a.nombre, antes: a.antes, ahora: a.ahora, unidad: a.unidad, decimales: a.decimales, cambio: a.cambio, color: COLOR_DEL_AVANCE[a.tipo], desde: a.desde, hasta: a.hasta }));
  return (
    <DosLados
      titulo={<TituloDeLaParte frase={{ antes: 'Lo que', realce: 'avanzaste' }} junto={junto} />}
      mira={
        // Hasta tres, cada uno con su dibujo; con más, en renglones para que se comparen de un vistazo.
        filas.length <= 3 ? <LosAvances filas={filas} /> : <LosCambios desde={unaSola?.desde ?? null} hasta={unaSola?.hasta ?? null} filas={filas} />
      }
      lee={
        <View style={estilos.lee}>
          <Texto clase="lectura" color="tenue">
            Lo eligió tu profesional: son los cambios que van hacia tu objetivo.
          </Texto>
          {deDonde ? (
            <Texto clase="nota" color="tenue">
              {deDonde}
            </Texto>
          ) : null}
        </View>
      }
    />
  );
}

// ─── Por qué y qué cambia ──────────────────────────────────────────────────────────────────

function ElPorQue({ area, r, ir, junto }: LoDeLaRevision) {
  const cambia = loQueCambia(r, (instante) => dia(instante));
  const proxima = r.nextAction.nextReviewAt ?? null;
  const pasos: PasoDeLaRuta[] = [
    { clave: 'revision', icono: 'revision', titulo: 'La revisión', nota: dia(r.recordedAt), estado: 'paso' },
    { clave: 'plan', icono: 'plan', titulo: cambia.titulo, nota: cambia.estado, estado: cambia.pendiente ? 'falta' : 'paso' },
    ...(r.result === 'FINALIZE' ? [] : [{ clave: 'proxima', icono: 'calendario', titulo: 'La próxima revisión', nota: proxima ? fechaCorta(proxima) : 'Sin fecha todavía', estado: 'falta' } as const]),
  ];
  const plan = area === 'NUTRICION' ? ({ nombre: 'plan-actual' } as const) : ({ nombre: 'entrenamiento' } as const);
  return (
    <DosLados
      titulo={
        <View style={estilos.lee}>
          <TituloDeLaParte frase={POR_QUE[r.result]} junto={junto} />
          <Texto clase="lectura">{r.rationale}</Texto>
          {cambiaElPlan(r.result) || r.result === 'FINALIZE' ? (
            <Texto clase="nota" color="tenue">
              {queSignificaHoy(r)}
            </Texto>
          ) : null}
        </View>
      }
      mira={<LaRuta pasos={pasos} />}
      lee={r.result === 'FINALIZE' ? null : <Boton texto="Ver mi plan" icono="derecha" iconoAlFinal alTocar={() => ir(plan)} style={estilos.aLaIzquierda} />}
    />
  );
}

interface PasoDeLaRuta {
  readonly clave: string;
  readonly icono: NombreDeIconoNuevo;
  readonly titulo: string;
  readonly nota: string | null;
  readonly estado: 'paso' | 'falta';
}

/** De la revisión a la próxima: lo que ya pasó, con la línea entera; lo que falta, punteado. */
function LaRuta({ pasos }: { pasos: readonly PasoDeLaRuta[] }) {
  const compu = useEsCompu();
  return (
    <View style={[estilos.ruta, compu && estilos.rutaGrande]}>
      {pasos.map((p, i) => {
        const sigue = pasos[i + 1];
        return (
          <View key={p.clave} style={estilos.paso} accessible accessibilityLabel={`${p.titulo}${p.nota ? `, ${p.nota}` : ''}`}>
            <View style={estilos.guia}>
              <View style={[estilos.nudo, compu && estilos.nudoGrande, p.estado === 'falta' && estilos.nudoQueFalta]}>
                <Icono nombre={p.icono} tamano={compu ? 32 : 22} color={p.estado === 'paso' ? 'tinta' : 'tenue'} />
              </View>
              {sigue ? <View style={[estilos.tramo, compu && estilos.tramoGrande, sigue.estado === 'falta' && estilos.tramoQueFalta]} /> : null}
            </View>
            <View style={[estilos.textoDelPaso, compu && estilos.textoDelPasoGrande]}>
              <Texto clase={compu ? 'pantalla' : 'nombre'}>{p.titulo}</Texto>
              {p.nota ? (
                <Texto clase={compu ? 'lectura' : 'nota'} color="tenue">
                  {p.nota}
                </Texto>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// ─── La próxima ────────────────────────────────────────────────────────────────────────────

function LaProxima({ token, r, informe, hoy, junto, sesionPerdida }: LoDeLaRevision) {
  const compu = useEsCompu();
  const tope = useRadio(124, 240);
  const [imagenes, setImagenes] = useState(false);
  const proxima = proximaRevision(r, hoy);
  const cierra = r.result === 'FINALIZE';
  const conImagenes = informe !== null && pantallasDelRecap(informe).length > 0;
  const desde = fechaCivilDeUnInstante(r.recordedAt);
  const que = r.nextAction.description.trim();
  return (
    <DosLados
      mira={
        proxima ? (
          <View accessible accessibilityLabel={`La próxima revisión, el ${fechaCorta(proxima.fecha)}`}>
            <ConAncho>
              {(ancho) => (
                <AroDeLaEspera ancho={ancho} tope={tope} desde={desde} hasta={proxima.fecha} hoy={hoy}>
                  <Texto clase={compu ? 'fraseGrande' : 'cifraGrande'} maxFontSizeMultiplier={1.2}>
                    {String(Number(proxima.fecha.slice(8, 10)))}
                  </Texto>
                  <Texto clase="nombre" color="tenue" maxFontSizeMultiplier={1.2}>
                    {fechaCorta(proxima.fecha).split(' ')[1]}
                  </Texto>
                  {proxima.faltan >= 0 ? (
                    <Texto clase="nota" color="tenue" maxFontSizeMultiplier={1.2}>
                      {proxima.faltan === 0 ? 'hoy' : proxima.faltan === 1 ? 'falta un día' : `faltan ${proxima.faltan} días`}
                    </Texto>
                  ) : null}
                </AroDeLaEspera>
              )}
            </ConAncho>
          </View>
        ) : null
      }
      lee={
        <View style={estilos.lee}>
          <TituloDeLaParte frase={proxima ? proxima.frase : cierra ? { antes: 'Tu historia', realce: 'se conserva' } : { antes: 'La próxima,', realce: 'sin fecha todavía' }} junto={junto} />
          {proxima && desde < proxima.fecha ? (
            <Texto clase="nota" color="tenue">
              {`De una revisión a la otra: ${tramoEscrito(desde, proxima.fecha).toLocaleLowerCase('es-AR')}.`}
            </Texto>
          ) : null}
          {que ? (
            <View style={estilos.titulo}>
              {cierra ? null : (
                <Texto clase="nota" color="tenue">
                  Hasta entonces
                </Texto>
              )}
              <Texto clase="lectura">{que}</Texto>
            </View>
          ) : null}
          {proxima && proxima.faltan < 0 ? (
            <Texto clase="nota" color="tenue">
              Si la fecha pasó y no hubo otra revisión, no es algo que tengas que resolver vos.
            </Texto>
          ) : null}
          {conImagenes ? <Boton texto="Imágenes para compartir" icono="camara" alTocar={() => setImagenes(true)} style={estilos.aLaIzquierda} /> : null}
          {imagenes && informe ? <ImagenesParaCompartir token={token} informe={informe} sesionPerdida={sesionPerdida} alCerrar={() => setImagenes(false)} /> : null}
        </View>
      }
    />
  );
}

const estilos = estilosPorTema((C) => ({
  dosLados: { gap: ESPACIO.normal },
  lee: { gap: ESPACIO.medio },
  titulo: { gap: ESPACIO.minimo },
  alMedio: { textAlign: 'center', marginTop: ESPACIO.chico },
  quien: { alignItems: 'center' },
  aLaIzquierda: { alignSelf: 'flex-start' },
  marcas: { gap: ESPACIO.chico },
  marca: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: TOQUE + 8, paddingVertical: ESPACIO.chico },
  marcaQueSeToca: { paddingHorizontal: ESPACIO.medio, borderWidth: 1, borderColor: C.bordeBoton, borderRadius: RADIO.control, backgroundColor: C.boton },
  marcaElegida: { borderColor: C.senal, backgroundColor: C.senalVelo },
  apretada: { opacity: 0.7 },
  textoDeLaMarca: { flex: 1, minWidth: 0 },
  adjunto: { gap: 2, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: C.suave },
  ruta: { paddingVertical: ESPACIO.chico },
  paso: { flexDirection: 'row', gap: ESPACIO.normal },
  guia: { alignItems: 'center' },
  nudo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.lineaFuerte, backgroundColor: C.superficieAlta },
  nudoQueFalta: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  tramo: { width: 0, flexGrow: 1, minHeight: 34, borderLeftWidth: 2, borderLeftColor: C.lineaFuerte },
  tramoQueFalta: { borderStyle: 'dashed' },
  textoDelPaso: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', paddingBottom: ESPACIO.normal },
  rutaGrande: { paddingVertical: ESPACIO.grande, paddingHorizontal: ESPACIO.normal },
  nudoGrande: { width: 76, height: 76, borderRadius: 38 },
  tramoGrande: { minHeight: 56 },
  textoDelPasoGrande: { minHeight: 76, justifyContent: 'flex-start', paddingTop: ESPACIO.medio },
}));
