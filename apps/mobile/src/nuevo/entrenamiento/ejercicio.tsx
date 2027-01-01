/**
 * Los ejercicios de una sesión, uno por renglón: su foto, lo que pide el plan y lo que se hizo la última vez, con la línea de
 * las últimas semanas. El renglón entero abre la técnica, con la foto grande arriba y los músculos abajo (Dirección, 22/12).
 * Si el plan los agrupa en bloques (DL-181), van bajo su bloque.
 */
import { rotulosDeLasSeries, type PrescripcionConObjetivos, type SesionConObjetivos } from '@be/domain';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { partesParaMostrar } from '../../bloques-en-la-sesion';
import { esfuerzoParaMostrar, rotuloDelEsfuerzo, type NotacionDelEsfuerzo } from '../../esfuerzo-en-la-app';
import { esquemaDeLaMiniatura } from '../../esquema-de-la-sesion';
import type { EstadoDeLasFichas } from '../../fichas-de-ejercicios';
import { diaYMes } from '../../formato';
import { cargaMaximaPorSemana, type CargaPorSemana } from '../../semanas-de-entrenamiento';
import { basesDeLaPrescripcion, filasDelEjercicio } from '../../series-de-la-sesion';
import type { ConPuntero } from '../boton';
import { Icono } from '../icono';
import { ImagenRedonda } from '../imagen-redonda';
import { HojaDeLaTecnica } from '../sesion/hojas';
import { musculosDe } from '../sesion/musculos';
import { sinPartirLaMedida } from '../que-entre';
import { COLOR, ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { cargaQuePideElPlan, laUltimaVez, type RegistroDelEjercicio } from './dia';
import type { AlPerderLaSesion } from './lecturas';

export const fichaDe = (fichas: EstadoDeLasFichas, p: PrescripcionConObjetivos) => (fichas.tipo === 'listas' ? fichas.fichas.get(p.exerciseId) : undefined);

/** La foto de un ejercicio: la de la sesión y, si no vino, la de su ficha. */
export const fotoDe = (fichas: EstadoDeLasFichas, p: PrescripcionConObjetivos): string | null => p.image?.mediaId ?? fichaDe(fichas, p)?.image?.mediaId ?? null;

/** La línea chica de la carga más alta de cada semana. Una semana sin registro la corta: no baja a cero. */
function LineaDeLaCarga({ carga, ancho = 84, alto = 22 }: { readonly carga: CargaPorSemana; readonly ancho?: number; readonly alto?: number }) {
  const n = carga.valores.length;
  const conDato = carga.valores.filter((v): v is number => v !== null);
  const min = Math.min(...conDato);
  const max = Math.max(...conDato);
  const x = (i: number) => 4 + (i * (ancho - 8)) / Math.max(1, n - 1);
  const y = (v: number) => (max === min ? alto / 2 : 4 + (1 - (v - min) / (max - min)) * (alto - 8));
  const d = carga.valores.map((v, i) => (v === null ? '' : `${i === 0 || carga.valores[i - 1] === null ? 'M' : 'L'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).join('');
  const ultimo = carga.valores.reduce<number>((u, v, i) => (v === null ? u : i), -1);
  return (
    <Svg width={ancho} height={alto} accessible={false} importantForAccessibility="no-hide-descendants">
      <Path d={d} stroke={COLOR.entrenamiento2} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {carga.valores.map((v, i) => (v === null ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={i === ultimo ? 3.2 : 2} fill={i === ultimo ? COLOR.entrenamiento1 : COLOR.entrenamiento2} />))}
    </Svg>
  );
}

/** Las aclaraciones del profesional: la del ejercicio, las de cada serie y sobre qué se cuentan la carga y las repeticiones. */
function aclaraciones(p: PrescripcionConObjetivos): string[] {
  const rotulos = rotulosDeLasSeries(p.sets);
  const bases = basesDeLaPrescripcion(p);
  return [
    p.note,
    ...p.sets.map((s, i) => (s.note ? `${rotulos[i]?.largo ?? `Serie ${i + 1}`}: ${s.note}` : null)),
    bases.carga ? `Carga: ${bases.carga}` : null,
    bases.repeticiones ? `Repeticiones: ${bases.repeticiones}` : null,
  ].filter((t): t is string => t !== null && t.trim() !== '');
}

export function ListaDeEjercicios({
  sesion,
  fichas,
  registros,
  hoy,
  notacion,
  token,
  sesionPerdida,
  conLinea = false,
}: {
  readonly sesion: SesionConObjetivos;
  readonly fichas: EstadoDeLasFichas;
  readonly registros: readonly RegistroDelEjercicio[];
  readonly hoy: string;
  readonly notacion: NotacionDelEsfuerzo;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  /** En el Plan, además, la línea de las últimas semanas y lo que aclaró el profesional. */
  readonly conLinea?: boolean;
}) {
  const [tecnica, setTecnica] = useState<PrescripcionConObjetivos | null>(null);
  const fila = (p: PrescripcionConObjetivos) => (
    <FilaDelEjercicio
      key={p.prescriptionId}
      p={p}
      mediaId={fotoDe(fichas, p)}
      ultima={laUltimaVez(p, registros)}
      carga={conLinea ? cargaMaximaPorSemana({ hoy, ejercicio: p, registros }) : null}
      notas={conLinea ? aclaraciones(p) : []}
      notacion={notacion}
      token={token}
      sesionPerdida={sesionPerdida}
      alTocar={() => setTecnica(p)}
    />
  );
  return (
    <View>
      {partesParaMostrar({ prescriptions: [...sesion.prescriptions], exerciseGroups: sesion.exerciseGroups ?? [] }).map((parte) =>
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
      <TecnicaDelEjercicio prescripcion={tecnica} fichas={fichas} token={token} sesionPerdida={sesionPerdida} alCerrar={() => setTecnica(null)} />
    </View>
  );
}

function FilaDelEjercicio({
  p,
  mediaId,
  ultima,
  carga,
  notas,
  notacion,
  token,
  sesionPerdida,
  alTocar,
}: {
  readonly p: PrescripcionConObjetivos;
  readonly mediaId: string | null;
  readonly ultima: { readonly fecha: string; readonly texto: string } | null;
  readonly carga: CargaPorSemana | null;
  readonly notas: readonly string[];
  readonly notacion: NotacionDelEsfuerzo;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alTocar: () => void;
}) {
  const esquema = esquemaDeLaMiniatura(p);
  const esfuerzo = esfuerzoDelEjercicio(p, notacion);
  const pedida = cargaQuePideElPlan(p);
  // Con una sola semana con dato no hay línea que leer: alcanza con la última.
  const conLinea = carga !== null && carga.valores.filter((v) => v !== null).length > 1;
  const paraLeer = [p.exerciseName, pedida, esquema.paraLeer, esfuerzo, ultima ? `La última vez, el ${diaYMes(ultima.fecha)}, ${ultima.texto}` : null, conLinea ? carga.paraLeer : null, ...notas].filter(Boolean).join('. ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={paraLeer} accessibilityHint="Abre la técnica" onPress={alTocar} style={({ pressed, hovered }: ConPuntero) => [estilos.fila, hovered && estilos.encima, pressed && estilos.apretado]}>
      <ImagenRedonda token={token} mediaId={mediaId} sesionPerdida={sesionPerdida} diametro={56} icono="entrenamiento" />
      <View style={estilos.textos}>
        <Texto clase="nombre">{p.exerciseName}</Texto>
        <Texto clase="nota">{sinPartirLaMedida([pedida, esquema.texto, esfuerzo].filter(Boolean).join(' · '))}</Texto>
        {ultima ? <Texto clase="nota" color="tenue">{sinPartirLaMedida(`La última vez, ${ultima.texto}`)}</Texto> : null}
        {notas.map((n) => (
          <Texto key={n} clase="nota" color="tenue">
            {n}
          </Texto>
        ))}
      </View>
      {conLinea ? <LineaDeLaCarga carga={carga} /> : null}
      <Icono nombre="derecha" tamano={18} color="tenue" />
    </Pressable>
  );
}

/** El esfuerzo que pide el plan, si es el mismo en todas sus series: «RIR 2», «RPE 8». Distinto en cada una, está en la técnica. */
function esfuerzoDelEjercicio(p: PrescripcionConObjetivos, notacion: NotacionDelEsfuerzo): string | null {
  const pedidos = p.sets.filter((s) => s.setKind !== 'WARM_UP').map((s) => s.target.rir);
  const primero = pedidos[0];
  if (primero === null || primero === undefined || pedidos.some((x) => x !== primero)) return null;
  return `${rotuloDelEsfuerzo(notacion)} ${esfuerzoParaMostrar(primero, notacion)}`;
}

/** La hoja de la técnica de un ejercicio, con lo que pide el plan. */
export function TecnicaDelEjercicio({
  prescripcion: p,
  fichas,
  token,
  sesionPerdida,
  alCerrar,
}: {
  readonly prescripcion: PrescripcionConObjetivos | null;
  readonly fichas: EstadoDeLasFichas;
  readonly token: string;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alCerrar: () => void;
}) {
  if (!p) return null;
  return (
    <HojaDeLaTecnica
      visible
      nombre={p.exerciseName}
      prescripcion={p}
      filas={filasDelEjercicio(p, [], [])}
      mediaId={fotoDe(fichas, p)}
      musculos={musculosDe(fichaDe(fichas, p))}
      token={token}
      sesionPerdida={sesionPerdida}
      alCerrar={alCerrar}
    />
  );
}

const estilos = estilosPorTema((C) => ({
  fila: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.suave },
  encima: { backgroundColor: C.velo },
  apretado: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  bloque: { marginVertical: ESPACIO.chico, paddingHorizontal: ESPACIO.medio, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea },
  cabezaDelBloque: { paddingVertical: ESPACIO.medio, gap: 2 },
}));
