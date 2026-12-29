/**
 * El panel de la sesión, debajo del escenario: qué ejercicio es, en qué serie va y lo que se toca en ese momento. Es uno por
 * momento (`momentoDeLaSesion`): la serie con sus números, la serie por tiempo, el descanso, el cardio o el ejercicio
 * terminado. La acción principal nunca está acá: está siempre en el pie, en el mismo lugar.
 *
 * Una regla para todos: **lo que se ve grande es lo que queda registrado.**
 */
import { cardioDe, COPY_ENTRENAMIENTO, numero, tiempoDeLaSerie, type PrescripcionConObjetivos } from '@be/domain';
import { useState, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { relojDelCardio, TEXTOS_DEL_CARDIO } from '../../cronometro-del-cardio';
import type { SesionParaDibujar } from '../../dibujo-de-la-sesion';
import { estadoParaElLector } from '../../para-el-lector';
import { basesDeLaPrescripcion, segundosQuePideElPlan, textoDeTiempo, type FilaDeLaTabla } from '../../series-de-la-sesion';
import { TEXTOS_DE_LA_SUSTITUCION } from '../../sustitucion-de-ejercicio';
import { TEXTOS_DE_LA_SESION } from '../../textos-de-la-sesion';
import { TEXTOS_DEL_DESCANSO } from '../../textos-del-descanso';
import { Boton, BotonRedondo } from '../boton';
import { Icono } from '../icono';
import { LETRA } from '../letra';
import { useSinCuerpo } from '../cuerpo/cual-cuerpo';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { comoSeHace } from './como-se-hace';
import { descansoCorto, letraDelNumero, relojALaVista, relojDeLaSerie, relojDelDescanso, tamanosDelPanel } from './escena';
import { llevaDiscos, textoDeLaBarra } from './barra';
import type { VistaDeLaEscena } from './escenario';
import { FotoEnElEscenario } from './foto';
import { DosCuerpos, type MusculosDelEjercicio } from './musculos';
import { MenosYMas, NumeroConPasos } from './numero';
import {
  SIN_DATO,
  cargaALaVista,
  conQueSeHace,
  conSuBase,
  filaDelEsfuerzo,
  filaEscritaDe,
  loQueTePide,
  loQueTePideParaLeer,
  loRegistrado,
  moverLaCarga,
  moverLasRepeticiones,
  nombreDeLaSerie,
  repeticionesALaVista,
  repeticionesDeReferencia,
  type SerieDeAntes,
  vaPorTiempo,
} from './serie';
import { useBarra } from './usar-barra';

const EN_PALABRAS = { kg: 'kilos', lb: 'libras' } as const;
/** Entre las dos columnas de números. */
const ENTRE_COLUMNAS = 14;

function useTamanos() {
  const { width, height } = useWindowDimensions();
  return tamanosDelPanel({ ancho: width, alto: height });
}

// ─── Las cuatro herramientas ────────────────────────────────────────────────────────────────────

export interface Herramienta {
  readonly texto: string;
  readonly alTocar: () => void;
}

export function Herramientas({ herramientas }: { readonly herramientas: readonly Herramienta[] }) {
  return (
    <View style={estilos.herramientas}>
      {herramientas.map((h) => (
        <Pressable
          key={h.texto}
          accessibilityRole="button"
          accessibilityLabel={h.texto}
          onPress={h.alTocar}
          style={({ pressed }) => [estilos.herramienta, pressed && estilos.apretado]}
        >
          <Texto clase="botonChico" numberOfLines={1} maxFontSizeMultiplier={1.15}>
            {h.texto}
          </Texto>
        </Pressable>
      ))}
    </View>
  );
}

// ─── Qué ejercicio es ───────────────────────────────────────────────────────────────────────────

export function NombreDelEjercicio({
  nombre,
  enLugarDe,
  bloque,
  musculos,
  linea,
  mediaId,
  vista,
  seMueve,
  soloElNombre = false,
  alDarVuelta,
  s,
}: {
  readonly nombre: string;
  readonly enLugarDe: string | null;
  readonly bloque: string | null;
  readonly musculos: MusculosDelEjercicio | null;
  /** Lo del cardio: «Cardio · 5 km». La serie dice lo suyo en su tarjeta. */
  readonly linea: string | null;
  readonly mediaId: string | null;
  readonly vista: VistaDeLaEscena;
  /** Si este ejercicio se puede ver en movimiento: la miniatura va y vuelve entre el cuerpo y la foto. */
  readonly seMueve: boolean;
  /** En el descanso el reloj ocupa ese lugar: sin la miniatura, la escena no cambia tanto de tamaño entre una serie y la otra. */
  readonly soloElNombre?: boolean;
  readonly alDarVuelta: () => void;
  readonly s: Pick<SesionParaDibujar, 'token' | 'sesionPerdida'>;
}) {
  const { nombre: letraDelNombre, sinLosMusculos } = useTamanos();
  // Sin cuerpo, los músculos se leen siempre: es el único lugar donde están.
  const sinCuerpo = useSinCuerpo(s.token, s.sesionPerdida);
  return (
    <View style={[estilos.ejercicio, soloElNombre && estilos.soloElNombre]}>
      <View style={estilos.textos}>
        <Texto clase={letraDelNombre} accessibilityRole="header" numberOfLines={2}>
          {nombre}
        </Texto>
        {linea ? <Texto clase="nota">{linea}</Texto> : null}
        {enLugarDe ? (
          <Texto clase="nota" color="tenue">
            {TEXTOS_DE_LA_SUSTITUCION.enLugarDe(enLugarDe)}
          </Texto>
        ) : null}
        {bloque ? (
          <Texto clase="nota" color="tenue">
            {bloque}
          </Texto>
        ) : musculos && (sinCuerpo || !(sinLosMusculos && mediaId)) ? (
          <Texto clase="nota" color="tenue" numberOfLines={1}>
            {musculos.texto}
          </Texto>
        ) : null}
      </View>
      {musculos && mediaId && !soloElNombre && !sinCuerpo ? (
        <Pressable accessibilityRole="button" accessibilityLabel={vista !== 'foto' ? 'Ver la foto del ejercicio' : seMueve ? 'Ver el ejercicio en movimiento, con los músculos que trabaja' : `Ver los músculos que trabaja: ${musculos.texto}`} onPress={alDarVuelta} style={({ pressed }) => [estilos.miniatura, pressed && estilos.apretado]}>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
            {vista === 'foto' ? <DosCuerpos musculos={musculos} alto={50} separacion={3} token={s.token} sesionPerdida={s.sesionPerdida} /> : <FotoEnElEscenario token={s.token} mediaId={mediaId} sesionPerdida={s.sesionPerdida} diametro={50} />}
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

// ─── Lo que pide el entrenador ──────────────────────────────────────────────────────────────────

/** La nota del profesional, en ámbar. Entera está en «Técnica», y se abre al tocarla. */
export function NotaDelProfesional({ nota, alAbrirla }: { readonly nota: string; readonly alAbrirla: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Nota de tu entrenador: ${nota}`} onPress={alAbrirla} style={({ pressed }) => [estilos.nota, pressed && estilos.apretado]}>
      <Texto clase="nota" color="senal" numberOfLines={2} style={estilos.textos}>
        {nota}
      </Texto>
      <Icono nombre="derecha" tamano={18} color="senal" />
    </Pressable>
  );
}

/**
 * Lo primero que se lee en cada serie: cuánto peso, cuántas repeticiones, con qué RIR y cuánto descanso, como los dejó el
 * entrenador. Lo que no indicó se dice; no se completa con lo que se hizo la vez pasada. En el descanso muestra lo mismo de
 * la serie que sigue.
 */
export function LoQueTePide({ s, fila, sigue = false, children }: { readonly s: Pick<SesionParaDibujar, 'filas' | 'notacion' | 'pideElEsfuerzo' | 'prescripcion' | 'sustitucion' | 'sinPlanPorSerie'>; readonly fila: FilaDeLaTabla; readonly sigue?: boolean; readonly children?: ReactNode }) {
  const cambiado = s.sustitucion.ejecutado !== null;
  const datos = loQueTePide(fila, s.notacion, s.pideElEsfuerzo, s.sinPlanPorSerie ? 'sin-leer' : cambiado ? 'cambiado' : null);
  // Son del ejercicio del plan: si lo cambió, no van.
  const como = cambiado ? [] : comoSeHace(s.prescripcion);
  const nombre = nombreDeLaSerie(s.filas, fila);
  const cual = sigue ? `Sigue, ${nombre.charAt(0).toLowerCase()}${nombre.slice(1)}` : nombre;
  return (
    <View style={estilos.pide}>
      <View accessible accessibilityLabel={datos.length > 0 ? `${cual}. Tu entrenador te pide: ${[loQueTePideParaLeer(datos), ...como].join('. ')}` : [cual, ...como].join('. ')} style={estilos.pideAdentro}>
        <View style={estilos.pideArriba}>
          <Texto clase="notaFuerte" numberOfLines={1}>
            {cual}
          </Texto>
          {datos.length > 0 ? (
            <Texto clase="nota" color="tenue" numberOfLines={1} style={estilos.pideQuien}>
              Tu entrenador te pide
            </Texto>
          ) : null}
        </View>
        {datos.length > 0 ? (
          <View style={estilos.pideDatos}>
            {datos.map((d) => (
              <View key={d.que} style={estilos.pideDato}>
                <View style={estilos.pideValor}>
                  {d.valor === null ? (
                    <Texto clase="notaFuerte" color="tenue" maxFontSizeMultiplier={1.15}>
                      Sin indicar
                    </Texto>
                  ) : (
                    <Texto clase="cifra" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>
                      {d.valor}
                      {d.unidad ? <Texto clase="nota">{` ${d.unidad}`}</Texto> : null}
                    </Texto>
                  )}
                </View>
                <Texto clase="nota" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1.15}>
                  {d.rotulo}
                </Texto>
              </View>
            ))}
          </View>
        ) : null}
        {como.length > 0 ? (
          <Texto clase="nota" numberOfLines={3}>
            {como.join(' · ')}
          </Texto>
        ) : null}
      </View>
      {cambiado && !sigue && fila.planificada && !vaPorTiempo(fila) ? (
        <Texto clase="nota" color="tenue">
          Cambiaste el ejercicio: la carga la elegís vos.
        </Texto>
      ) : null}
      {children}
    </View>
  );
}

// ─── La serie, con sus números ──────────────────────────────────────────────────────────────────

const erroresDe = (s: SesionParaDibujar, fila: FilaDeLaTabla) => (s.errores?.setIndex === fila.setIndex ? s.errores.errores : null);

export function PanelDeLaSerie({ s, fila, antes, ancho, alEsfuerzo, debajo }: { readonly s: SesionParaDibujar; readonly fila: FilaDeLaTabla; readonly antes: readonly SerieDeAntes[]; readonly ancho: number; readonly alEsfuerzo: () => void; readonly debajo?: ReactNode }) {
  const escrita = filaEscritaDe(s.escritas, fila.setIndex);
  const carga = cargaALaVista({ fila, filas: s.filas, escrita, antes, unidad: s.unidad });
  const reps = repeticionesALaVista({ fila, escrita });
  const deAntes = carga.deAntes;
  const conQue = conQueSeHaceAhora(s);
  const errores = erroresDe(s, fila);
  const bases = basesDeLaPrescripcion(s.prescripcion);
  const mitad = (ancho - ENTRE_COLUMNAS) / 2;
  const maximo = useTamanos().numero;
  const cual = nombreDeLaSerie(s.filas, fila).toLowerCase();
  const cargaMovida = (hacia: -1 | 1) => moverLaCarga(carga, hacia, s.unidad, conQue);
  const repsMovidas = (hacia: -1 | 1) => moverLasRepeticiones(reps, hacia, repeticionesDeReferencia({ fila, filas: s.filas, antes }));
  const tocar = (campo: 'carga' | 'repeticiones', nuevo: string | null) => (nuevo === null ? null : () => s.hacer.escribir(fila.setIndex, campo, nuevo));
  const esfuerzo = filaDelEsfuerzo(fila, escrita, s.notacion, s.pideElEsfuerzo);
  const discos = useDiscos(s, carga);
  return (
    <View style={estilos.panel}>
      <View style={estilos.columnas}>
        <View style={estilos.columna}>
          <NumeroConPasos
            que="carga"
            texto={carga.texto}
            escrito={carga.deDonde === 'nada' ? '' : carga.texto}
            sinElegir={carga.valor === null}
            rotulo={conSuBase(carga.unidad, bases.carga)}
            etiqueta={`Carga, ${cual}, en ${EN_PALABRAS[carga.unidad]}${bases.carga ? `, ${bases.carga}` : ''}`}
            error={errores?.carga ?? null}
            ancho={mitad}
            maximo={maximo}
            alEscribir={(t) => s.hacer.escribir(fila.setIndex, 'carga', t)}
            menos={tocar('carga', cargaMovida(-1))}
            mas={tocar('carga', cargaMovida(1))}
          />
        </View>
        <View style={estilos.columna}>
          <NumeroConPasos
            que="repeticiones"
            texto={reps.texto}
            escrito={reps.valor === null ? '' : reps.texto}
            sinElegir={reps.valor === null}
            rotulo={conSuBase('reps', bases.repeticiones)}
            etiqueta={`Repeticiones, ${cual}${bases.repeticiones ? `, ${bases.repeticiones}` : ''}`}
            error={errores?.repeticiones ?? null}
            ancho={mitad}
            maximo={maximo}
            teclado="number-pad"
            alEscribir={(t) => s.hacer.escribir(fila.setIndex, 'repeticiones', t)}
            menos={tocar('repeticiones', repsMovidas(-1))}
            mas={tocar('repeticiones', repsMovidas(1))}
          />
        </View>
      </View>
      {deAntes !== null ? <Boton texto={`Usar ${numero(deAntes)} ${carga.unidad}, como la vez pasada`} alto="chico" style={estilos.solo} alTocar={() => s.hacer.escribir(fila.setIndex, 'carga', numero(deAntes))} /> : null}
      {discos ? <Texto clase="nota">{discos}</Texto> : null}
      {esfuerzo ? (
        <View style={estilos.esfuerzo}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Qué es el ${esfuerzo.rotulo}`} onPress={alEsfuerzo} style={({ pressed }) => [estilos.opcion, estilos.queEs, pressed && estilos.apretado]}>
            <Texto clase="botonChico" color="tenue" numberOfLines={1} maxFontSizeMultiplier={1.15}>
              {esfuerzo.rotulo}
            </Texto>
            <Icono nombre="pregunta" tamano={16} color="tenue" />
          </Pressable>
          {esfuerzo.opciones.map((o) => (
            <Pressable
              key={o.valor}
              accessibilityRole="button"
              accessibilityLabel={`${esfuerzo.rotulo} ${o.texto}${o.pedida ? ', el que pide el plan' : ''}`}
              {...estadoParaElLector({ selected: o.elegida }, 'button')}
              onPress={() => s.hacer.escribir(fila.setIndex, 'rir', o.elegida ? '' : o.valor)}
              style={({ pressed }) => [estilos.opcion, o.pedida && estilos.pedida, o.elegida && estilos.elegida, pressed && estilos.apretado]}
            >
              <Texto clase="botonChico" color={o.elegida ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.15}>
                {o.texto}
              </Texto>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Más opciones de ${esfuerzo.rotulo}${esfuerzo.mas.elegida ? `: elegiste ${esfuerzo.mas.texto}` : ''}`}
            {...estadoParaElLector({ selected: esfuerzo.mas.elegida }, 'button')}
            onPress={alEsfuerzo}
            style={({ pressed }) => [estilos.opcion, esfuerzo.mas.pedida && estilos.pedida, esfuerzo.mas.elegida && estilos.elegida, pressed && estilos.apretado]}
          >
            <Texto clase="botonChico" color={esfuerzo.mas.elegida ? 'fondo' : 'tinta'} maxFontSizeMultiplier={1.15}>
              {esfuerzo.mas.texto}
            </Texto>
          </Pressable>
        </View>
      ) : null}
      <ErrorDeLaFila texto={errores?.rir ?? errores?.tiempo ?? errores?.fila ?? null} />
      {debajo}
    </View>
  );
}

/** Qué discos van de cada lado con esa carga, si el ejercicio es con barra. En libras no se cuenta: los discos son otros. */
function useDiscos(s: SesionParaDibujar, carga: { readonly valor: number | null; readonly unidad: 'kg' | 'lb' } | null): string | null {
  const barra = useBarra();
  if (!carga || carga.valor === null || carga.unidad !== 'kg' || !llevaDiscos(s.sustitucion.ejecutado?.nombre ?? s.prescripcion.exerciseName)) return null;
  return textoDeLaBarra(carga.valor, barra);
}

/** El paso de la carga es el del ejercicio que se hace: cambiar la barra por mancuernas cambia de a cuánto se sube. */
export function conQueSeHaceAhora(s: SesionParaDibujar) {
  const cambiado = s.sustitucion.ejecutado;
  return conQueSeHace(cambiado ? { exerciseName: cambiado.nombre, loadBasis: null } : s.prescripcion);
}

function ErrorDeLaFila({ texto }: { readonly texto: string | null | undefined }) {
  return texto ? (
    <Texto clase="nota" color="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
      {texto}
    </Texto>
  ) : null;
}

// ─── La serie por tiempo ────────────────────────────────────────────────────────────────────────

export function PanelDelTiempo({ s, fila, antes, alEscribirlo, alContar, alHacerLoDelPlan }: { readonly s: SesionParaDibujar; readonly fila: FilaDeLaTabla; readonly antes: readonly SerieDeAntes[]; readonly alEscribirlo: () => void; readonly alContar: () => void; readonly alHacerLoDelPlan: () => void }) {
  const escrita = filaEscritaDe(s.escritas, fila.setIndex);
  const enCurso = s.reloj.enCurso?.setIndex === fila.setIndex ? s.reloj.enCurso : null;
  const vez = antes.find((x) => x.tipo === fila.tipo && x.segundos !== null)?.segundos ?? null;
  const errores = erroresDe(s, fila);
  const yaEscrito = (escrita.tiempo ?? '').trim();
  const pedidos = segundosQuePideElPlan(fila.objetivo);
  const cuenta = enCurso || yaEscrito === '' ? relojDeLaSerie(enCurso ? (enCurso.ms ?? 0) : null, pedidos) : null;
  if (cuenta && pedidos !== null) {
    return (
      <View style={estilos.panel}>
        <RelojGrande texto={cuenta.texto} apagado={!enCurso} paraLeer={cuenta.paraLeer} debajo={cuenta.debajo} />
        <ErrorDeLaFila texto={errores?.tiempo ?? errores?.fila ?? errores?.carga ?? null} />
        <View style={estilos.dosBotones}>
          {enCurso ? null : <Boton texto={`Hice ${tiempoDeLaSerie(pedidos)}`} etiqueta={`Registrar la serie con ${tiempoDeLaSerie(pedidos)}, sin medirla`} alTocar={alHacerLoDelPlan} alto="chico" style={estilos.mitad} />}
          <Boton texto={enCurso ? 'Escribir el tiempo' : 'Otro tiempo'} etiqueta="Escribir el tiempo" alTocar={alEscribirlo} alto="chico" style={estilos.mitad} />
          <Boton texto="Reps y peso" etiqueta="Anotar reps y peso" alTocar={alContar} alto="chico" style={estilos.mitad} />
        </View>
      </View>
    );
  }
  const texto = enCurso?.texto ?? (yaEscrito || SIN_DATO);
  return (
    <View style={estilos.panel}>
      <RelojGrande texto={texto} apagado={!enCurso && yaEscrito === ''} paraLeer={enCurso ? `Lleva ${enCurso.minutos}` : texto === SIN_DATO ? 'Todavía no se midió.' : `Tiempo de la serie: ${texto}`} debajo={vez !== null ? `la vez pasada, ${textoDeTiempo(vez)}` : 'Esta serie se hace por tiempo'} />
      <ErrorDeLaFila texto={errores?.tiempo ?? errores?.fila ?? errores?.carga ?? null} />
      <View style={estilos.dosBotones}>
        <Boton texto="Escribir el tiempo" alTocar={alEscribirlo} alto="chico" style={estilos.mitad} />
        <Boton texto="Anotar reps y peso" alTocar={alContar} alto="chico" style={estilos.mitad} />
      </View>
    </View>
  );
}

function RelojGrande({ texto, debajo, paraLeer, apagado = false, alLado }: { readonly texto: string; readonly debajo?: string | null; readonly paraLeer: string; readonly apagado?: boolean; readonly alLado?: ReactNode }) {
  const { reloj } = useTamanos();
  const [ancho, setAncho] = useState(0);
  const hora = relojALaVista(texto);
  // Pasados los diez minutos, la hora no entra al lado de sus botones: se achica, siempre en un renglón. Se cuenta con el
  // número más ancho en cada lugar, así no cambia de tamaño con los segundos.
  const letra = letraDelNumero(hora.replace(/\d/g, '0'), ancho, reloj);
  return (
    <View style={estilos.reloj}>
      <View style={estilos.textos} onLayout={(e) => setAncho(Math.floor(e.nativeEvent.layout.width))} accessible accessibilityLabel={debajo ? `${paraLeer} ${debajo}` : paraLeer}>
        <Texto clase="cifraGrande" color={apagado ? 'tenue' : 'tinta'} numberOfLines={1} style={[estilos.hora, { fontSize: letra, lineHeight: reloj + 4 }]} maxFontSizeMultiplier={1.15}>
          {hora}
        </Texto>
        {debajo ? (
          <Texto clase="nota" color="tenue">
            {debajo}
          </Texto>
        ) : null}
      </View>
      {alLado}
    </View>
  );
}

// ─── El descanso ────────────────────────────────────────────────────────────────────────────────

export function PanelDelDescanso({
  s,
  fila,
  sigueCon,
  antes,
  alCorregir,
}: {
  readonly s: SesionParaDibujar;
  /** La serie que sigue en este ejercicio, o `null` si no queda ninguna. */
  readonly fila: FilaDeLaTabla | null;
  /** Sin series por hacer acá: el ejercicio que sigue. */
  readonly sigueCon: PrescripcionConObjetivos | null;
  readonly antes: readonly SerieDeAntes[];
  readonly alCorregir: (setIndex: number) => void;
}) {
  const d = s.descanso;
  const escrita = fila ? filaEscritaDe(s.escritas, fila.setIndex) : null;
  const carga = fila && escrita ? cargaALaVista({ fila, filas: s.filas, escrita, antes, unidad: s.unidad }) : null;
  const discos = useDiscos(s, carga);
  if (!d) return null;
  const reloj = relojDelDescanso(d.ms, d.recomendado);
  const T = TEXTOS_DEL_DESCANSO;
  const recien = d.prescriptionId === s.prescripcion.prescriptionId ? (s.filas.find((f) => f.setIndex === d.setIndex && f.registrada) ?? null) : null;
  const mover = (hacia: -1 | 1) => {
    if (!fila || !carga) return null;
    const nuevo = moverLaCarga(carga, hacia, s.unidad, conQueSeHaceAhora(s));
    return nuevo === null ? null : () => s.hacer.escribir(fila.setIndex, 'carga', nuevo);
  };
  return (
    <View style={estilos.panel}>
      <RelojGrande
        texto={reloj.texto}
        paraLeer={reloj.paraLeer}
        debajo={d.recomendado === null ? 'de descanso' : reloj.como === 'se-paso' ? `pasaste los ${descansoCorto(d.recomendado)} recomendados` : `descanso de ${descansoCorto(d.recomendado)}`}
        alLado={
          <View style={estilos.correr}>
            {d.recomendado !== null ? (
              <>
                <Boton texto="−15 s" etiqueta="Quince segundos menos de descanso" alTocar={() => s.hacer.correrDescanso(-15)} alto="chico" />
                <Boton texto="+15 s" etiqueta="Quince segundos más de descanso" alTocar={() => s.hacer.correrDescanso(15)} alto="chico" />
              </>
            ) : null}
            <BotonRedondo icono="engranaje" etiqueta={T.ajustesDelDescanso} alTocar={() => s.hacer.abrirAjustes(true)} />
          </View>
        }
      />
      {fila && !s.cardio ? (
        <LoQueTePide s={s} fila={fila} sigue>
          {/* En una serie por tiempo sin carga, un − y un + al lado de «40 s» parecerían cambiar los segundos. */}
          {carga && !(vaPorTiempo(fila) && carga.valor === null) ? (
            <View style={estilos.enTarjeta}>
              <View style={estilos.textos}>
                <Texto clase="nombre">{carga.valor === null ? 'Tu carga, sin elegir' : `Tu carga, ${carga.texto} ${carga.unidad}`}</Texto>
                {discos ? <Texto clase="nota">{discos}</Texto> : null}
              </View>
              <MenosYMas que="carga de la serie que sigue" menos={mover(-1)} mas={mover(1)} />
            </View>
          ) : null}
        </LoQueTePide>
      ) : sigueCon ? (
        <View style={estilos.sigue}>
          <View style={estilos.textos}>
            <Texto clase="nota" color="tenue">
              Sigue
            </Texto>
            <Texto clase="cifra" numberOfLines={2} style={estilos.loQueSigue}>
              {sigueCon.exerciseName}
            </Texto>
          </View>
        </View>
      ) : null}
      {recien ? (
        <View style={estilos.recien}>
          <Texto clase="nota" color="tenue" style={estilos.textos}>
            {`Recién: ${loRegistrado(recien, tiempoDeLaSerie)}`}
          </Texto>
          <Boton texto="Corregir" etiqueta={`Corregir ${nombreDeLaSerie(s.filas, recien).toLowerCase()}`} alTocar={() => alCorregir(recien.setIndex)} alto="chico" />
        </View>
      ) : null}
      {s.avisoDelPermiso === 'explicar' ? (
        <View style={estilos.permiso}>
          <Texto clase="nota" color="tenue">
            {T.paraVibrarBloqueado}
          </Texto>
          <View style={estilos.dosBotones}>
            <Boton texto={T.permitirAvisos} alTocar={s.hacer.permitirAvisos} alto="chico" style={estilos.mitad} />
            <Boton texto={T.ahoraNo} alTocar={s.hacer.ahoraNoALosAvisos} alto="chico" style={estilos.mitad} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

// ─── El cardio ──────────────────────────────────────────────────────────────────────────────────

export function PanelDelCardio({ s, ahora, alEscribirlo }: { readonly s: SesionParaDibujar; readonly ahora: number; readonly alEscribirlo: () => void }) {
  const c = s.cardio;
  if (!c) return null;
  const T = TEXTOS_DEL_CARDIO;
  if (c.registrado) {
    const tiempo = c.registrado.segundos === null ? 'Hecho' : textoDeTiempo(c.registrado.segundos);
    return (
      <View style={estilos.panel}>
        <RelojGrande texto={tiempo} paraLeer={`${T.registrado}: ${tiempo}`} debajo={T.registrado} alLado={<Boton texto={T.deshacer} etiqueta="Deshacer el registro del cardio" alTocar={s.hacer.deshacerCardio} alto="chico" ocupado={s.ocupado} />} />
        <ErrorDeLaFila texto={c.aviso} />
      </View>
    );
  }
  const corre = c.cronometro?.estado === 'corriendo';
  // Sin empezar no hay reloj ni ceros: a la vista queda lo que pide el plan.
  const minutos = cardioDe(s.prescripcion)?.duracionMinutos ?? null;
  const tiempo = c.cronometro ? relojDelCardio(c.cronometro, ahora) : minutos === null ? null : `${numero(minutos, 1)} min`;
  return (
    <View style={estilos.panel}>
      {tiempo === null ? null : (
        <RelojGrande
          texto={tiempo}
          paraLeer={c.cronometro ? T.paraLeer(tiempo) : tiempo}
          debajo={c.cronometro ? (corre ? null : T.enPausa) : 'en el plan'}
          alLado={c.cronometro ? <Boton texto={corre ? T.pausa : T.seguir} etiqueta={corre ? 'Pausar el cronómetro del cardio' : 'Seguir con el cronómetro del cardio'} icono={corre ? 'pausa' : 'empezar'} alTocar={() => s.hacer.cardio(corre ? 'pausa' : 'seguir')} alto="chico" /> : null}
        />
      )}
      {s.modo === 'otro-dia' || c.cronometro ? (
        <Texto clase="nota" color="tenue">
          {s.modo === 'otro-dia' ? T.otroDia : T.sigueContando}
        </Texto>
      ) : null}
      <ErrorDeLaFila texto={c.aviso} />
      {s.modo === 'otro-dia' ? null : <Boton texto={T.loEscriboYo} alTocar={alEscribirlo} alto="chico" style={estilos.solo} />}
    </View>
  );
}

// ─── El ejercicio terminado, y lo que está quieto ───────────────────────────────────────────────

export function PanelCompleto({ s, alCorregir }: { readonly s: SesionParaDibujar; readonly alCorregir: (setIndex: number) => void }) {
  return (
    <View style={estilos.panel}>
      <Texto clase="nota" color="tenue">
        Todas las series de este ejercicio están registradas. Tocá una para corregirla.
      </Texto>
      <View style={estilos.hechas}>
        {s.filas.map((f) => (
          <Pressable key={f.setIndex} accessibilityRole="button" accessibilityLabel={`Corregir ${nombreDeLaSerie(s.filas, f).toLowerCase()}: ${loRegistrado(f, tiempoDeLaSerie)}`} onPress={() => alCorregir(f.setIndex)} style={({ pressed }) => [estilos.hecha, pressed && estilos.apretado]}>
            <Texto clase="datoChico" color="tenue">
              {f.numero === null ? 'cal.' : String(f.numero)}
            </Texto>
            <Texto clase="botonChico">{loRegistrado(f, tiempoDeLaSerie)}</Texto>
          </Pressable>
        ))}
      </View>
      {s.sePuedeAgregar ? <Boton texto={TEXTOS_DE_LA_SESION.agregarUnaSerie} icono="mas" alTocar={s.hacer.agregarSerie} alto="chico" style={estilos.solo} /> : null}
    </View>
  );
}

export function PanelQuieto({ texto, children }: { readonly texto: string; readonly children?: ReactNode }) {
  return (
    <View style={estilos.panel}>
      <Texto clase="lectura" color="tenue">
        {texto}
      </Texto>
      {children}
    </View>
  );
}

/** Los textos de lo que está quieto, en un solo lugar. */
export const TEXTOS_DE_LO_QUIETO = {
  sinIniciar: 'Al empezar corre el tiempo de la sesión. Lo podés pausar cuando quieras, y lo ven vos y tu entrenador.',
  sinReloj: 'Registrar sin medir el tiempo',
  enPausa: TEXTOS_DEL_DESCANSO.enPausaNoSeMideElTiempo,
  porEjercicio: 'Esta sesión se empezó a registrar por ejercicio o sesión.',
  notas: COPY_ENTRENAMIENTO.notas,
} as const;

const estilos = estilosPorTema((C) => ({
  // En el teléfono más angosto, la que no entra baja: ninguna se corta.
  herramientas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  // Cada una, del ancho de su palabra: «La vez pasada» no se corta porque «Más» sea corta.
  herramienta: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minHeight: TOQUE, borderRadius: 999, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  apretado: { transform: [{ scale: 0.96 }], opacity: 0.9 },

  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, minHeight: 66 },
  soloElNombre: { minHeight: 0 },
  textos: { flex: 1, gap: 1 },
  miniatura: { width: 60, height: 60, borderRadius: 16, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.superficie, alignItems: 'center', justifyContent: 'center' },

  panel: { gap: 10 },
  columnas: { flexDirection: 'row', gap: ENTRE_COLUMNAS },
  columna: { flex: 1, minWidth: 0 },

  pide: { gap: 10, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: C.accion, backgroundColor: C.superficie },
  pideAdentro: { gap: 7 },
  // Si no entran los dos en un renglón, «Tu entrenador te pide» baja: ninguno se corta.
  pideArriba: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: ESPACIO.chico },
  pideQuien: { flexShrink: 1 },
  pideDatos: { flexDirection: 'row', gap: 8 },
  // Cada dato toma lo que necesita: «2» deja lugar a «1:15 min».
  pideDato: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  pideValor: { minHeight: 28, justifyContent: 'flex-end' },
  nota: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: C.senalBorde, backgroundColor: C.senalVelo },

  esfuerzo: { flexDirection: 'row', gap: 7 },
  opcion: { flex: 1, minHeight: TOQUE, borderRadius: 999, borderWidth: 1, borderColor: C.bordeBoton, alignItems: 'center', justifyContent: 'center' },
  queEs: { flex: 1.5, flexDirection: 'row', gap: 4 },
  // Lo que pide el plan va punteado: es una referencia, no algo elegido.
  pedida: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.tinta },
  elegida: { backgroundColor: C.tinta, borderColor: C.tinta, borderStyle: 'solid' },

  reloj: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  hora: { fontFamily: LETRA.tituloFino, letterSpacing: -2.6 },
  correr: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sigue: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.linea },
  // Con la interlínea de la cifra, la cola de la «g» queda cortada.
  loQueSigue: { lineHeight: 31 },
  enTarjeta: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  recien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  permiso: { gap: ESPACIO.chico, padding: ESPACIO.medio, borderRadius: RADIO.control, backgroundColor: C.superficie },
  dosBotones: { flexDirection: 'row', gap: ESPACIO.chico },
  mitad: { flex: 1 },
  solo: { alignSelf: 'flex-start' },
  hechas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hecha: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: C.entrenamiento2, maxWidth: '100%' },
}));
