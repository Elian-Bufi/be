/**
 * «Notas entre tus profesionales»: lo que se escriben entre ellos sobre vos, completo. En BE no hay notas secretas sobre una
 * persona (08 §9.15).
 *
 * Cada una dice quién la escribió, desde qué área, para qué, a quién fue y cuándo. No se editan ni se borran: la que corrige
 * a otra lo dice, y la corregida también. Con el vínculo en pausa o terminado, siguen acá.
 */
import { COPY_NOTAS_DE_COORDINACION as T, ETIQUETA_DE_FINALIDAD_DE_NOTA, nombresEnUnaFrase, type NotaDeCoordinacion } from '@be/domain';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { dia, fecha } from '../../formato';
import { eventoDeLaLista } from '../../hora-de-lo-que-ves';
import { useMarcaDeLectura } from '../../lecturas';
import { useListaPaginada } from '../../lista';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { faltaElA3, SinA3 } from '../inicio/bloques';
import { MientrasLlega, VerMas } from '../lista-larga';
import { Avatar } from '../perfil/avatar';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

export function PantallaDeNotasDeCoordinacionNueva({ token, salir, ir }: { token: string; salir: (m: Salida) => void; ir?: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  useTituloFijo(T.tituloPropias, true);
  useAyudaDeLaPantalla(null);
  const [sinPermiso, setSinPermiso] = useState(false);
  const pedir = useCallback(
    async (cursor?: string) => {
      const r = await api.misNotasDeCoordinacion(token, { cursor });
      setSinPermiso(faltaElA3(r));
      return r;
    },
    [token],
  );
  const lista = useListaPaginada(pedir, sesionPerdida);
  useMarcaDeLectura(eventoDeLaLista(lista.estado.tipo), lista.recargar);
  const notas = lista.estado.tipo === 'listo' ? lista.estado.items : [];
  return (
    <View style={estilos.pantalla}>
      <Texto clase="nota" color="tenue">
        {T.explicacionPropias}
      </Texto>
      {sinPermiso && ir ? <SinA3 texto={T.sinA3} ir={ir} /> : null}
      {sinPermiso && !ir ? <Texto clase="lectura">{T.sinA3}</Texto> : null}
      {sinPermiso ? null : <MientrasLlega estado={lista.estado} recargar={lista.recargar} />}
      {lista.estado.tipo === 'listo' && notas.length === 0 ? <Texto clase="lectura">{T.vacioPropias}</Texto> : null}
      {notas.map((n) => (
        <UnaNota key={n.noteId} nota={n} token={token} />
      ))}
      <VerMas estado={lista.estado} verMas={lista.verMas} />
    </View>
  );
}

function UnaNota({ nota: n, token }: { readonly nota: NotaDeCoordinacion; readonly token: string }) {
  const nombres = nombresEnUnaFrase(n.recipients.people.map((p) => p.displayName));
  const para = n.recipients.mode === 'ONE' ? T.paraTusProfesionales(nombres) : T.paraTodosTusProfesionales(nombres);
  return (
    <View style={estilos.nota}>
      <View style={estilos.quien} accessible>
        <Avatar token={token} identidad={n.author.identityId} nombre={n.author.displayName} diametro={44} />
        <View style={estilos.textos}>
          <Texto clase="nombre">{n.author.displayName}</Texto>
          <Texto clase="nota" color="tenue">
            {`${n.originScope.label} · ${fecha(n.recordedAt)}`}
          </Texto>
        </View>
      </View>
      <Texto clase="notaFuerte">{ETIQUETA_DE_FINALIDAD_DE_NOTA[n.purpose]}</Texto>
      <Texto clase="lectura" selectable>
        {n.text}
      </Texto>
      <View style={estilos.pie}>
        <Texto clase="nota" color="tenue">
          {para}
        </Texto>
        {n.references.map((r) => (
          <Texto key={`${r.type}|${r.id}`} clase="nota" color="tenue">
            {`Cita: ${r.label}`}
          </Texto>
        ))}
        {n.corrects ? (
          <Texto clase="nota" color="tenue">
            {T.corrige(dia(n.corrects.recordedAt))}
          </Texto>
        ) : null}
        {n.correctedBy.map((c) => (
          <Texto key={c.noteId} clase="notaFuerte">
            {T.laCorrige(dia(c.recordedAt))}
          </Texto>
        ))}
      </View>
    </View>
  );
}

const estilos = estilosPorTema((K) => ({
  pantalla: { gap: ESPACIO.normal },
  nota: { gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: K.linea, backgroundColor: K.superficie },
  quien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  textos: { flex: 1, gap: 2 },
  pie: { gap: 2, marginTop: ESPACIO.minimo, paddingTop: ESPACIO.chico, borderTopWidth: 1, borderTopColor: K.suave },
}));
