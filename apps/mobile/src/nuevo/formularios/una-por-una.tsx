/**
 * Un formulario, de a una pregunta por pantalla: arriba, en qué parte va; en el medio, la pregunta y cómo se responde;
 * abajo, siempre en el mismo lugar, «Atrás» y «Seguir».
 *
 * - **Elegir alcanza:** en una pregunta de una sola respuesta que no tenía ninguna, al elegir se pasa a la siguiente. Si ya
 *   tenía, no: la persona volvió a mirarla. Con el lector de pantalla prendido, tampoco: se pasa con el botón.
 * - **Dejarla sin responder es una respuesta posible:** el botón dice «Saltar», sin aviso ni reto. Lo obligatorio que quede
 *   se junta en el repaso, que es donde se envía (DL-165 D-1).
 * - **«Para qué» está siempre a la vista** (minimización): cada pregunta dice para qué se usa.
 * - No dice cuánto tiempo lleva (D-3): se ve la parte y cuántas preguntas tiene.
 */
import {
  camposEnOrden,
  COPY_FORMULARIOS_V2 as V,
  COPY_HABITOS,
} from '@be/domain';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, View } from 'react-native';
import { dia } from '../../formato';
import { tieneAlgo, valorDe } from '../../formulario-v2';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { LaPregunta, type FormularioEnCurso } from './la-pregunta';
import { claveDelPaso, deDondeSale, erroresDeLaPregunta, lugarDelPaso, respuestasParaTocar, tramosDelAvance, type Paso, type Tramo } from './recorrido';
import { usePasarSolo } from './pasar-solo';
import { ListaDeRespuestas } from './respuestas';

/** En qué parte va: un tramo por parte, y el de ahora se llena por dentro. */
export function Avance({ tramos }: { readonly tramos: readonly Tramo[] }) {
  return (
    <View style={estilos.avance} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {tramos.map((t, i) => (
        <View key={i} style={estilos.tramo}>
          <View style={[estilos.lleno, t.donde === 'antes' && estilos.antes, { width: `${Math.round(t.lleno * 100)}%` }]} />
        </View>
      ))}
    </View>
  );
}

