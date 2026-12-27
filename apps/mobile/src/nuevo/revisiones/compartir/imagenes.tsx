/**
 * «Imágenes para compartir»: las que armó el profesional con esta revisión, de a una y grandes, con todas abajo para elegir.
 *
 * - **Nada sale solo:** se ve entera antes de compartirla, y el botón dice qué hace.
 * - **Es la misma imagen en los dos temas:** la oscura de BE. Lo que se publica no depende de cómo cada uno usa la app.
 */
import type { InformeParaLasSalidas } from '@be/domain';
import { useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, useWindowDimensions, View } from 'react-native';
import { PALETAS_NUEVAS } from '../../../tema';
import { Boton } from '../../boton';
import { Hoja } from '../../hoja';
import { useFichasDeEjercicios } from '../../../fichas-de-ejercicios';
import { estadoParaElLector } from '../../../para-el-lector';
import { ESPACIO, estilosPorTema, RADIO } from '../../tema';
import { Texto } from '../../texto';
import { useEsCompu } from '../../usar-compu';
import type { AlPerderLaSesion } from '../lecturas';
import { archivoDeLaLamina, ejerciciosSinNombrar, laminasDeLaRevision } from './lamina';
import { LaminaDibujada } from './lamina-dibujada';
import { compartirImagenes, guardarImagenes, NECESITA_DIBUJARLA, SE_GUARDA_APARTE, sePuedeCompartir } from './sacar';

const MINIATURA = 58;
/** Lo que ocupan las demás: abajo, un renglón; al lado, dos columnas. */
const RENGLON_DE_MINIATURAS = 98;
const DOS_COLUMNAS = 2 * MINIATURA + ESPACIO.chico;

