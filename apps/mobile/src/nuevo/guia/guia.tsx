/**
 * La guía de la primera vez, en la versión nueva. La primera vez que la persona entra a una pantalla principal, BE le muestra
 * para qué es cada parte **sobre su propia pantalla**: oscurece el resto, deja a la vista un sector por vez y lo explica en
 * dos renglones. No hay ejemplo ni datos inventados: lo que se señala es lo que después se toca.
 *
 * - **Espera a que haya algo para señalar.** Mientras la pantalla carga, o si todavía no tiene plan ni mediciones, no aparece
 *   y no se da por vista: sale el día en que tenga sentido.
 * - Se saltea en cualquier paso, o con «atrás»; se ve una sola vez, y el (?) de la cabecera tiene «Ver la guía de nuevo».
 * - El último paso señala el (?).
 * - Lo guardado, los botones y la cuenta de los pasos son los de siempre (`../../guia-de-la-primera-vez.ts`).
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { medirElBotonDeAyuda } from '../../ayuda-en-la-cabecera';
import { controlesDeLaGuia, etiquetaDelPasoDeLaGuia, OBJETIVO_DE_LA_AYUDA, pasosConElFinal, registrarGuiaDeLaPantalla, TEXTOS_DE_LA_GUIA, type PasoDeLaGuia, type Rectangulo } from '../../guia-de-la-primera-vez';
import { registroDeGuias, useGuiaPendiente } from '../../guia-en-la-pantalla';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { Boton } from '../boton';
import { medidasDelMarco } from '../medidas-del-marco';
import { COLOR, ESPACIO, estilosPorTema, MARGEN, RADIO, TOQUE } from '../tema';
import { Texto } from '../texto';
import { SABE_TRAER, traerALaVista } from './a-la-vista';
import { cortinaConHueco, loQueSeVe, lugarDelGlobo, pasosQueEntran } from './lugar';
import { claveGuardada, PASOS, type ClaveDeGuia } from './pasos';

/** Lo que tarda en aparecer: la pantalla ya se dibujó, el aro ya giró y las fotos ya ocupan su lugar. */
const ESPERA = 900;
/** El ancho del globo cuando sobra lugar. */
const ANCHO_DEL_GLOBO = 380;

// ─── Los sectores que hay en la pantalla ─────────────────────────────────────────────────────────────

const sectores = new Map<string, View>();
const avisos = new Set<() => void>();
let version = 0;
const tomas = new Map<string, (v: View | null) => void>();

/**
 * Marca una pieza como un sector de la guía: `<View ref={sector('inicio:aro')} collapsable={false}>`. Devuelve siempre la
 * misma función para el mismo nombre: con una nueva en cada dibujo, el sector se soltaría y se volvería a tomar cada vez.
 */
export function sector(nombre: string): (v: View | null) => void {
  let toma = tomas.get(nombre);
  if (!toma) {
    toma = (v) => {
      if (v) sectores.set(nombre, v);
      else sectores.delete(nombre);
      version += 1;
      for (const avisar of avisos) avisar();
    };
    tomas.set(nombre, toma);
  }
  return toma;
}

function escuchar(avisar: () => void): () => void {
  avisos.add(avisar);
  return () => {
    avisos.delete(avisar);
  };
}

const medir = (v: View): Promise<Rectangulo | null> => new Promise((resolver) => v.measureInWindow((x, y, ancho, alto) => resolver(ancho > 0 && alto > 0 ? { x, y, ancho, alto } : null)));

/** Lo que se ve de un sector entre la cabecera y la barra. */
async function medirLoQueSeVe(nombre: string, ventana: { readonly ancho: number; readonly alto: number }): Promise<Rectangulo | null> {
  if (nombre === OBJETIVO_DE_LA_AYUDA) return medirElBotonDeAyuda();
  const v = sectores.get(nombre);
  if (!v) return null;
  const { cabecera, barra } = medidasDelMarco.leer();
  return loQueSeVe(await medir(v), { ancho: ventana.ancho, desde: cabecera, hasta: ventana.alto - barra });
}

// ─── La guía ─────────────────────────────────────────────────────────────────────────────────────

/** La pone cada pantalla principal. No dibuja nada hasta que hay algo para señalar. */
export function Guia({ de }: { readonly de: ClaveDeGuia }) {
  const clave = claveGuardada(de);
  useEffect(() => registrarGuiaDeLaPantalla(clave), [clave]);
  const pendiente = useGuiaPendiente(clave);
  const cambios = useSyncExternalStore(escuchar, () => version, () => version);
  const { width: ancho, height: alto } = useWindowDimensions();
  const [pasos, setPasos] = useState<readonly PasoDeLaGuia[] | null>(null);
  const abierta = pasos !== null;
  useEffect(() => {
    if (!pendiente) return setPasos(null);
    if (abierta) return;
    let vigente = true;
    const id = setTimeout(() => {
      const estan = new Set<string>();
      void Promise.all(
        PASOS[de].map(async (p) => {
          // Donde se puede traer a la vista, alcanza con que esté dibujado.
          if (SABE_TRAER ? sectores.has(p.objetivo) : await medirLoQueSeVe(p.objetivo, { ancho, alto })) estan.add(p.objetivo);
        }),
      ).then(() => {
        const entran = pasosQueEntran(PASOS[de], estan);
        if (vigente && entran.length > 0) setPasos(pasosConElFinal(entran));
      });
    }, ESPERA);
    return () => {
      vigente = false;
      clearTimeout(id);
    };
  }, [pendiente, abierta, cambios, de, ancho, alto]);
  if (!pendiente || !pasos) return null;
  return <Recorrido pasos={pasos} alTerminar={() => void registroDeGuias.marcarVista(clave)} />;
}