export function UnaPorUna({
  f,
  pasos,
  clave,
  cargadaDesde,
  arriba,
  alCambiar,
  irA,
  alTerminar,
  textoDelFinal,
  alSalir,
}: {
  readonly f: FormularioEnCurso;
  readonly pasos: readonly Paso[];
  /** El paso que se ve (`claveDelPaso`). */
  readonly clave: string;
  /** Desde cuándo vale lo que ya vino respondido («Tus hábitos»). */
  readonly cargadaDesde: string | null;
  /** Avisos de la solicitud: van arriba de la pregunta. */
  readonly arriba?: ReactNode;
  /** Tocar una respuesta de la parte que ya vino cargada: se cambia en su hoja. */
  readonly alCambiar: (fieldCode: string) => void;
  readonly irA: (clave: string) => void;
  readonly alTerminar: () => void;
  /** «Repasar», en el último paso. */
  readonly textoDelFinal: string;
  /** «Atrás» en el primer paso, si hay adónde. */
  readonly alSalir?: () => void;
}) {
  const reducido = useMovimientoReducido();
  const lugar = lugarDelPaso(pasos, clave);
  const paso = pasos[lugar];
  const campo = paso?.tipo === 'pregunta' ? camposEnOrden(f.secciones).find((c) => c.fieldCode === paso.codigo) : undefined;
  const parte = paso ? f.partes[paso.parte] : undefined;
  const varias = new Set(pasos.map((p) => p.parte)).size > 1;
  const partesVisibles = [...new Set(pasos.map((p) => p.parte))];
  const respondida = campo ? tieneAlgo(valorDe(f.borrador, campo)) : true;
  const obligatoria = campo ? f.solicitud.requiredFieldCodes.includes(campo.fieldCode) : false;
  const esElUltimo = lugar === pasos.length - 1;

  // La pregunta nueva entra desde el costado hacia el que se va, corto y sin tapar nada; con el movimiento reducido, quieta.
  const entrada = useRef(new Animated.Value(1)).current;
  const sentido = useRef(1);
  const anterior = useRef(paso ? claveDelPaso(paso) : '');
  const laClave = paso ? claveDelPaso(paso) : '';
  useEffect(() => {
    if (anterior.current === laClave) return;
    anterior.current = laClave;
    if (reducido) return entrada.setValue(1);
    entrada.setValue(0);
    Animated.timing(entrada, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [laClave, reducido, entrada]);

  // El temporizador llama a la función del último dibujo, que ya tiene la respuesta recién elegida (una condición puede
  // sumar preguntas): por eso va por una referencia.
  const seguirVigente = useRef(() => undefined as void);
  const { alCompletar, soltar } = usePasarSolo(useCallback(() => seguirVigente.current(), []));

  const irAlLugar = (destino: number) => {
    soltar();
    sentido.current = destino > lugar ? 1 : -1;
    const p = pasos[destino];
    if (!p) return;
    irA(claveDelPaso(p));
    const c = p.tipo === 'pregunta' ? camposEnOrden(f.secciones).find((x) => x.fieldCode === p.codigo) : null;
    AccessibilityInfo.announceForAccessibility(c ? c.label : (f.partes[p.parte]?.titulo ?? ''));
  };
  const seguir = () => {
    soltar();
    if (campo) {
      const malos = erroresDeLaPregunta(f.secciones, f.solicitud, f.borrador, campo.fieldCode);
      if (Object.keys(malos).length > 0) return f.ponerErrores(malos);
    }
    if (esElUltimo) return alTerminar();
    irAlLugar(lugar + 1);
  };
  seguirVigente.current = seguir;

  const conAtras = lugar > 0 || alSalir !== undefined;
  const saltea = !respondida;
  usePieDeLaPantalla(
    paso
      ? {
          botones: [
            ...(conAtras ? [{ texto: 'Atrás' }] : []),
            { texto: paso.tipo === 'parte-cargada' ? 'Sigue igual' : esElUltimo ? textoDelFinal : saltea ? 'Saltar' : 'Seguir', tipo: saltea && !esElUltimo ? ('secundario' as const) : ('principal' as const) },
          ],
        }
      : null,
    [...(conAtras ? [() => (lugar > 0 ? irAlLugar(lugar - 1) : alSalir?.())] : []), seguir],
  );

  if (!paso || !parte) return null;
  const sale = campo ? deDondeSale(f.secciones, f.respuestas, campo) : null;
  const corrimiento = entrada.interpolate({ inputRange: [0, 1], outputRange: [24 * sentido.current, 0] });
  const enQueVa = varias ? parte.titulo : paso.tipo === 'pregunta' ? `Pregunta ${paso.n} de ${paso.de}` : parte.titulo;
  const cuanto = varias && paso.tipo === 'pregunta' ? `${paso.n} de ${paso.de}` : null;
  return (
    <View style={estilos.pantalla}>
      <View style={estilos.cabeza}>
        <Avance tramos={tramosDelAvance(pasos, lugar)} />
        <View style={estilos.donde} accessible accessibilityLabel={[varias ? V.parteConTitulo(partesVisibles.indexOf(paso.parte) + 1, partesVisibles.length, parte.titulo) : null, paso.tipo === 'pregunta' ? `pregunta ${paso.n} de ${paso.de}` : null].filter(Boolean).join(', ')}>
          <Texto clase="notaFuerte" color="tenue" style={estilos.crece}>
            {enQueVa}
          </Texto>
          {cuanto ? (
            <Texto clase="dato" color="tenue">
              {cuanto}
            </Texto>
          ) : null}
        </View>
      </View>
      {arriba}
      <Animated.View key={laClave} style={[estilos.cuerpo, { opacity: entrada, transform: [{ translateX: corrimiento }] }]}>
        {paso.tipo === 'pregunta' && campo ? (
          <>
            {paso.n === 1 && parte.intro && varias ? (
              <Texto clase="nota" color="tenue">
                {parte.intro}
              </Texto>
            ) : null}
            <View style={estilos.titulo}>
              {sale ? (
                <Texto clase="nota" color="tenue">
                  {sale}
                </Texto>
              ) : null}
              <Texto clase="pantalla" accessibilityRole="header">
                {campo.label}
              </Texto>
              {obligatoria ? (
                <Texto clase="nota" color="tenue">
                  {V.obligatoria}
                </Texto>
              ) : null}
            </View>
            <LaPregunta campo={campo} f={f} alCompletar={alCompletar} />
          </>
        ) : (
          <ParteCargada f={f} seccion={parte.sectionCode} desde={cargadaDesde} alCambiar={alCambiar} />
        )}
      </Animated.View>
    </View>
  );
}

/** «Tus hábitos», ya respondidos en otro formulario: se leen juntos, y se toca lo que cambió (DL-165 D-18). */
function ParteCargada({ f, seccion, desde, alCambiar }: { readonly f: FormularioEnCurso; readonly seccion: string; readonly desde: string | null; readonly alCambiar: (fieldCode: string) => void }) {
  const partes = respuestasParaTocar(f.secciones, f.solicitud, f.respuestas, null).filter((p) => p.sectionCode === seccion);
  return (
    <View style={estilos.pregunta}>
      <View style={estilos.titulo}>
        <Texto clase="pantalla" accessibilityRole="header">
          {desde ? COPY_HABITOS.apk.sigueIgual(dia(desde)) : (partes[0]?.titulo ?? '')}
        </Texto>
        <Texto clase="lectura" color="tenue">
          Tocá lo que haya cambiado. Lo que envíes queda también en «Mis hábitos».
        </Texto>
      </View>
      <ListaDeRespuestas partes={partes} conTitulos={false} alTocar={alCambiar} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  cabeza: { gap: ESPACIO.chico },
  avance: { flexDirection: 'row', gap: 4 },
  tramo: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.linea, overflow: 'hidden' },
  lleno: { height: 4, borderRadius: 2, backgroundColor: C.accion },
  antes: { backgroundColor: C.bordeBoton },
  donde: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  crece: { flex: 1 },
  cuerpo: { gap: ESPACIO.normal },
  titulo: { gap: ESPACIO.minimo },
  pregunta: { gap: ESPACIO.normal },
}));