export function ImagenesParaCompartir({ token, informe, sesionPerdida, alCerrar }: { readonly token: string; readonly informe: InformeParaLasSalidas; readonly sesionPerdida: AlPerderLaSesion; readonly alCerrar: () => void }) {
  const sinNombrar = useMemo(() => ejerciciosSinNombrar(informe), [informe]);
  const leidas = useFichasDeEjercicios(token, sinNombrar, sesionPerdida, sinNombrar.length > 0);
  const fichas = leidas.tipo === 'listas' ? leidas.fichas : null;
  const { ancho, alto, historia, laminas } = useMemo(() => laminasDeLaRevision(informe, PALETAS_NUEVAS['azul-noche'], (id) => fichas?.get(id)?.name ?? null), [informe, fichas]);
  const { width, height } = useWindowDimensions();
  const compu = useEsCompu();
  const [cual, setCual] = useState(0);
  const [ocupado, setOcupado] = useState<'compartir' | 'guardar' | 'todas' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const dibujada = useRef<View | null>(null);
  const comparte = useMemo(sePuedeCompartir, []);
  const elegida = laminas[Math.min(cual, laminas.length - 1)];
  if (!elegida) return null;

  // Entera a la vista, con lugar para las demás y los botones.
  const altoLibre = height * (compu ? 0.9 : 0.8) - (compu ? 330 : SE_GUARDA_APARTE ? 384 : 332);
  const abajo = (altoLibre * ancho) / alto;
  // En un teléfono bajo, abajo quedarían tapadas por los botones: van al lado.
  const alLado = !compu && laminas.length > 1 && abajo < 190;
  const grande = Math.round(
    alLado
      ? Math.min(width - 2 * ESPACIO.grande - DOS_COLUMNAS - ESPACIO.medio, Math.max(130, ((altoLibre + RENGLON_DE_MINIATURAS) * ancho) / alto))
      : Math.min(compu ? 340 : width - 2 * ESPACIO.grande, Math.max(170, abajo)),
  );
  const hacer = async (que: 'compartir' | 'guardar' | 'todas') => {
    if (ocupado) return;
    setOcupado(que);
    setAviso(null);
    const cuales = que === 'todas' ? laminas : [elegida];
    const pedido = { imagenes: cuales.map((lamina) => ({ lamina, archivo: archivoDeLaLamina(informe, laminas.indexOf(lamina)) })), ancho, alto, dibujada };
    try {
      await (que === 'compartir' ? compartirImagenes(pedido) : guardarImagenes(pedido));
    } catch {
      setAviso('No pudimos preparar la imagen. Probá de nuevo.');
    } finally {
      setOcupado(null);
    }
  };
  return (
    <Hoja
      visible
      titulo="Para compartir"
      nota="No se mandan solas: elegís cuál y con quién."
      alCerrar={alCerrar}
      pie={
        <>
          {aviso ? (
            <Texto clase="nota" color="error" accessibilityLiveRegion="polite">
              {aviso}
            </Texto>
          ) : null}
          <View style={estilos.botones}>
            {comparte ? <Boton texto={SE_GUARDA_APARTE ? 'Compartir' : 'Compartir o guardar'} tipo="principal" ocupado={ocupado === 'compartir'} alTocar={() => void hacer('compartir')} style={estilos.parejo} /> : null}
            {SE_GUARDA_APARTE ? <Boton texto="Guardar" tipo={comparte ? 'secundario' : 'principal'} ocupado={ocupado === 'guardar'} alTocar={() => void hacer('guardar')} style={estilos.parejo} /> : null}
            {SE_GUARDA_APARTE && laminas.length > 1 ? <Boton texto={`Guardar las ${laminas.length}`} ocupado={ocupado === 'todas'} alTocar={() => void hacer('todas')} style={estilos.parejo} /> : null}
          </View>
        </>
      }
    >
      <View style={alLado ? estilos.alLado : estilos.abajo}>
        <View {...(NECESITA_DIBUJARLA ? {} : { ref: dibujada })} accessible accessibilityRole="image" accessibilityLabel={elegida.paraLeer} accessibilityLiveRegion="polite" style={[estilos.grande, { width: grande, height: (grande * alto) / ancho }]}>
          <LaminaDibujada piezas={elegida.piezas} ancho={ancho} alto={alto} aLoAncho={grande} />
        </View>
        {laminas.length > 1 ? (
          <View style={[estilos.todas, alLado && estilos.dosColumnas]}>
            {laminas.map((l, i) => (
              <Pressable
                key={l.clave}
                accessibilityRole="button"
                accessibilityLabel={`${l.nombre}. Imagen ${i + 1} de ${laminas.length}`}
                {...estadoParaElLector({ selected: l === elegida }, 'button')}
                onPress={() => {
                  setCual(i);
                  setAviso(null);
                }}
                style={({ pressed }) => [estilos.chica, l === elegida && estilos.elegida, pressed && estilos.apretada]}
              >
                <LaminaDibujada piezas={l.piezas} ancho={ancho} alto={alto} aLoAncho={historia ? MINIATURA - 12 : MINIATURA} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      {NECESITA_DIBUJARLA ? (
        <View ref={dibujada} collapsable={false} style={estilos.fueraDeLaVista} importantForAccessibility="no-hide-descendants">
          <LaminaDibujada piezas={elegida.piezas} ancho={ancho} alto={alto} aLoAncho={ancho / PixelRatio.get()} />
        </View>
      ) : null}
    </Hoja>
  );
}

const estilos = estilosPorTema((C) => ({
  grande: { alignSelf: 'center', overflow: 'hidden', borderRadius: RADIO.control, borderWidth: 1, borderColor: C.linea },
  abajo: { gap: ESPACIO.medio },
  alLado: { flexDirection: 'row', justifyContent: 'center', gap: ESPACIO.medio },
  dosColumnas: { width: DOS_COLUMNAS, justifyContent: 'flex-start', alignContent: 'flex-start' },
  todas: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: ESPACIO.chico },
  chica: { overflow: 'hidden', borderRadius: 10, borderWidth: 2, borderColor: C.linea },
  elegida: { borderColor: C.accion },
  apretada: { opacity: 0.7 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  fueraDeLaVista: { position: 'absolute', left: -100000, top: 0 },
}));
