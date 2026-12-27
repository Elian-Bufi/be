/**
 * Las piezas con que la versión nueva dibuja lo de antes de entrar. Reciben lo mismo que las de siempre
 * (`../../piezas-del-acceso.tsx`), que son las que usan esas pantallas: las reglas del alta y del ingreso son una sola.
 *
 * Lo que en la de siempre es un texto que se toca, acá es un botón con su borde.
 */
import type { VersionDeTexto } from '@be/domain';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import { dia } from '../../formato';
import { estadoParaElLector } from '../../para-el-lector';
import { DibujoDeGoogle, type PiezasDelAcceso } from '../../piezas-del-acceso';
import { Boton as BotonNuevo, type AltoDeBoton, type ConPuntero, type TipoDeBoton } from '../boton';
import { Campo as CampoNuevo } from '../campo';
import { Cierre } from '../cuenta/cierre';
import { Hoja } from '../hoja';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { Plegable } from '../plegable';
import { Seccion as SeccionNueva } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO, type PaletaNueva } from '../tema';
import { Texto } from '../texto';
import { EsperaNueva } from './espera';

type Props<K extends keyof PiezasDelAcceso> = ComponentProps<PiezasDelAcceso[K]>;

/** El título de la pantalla: su última palabra, en la cursiva de las frases de la app. */
function Titulo({ children }: Props<'Titulo'>) {
  if (typeof children !== 'string') return <Texto clase="frase">{children}</Texto>;
  const corte = children.lastIndexOf(' ') + 1;
  return (
    <Texto clase="frase" accessibilityRole="header" maxFontSizeMultiplier={1.4}>
      {children.slice(0, corte)}
      <Texto clase="realce" color="enlace" maxFontSizeMultiplier={1.4}>
        {children.slice(corte)}
      </Texto>
    </Texto>
  );
}

const Subtitulo = ({ children }: Props<'Subtitulo'>) => (
  <Texto clase="seccion" accessibilityRole="header">
    {children}
  </Texto>
);

const TituloDelGrupo = ({ children }: Props<'TituloDelGrupo'>) => (
  <Texto clase="seccion" accessibilityRole="header" style={estilos.grupo}>
    {children}
  </Texto>
);

const NotaTenue = ({ children }: Props<'NotaTenue'>) => (
  <Texto clase="nota" color="tenue">
    {children}
  </Texto>
);

function Parrafo({ children, tenue = false, icono }: Props<'Parrafo'>) {
  const texto = (
    <Texto clase={tenue ? 'nota' : 'lectura'} color={tenue ? 'tenue' : 'tinta'} style={icono ? estilos.alLado : null}>
      {children}
    </Texto>
  );
  if (!icono) return texto;
  return (
    <View style={estilos.conIcono}>
      <Icono nombre={icono} tamano={18} color="tenue" />
      {texto}
    </View>
  );
}

const TIPO: Readonly<Record<NonNullable<Props<'Boton'>['tipo']>, readonly [TipoDeBoton, AltoDeBoton]>> = {
  primario: ['principal', 'grande'],
  secundario: ['secundario', 'normal'],
  enlace: ['secundario', 'chico'],
  peligro: ['peligro', 'grande'],
  peligroSecundario: ['peligro', 'normal'],
};

function Boton({ texto, onPress, tipo = 'primario', deshabilitado, ocupado, seleccionado, icono, iconoAlFinal, etiqueta }: Props<'Boton'>) {
  const [cual, alto] = TIPO[tipo];
  return <BotonNuevo texto={texto} alTocar={onPress} tipo={cual} alto={alto} deshabilitado={deshabilitado} ocupado={ocupado} elegido={seleccionado} icono={icono} iconoAlFinal={iconoAlFinal} etiqueta={etiqueta} />;
}

const Campo = ({ icono: _sinIcono, ...resto }: Props<'Campo'>) => <CampoNuevo {...resto} />;

function BotonDeGoogle({ texto, ocupado, onPress }: Props<'BotonDeGoogle'>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      {...estadoParaElLector({ disabled: ocupado, busy: ocupado }, 'button')}
      disabled={ocupado}
      onPress={onPress}
      style={({ pressed, hovered }: ConPuntero) => [estilos.google, hovered && !ocupado && estilos.encima, ocupado && estilos.quieto, pressed && estilos.apretado]}
    >
      <DibujoDeGoogle />
      <Texto clase="boton">{texto}</Texto>
    </Pressable>
  );
}

const Separador = ({ texto }: Props<'Separador'>) => (
  <View style={estilos.separador} accessible accessibilityLabel={texto}>
    <View style={estilos.raya} />
    <Texto clase="nota" color="tenue">
      {texto}
    </Texto>
    <View style={estilos.raya} />
  </View>
);

const ICONO_DEL_AVISO: Readonly<Record<Props<'Aviso'>['tipo'], readonly [NombreDeIconoNuevo | null, keyof PaletaNueva]>> = { error: ['aviso', 'error'], info: ['info', 'tenue'], exito: [null, 'exito'] };

