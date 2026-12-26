/**
 * La barra de abajo de la versión nueva: los cinco destinos de siempre y en el mismo orden (Inicio, Nutrición,
 * Entrenamiento, Evolución y Perfil), sobre el fondo de la app y con una línea fina arriba. No flota: el contenido termina
 * arriba de ella. Lo que hace es lo mismo que la de siempre (`../barra-de-zonas.tsx`):
 * - **el destino elegido** va en el color de lo que se toca y con el trazo del ícono más grueso, y el lector dice cuál es
 *   (rol `tab`, estado `selected`): el color nunca es la única señal;
 * - **las cinco etiquetas, siempre**, con la letra de la persona. Si no entran en una fila, pasa a dos (la regla y su
 *   prueba son las de `../disposicion-de-la-barra.ts`); solo si aun así no entran, la letra baja lo justo;
 * - **una sesión de entrenamiento en curso** marca Entrenamiento, y **algo para responder** marca Perfil, con un punto sin
 *   número. El lector lo dice en el nombre del destino;
 * - tocar otra vez Nutrición o Entrenamiento vuelve a «Hoy»;
 * - informa su alto (`alMedir`), con el área segura de abajo adentro, y se oculta con el teclado abierto;
 * - **durante una sesión de entrenamiento**, su lugar es del pie de la sesión (`sesion/pie.tsx`): el botón de lo que toca;
 * - **en un formulario**, su lugar es del pie de esa pantalla (`pie-de-la-pantalla.tsx`): «Atrás» y «Seguir».
 *
 * **En una computadora** (`compu.ts`) los mismos cinco van al costado, uno debajo del otro, con la esfera de BE arriba. Hay
 * lugar para las dos cosas: el pie de un formulario va abajo y los destinos siguen a la vista. En la sesión no van.
 */
import { useEffect } from 'react';
import { Image, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTecladoAbierto } from '../barra-de-zonas';
import { disposicionDeLaBarra } from '../disposicion-de-la-barra';
import { ZONAS, type Ruta, type Zona } from '../navegacion';
import { estadoParaElLector } from '../para-el-lector';
import { TEXTOS_DE_LA_SESION } from '../textos-de-la-sesion';
import { TEXTOS_DE_LA_VUELTA } from '../textos-de-la-vuelta';
import { esZonaConHoy, pedirHoy } from '../volver-a-hoy';
import { AlPrincipio } from './al-principio';
import type { ConPuntero } from './boton';
import { COMPU, esCompu } from './compu';
import { Icono, type NombreDeIconoNuevo } from './icono';
import { BARRA, quedaLibreAbajo } from './lugar';
import { medidasDelMarco } from './medidas-del-marco';
import { PieDeLaPantallaEnLaBarra, usePieVigente } from './pie-de-la-pantalla';
import { useMarcoDeLaSesion } from './sesion/marco-de-la-sesion';
import { PieEnLaBarra } from './sesion/pie';
import { ESPACIO, estilosPorTema, RADIO, TOQUE } from './tema';
import { Texto } from './texto';

const ISOTIPO = require('../../assets/isotipo.png');

const ICONO_DE_LA_ZONA: Readonly<Record<Zona, NombreDeIconoNuevo>> = { inicio: 'inicio', nutricion: 'nutricion', entrenamiento: 'entrenamiento', evolucion: 'evolucion', perfil: 'persona' };