function Recorrido({ pasos, alTerminar }: { readonly pasos: readonly PasoDeLaGuia[]; readonly alTerminar: () => void }) {
  const { width: ancho, height: alto } = useWindowDimensions();
  const reducido = useMovimientoReducido();
  const [indice, setIndice] = useState(0);
  const [foco, setFoco] = useState<Rectangulo | null>(null);
  // El globo se mide antes de verse: su alto cambia con el texto y con la letra de la persona.
  const [globo, setGlobo] = useState<{ readonly indice: number; readonly alto: number } | null>(null);
  const [medido, setMedido] = useState(-1);
  const terminado = useRef(false);
  const paso = pasos[indice]!;
  const controles = controlesDeLaGuia(indice, pasos.length);
  const terminar = () => {
    if (terminado.current) return;
    terminado.current = true;
    alTerminar();
  };

  useEffect(() => {
    let vigente = true;
    const v = sectores.get(paso.objetivo);
    void medirLoQueSeVe(paso.objetivo, { ancho, alto })
      .then(async (r) => {
        if (!v || !SABE_TRAER) return r;
        const entero = await medir(v);
        // Se corre solo si hace falta: lo que ya se ve entero queda donde está.
        if (r && entero && r.alto >= entero.alto - 1) return r;
        traerALaVista(v);
        return medirLoQueSeVe(paso.objetivo, { ancho, alto });
      })
      .then((r) => {
        if (!vigente) return;
        setFoco(r);
        setMedido(indice);
      });
    return () => {
      vigente = false;
    };
  }, [paso.objetivo, indice, ancho, alto]);

  const anchoDelGlobo = Math.min(ANCHO_DEL_GLOBO, ancho - 2 * MARGEN);
  const esElBoton = paso.objetivo === OBJETIVO_DE_LA_AYUDA;
  const hueco = useMemo(() => {
    if (!foco) return null;
    const aire = esElBoton ? 2 : ESPACIO.chico;
    // Nunca afuera de la ventana: el borde se vería cortado.
    const x = Math.max(2, foco.x - aire);
    const y = Math.max(2, foco.y - aire);
    return { x, y, ancho: Math.min(ancho - 2, foco.x + foco.ancho + aire) - x, alto: Math.min(alto - 2, foco.y + foco.alto + aire) - y };
  }, [foco, esElBoton, ancho, alto]);
  const listo = medido === indice && globo?.indice === indice;
  const lugar = lugarDelGlobo(hueco, { ancho: anchoDelGlobo, alto: globo?.alto ?? 0 }, { ancho, alto });
  const radio = esElBoton ? TOQUE : RADIO.tarjeta;

  return (
    <Modal visible transparent statusBarTranslucent animationType={reducido ? 'none' : 'fade'} onRequestClose={terminar}>
      <View style={estilos.capa} accessibilityViewIsModal>
        <Svg width={ancho} height={alto} style={estilos.cortina} pointerEvents="none">
          <Path d={cortinaConHueco({ ancho, alto }, hueco, radio)} fill={COLOR.cortina} fillRule="evenodd" />
          {hueco ? <Rect x={hueco.x} y={hueco.y} width={hueco.ancho} height={hueco.alto} rx={Math.min(radio, hueco.ancho / 2, hueco.alto / 2)} fill="none" stroke={COLOR.accion} strokeWidth={2} /> : null}
        </Svg>
        <View
          key={indice}
          style={[estilos.globo, { left: lugar.x, top: lugar.y, width: anchoDelGlobo, opacity: listo ? 1 : 0 }]}
          onLayout={(e) => setGlobo({ indice, alto: Math.ceil(e.nativeEvent.layout.height) })}
        >
          <View accessible accessibilityLabel={etiquetaDelPasoDeLaGuia(indice, pasos)} accessibilityLiveRegion="polite" style={estilos.textos}>
            <Texto clase="nota" color="tenue">
              {controles.contador}
            </Texto>
            <Texto clase="seccion">{paso.titulo}</Texto>
            <Texto clase="lectura">{paso.texto}</Texto>
          </View>
          <View style={estilos.botones}>
            {controles.conSaltear ? <Boton texto={TEXTOS_DE_LA_GUIA.saltear} alTocar={terminar} style={estilos.parejo} /> : null}
            <Boton texto={controles.avanzar} tipo="principal" alTocar={() => (indice >= pasos.length - 1 ? terminar() : setIndice(indice + 1))} style={estilos.parejo} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = estilosPorTema((C) => ({
  capa: { flex: 1 },
  cortina: { position: 'absolute', left: 0, top: 0 },
  globo: { position: 'absolute', gap: ESPACIO.normal, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.lineaFuerte, backgroundColor: C.superficie },
  textos: { gap: ESPACIO.minimo },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
}));
