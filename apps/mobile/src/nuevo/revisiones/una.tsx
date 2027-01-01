/**
 * Una revisión, en partes: qué se decidió, qué vio el profesional en los registros de la persona, qué avanzó, por qué y cuándo
 * es la próxima. Se pasa con los botones de abajo, tocando la tira de arriba o, en la computadora, con las flechas del
 * teclado. «Todo junto» muestra lo mismo de corrido.
 *
 * Mientras se confirma no se dibuja nada de la persona. Si el informe no se pudo leer, la revisión se ve igual y se dice.
 */
import { COPY_REVISIONES_PROPIAS } from '@be/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, useWindowDimensions, View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useDiaDeLaApi } from '../../dia-de-la-api';
import { fechaCorta, fechaCivilDeUnInstante } from '../../formato';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useMovimientoReducido } from '../../movimiento-reducido';
import { estadoParaElLector } from '../../para-el-lector';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { faltaElA3, NoSePudo, SinA3, SinActualizar, Verificando } from '../inicio/bloques';
import { usePieDeLaPantalla } from '../pie-de-la-pantalla';
import { Pestanas } from '../pestanas';
import { Aviso } from '../tarjeta';
import { Boton } from '../boton';
import { ESPACIO, estilosPorTema, TIEMPO } from '../tema';
import { useInforme, useDiasConRegistro, useRevision, type AlPerderLaSesion } from './lecturas';
import { LaParte } from './partes';
import { claveDeLaParte, NOMBRE_DEL_AREA, parteDeLaLetra, partesDeLaRevision, tituloDeLaRevision, type AreaDeLaRevision, type Parte, type RevisionPropia } from './relato';
import { escucharLasFlechas } from './teclas';

const FORMAS = [
  { valor: 'PARTES', texto: 'En partes' },
  { valor: 'JUNTO', texto: 'Todo junto' },
] as const;
type Forma = (typeof FORMAS)[number]['valor'];

const AYUDA = {
  titulo: 'Cómo leer una revisión',
  pasos: [
    { titulo: 'Las letras', texto: 'Son los lugares que marcó tu profesional. La misma letra está en el aro, en el gráfico, en la presentación y en el PDF.' },
    { titulo: 'Tocá los gráficos', texto: 'Con el dedo elegís un día. Al tocar una letra se ven solo esos días.' },
    { titulo: 'Los días sin registro', texto: 'Van con un redondel hueco y cortan la línea. No cuentan como cero.' },
  ],
} as const;

