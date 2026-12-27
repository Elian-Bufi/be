/**
 * La hoja de un día: los pasos, el peso, el sueño y la nota para el profesional, los cuatro juntos y con un solo «Guardar».
 * La abren «Tu día» en Inicio y cada día de «Tus últimos 14 días».
 *
 * - **Nada es obligatorio** y lo que falta queda vacío: ningún número se propone. «Más» y «menos» arrancan en lo último que
 *   se cargó, y recién con el toque aparece escrito.
 * - **El sueño nombra la noche** («del viernes 25 al sábado 26»): el dato de un día es el de la noche anterior.
 * - **Vaciar un dato lo quita**; «Quitar» hace lo mismo de un toque.
 * - Si ese día cambió en otro lado, lo que se escribió queda y lo demás se pone al día: no se pisa nada sin verlo.
 * - Las reglas y los textos son los de siempre (`@be/domain`, `../../registro-diario-en-el-telefono.ts`); qué se manda sale
 *   de `lo-del-dia.ts`.
 */
import { COPY_REGISTRO_DIARIO as C, textoDelDato, textoDeSueno, leerDato, type DatoDelRegistroDiario, type DiaDelRegistro, type MiRegistroDiarioResponse, type Resultado } from '@be/domain';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { api } from '../../api';
import { useSePierdeAlRecargar } from '../../cambios-sin-guardar';
import { fechaLarga } from '../../formato';
import { useClaveDeIntento } from '../../intento';
import { contadorDeLaNota, COPY_DE_TU_DIA, despuesDeGuardar, diaDe, LARGO_DE_LA_NOTA, lineaDeQuienLaVe, NOMBRE_DEL_DATO, nocheDelDia, TECLADO_DEL_DATO } from '../../registro-diario-en-el-telefono';
import { Boton } from '../boton';
import { Campo, CampoConUnidad } from '../campo';
import { BotonDePaso, LineaDeError } from '../formularios/controles';
import { Hoja } from '../hoja';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { Aviso } from '../tarjeta';
import { ESPACIO, estilosPorTema, TOQUE } from '../tema';
import { Texto } from '../texto';
import { hayCambios, juntar, loEscritoDe, loParaGuardar, loUltimo, moverElDato, type CampoDelDia, type LoEscrito, type Motivos } from './lo-del-dia';

export const ICONO_DEL_CAMPO: Readonly<Record<CampoDelDia, NombreDeIconoNuevo>> = { pasos: 'linea-de-tiempo', peso: 'peso', sueno: 'reloj', nota: 'texto' };

/** El día abierto y en qué dato empieza; `null`, cerrada. */
export interface DiaAbierto {
  readonly fecha: string;
  readonly campo: CampoDelDia | null;
}

const SE_JUNTO = 'Ese día cambió en otro lado. Lo que escribiste sigue acá y lo demás ya está al día: revisalo y guardá.';

