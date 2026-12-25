/**
 * «Sesión y este teléfono»: dónde queda guardada la sesión y cómo salir, de acá o de todos lados.
 *
 * Antes de cerrarla, este teléfono deja de recibir los avisos de la cuenta (`retirarAvisos`, DL-133), con un tope: si no hay
 * respuesta, la sesión se cierra igual. Cerrar la sesión no es cerrar la cuenta, y se dice.
 */
import { COPY } from '@be/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { DONDE_SE_GUARDA } from '../../donde-se-guarda';
import type { Salida } from '../../navegacion';
import { retirarAvisos } from '../../pantallas/cuenta';
import { Boton } from '../boton';
import type { AlPerderLaSesion } from '../inicio/sesion';
import { Aviso, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';

export function Sesion({
  token,
  identidadId,
  salir,
  sesionPerdida,
  recordada,
  renovable,
}: {
  readonly token: string;
  readonly identidadId: string;
  readonly salir: (motivo: Salida) => void;
  readonly sesionPerdida: AlPerderLaSesion;
  /** Si quedó guardada en el teléfono; `null`, todavía no se sabe y no se dice nada. */
  readonly recordada: boolean | null;
  readonly renovable: boolean;
}) {
  const [cerrando, setCerrando] = useState<'una' | 'todas' | null>(null);
  const [problema, setProblema] = useState<string | null>(null);

  async function cerrar(que: 'una' | 'todas') {
    if (cerrando) return;
    setCerrando(que);
    setProblema(null);
    await retirarAvisos(token, identidadId);
    const r = que === 'una' ? await api.finalizarSesion(token) : await api.cerrarTodasLasSesiones(token);
    if (r.ok) return salir(que === 'una' ? 'sesion-cerrada' : 'sesiones-cerradas');
    if (sesionPerdida(r)) return;
    setCerrando(null);
    setProblema(r.tipo === 'RED' ? COPY.resultadoIncierto : COPY.noDisponible);
  }

  const donde = recordada === null ? null : !recordada ? DONDE_SE_GUARDA.sesionSinGuardar : renovable ? DONDE_SE_GUARDA.sesionQueSeRenueva : DONDE_SE_GUARDA.sesionHastaQueVenza;
  return (
    <View style={estilos.pantalla}>
      {problema ? <Aviso titulo={problema} icono="aviso" /> : null}
      <Seccion titulo="Acá" primera>
        {donde ? (
          <Texto clase="nota" color="tenue">
            {donde}
          </Texto>
        ) : null}
        <Boton texto={cerrando === 'una' ? 'Cerrando sesión…' : COPY.cerrarSesion} alto="grande" ocupado={cerrando === 'una'} deshabilitado={cerrando !== null} alTocar={() => void cerrar('una')} />
      </Seccion>
      <Seccion titulo="En todos lados">
        <Texto clase="nota" color="tenue">
          Cierra tu sesión acá y en cualquier otro teléfono o navegador donde hayas entrado. Sirve si perdiste el teléfono o entraste en uno que no es tuyo.
        </Texto>
        <Boton texto={cerrando === 'todas' ? 'Cerrando sesiones…' : COPY.cerrarTodas} alto="grande" ocupado={cerrando === 'todas'} deshabilitado={cerrando !== null} alTocar={() => void cerrar('todas')} />
      </Seccion>
      <Texto clase="nota" color="tenue">
        Cerrar sesión no cierra tu cuenta: volvés a entrar cuando quieras, con todo como estaba.
      </Texto>
    </View>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
}));
