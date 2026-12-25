/**
 * «Tus datos»: llevártelos, pedir algo sobre ellos y ver en qué quedó cada pedido.
 *
 * - **Llevártelos** es un archivo que baja el navegador del teléfono: no pasa por la app, y su enlace vence a los 15 minutos.
 * - **Cada pedido es una fila que dice qué se pide,** y se manda desde su hoja, con una nota si hace falta. Un reintento con el
 *   resultado en duda usa la misma clave; cambiar la nota es otro intento.
 * - **Corregir** dice qué se cambia sin pedirlo. **Borrar** dice lo que pasa hoy: lo resuelve una persona y contesta acá, y
 *   cerrar la cuenta no lo reemplaza.
 */
import {
  COPY,
  COPY_DERECHOS as D,
  DOMINIOS_DE_LA_EXPORTACION,
  LARGO_MAXIMO_DE_LA_NOTA_DEL_PEDIDO,
  type PedidoDeDerecho,
  type TipoDePedidoDeDerecho,
} from '@be/domain';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, Linking, View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { useSePierdeAlRecargar } from '../../cambios-sin-guardar';
import { dia } from '../../formato';
import { falloDe, useClaveDeIntento, type Fallo } from '../../intento';
import { useLecturaRecordada } from '../../lecturas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Campo } from '../campo';
import { Hoja } from '../hoja';
import { Icono, type NombreDeIconoNuevo } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Plegable } from '../plegable';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

/** El plazo es una fecha de Buenos Aires: se escribe al mediodía para que ningún huso la corra de día. */
const enPalabras = (civil: string): string => dia(`${civil}T12:00:00.000Z`);

interface LoQueSePide {
  readonly tipo: TipoDePedidoDeDerecho;
  readonly icono: NombreDeIconoNuevo;
  readonly titulo: string;
  readonly detalle: string;
  readonly explicacion: readonly string[];
  /** Lo que se puede hacer sin pedirlo, o antes de pedirlo. */
  readonly atajo?: { readonly texto: string; readonly seccion: 'datos' | 'cierre' };
}
const PEDIDOS: readonly LoQueSePide[] = [
  {
    tipo: 'ACCESS',
    icono: 'pregunta',
    titulo: 'Saber qué datos tenemos',
    detalle: 'Te contamos por escrito qué guarda BE de vos.',
    explicacion: ['Te respondemos por escrito qué datos tuyos guarda BE y para qué. Si lo que querés es tenerlos, el archivo de arriba los trae ahora mismo.'],
  },
  {
    tipo: 'RECTIFICATION',
    icono: 'texto',
    titulo: 'Corregir un dato',
    detalle: 'Para lo que no podés cambiar vos desde la app.',
    explicacion: ['Contanos qué dato está mal y cómo debería decir.', 'Tu nombre, tu teléfono y el sexo para los cálculos los cambiás vos, en Mis datos.'],
    atajo: { texto: 'Ir a Mis datos', seccion: 'datos' },
  },
  {
    tipo: 'SUPPRESSION',
    icono: 'oculto',
    titulo: 'Borrar mis datos',
    detalle: 'Lo resuelve una persona y te responde acá.',
    explicacion: [
      'Lo resuelve una persona de BE, no se borra solo al enviarlo. Si algo se tiene que conservar por ley, te lo decimos en la respuesta.',
      'Si además querés cerrar tu cuenta, esperá la respuesta primero: con la cuenta cerrada no vas a poder entrar a leerla, y cerrarla no borra lo que registraste.',
    ],
    atajo: { texto: 'Ver qué pasa al cerrar la cuenta', seccion: 'cierre' },
  },
];

const AYUDA = {
  titulo: 'Tus datos',
  pasos: [
    { titulo: 'Llevártelos', texto: 'Bajás un archivo con todo lo tuyo. Lo guardás donde quieras.' },
    { titulo: 'Pedir algo', texto: 'Saber qué guardamos, corregir algo o borrarlo. Lo contesta una persona, con un plazo.' },
    { titulo: 'Tus pedidos', texto: 'Acá queda en qué está cada uno y la respuesta.' },
  ],
} as const;

