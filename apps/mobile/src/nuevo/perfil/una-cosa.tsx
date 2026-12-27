/**
 * La hoja de una sola cosa: qué es, quién la ve y desde cuándo, y ahí mismo compartirla o dejar de compartirla. Es la misma
 * desde la tabla de «Quién ve qué», desde la pantalla de un profesional y desde un pedido: se aprende una vez.
 *
 * - **Compartir** dice qué, para quién, para qué y qué pasa sin eso; el texto completo está plegado y los dos botones, a la
 *   vista desde que se abre (DL-246).
 * - **Dejar de compartir** dice qué deja de verse y que no se borra nada.
 * - **Lo que no se puede hacer ahora** dice por qué y lleva a donde se resuelve.
 * - Cada cosa se retira con su operación de siempre (`Retiro`): el permiso de un área, la historia anterior y lo demás no
 *   son la misma en la API, y la persona no tiene por qué saberlo.
 */
import { COPY, COPY_COMPARTIR as C, COPY_HISTORIA_ANTERIOR, COPY_VINCULO, ETIQUETA_DE_ALCANCE, sinEsto, type Resultado } from '@be/domain';
import { useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { api } from '../../api';
import { lineaDe, pedidoDeUnaCosa, type Cosa, type Propuesta } from '../../compartir-en-el-telefono';
import { useAccionConfirmada } from '../../dialogo';
import { pedidoDeRetirar } from '../../historia-anterior-en-el-telefono';
import type { Fallo } from '../../intento';
import type { Ir } from '../../navegacion';
import { Boton } from '../boton';
import { Hoja } from '../hoja';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { caminoPara, hayPermisoDeSalud, type Camino, type LoQueVe, type Profesional, unSoloPunto } from './quien-ve';
import { TextoLegal } from './texto-legal';

type Modo = 'ver' | 'dar' | 'retirar';
interface Abierta {
  readonly cosa: LoQueVe;
  readonly profesional: Profesional;
  readonly modo: Modo;
}

const CAMBIO: Fallo = { mensaje: C.cambioAntes, tipo: 'actualizar' };
/** Los rechazos que tienen algo mejor para decir que «no se pudo». */
const PROPIOS: Readonly<Record<string, Fallo>> = {
  ACTION_FORBIDDEN: { mensaje: C.pideElA3, tipo: 'actualizar' },
  SHARING_CHOICE_NOT_AVAILABLE: CAMBIO,
  SHARING_TEXT_REQUIRED: CAMBIO,
  RELATIONSHIP_NOT_READY_FOR_CONSENT: CAMBIO,
};

const enMinuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

/** Un nombre que termina en inicial («Esteban I.») no deja dos puntos al final. */
const enUnaLinea = (cosa: Cosa): string => unSoloPunto(lineaDe(cosa));

/** Lo que se dice antes de dejar de compartir. El permiso de un área lleva su explicación obligatoria (10-B04). */
function textosDelRetiro(c: LoQueVe, nombre: string): readonly string[] {
  if (c.cosa?.kind === 'AREA_CONSENT') return [`${nombre} deja de ver tus datos de ${ETIQUETA_DE_ALCANCE[c.cosa.scope.code]} desde ahora.`, COPY_VINCULO.explicacionDeRevocacion];
  if (c.cosa?.kind === 'PREVIOUS_HISTORY') return [COPY_HISTORIA_ANTERIOR.confirmarRetiro.cuerpo(nombre)];
  return [C.confirmarRetiro.cuerpo(enMinuscula(c.titulo), nombre)];
}

function retirar(token: string, c: LoQueVe, clave: string): Promise<Resultado<unknown>> | null {
  if (!c.retiro) return null;
  if (c.retiro.por === 'consentimiento') return api.revocarConsentimiento(token, c.retiro.consentId);
  if (c.retiro.por === 'clave') return api.dejarDeCompartirUnaCosa(token, { key: c.retiro.key }, clave);
  const pedido = pedidoDeRetirar(c.retiro.item);
  return pedido ? api.retirarHistoriaAnterior(token, c.retiro.item.relationshipId, pedido, clave) : null;
}

const TEXTO_DEL_CAMINO: Readonly<Record<Camino['a'], string>> = { salud: COPY_VINCULO.irAPrivacidad, permisos: C.sinTrabajar.compartirLoQueFalta, vinculo: C.verVinculo };

export function useUnaCosa({
  token,
  propuesta,
  sesionPerdida,
  actualizar,
  ir,
  enElVinculo = false,
}: {
  readonly token: string;
  readonly propuesta: Propuesta | null;
  readonly sesionPerdida: (r: Resultado<unknown>) => boolean;
  /** Vuelve a leer después de un cambio, o si lo que se veía quedó viejo. */
  readonly actualizar: () => void;
  readonly ir: Ir;
  /** Ya se está en la pantalla de ese profesional: no se ofrece ir a donde uno está. */
  readonly enElVinculo?: boolean;
}): { readonly abrir: (cosa: LoQueVe, profesional: Profesional, modo?: Modo) => void; readonly hoja: ReactNode } {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  // Mientras la hoja baja, sigue mostrando lo que tenía: no se vacía a la vista.
  const ultima = useRef<Abierta | null>(null);
  if (abierta) ultima.current = abierta;
  const a = useAccionConfirmada({
    sesionPerdida,
    alRecargar: actualizar,
    propios: PROPIOS,
    alTerminar: () => {
      const x = ultima.current;
      setAbierta(null);
      actualizar();
      if (x) AccessibilityInfo.announceForAccessibility(x.modo === 'retirar' ? `Listo: ${x.profesional.nombre} ya no ve ${enMinuscula(x.cosa.titulo)}.` : C.listo);
    },
  });
  const abrir = (cosa: LoQueVe, profesional: Profesional, modo?: Modo) => {
    a.abrir();
    setAbierta({ cosa, profesional, modo: modo ?? (cosa.accion === 'dar' ? 'dar' : 'ver') });
  };
  const cerrar = () => {
    if (a.enviando) return;
    a.volver();
    setAbierta(null);
  };
  const cambiarDeModo = (modo: Modo) => {
    a.abrir();
    setAbierta((x) => (x ? { ...x, modo } : x));
  };
  const x = abierta ?? ultima.current;
  if (!x || !propuesta) return { abrir, hoja: null };
  const { cosa: c, profesional: p, modo } = x;
  const { fallo } = a;
  const puedeConfirmar = !fallo || fallo.tipo === 'incierto' || fallo.tipo === 'otro';
  const elCamino = caminoPara(c, p, hayPermisoDeSalud(propuesta));
  const camino = enElVinculo && elCamino?.a === 'vinculo' ? null : elCamino;
  const texto = c.cosa ? propuesta.texts.find((t) => t.id === c.cosa?.textId) : undefined;
  const seguir = () => {
    if (!camino) return;
    setAbierta(null);
    ir(camino.a === 'salud' ? { nombre: 'privacidad' } : camino.a === 'permisos' ? { nombre: 'consentimiento', vinculoId: camino.vinculoId } : { nombre: 'vinculo', id: p.areas[0]!.vinculo.relationshipId });
  };
  const confirmar = () =>
    void a.ejecutar((clave) => {
      const pedido = modo === 'dar' && c.cosa ? api.compartirLoElegido(token, pedidoDeUnaCosa(propuesta, c.cosa), clave) : retirar(token, c, clave);
      return pedido ?? Promise.resolve({ ok: false, tipo: 'API', status: 409, codigo: 'VERSION_CONFLICT', issues: [] } as Resultado<unknown>);
    });

  const pie =
    modo === 'ver' ? (
      <View style={estilos.dos}>
        {c.accion === 'retirar' ? <Boton texto={C.confirmarRetiro.confirmar} tipo="peligro" alto="grande" alTocar={() => cambiarDeModo('retirar')} style={estilos.parejo} /> : null}
        {camino ? <Boton texto={TEXTO_DEL_CAMINO[camino.a]} tipo="principal" alto="grande" alTocar={seguir} style={estilos.parejo} /> : null}
        {!camino && c.sumar ? <Boton texto={c.sumar} tipo="principal" alto="grande" alTocar={() => cambiarDeModo('dar')} style={estilos.parejo} /> : null}
        {!camino && !c.sumar && c.accion !== 'retirar' ? <Boton texto={COPY_VINCULO.volver} alto="grande" alTocar={cerrar} style={estilos.parejo} /> : null}
      </View>
    ) : (
      <View style={estilos.dos}>
        <Boton texto={modo === 'dar' ? C.confirmarDar.cancelar : COPY_VINCULO.volver} alto="grande" alTocar={cerrar} deshabilitado={a.enviando} style={estilos.parejo} />
        {fallo?.tipo === 'actualizar' ? (
          <Boton
            texto={C.actualizar}
            tipo="principal"
            alto="grande"
            alTocar={() => {
              a.actualizar();
              setAbierta(null);
            }}
            style={estilos.parejo}
          />
        ) : null}
        {puedeConfirmar ? (
          <Boton
            texto={a.enviando ? (modo === 'dar' ? C.compartiendo : C.retirando) : fallo?.tipo === 'incierto' ? COPY.reintentar : modo === 'dar' ? C.confirmarDar.confirmar : C.confirmarRetiro.confirmar}
            tipo={modo === 'dar' ? 'principal' : 'peligro'}
            alto="grande"
            alTocar={confirmar}
            ocupado={a.enviando}
            style={estilos.parejo}
          />
        ) : null}
      </View>
    );

  return {
    abrir,
    hoja: (
      <Hoja
        visible={abierta !== null}
        titulo={modo === 'ver' ? c.titulo : modo === 'dar' ? C.confirmarDar.titulo : C.confirmarRetiro.titulo}
        nota={modo === 'ver' ? `Para ${p.nombre}` : undefined}
        alCerrar={cerrar}
        pie={pie}
      >
        {modo === 'ver' ? (
          <>
            <Texto clase="nombre">{c.estado}</Texto>
            {c.porQueNo ? (
              <Texto clase="lectura" color="tenue">
                {c.porQueNo}
              </Texto>
            ) : null}
            {c.cosa && c.compartido ? (
              <Texto clase="nota" color="tenue">
                {enUnaLinea(c.cosa)}
              </Texto>
            ) : null}
          </>
        ) : null}
        {modo === 'dar' && c.cosa ? (
          <>
            <Texto clase="lectura">{enUnaLinea(c.cosa)}</Texto>
            {c.compartido ? null : (
              <Texto clase="nota" color="tenue">
                {sinEsto(c.cosa)}
              </Texto>
            )}
            <Texto clase="nota" color="tenue">
              {C.podesRetirar}
            </Texto>
            {texto ? (
              <View style={estilos.legal}>
                <Texto clase="nota">{C.confirmarDar.leeAntes}</Texto>
                <TextoLegal key={texto.id} texto={texto} />
                {texto.approval === 'PENDING_APPROVAL' ? (
                  <Texto clase="nota" color="tenue">
                    {COPY_HISTORIA_ANTERIOR.propuesta}
                  </Texto>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
        {modo === 'retirar'
          ? textosDelRetiro(c, p.nombre).map((t, i) => (
              <Texto key={t} clase={i === 0 ? 'lectura' : 'nota'} color={i === 0 ? 'tinta' : 'tenue'}>
                {t}
              </Texto>
            ))
          : null}
        {fallo ? (
          <Texto clase="nota" color="error" accessibilityRole="alert">
            {fallo.mensaje}
          </Texto>
        ) : null}
      </Hoja>
    ),
  };
}

const estilos = estilosPorTema(() => ({
  // Cada botón según su texto; con la letra grande, uno debajo del otro.
  dos: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACIO.chico },
  parejo: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  legal: { gap: ESPACIO.chico, marginTop: ESPACIO.minimo },
}));