export function PantallaDeRevisionNueva({ token, area, id, salir, ir, subir }: { token: string; area: AreaDeLaRevision; id: string; salir: (m: Salida) => void; ir?: Ir; subir?: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const { r, cargar, sinActualizar } = useRevision(token, area, id, sesionPerdida);
  const nada = useCallback(() => undefined, []);
  const irA = ir ?? nada;
  const ventana = useWindowDimensions();
  useTituloFijo(r?.ok ? tituloDeLaRevision(NOMBRE_DEL_AREA[area], fechaCorta(fechaCivilDeUnInstante(r.datos.data.recordedAt)), ventana.width / ventana.fontScale) : 'Tu revisión', true);
  useAyudaDeLaPantalla(AYUDA);
  if (r === null) return <Verificando />;
  if (!r.ok) {
    if (faltaElA3(r)) return <SinA3 texto={COPY_REVISIONES_PROPIAS.sinA3} ir={irA} />;
    if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') return <Aviso titulo={COPY_REVISIONES_PROPIAS.noDisponible} icono="info" />;
    return <NoSePudo falla={r} reintentar={() => void cargar()} />;
  }
  return (
    <View style={estilos.pantalla}>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      <LaRevision token={token} area={area} r={r.datos.data} sesionPerdida={sesionPerdida} ir={irA} subir={subir} />
    </View>
  );
}

function LaRevision({ token, area, r, sesionPerdida, ir, subir }: { token: string; area: AreaDeLaRevision; r: RevisionPropia; sesionPerdida: AlPerderLaSesion; ir: Ir; subir?: () => void }) {
  const lectura = useInforme(token, r, sesionPerdida);
  const dias = useDiasConRegistro(token, area, r.period, sesionPerdida);
  const hoy = useDiaDeLaApi();
  const informe = lectura.r?.ok ? lectura.r.datos : null;
  const partes = useMemo(() => partesDeLaRevision(informe), [informe]);
  const [forma, setForma] = useState<Forma>('PARTES');
  const [en, setEn] = useState(0);
  const [letra, setLetra] = useState<string | null>(null);
  const cual = Math.min(en, partes.length - 1);
  const parte = partes[cual]!;
  const enPartes = forma === 'PARTES';

  const irAParte = (i: number, conLetra: string | null = null) => {
    if (i < 0 || i >= partes.length) return;
    setEn(i);
    setLetra(conLetra ?? primeraLetra(partes[i]!));
    subir?.();
  };
  const irALaLetra = (l: string) => {
    const i = parteDeLaLetra(partes, l);
    if (i === null) return;
    if (!enPartes) return setLetra(l);
    irAParte(i, l);
  };
  const ultima = cual === partes.length - 1;
  const alPlan = () => ir(area === 'NUTRICION' ? { nombre: 'plan-actual' } : { nombre: 'entrenamiento' });
  const aLaLista = () => ir({ nombre: 'revisiones', area });
  const final = r.result === 'FINALIZE' ? { texto: 'Ver tus revisiones', accion: aLaLista } : { texto: 'Ver mi plan', accion: alPlan };
  usePieDeLaPantalla(
    lectura.r !== null && enPartes
      ? {
          botones: [
            ...(cual > 0 ? [{ texto: 'Volver', etiqueta: 'Volver a la parte anterior' }] : []),
            ultima ? { texto: final.texto } : { texto: 'Seguir', etiqueta: `Seguir. Parte ${cual + 2} de ${partes.length}: ${nombreDeLaParte(partes[cual + 1]!)}` },
          ],
        }
      : null,
    [...(cual > 0 ? [() => irAParte(cual - 1)] : []), ultima ? final.accion : () => irAParte(cual + 1)],
  );
  const pasar = useRef(irAParte);
  pasar.current = irAParte;
  const donde = useRef(cual);
  donde.current = cual;
  useEffect(() => (enPartes ? escucharLasFlechas((hacia) => pasar.current(donde.current + (hacia === 'adelante' ? 1 : -1))) : undefined), [enPartes]);

  if (lectura.r === null) return <Verificando />;
  const lo = { token, area, r, informe, dias, hoy, letra, alElegirLetra: setLetra, irALaLetra, sesionPerdida, ir };
  return (
    <>
      <Pestanas
        etiqueta="Cómo ver la revisión"
        opciones={FORMAS}
        valor={forma}
        alElegir={(f) => {
          setForma(f);
          setLetra(f === 'JUNTO' ? null : primeraLetra(parte));
          subir?.();
        }}
      />
      {lectura.r.ok ? null : (
        <Aviso titulo="No pudimos traer los gráficos de esta revisión" texto="Lo que escribió tu profesional está igual." icono="info">
          <Boton texto="Reintentar" alto="chico" alTocar={() => void lectura.cargar()} />
        </Aviso>
      )}
      {enPartes ? (
        <>
          <LaTira partes={partes} en={cual} alElegir={(i) => irAParte(i)} />
          <QueEntra clave={claveDeLaParte(parte)}>
            <LaParte {...lo} parte={parte} junto={false} />
          </QueEntra>
        </>
      ) : (
        partes.map((p, i) => (
          <View key={claveDeLaParte(p)} style={i > 0 ? estilos.otra : null}>
            <LaParte {...lo} parte={p} junto={i > 0} />
          </View>
        ))
      )}
    </>
  );
}

/** Un hallazgo abre leyendo la primera marca con fecha: es lo que el profesional quiso señalar. */
function primeraLetra(p: Parte): string | null {
  if (p.tipo !== 'hallazgo') return null;
  return p.hallazgo.signals.find((s) => s.kind === 'RANGE' || s.at.kind === 'DAY')?.letter ?? null;
}

const NOMBRES: Readonly<Record<Exclude<Parte['tipo'], 'hallazgo'>, string>> = { decision: 'qué se decidió', observacion: 'lo que observó', avance: 'lo que avanzaste', 'por-que': 'por qué', proxima: 'la próxima revisión' };
const nombreDeLaParte = (p: Parte): string => (p.tipo === 'hallazgo' ? p.hallazgo.title : NOMBRES[p.tipo]);

/** En qué parte está y cuántas hay: cada tramo se toca y lleva a la suya. */
function LaTira({ partes, en, alElegir }: { partes: readonly Parte[]; en: number; alElegir: (i: number) => void }) {
  return (
    <View style={estilos.tira} accessibilityRole="tablist" accessibilityLabel={`Parte ${en + 1} de ${partes.length}`}>
      {partes.map((p, i) => (
        <Pressable key={claveDeLaParte(p)} accessibilityRole="tab" accessibilityLabel={`Parte ${i + 1}: ${nombreDeLaParte(p)}`} {...estadoParaElLector({ selected: i === en })} onPress={() => alElegir(i)} style={estilos.toqueDeLaTira}>
          <View style={[estilos.tramo, i < en && estilos.vista, i === en && estilos.actual]} />
        </Pressable>
      ))}
    </View>
  );
}

/** La parte nueva entra con un fundido corto. Con «reducir movimiento», cambia y listo. */
function QueEntra({ clave, children }: { clave: string; children: React.ReactNode }) {
  const reducido = useMovimientoReducido();
  const aparece = useRef(new Animated.Value(1)).current;
  const anterior = useRef(clave);
  useEffect(() => {
    if (anterior.current === clave) return;
    anterior.current = clave;
    if (reducido) return;
    aparece.setValue(0);
    const a = Animated.timing(aparece, { toValue: 1, duration: TIEMPO.normal, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => {
      a.stop();
      aparece.setValue(1);
    };
  }, [clave, reducido, aparece]);
  // `key`: cada parte se monta de nuevo, con lo suyo sin elegir.
  return (
    <Animated.View key={clave} style={{ opacity: aparece, transform: [{ translateY: aparece.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.medio },
  tira: { flexDirection: 'row', gap: 6 },
  toqueDeLaTira: { flex: 1, height: 28, justifyContent: 'center' },
  tramo: { height: 4, borderRadius: 2, backgroundColor: C.linea },
  vista: { backgroundColor: C.bordeControl },
  actual: { backgroundColor: C.accion },
  otra: { marginTop: ESPACIO.normal, paddingTop: ESPACIO.grande, borderTopWidth: 1, borderTopColor: C.suave },
}));
