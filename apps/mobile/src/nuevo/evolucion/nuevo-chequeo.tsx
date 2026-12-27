/**
 * «Nuevo chequeo», pose por pose: cómo se dibuja. La captura, la subida y las reglas son las de siempre
 * (`../../pantallas/fotos-de-chequeo.tsx`), que entrega lo que hay para mostrar y lo que se puede hacer.
 *
 * - **Las tres poses, siempre a la vista** arriba, con la foto de las que ya están y la de ahora marcada.
 * - **Los botones, abajo**, en el pie de la pantalla: no se mueven de una pose a la otra.
 * - **En una computadora no hay dos botones que hagan lo mismo:** ahí «la cámara» y «la galería» abren la misma ventana para
 *   elegir un archivo, así que hay uno solo.
 * - Con fotos sacadas, salir pregunta antes.
 */
import { COPY, COPY_FOTOS_DE_CHEQUEO as C, LIMITES_DE_FOTOS_DE_CHEQUEO, NOMBRE_DE_LA_POSE, POSES_DE_CHEQUEO } from '@be/domain';
import { Image, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { LAS_FOTOS_DEL_CHEQUEO, preguntarAntesDeSalir, useCambiosSinGuardar } from '../../cambios-sin-guardar';
import { fechaCivil, fechaLarga } from '../../formato';
import { cuantasFotos, diaAnterior, diaPosterior, etiquetaDeLaFoto, OPACIDAD_DE_LA_GUIA, sePuedeGuardar, SILUETA_DE_LA_POSE, tamanoDeLaFigura } from '../../fotos-de-chequeo-en-el-telefono';
import { etiquetaDelVisor, IMAGEN_DE_LA_GUIA, type ChequeoParaDibujar } from '../../pantallas/fotos-de-chequeo';

import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton, BotonRedondo } from '../boton';
import { Columnas } from '../columnas';
import { AIRE_DE_LA_APP } from '../compu';
import { Icono } from '../icono';
import { usePieDeLaPantalla, type PieDeLaPantalla } from '../pie-de-la-pantalla';
import { Plegable } from '../plegable';
import { Aviso } from '../tarjeta';
import { COLOR, ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';

/** Una foto del teléfono parada: tres de ancho por cuatro de alto. */
const PROPORCION = 4 / 3;
const ANCHO_DE_LAS_POSES = 64;

export const dibujarElChequeo = (c: ChequeoParaDibujar) => <ChequeoNuevo c={c} />;

function ChequeoNuevo({ c }: { readonly c: ChequeoParaDibujar }) {
  const compu = useEsCompu();
  const { height, width } = useWindowDimensions();
  const cuantas = cuantasFotos(c.fotos);
  const alFinal = c.fase === 'fecha' || c.fase === 'guardando';
  const guardando = c.fase === 'guardando';
  useTituloFijo(C.nuevoChequeo, true);
  const conFotos = cuantas > 0 || c.fase === 'revisar';
  // «Atrás», otra zona de la barra o recargar preguntan lo mismo que «Cancelar».
  useCambiosSinGuardar(conFotos ? LAS_FOTOS_DEL_CHEQUEO : null);
  const salir = () => (conFotos ? preguntarAntesDeSalir(LAS_FOTOS_DEL_CHEQUEO, c.cancelar) : c.cancelar());

  const pie: { readonly pie: PieDeLaPantalla; readonly acciones: readonly (() => void)[] } = alFinal
    ? {
        pie: { nota: sePuedeGuardar(c.fotos) ? null : C.faltaUnaFoto, botones: [{ texto: COPY.cancelar, deshabilitado: guardando }, { texto: guardando ? C.guardando : C.guardar, ocupado: guardando, deshabilitado: !sePuedeGuardar(c.fotos) }] },
        acciones: [salir, c.guardar],
      }
    : c.fase === 'revisar'
      ? { pie: { botones: [{ texto: 'Otra vez', etiqueta: C.otraVez }, { texto: C.usarEsta, icono: 'tilde' }] }, acciones: [c.otraVez, c.usarla] }
      : {
          pie: { botones: [{ texto: 'Saltear', etiqueta: C.saltear, deshabilitado: c.fase === 'eligiendo' }, { texto: compu ? 'Elegir la foto' : 'Sacar la foto', etiqueta: compu ? undefined : C.abrirLaCamara, icono: compu ? 'imagen' : 'camara', ocupado: c.fase === 'eligiendo' }] },
          acciones: [c.saltear, () => c.elegir(compu ? 'galeria' : 'camara')],
        };
  usePieDeLaPantalla(pie.pie, pie.acciones);

  // En el teléfono van en columna, al lado de la foto; en una computadora, y al final, en fila.
  const enColumna = !compu && !alFinal;
  const poses = (
    <View style={enColumna ? estilos.posesEnColumna : estilos.poses}>
      {POSES_DE_CHEQUEO.map((p) => {
        const f = c.fotos[p];
        const esta = !alFinal && p === c.pose;
        const nombre = NOMBRE_DE_LA_POSE[p];
        return (
          <View key={p} style={estilos.pose} accessible accessibilityLabel={`${f ? etiquetaDeLaFoto(p, fechaCivil(c.fecha)) : C.sinFoto(nombre)}${esta ? '. Es la de ahora' : ''}`}>
            <View style={[estilos.miniatura, !f && estilos.sinFoto, esta && estilos.deAhora]}>
              {f ? <Image source={{ uri: f.uri }} style={estilos.imagenChica} resizeMode="cover" accessibilityIgnoresInvertColors /> : <Icono nombre="camara" tamano={18} color="tenue" />}
            </View>
            <Texto clase={esta ? 'notaFuerte' : 'nota'} color={esta ? 'tinta' : 'tenue'} numberOfLines={1}>
              {nombre}
            </Texto>
          </View>
        );
      })}
    </View>
  );
  const aviso = c.aviso ? <Aviso titulo={c.aviso} icono="aviso" /> : null;

  if (alFinal) {
    const antes = diaAnterior(c.fecha, c.hoy);
    const despues = diaPosterior(c.fecha, c.hoy);
    return (
      <View style={estilos.pantalla}>
        {poses}
        {aviso}
        <View style={estilos.tarjeta}>
          <Texto clase="notaFuerte" color="tenue" accessibilityRole="header">
            {C.fecha}
          </Texto>
          <View style={estilos.fecha}>
            <BotonRedondo icono="izquierda" etiqueta="Día anterior" alTocar={() => antes && c.ponerLaFecha(antes)} deshabilitado={!antes || guardando} />
            <View style={estilos.crece} accessible accessibilityLiveRegion="polite">
              <Texto clase="nombre" style={estilos.alCentro}>
                {c.fecha === c.hoy ? C.hoy : fechaLarga(c.fecha)}
              </Texto>
              {c.fecha === c.hoy ? (
                <Texto clase="nota" color="tenue" style={estilos.alCentro}>
                  {fechaLarga(c.fecha)}
                </Texto>
              ) : null}
            </View>
            <BotonRedondo icono="derecha" etiqueta="Día siguiente" alTocar={() => despues && c.ponerLaFecha(despues)} deshabilitado={!despues || guardando} />
          </View>
        </View>
        <Texto clase="nota" color="tenue">
          {C.privadas}
        </Texto>
      </View>
    );
  }

  // La foto entra entera en la primera vista, con las poses al lado y lo que hay que hacer debajo (o al lado, en una compu).
  const altoQueEntra = compu ? 560 : (width - 2 * AIRE_DE_LA_APP - ANCHO_DE_LAS_POSES - ESPACIO.medio) * PROPORCION;
  const alto = Math.round(Math.max(240, Math.min(altoQueEntra, height * (compu ? 0.62 : 0.44))));
  const visor = (
    <View style={[estilos.visor, { height: alto, width: Math.round(alto / PROPORCION) }]}>
      <View style={estilos.lamina} accessible accessibilityLabel={etiquetaDelVisor(c.pose, c.guia, c.modo, c.foto !== null)}>
        {c.foto ? <Image source={{ uri: c.foto.uri }} style={estilos.foto} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
        {c.modo === 'OCULTA' || c.perfilCargando ? null : (
          <View style={c.modo === 'REFERENCIA' ? estilos.deReferencia : estilos.guia} pointerEvents="none">
            <Guia c={c} alto={c.modo === 'REFERENCIA' ? 92 : alto - 32} />
          </View>
        )}
      </View>
      <View style={estilos.ojo}>
        <BotonRedondo icono={c.conSilueta ? 'oculto' : 'ver'} etiqueta={c.conSilueta ? C.ocultarLaSilueta : C.mostrarLaSilueta} alTocar={c.alternarLaSilueta} />
      </View>
    </View>
  );
  const queHacer = (
    <>
      <View style={estilos.titulo}>
        <Texto clase="pantalla" accessibilityRole="header" accessibilityLiveRegion="polite" style={estilos.crece}>
          {!c.foto ? NOMBRE_DE_LA_POSE[c.pose] : c.modo === 'ENCIMA' ? C.revisar : c.modo === 'REFERENCIA' ? '¿Es la misma pose?' : '¿Usamos esta?'}
        </Texto>
        <Boton texto={COPY.cancelar} alto="chico" alTocar={salir} deshabilitado={c.fase === 'eligiendo'} />
      </View>
      {aviso}
      <Texto clase="lectura" color="tenue">
        {c.foto ? (c.modo === 'REFERENCIA' ? C.siluetaDeReferencia : 'Si no, sacala otra vez: se guarda recién al final.') : C.guia[c.pose]}
      </Texto>
      {c.foto || compu ? null : <Boton texto={C.desdeLaGaleria} icono="imagen" alTocar={() => c.elegir('galeria')} deshabilitado={c.fase === 'eligiendo'} style={estilos.suelto} />}
      {c.foto ? null : (
        <Plegable titulo="Para que se comparen mejor" icono="info">
          <Texto clase="lectura" color="tenue">
            {C.consejo}
          </Texto>
          {compu ? null : (
            <>
              <Texto clase="lectura" color="tenue">
                {C.laCamaraNoTieneGuia}
              </Texto>
              <Texto clase="lectura" color="tenue">
                {C.consejoDelTemporizador(LIMITES_DE_FOTOS_DE_CHEQUEO.temporizadorSegundos)}
              </Texto>
            </>
          )}
          <Texto clase="lectura" color="tenue">
            {C.paraQueLaSilueta}
          </Texto>
        </Plegable>
      )}
    </>
  );
  return (
    <View style={estilos.pantalla}>
      <Columnas
        parte="46%"
        separacion={ESPACIO.normal}
        primera={
          compu ? (
            visor
          ) : (
            <View style={estilos.conPoses}>
              {visor}
              {poses}
            </View>
          )
        }
        segunda={
          <>
            {compu ? poses : null}
            {queHacer}
          </>
        }
      />
    </View>
  );
}

/** La silueta de la pose: la figura de Antropometría o, sin ella, un contorno. Encima de una foto se ve la foto. */
function Guia({ c, alto }: { readonly c: ChequeoParaDibujar; readonly alto: number }) {
  if (c.modo === 'OCULTA') return null;
  const opacity = OPACIDAD_DE_LA_GUIA[c.modo];
  const paraElLector = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;
  if (c.guia.tipo === 'FIGURA') {
    const t = tamanoDeLaFigura(c.guia.figura, alto);
    return <Image source={IMAGEN_DE_LA_GUIA[c.guia.figura]} style={{ width: t.ancho, height: t.alto, opacity, ...(c.modo === 'ENCIMA' ? { tintColor: COLOR.accion } : null) }} resizeMode="contain" {...paraElLector} />;
  }
  const s = SILUETA_DE_LA_POSE[c.pose];
  return (
    <Svg width={(alto * 70) / 150} height={alto} viewBox="0 0 70 150" opacity={c.modo === 'ENCIMA' ? 1 : opacity} {...paraElLector}>
      <Circle cx={s.cabeza.cx} cy={s.cabeza.cy} r={s.cabeza.r} fill="none" stroke={COLOR.accion} strokeWidth={1.2} strokeDasharray="3 2" />
      <Path d={s.cuerpo} fill="none" stroke={COLOR.accion} strokeWidth={1.2} strokeDasharray="3 2" />
      {s.linea ? <Path d={s.linea} fill="none" stroke={COLOR.accion} strokeWidth={0.9} strokeDasharray="2 3" /> : null}
    </Svg>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  crece: { flex: 1, minWidth: 0 },
  suelto: { alignSelf: 'flex-start' },
  alCentro: { textAlign: 'center' },
  poses: { flexDirection: 'row', gap: ESPACIO.medio },
  posesEnColumna: { width: ANCHO_DE_LAS_POSES, justifyContent: 'space-between' },
  conPoses: { flexDirection: 'row', justifyContent: 'center', gap: ESPACIO.medio },
  pose: { width: ANCHO_DE_LAS_POSES, gap: 4, alignItems: 'center' },
  miniatura: { width: 54, height: 72, borderRadius: RADIO.control, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: K.linea, backgroundColor: K.superficie },
  sinFoto: { borderStyle: 'dashed', borderColor: K.lineaFuerte, backgroundColor: 'transparent' },
  // La de ahora se ve por el borde lleno y por el nombre en negrita, no solo por el color.
  deAhora: { borderStyle: 'solid', borderColor: K.tinta, borderWidth: 2 },
  imagenChica: { width: 54, height: 72 },
  tarjeta: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  fecha: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  visor: { alignSelf: 'center', flexShrink: 1 },
  lamina: { width: '100%', height: '100%', borderRadius: RADIO.tarjeta, overflow: 'hidden', borderWidth: 1, borderColor: K.linea, backgroundColor: K.suave },
  foto: { width: '100%', height: '100%' },
  guia: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  deReferencia: { position: 'absolute', top: ESPACIO.chico, left: ESPACIO.chico, padding: ESPACIO.minimo, borderRadius: RADIO.control, backgroundColor: K.fondo },
  ojo: { position: 'absolute', right: ESPACIO.chico, top: ESPACIO.chico },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
}));