/** Se anuncia al aparecer. El color acompaña: lo que pasó lo dice el texto. */
function Aviso({ tipo, titulo, icono, children }: Props<'Aviso'>) {
  useEffect(() => {
    if (titulo) AccessibilityInfo.announceForAccessibility(titulo);
  }, [titulo]);
  const [deSuTipo, color] = ICONO_DEL_AVISO[tipo];
  const dibujo = icono === undefined ? deSuTipo : icono;
  return (
    <View accessibilityRole={tipo === 'error' ? 'alert' : 'summary'} style={[estilos.aviso, estilos[`aviso_${tipo}`]]}>
      {titulo ? (
        <View style={estilos.conIcono}>
          {dibujo ? <Icono nombre={dibujo} tamano={20} color={color} /> : null}
          <Texto clase={tipo === 'info' ? 'nota' : 'notaFuerte'} style={estilos.alLado}>
            {titulo}
          </Texto>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const Seccion = ({ titulo, children }: Props<'Seccion'>) => (
  <SeccionNueva titulo={titulo} primera>
    {children}
  </SeccionNueva>
);

function Casilla({ marcada, onCambio, titulo, texto, error, deshabilitada = false, children }: Props<'Casilla'>) {
  return (
    <View style={[estilos.casilla, error ? estilos.conError : null]}>
      <Pressable
        accessibilityRole="checkbox"
        {...estadoParaElLector({ checked: marcada, disabled: deshabilitada })}
        accessibilityLabel={`${titulo}. ${texto}`}
        accessibilityHint={error ?? undefined}
        disabled={deshabilitada}
        onPress={() => onCambio(!marcada)}
        style={({ pressed }) => [estilos.filaDeLaCasilla, pressed && estilos.apretado]}
      >
        <View style={[estilos.caja, marcada && estilos.cajaMarcada]}>{marcada ? <Icono nombre="tilde" tamano={18} color="sobreAccion" /> : null}</View>
        <View style={estilos.textos}>
          <Texto clase="nombre">{titulo}</Texto>
          <Texto clase="nota" color="tenue">
            {texto}
          </Texto>
        </View>
      </Pressable>
      <View style={estilos.debajo}>{children}</View>
      {error ? (
        <Texto clase="nota" color="error" accessibilityRole="alert" style={estilos.debajo}>
          {error}
        </Texto>
      ) : null}
    </View>
  );
}

/** El texto entero de lo que se acepta, en una hoja: lo que ya se escribió sigue abajo. */
function TextoVersionado({ version, visible, alCerrar }: { version: VersionDeTexto | null; visible: boolean; alCerrar: () => void }) {
  if (!version) return null;
  const [titulo = '', ...parrafos] = version.texto.split('\n\n');
  return (
    <Hoja visible={visible} titulo={titulo} nota={`Versión ${version.id}, vigente desde el ${dia(version.vigenteDesde)}`} alCerrar={alCerrar}>
      <View style={estilos.legal}>
        {parrafos.map((p, i) => (
          <Texto key={i} clase="nota">
            {p}
          </Texto>
        ))}
        <Texto clase="datoChico" color="tenue" selectable>
          {`Huella SHA-256: ${version.hash}`}
        </Texto>
      </View>
    </Hoja>
  );
}

/** Quien no quiere aceptar los textos nuevos puede cerrar su cuenta ahí mismo. Se abre recién si lo pide. */
const CierreDeCuenta = ({ token, identidadId, salir, sesionPerdida }: Props<'CierreDeCuenta'>): ReactNode => (
  <Plegable titulo="Ver qué pasa si la cerrás" icono="salir">
    <Cierre token={token} identidadId={identidadId} salir={salir} sesionPerdida={sesionPerdida} />
  </Plegable>
);

export const PIEZAS_NUEVAS_DEL_ACCESO: PiezasDelAcceso = {
  Aviso,
  Boton,
  BotonDeGoogle,
  Campo,
  Casilla,
  CierreDeCuenta: CierreDeCuenta as PiezasDelAcceso['CierreDeCuenta'],
  Espera: EsperaNueva,
  NotaTenue,
  Parrafo,
  Seccion,
  Separador,
  Subtitulo,
  TextoVersionado,
  Titulo,
  TituloDelGrupo,
};

const estilos = estilosPorTema((C) => ({
  grupo: { marginTop: ESPACIO.chico },
  conIcono: { flexDirection: 'row', alignItems: 'flex-start', gap: ESPACIO.chico },
  alLado: { flex: 1 },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ESPACIO.medio, minHeight: 56, paddingHorizontal: ESPACIO.normal, borderRadius: RADIO.pildora, borderWidth: 1, borderColor: C.bordeBoton, backgroundColor: C.boton },
  encima: { backgroundColor: C.velo },
  quieto: { opacity: 0.55 },
  apretado: { opacity: 0.7 },
  separador: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  raya: { flex: 1, height: 1, backgroundColor: C.linea },
  aviso: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1 },
  aviso_error: { borderColor: C.error, backgroundColor: C.errorFondo },
  aviso_exito: { borderColor: C.exito, backgroundColor: C.exitoFondo },
  aviso_info: { borderColor: C.linea, backgroundColor: C.superficieAlta },
  casilla: { gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea },
  conError: { borderColor: C.error },
  filaDeLaCasilla: { flexDirection: 'row', gap: ESPACIO.medio },
  caja: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: C.bordeControl, alignItems: 'center', justifyContent: 'center' },
  cajaMarcada: { backgroundColor: C.accion, borderColor: C.accion },
  textos: { flex: 1, gap: 2 },
  // Lo que acompaña a la casilla empieza donde empieza su texto.
  debajo: { alignItems: 'flex-start', gap: ESPACIO.chico, marginLeft: 26 + ESPACIO.medio },
  legal: { gap: ESPACIO.medio },
}));
