/**
 * Un formulario que le pidieron a la persona, en la versión nueva. Es la misma pantalla de siempre
 * (`PantallaDeMiSolicitud`, en `../../pantallas/formularios.tsx`): lee, guarda lo escrito en el teléfono, envía y corrige con
 * sus mismas reglas. Acá cambia solo cómo se ve, que depende de en qué está:
 *
 * - **para responder** (`responder.tsx`): la portada, las preguntas de a una y el repaso;
 * - **respondido** (`mi-respuesta.tsx`): se lee, y se toca lo que cambió para corregirlo;
 * - **cargado por un profesional** (`confirmar-lo-cargado.tsx`): se revisa y se confirma.
 */
import { COPY, COPY_ANTROPOMETRIA, COPY_FORMULARIOS as F } from '@be/domain';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import type { Ir, Salida } from '../../navegacion';
import { PantallaDeMiSolicitud, type SolicitudParaDibujar } from '../../pantallas/formularios';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Verificando } from '../inicio/bloques';
import { Aviso } from '../tarjeta';
import { ConfirmarLoCargado } from './confirmar-lo-cargado';
import { MiRespuesta } from './mi-respuesta';
import { Responder } from './responder';

export function PantallaDeMiSolicitudNueva({ subir, ...props }: { token: string; identidadId: string; id: string; salir: (m: Salida) => void; volver: () => void; ir: Ir; subir: () => void }) {
  /** Dónde está la persona en el formulario. Vive acá: volver a leer la solicitud no la mueve de lugar. */
  const [lugar, setLugar] = useState<string | null>(null);
  const quieta = useRef(false);
  const subirSiVa = useRef(() => {
    if (!quieta.current) subir();
  }).current;
  const irA = (destino: string | null) => {
    setLugar(destino);
    subir();
  };
  return (
    <PantallaDeMiSolicitud
      {...props}
      subir={subirSiVa}
      dibujo={(s) => (
        <Contenido
          s={s}
          lugar={lugar}
          irA={irA}
          token={props.token}
          ir={props.ir}
          volver={props.volver}
          sinSubir={(hacer) => {
            quieta.current = true;
            hacer();
            quieta.current = false;
          }}
        />
      )}
    />
  );
}

function Contenido({ s, lugar, irA, token, ir, volver, sinSubir }: { readonly s: SolicitudParaDibujar; readonly lugar: string | null; readonly irA: (lugar: string | null) => void; readonly token: string; readonly ir: Ir; readonly volver: () => void; readonly sinSubir: (hacer: () => void) => void }) {
  useTituloFijo(s.tipo === 'lista' ? s.datos.detalle.request.templateName : 'Formulario', true);
  useAyudaDeLaPantalla(null);
  const respondida = s.tipo === 'lista' && s.esCorreccion;
  // Enviada la respuesta, el recorrido terminó: si se vuelve a abrir, empieza de cero.
  useEffect(() => {
    if (respondida && lugar !== null) irA(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [respondida]);
  if (s.tipo === 'cargando') return <Verificando />;
  if (s.tipo === 'error')
    return (
      <Aviso titulo={s.sinConexion ? 'Sin conexión' : COPY.errorDeVista} icono={s.sinConexion ? 'sin-conexion' : 'aviso'}>
        <Boton texto={COPY.reintentar} icono="actualizar" alTocar={s.reintentar} />
      </Aviso>
    );
  if (s.tipo === 'sin-a3')
    return (
      <Aviso titulo={F.necesitaA3} icono="candado">
        <Boton texto={COPY_ANTROPOMETRIA.irAPrivacidad} tipo="principal" alTocar={() => ir({ nombre: 'privacidad' })} />
        <Boton texto="Volver a la lista" alTocar={volver} />
      </Aviso>
    );
  const { response, proposal } = s.datos.detalle;
  return (
    <View>
      {response ? (
        <MiRespuesta s={s} token={token} response={response} ir={ir} volver={volver} />
      ) : proposal ? (
        <ConfirmarLoCargado s={s} token={token} proposal={proposal} ir={ir} volver={volver} sinSubir={sinSubir} />
      ) : (
        <Responder s={s} token={token} lugar={lugar} irA={irA} ir={ir} volver={volver} />
      )}
    </View>
  );
}