export function HojaDelDia({
  token,
  datos,
  abierto,
  sesionPerdida,
  recargar,
  alCerrar,
  alGuardar,
}: {
  readonly token: string;
  readonly datos: MiRegistroDiarioResponse['data'];
  readonly abierto: DiaAbierto | null;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  readonly recargar: () => Promise<void>;
  readonly alCerrar: () => void;
  /** Quedó guardado: qué datos cambiaron. */
  readonly alGuardar: (cambios: readonly CampoDelDia[]) => void;
}) {
  // Mientras la hoja baja, sigue mostrando el día que tenía.
  const anterior = useRef<DiaAbierto | null>(null);
  if (abierto) anterior.current = abierto;
  const elegido = abierto ?? anterior.current;
  const fecha = elegido?.fecha ?? datos.today;
  const dia = diaDe(datos, fecha);
  const [escrito, setEscrito] = useState<LoEscrito>(() => loEscritoDe(null));
  const [motivos, setMotivos] = useState<Motivos>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const visto = useRef<DiaDelRegistro | null>(null);
  const clave = useClaveDeIntento();

  // Al abrirse, lo cargado ese día. Antes de pintar: si no, se veía un instante lo del día anterior.
  useLayoutEffect(() => {
    if (!abierto) return;
    visto.current = dia;
    setEscrito(loEscritoDe(dia));
    setMotivos({});
    setAviso(null);
    clave.descartar();
    // Solo al abrirse: una lectura nueva la junta el efecto de abajo, sin pisar lo escrito.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);
  useEffect(() => {
    const antes = visto.current;
    if (!abierto || antes?.version === dia?.version) return;
    visto.current = dia;
    clave.descartar();
    setEscrito((e) => juntar(e, antes, dia));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia?.version]);

  const cambio = hayCambios(dia, escrito);
  useSePierdeAlRecargar(abierto !== null && cambio);

  const escribir = (campo: CampoDelDia, texto: string) => {
    clave.descartar();
    setEscrito((e) => ({ ...e, [campo]: texto }));
    if (campo !== 'nota') setMotivos((m) => ({ ...m, [campo]: undefined }));
  };

  const guardar = async () => {
    if (enCurso.current) return;
    const que = loParaGuardar(dia, escrito);
    if (que.tipo === 'revisar') return setMotivos(que.motivos);
    if (que.tipo === 'igual') return alCerrar();
    enCurso.current = true;
    setGuardando(true);
    setMotivos({});
    setAviso(null);
    const r = await api.guardarDiaDelRegistro(token, fecha, que.cuerpo, clave.actual());
    clave.registrar(r);
    enCurso.current = false;
    setGuardando(false);
    if (sesionPerdida(r)) return;
    const despues = despuesDeGuardar(r);
    if (despues.tipo === 'guardado') {
      AccessibilityInfo.announceForAccessibility(COPY_DE_TU_DIA.guardado);
      alGuardar(que.cambios);
      return;
    }
    setAviso(despues.tipo === 'releer' ? SE_JUNTO : despues.texto);
    if (despues.tipo !== 'error') await recargar();
  };

  const campo = (dato: DatoDelRegistroDiario) => ({
    value: escrito[dato],
    onChangeText: (t: string) => escribir(dato, t),
    onSubmitEditing: () => void guardar(),
    keyboardType: TECLADO_DEL_DATO[dato],
    autoFocus: elegido?.campo === dato && (dato !== 'sueno' || ultimo.sueno === null),
    selectTextOnFocus: true,
    maxLength: 9,
    editable: !guardando,
    conError: Boolean(motivos[dato]),
  });
  const ultimo = { peso: loUltimo(datos.days, 'peso', fecha), sueno: loUltimo(datos.days, 'sueno', fecha) };
  const deMemoria = (dato: 'peso' | 'sueno'): string | null => {
    const u = ultimo[dato];
    return escrito[dato].trim() === '' && u ? `La última vez, ${textoDelDato(dato, u.valor)}.` : null;
  };
  const mover = (dato: 'peso' | 'sueno', sentido: 1 | -1) => {
    const nuevo = moverElDato(dato, escrito[dato], sentido, ultimo[dato]?.valor ?? null);
    if (nuevo === null) return;
    escribir(dato, nuevo);
    AccessibilityInfo.announceForAccessibility(nuevo);
  };
  const elSueno = leerDato('sueno', escrito.sueno);
  // «7,5» se guarda como 7 h 30 min: se dice, para que lo que queda no sorprenda.
  const seLee = elSueno.ok && elSueno.valor !== null && !escrito.sueno.includes(':') ? `Son ${textoDeSueno(elSueno.valor)}.` : null;
  const esHoy = fecha === datos.today;

  return (
    <Hoja
      visible={abierto !== null}
      titulo={esHoy ? COPY_DE_TU_DIA.titulo : fechaLarga(fecha)}
      nota={`${esHoy ? `${fechaLarga(fecha)}. ` : ''}Cargá lo que quieras: nada es obligatorio.`}
      alCerrar={() => (guardando ? undefined : alCerrar())}
      pie={
        <View style={estilos.dos}>
          <Boton texto={C.cancelar} alto="grande" deshabilitado={guardando} alTocar={alCerrar} style={estilos.parejo} />
          <Boton texto={guardando ? C.guardando : C.guardar} tipo="principal" alto="grande" ocupado={guardando} deshabilitado={!cambio} alTocar={() => void guardar()} style={estilos.parejo} />
        </View>
      }
    >
      {aviso ? <Aviso titulo={aviso} icono="aviso" /> : null}
      <Dato campo="pasos" nombre={NOMBRE_DEL_DATO.pasos} error={motivos.pasos} alQuitar={escrito.pasos ? () => escribir('pasos', '') : null}>
        <CampoConUnidad etiqueta={NOMBRE_DEL_DATO.pasos} unidad="pasos" {...campo('pasos')} />
      </Dato>
      <Dato campo="peso" nombre={NOMBRE_DEL_DATO.peso} error={motivos.peso} ayuda={['El de tu balanza.', deMemoria('peso')]} alQuitar={escrito.peso ? () => escribir('peso', '') : null}>
        <ConPasos si={ultimo.peso !== null} menos="Cien gramos menos" mas="Cien gramos más" mover={(s) => mover('peso', s)}>
          <CampoConUnidad etiqueta={NOMBRE_DEL_DATO.peso} unidad="kg" {...campo('peso')} />
        </ConPasos>
      </Dato>
      <Dato campo="sueno" nombre={NOMBRE_DEL_DATO.sueno} error={motivos.sueno} ayuda={[`La noche ${nocheDelDia(fecha)}.`, seLee, deMemoria('sueno')]} alQuitar={escrito.sueno ? () => escribir('sueno', '') : null}>
        <ConPasos si={ultimo.sueno !== null} menos={COPY_DE_TU_DIA.menos} mas={COPY_DE_TU_DIA.mas} mover={(s) => mover('sueno', s)}>
          <CampoConUnidad etiqueta={NOMBRE_DEL_DATO.sueno} unidad="horas" {...campo('sueno')} />
        </ConPasos>
      </Dato>
      <Dato campo="nota" nombre={C.nota} ayuda={[lineaDeQuienLaVe(datos.sharing), escrito.nota ? contadorDeLaNota(escrito.nota) : null]} alQuitar={escrito.nota ? () => escribir('nota', '') : null}>
        <Campo
          etiqueta={C.nota}
          conEtiqueta={false}
          value={escrito.nota}
          onChangeText={(t) => escribir('nota', t)}
          multiline
          maxLength={LARGO_DE_LA_NOTA}
          placeholder="Cómo te sentiste, algo que cambió…"
          autoFocus={elegido?.campo === 'nota'}
          editable={!guardando}
        />
      </Dato>
    </Hoja>
  );
}

/** Un dato de la hoja: su nombre, lo que se escribe y, debajo, la aclaración o el error. */
function Dato({
  campo,
  nombre,
  ayuda = [],
  error,
  alQuitar,
  children,
}: {
  readonly campo: CampoDelDia;
  readonly nombre: string;
  readonly ayuda?: readonly (string | null)[];
  readonly error?: string;
  /** `null` si no hay nada escrito. */
  readonly alQuitar: (() => void) | null;
  readonly children: ReactNode;
}) {
  const texto = ayuda.filter(Boolean).join(' ');
  return (
    <View style={estilos.dato}>
      <View style={estilos.cabeza}>
        <Icono nombre={ICONO_DEL_CAMPO[campo]} tamano={20} color="tenue" />
        <Texto clase="notaFuerte" style={estilos.nombre}>
          {nombre}
        </Texto>
        {alQuitar ? <Boton texto="Quitar" etiqueta={`Quitar: ${nombre}`} alto="chico" alTocar={alQuitar} /> : null}
      </View>
      {children}
      {error ? (
        <LineaDeError texto={error} />
      ) : texto ? (
        <Texto clase="nota" color="tenue">
          {texto}
        </Texto>
      ) : null}
    </View>
  );
}

/** «Menos» y «más» a los lados, si hay de dónde partir. Sin nada cargado antes, se escribe. */
function ConPasos({ si, menos, mas, mover, children }: { readonly si: boolean; readonly menos: string; readonly mas: string; readonly mover: (sentido: 1 | -1) => void; readonly children: ReactNode }) {
  if (!si) return <>{children}</>;
  return (
    <View style={estilos.pasos}>
      <BotonDePaso sentido={-1} etiqueta={menos} alTocar={() => mover(-1)} />
      <View style={estilos.nombre}>{children}</View>
      <BotonDePaso sentido={1} etiqueta={mas} alTocar={() => mover(1)} />
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  dato: { gap: 6 },
  // Siempre del mismo alto: «Quitar» aparece al escribir y no corre lo que está debajo.
  cabeza: { minHeight: TOQUE, flexDirection: 'row', alignItems: 'center', gap: ESPACIO.chico },
  nombre: { flex: 1, minWidth: 0 },
  pasos: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
}));