export function PantallaDeTusDatosNueva({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo(D.titulo, true);
  useAyudaDeLaPantalla(AYUDA);
  const pedidos = useLecturaRecordada(token, 'pedidos-de-derechos', useCallback(() => api.pedidosDeDerechos(token), [token]), sesionPerdida);
  const [abierto, setAbierto] = useState<TipoDePedidoDeDerecho | null>(null);
  const [enviado, setEnviado] = useState<string | null>(null);

  return (
    <View style={estilos.pantalla}>
      <Llevartelos token={token} sesionPerdida={sesionPerdida} />

      <Seccion titulo="Pedir algo sobre tus datos" style={estilos.deFilas}>
        {enviado ? <Aviso titulo={enviado} icono="tilde" /> : null}
        <View>
          {PEDIDOS.map((p) => (
            <Renglon
              key={p.tipo}
              titulo={p.titulo}
              detalle={p.detalle}
              antes={<Icono nombre={p.icono} tamano={22} color="tenue" />}
              alTocar={() => {
                setEnviado(null);
                setAbierto(p.tipo);
              }}
            />
          ))}
        </View>
        <Texto clase="nota" color="tenue">
          {D.plazos}
        </Texto>
      </Seccion>

      <Seccion titulo={D.pedidos.titulo} style={estilos.pedidos}>
        <SinActualizar visible={pedidos.sinActualizar} reintentar={() => void pedidos.cargar()} />
        {pedidos.r === null ? <Verificando /> : null}
        {pedidos.r && !pedidos.r.ok ? <NoSePudo falla={pedidos.r} reintentar={() => void pedidos.cargar()} /> : null}
        {pedidos.r?.ok && pedidos.r.datos.data.length === 0 ? (
          <Texto clase="nota" color="tenue">
            {D.pedidos.vacio}
          </Texto>
        ) : null}
        {pedidos.r?.ok ? pedidos.r.datos.data.map((p) => <UnPedido key={p.requestId} pedido={p} />) : null}
      </Seccion>

      {PEDIDOS.map((p) => (
        <HojaDelPedido
          key={p.tipo}
          que={p}
          token={token}
          visible={abierto === p.tipo}
          sesionPerdida={sesionPerdida}
          alCerrar={() => setAbierto(null)}
          alEnviar={(texto) => {
            setAbierto(null);
            setEnviado(texto);
            AccessibilityInfo.announceForAccessibility(texto);
            void pedidos.cargar();
          }}
          ir={ir}
        />
      ))}
    </View>
  );
}

function Llevartelos({ token, sesionPerdida }: { readonly token: string; readonly sesionPerdida: AlPerderLaSesion }) {
  const intento = useClaveDeIntento();
  const [descargando, setDescargando] = useState(false);
  const [aviso, setAviso] = useState<{ readonly bien: boolean; readonly texto: string } | null>(null);

  async function descargar() {
    if (descargando) return;
    setAviso(null);
    setDescargando(true);
    try {
      const pedida = await api.exportarMisDatos(token, { scope: { domains: [...DOMINIOS_DE_LA_EXPORTACION], period: null } }, intento.actual());
      intento.registrar(pedida);
      if (sesionPerdida(pedida)) return;
      if (!pedida.ok) return setAviso({ bien: false, texto: falloDe(pedida).mensaje });
      const estado = await api.exportacionPropia(token, pedida.datos.data.exportId);
      if (sesionPerdida(estado)) return;
      const ruta = estado.ok ? estado.datos.data.download?.path : undefined;
      if (!ruta) return setAviso({ bien: false, texto: estado.ok ? COPY.noDisponible : falloDe(estado).mensaje });
      await Linking.openURL(api.direccionDeDescarga(ruta));
      setAviso({ bien: true, texto: D.descargar.enElNavegador });
    } catch {
      setAviso({ bien: false, texto: COPY.noDisponible });
    } finally {
      setDescargando(false);
    }
  }

  return (
    <View style={estilos.llevar}>
      <Texto clase="pantalla">Lo que registraste es tuyo.</Texto>
      <Texto clase="nota" color="tenue">
        Podés bajarlo entero en un archivo y guardarlo donde quieras.
      </Texto>
      <Boton texto={descargando ? D.descargar.preparando : D.descargar.boton} tipo="principal" alto="grande" icono="descargar" ocupado={descargando} alTocar={() => void descargar()} />
      {aviso ? <Aviso titulo={aviso.texto} icono={aviso.bien ? 'tilde' : 'aviso'} /> : null}
      <Plegable titulo="Qué trae el archivo">
        <Texto clase="nota" color="tenue">
          {D.descargar.texto}
        </Texto>
      </Plegable>
    </View>
  );
}

function HojaDelPedido({
  que,
  token,
  visible,
  sesionPerdida,
  alCerrar,
  alEnviar,
  ir,
}: {
  readonly que: LoQueSePide;
  readonly token: string;
  readonly visible: boolean;
  readonly sesionPerdida: AlPerderLaSesion;
  readonly alCerrar: () => void;
  readonly alEnviar: (texto: string) => void;
  readonly ir: Ir;
}) {
  const intento = useClaveDeIntento();
  // Queda escrita si la hoja se cierra sin enviar: se pudo cerrar sin querer.
  const [nota, setNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [problema, setProblema] = useState<Fallo | null>(null);
  useSePierdeAlRecargar(nota.trim() !== '');
  const { atajo } = que;

  async function enviar() {
    if (enviando) return;
    setProblema(null);
    setEnviando(true);
    const limpia = nota.trim();
    const r = await api.pedirUnDerecho(token, { type: que.tipo, scope: limpia ? { note: limpia } : {} }, intento.actual());
    intento.registrar(r);
    setEnviando(false);
    if (sesionPerdida(r)) return;
    if (!r.ok) return setProblema(falloDe(r));
    setNota('');
    alEnviar(D.pedir.enviado(enPalabras(r.datos.data.deadline)));
  }

  return (
    <Hoja
      visible={visible}
      titulo={que.titulo}
      alCerrar={() => (enviando ? undefined : alCerrar())}
      pie={
        <View style={estilos.dos}>
          <Boton texto="Ahora no" alto="grande" deshabilitado={enviando} alTocar={alCerrar} style={estilos.parejo} />
          <Boton texto={enviando ? D.pedir.enviando : problema?.tipo === 'incierto' ? COPY.reintentar : D.pedir.enviar} tipo="principal" alto="grande" ocupado={enviando} alTocar={() => void enviar()} style={estilos.parejo} />
        </View>
      }
    >
      {que.explicacion.map((t) => (
        <Texto key={t} clase="lectura">
          {t}
        </Texto>
      ))}
      {atajo ? (
        <Boton
          texto={atajo.texto}
          alto="chico"
          deshabilitado={enviando}
          alTocar={() => {
            alCerrar();
            ir({ nombre: 'cuenta', seccion: atajo.seccion });
          }}
          style={estilos.segunElTexto}
        />
      ) : null}
      <Campo
        etiqueta={D.pedir.nota}
        value={nota}
        multiline
        maxLength={LARGO_MAXIMO_DE_LA_NOTA_DEL_PEDIDO}
        editable={!enviando}
        onChangeText={(t) => {
          intento.descartar();
          setProblema(null);
          setNota(t);
        }}
        style={estilos.nota}
      />
      {problema ? <Aviso titulo={problema.mensaje} icono="aviso" /> : null}
    </Hoja>
  );
}

function UnPedido({ pedido: p }: { readonly pedido: PedidoDeDerecho }) {
  const que = PEDIDOS.find((x) => x.tipo === p.type);
  return (
    <View style={estilos.pedido}>
      <View accessible>
        <Texto clase="nombre">{que?.titulo ?? D.pedir.tipos[p.type]}</Texto>
        <Texto clase="nota" color="tenue">
          {`${D.pedidos.estado[p.state]} · ${D.pedidos.plazo(enPalabras(p.deadline))}`}
        </Texto>
      </View>
      {p.response ? (
        <View style={estilos.respuesta} accessible>
          <Texto clase="nota" color="tenue">
            {D.pedidos.respuesta}
          </Texto>
          <Texto clase="lectura">{p.response}</Texto>
        </View>
      ) : null}
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.grande },
  deFilas: { gap: ESPACIO.chico },
  llevar: { gap: ESPACIO.medio },
  pedidos: { gap: ESPACIO.medio },
  pedido: { gap: ESPACIO.medio, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  respuesta: { gap: 2, paddingTop: ESPACIO.medio, borderTopWidth: 1, borderTopColor: K.suave },
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  segunElTexto: { alignSelf: 'flex-start' },
  nota: { minHeight: 96, textAlignVertical: 'top' },
}));