export function BarraNueva({
  actual,
  ir,
  alMedir,
  oculta = false,
  entrenamientoEnCurso = false,
  marcaEnPerfil = false,
}: {
  readonly actual: Zona | null;
  readonly ir: (r: Ruta) => void;
  readonly alMedir: (alto: number) => void;
  readonly oculta?: boolean;
  readonly entrenamientoEnCurso?: boolean;
  readonly marcaEnPerfil?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const tecladoAbierto = useTecladoAbierto();
  const sesion = useMarcoDeLaSesion();
  const pie = oculta ? null : (sesion?.datos.pie ?? null);
  const pieVigente = usePieVigente();
  const deLaPantalla = oculta || pie ? null : pieVigente;
  const compu = esCompu(width);
  // Oculta no ocupa lugar: el contenido recupera ese espacio. En la computadora, tampoco: los destinos van al costado y el
  // pie de la sesión, en su columna.
  const sinDibujo = oculta || (tecladoAbierto && pie === null && deLaPantalla === null);
  // Con el pie de la sesión no se dice «nada»: así, cuando se va, esto cambia y se devuelve su lugar.
  const nadaAbajo = quedaLibreAbajo({ sinDibujo, compu, conPieDeLaSesion: pie !== null, conPieDeLaPantalla: deLaPantalla !== null });
  useEffect(() => {
    if (nadaAbajo) alMedir(0);
    if (compu && deLaPantalla === null) medidasDelMarco.sinLaBarra();
  }, [nadaAbajo, compu, deLaPantalla, alMedir]);
  if (sesion && pie) return <PieEnLaBarra pie={pie} acciones={sesion.acciones} conTeclado={tecladoAbierto} alMedir={alMedir} />;
  const elPie = deLaPantalla ? <PieDeLaPantallaEnLaBarra publicado={deLaPantalla} conTeclado={tecladoAbierto} alMedir={alMedir} /> : null;
  if (compu) {
    return oculta ? null : (
      <>
        {/* Con el teclado, los destinos van antes que la cabecera y el contenido, como se ven. */}
        <AlPrincipio>
          <AlCostado actual={actual} ir={ir} entrenamientoEnCurso={entrenamientoEnCurso} marcaEnPerfil={marcaEnPerfil} />
        </AlPrincipio>
        {elPie}
      </>
    );
  }
  if (elPie) return elPie;
  if (sinDibujo) return null;
  const { filas } = disposicionDeLaBarra({ anchoDePantalla: width, escalaDeLetra: fontScale, zonas: ZONAS.map((z) => z.zona) });
  return (
    <View accessibilityRole="tablist" onLayout={(e) => {
        const alto = Math.ceil(e.nativeEvent.layout.height);
        alMedir(alto);
        medidasDelMarco.medirLaBarra(alto);
      }} style={[estilos.barra, { paddingBottom: insets.bottom + BARRA.aire }]}>
      {filas.map((fila) => (
        <View key={fila.join('-')} style={estilos.fila}>
          {ZONAS.filter((z) => fila.includes(z.zona)).map((z) => {
            const { elegida, conPunto, paraLeer, alTocar } = destino(z, { actual, ir, entrenamientoEnCurso, marcaEnPerfil });
            return (
              <Pressable
                key={z.zona}
                accessibilityRole="tab"
                {...estadoParaElLector({ selected: elegida })}
                accessibilityLabel={paraLeer}
                onPress={alTocar}
                style={({ pressed }) => [estilos.destino, pressed && estilos.apretado]}
              >
                <View style={estilos.lugarDelIcono}>
                  <Icono nombre={ICONO_DE_LA_ZONA[z.zona]} tamano={BARRA.icono} color={elegida ? 'enlace' : 'tenue'} marcado={elegida} />
                  {conPunto ? <View style={estilos.marca} /> : null}
                </View>
                {/* Sin tope: crece con la letra. Achicarse es el último recurso, para no cortarse. */}
                <Texto clase="zona" color={elegida ? 'enlace' : 'tenue'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={estilos.texto}>
                  {z.texto}
                </Texto>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

interface DeLosDestinos {
  readonly actual: Zona | null;
  readonly ir: (r: Ruta) => void;
  readonly entrenamientoEnCurso: boolean;
  readonly marcaEnPerfil: boolean;
}

/** Lo que dice y hace un destino, igual abajo que al costado. */
function destino(z: (typeof ZONAS)[number], { actual, ir, entrenamientoEnCurso, marcaEnPerfil }: DeLosDestinos) {
  const elegida = z.zona === actual;
  const enCurso = entrenamientoEnCurso && z.zona === 'entrenamiento';
  const conMarca = marcaEnPerfil && z.zona === 'perfil';
  return {
    elegida,
    conPunto: enCurso || conMarca,
    paraLeer: enCurso ? `${z.texto}, ${TEXTOS_DE_LA_SESION.conSesionEnCurso}` : conMarca ? `${z.texto}, ${TEXTOS_DE_LA_VUELTA.hayAlgoParaResponder}` : z.texto,
    alTocar: () => {
      if (elegida && esZonaConHoy(z.zona)) pedirHoy(z.zona);
      ir(z.ruta);
    },
  };
}

/** Los cinco destinos al costado, en una computadora. */
function AlCostado(destinos: DeLosDestinos) {
  return (
    <View style={estilos.costado}>
      <View style={estilos.logo} accessible accessibilityLabel="BE">
        <Image source={ISOTIPO} style={estilos.isotipo} accessible={false} />
      </View>
      <View accessibilityRole="tablist" style={estilos.columna}>
        {ZONAS.map((z) => {
          const { elegida, conPunto, paraLeer, alTocar } = destino(z, destinos);
          return (
            <Pressable
              key={z.zona}
              accessibilityRole="tab"
              {...estadoParaElLector({ selected: elegida })}
              accessibilityLabel={paraLeer}
              onPress={alTocar}
              style={({ pressed, hovered }: ConPuntero) => [estilos.destinoAlCostado, (elegida || hovered) && estilos.destinoElegido, pressed && estilos.apretado]}
            >
              <View style={estilos.lugarDelIcono}>
                <Icono nombre={ICONO_DE_LA_ZONA[z.zona]} tamano={BARRA.icono} color={elegida ? 'enlace' : 'tenue'} marcado={elegida} />
                {conPunto ? <View style={estilos.marca} /> : null}
              </View>
              <Texto clase="zona" color={elegida ? 'enlace' : 'tenue'} numberOfLines={1} style={estilos.texto}>
                {z.texto}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  costado: { position: 'absolute', left: 0, top: 0, bottom: 0, width: COMPU.costado, paddingTop: ESPACIO.medio, paddingHorizontal: 6, borderRightWidth: 1, borderRightColor: C.suave, backgroundColor: C.fondo },
  logo: { height: TOQUE, alignItems: 'center', justifyContent: 'center', marginBottom: ESPACIO.medio },
  isotipo: { width: 34, height: 34 },
  columna: { gap: ESPACIO.minimo },
  destinoAlCostado: { minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: BARRA.separacion, borderRadius: RADIO.control },
  destinoElegido: { backgroundColor: C.velo },
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: BARRA.aire, paddingHorizontal: 6, borderTopWidth: BARRA.borde, borderTopColor: C.suave, backgroundColor: C.fondo },
  fila: { flexDirection: 'row' },
  // Cada destino mide lo que su texto más una parte igual del resto: con anchos iguales, «Entrenamiento» no entra a 375.
  destino: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 48, minHeight: BARRA.altoDelDestino, alignItems: 'center', justifyContent: 'center', paddingTop: BARRA.rellenoArriba, paddingBottom: BARRA.rellenoAbajo, paddingHorizontal: 2, gap: BARRA.separacion },
  apretado: { opacity: 0.7 },
  lugarDelIcono: { width: 34, height: BARRA.icono, alignItems: 'center', justifyContent: 'center' },
  // Un punto del color de lo que se toca, arriba a la derecha del ícono, sin número.
  marca: { position: 'absolute', top: -5, right: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: C.accion },
  texto: { textAlign: 'center' },
}));
