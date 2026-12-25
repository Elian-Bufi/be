/**
 * Los formularios que le pidieron a la persona: los que esperan que confirme lo que cargó un profesional, los que puede
 * responder y los que ya respondió. Las reglas son las de siempre (`../../pantallas/formularios.tsx`): los mismos tres grupos
 * y la misma lectura, con lo escrito en el teléfono de lo que ya no está pendiente borrado al leer la lista.
 *
 * - Cada uno dice quién lo pide y para qué, antes de abrirlo.
 * - Si quedó empezado, lo dice, y se retoma en la primera pregunta sin responder.
 * - **No responder es una opción:** nada se marca como atrasado y no dice cuánto lleva.
 */
import { COPY_ANTROPOMETRIA, COPY_FORMULARIOS as F, COPY_FORMULARIOS_V2 as V, type SolicitudPropiaV2 } from '@be/domain';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../api';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { dia } from '../../formato';
import { borradoresDeFormularios as borradores } from '../../formularios-en-el-telefono';
import { gruposDeLaBandeja, TEXTOS_DE_FORMULARIO_V2 as T } from '../../formulario-v2';
import { useLecturaRecordada } from '../../lecturas';
import { leerLista } from '../../lecturas-de-las-zonas';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { useTituloFijo } from '../../titulo-en-la-cabecera';
import { Boton } from '../boton';
import { Icono } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { Avatar } from '../perfil/avatar';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema, RADIO } from '../tema';
import { Texto } from '../texto';

export function PantallaDeFormulariosNueva({ token, identidadId, salir, ir }: { token: string; identidadId: string; salir: (m: Salida) => void; ir: Ir }) {
  const sesionPerdida = useSesionPerdida(salir);
  const pedir = useCallback(async () => {
    const r = await leerLista(api, token);
    if (r.ok) void borradores.conservarSegunLaLista(identidadId, r.datos.solicitudes, r.datos.completa);
    return r;
  }, [token, identidadId]);
  const { r, cargar, sinActualizar } = useLecturaRecordada(token, 'mis-solicitudes', pedir, sesionPerdida);
  useTituloFijo('Formularios', true);
  useAyudaDeLaPantalla(null);
  const lista = r?.ok ? r.datos.solicitudes : null;
  const empezadas = useEmpezadas(identidadId, lista);
  const abrir = (s: SolicitudPropiaV2) => ir({ nombre: 'mi-solicitud', id: s.formRequestId });

  if (r === null) return <Verificando />;
  if (!r.ok) return <NoSePudo falla={r} reintentar={() => void cargar()} />;
  const { paraConfirmar, paraResponder, respondidos } = gruposDeLaBandeja(r.datos.solicitudes);
  const nada = paraConfirmar.length + paraResponder.length + respondidos.length === 0;
  return (
    <View style={estilos.pantalla}>
      <SinActualizar visible={sinActualizar} reintentar={() => void cargar()} />
      {r.datos.sinA3 ? (
        <Aviso titulo={F.necesitaA3} icono="candado">
          <Boton texto={COPY_ANTROPOMETRIA.irAPrivacidad} alTocar={() => ir({ nombre: 'privacidad' })} />
        </Aviso>
      ) : null}
      {nada ? (
        <View style={estilos.nada}>
          <Icono nombre="pendientes" tamano={32} color="tenue" />
          <Texto clase="nombre">No tenés formularios para responder</Texto>
          <Texto clase="nota" color="tenue">
            Cuando un profesional te pida uno, aparece acá y en Inicio.
          </Texto>
        </View>
      ) : null}
      {paraConfirmar.length > 0 ? (
        <Seccion titulo={V.apk.paraConfirmar} primera>
          {paraConfirmar.map((s) => (
            <Pedido key={s.formRequestId} s={s} token={token} sinA3={r.datos.sinA3} empezada={false} abrir={() => abrir(s)} />
          ))}
        </Seccion>
      ) : null}
      {paraResponder.length > 0 ? (
        <Seccion titulo={V.apk.paraResponder} primera={paraConfirmar.length === 0}>
          {paraResponder.map((s) => (
            <Pedido key={s.formRequestId} s={s} token={token} sinA3={r.datos.sinA3} empezada={empezadas.has(s.formRequestId)} abrir={() => abrir(s)} />
          ))}
          <Texto clase="nota" color="tenue">
            {F.podesNoResponder}
          </Texto>
        </Seccion>
      ) : null}
      {respondidos.length > 0 ? (
        <Seccion titulo={V.apk.respondido} primera={paraConfirmar.length + paraResponder.length === 0}>
          <View>
            {respondidos.map((s) => (
              <Renglon key={s.formRequestId} titulo={s.templateName} detalle={`${s.professional.displayName} · ${dia(s.createdAt)}`} etiqueta={`${T.verMiRespuesta}: ${s.templateName}, ${s.professional.displayName}`} antes={<Avatar token={token} identidad={s.professional.identityId} nombre={s.professional.displayName} diametro={36} />} alTocar={() => abrir(s)} />
            ))}
          </View>
        </Seccion>
      ) : null}
    </View>
  );
}

/** Las que tienen algo escrito y sin enviar en este teléfono. Si no se puede leer, no se dice nada: no se afirma. */
function useEmpezadas(identidadId: string, lista: readonly SolicitudPropiaV2[] | null): ReadonlySet<string> {
  const [empezadas, setEmpezadas] = useState<ReadonlySet<string>>(new Set());
  const ids = (lista ?? []).filter((s) => s.status === 'PENDING' && s.pendingProposal === null).map((s) => s.formRequestId).join(' ');
  useEffect(() => {
    let vigente = true;
    void Promise.all(
      ids
        .split(' ')
        .filter(Boolean)
        .map(async (id) => ((await borradores.leer(identidadId, id)).tipo === 'guardado' ? id : null)),
    ).then((con) => {
      if (vigente) setEmpezadas(new Set(con.filter((x): x is string => x !== null)));
    });
    return () => {
      vigente = false;
    };
  }, [identidadId, ids]);
  return empezadas;
}

function Pedido({ s, token, sinA3, empezada, abrir }: { readonly s: SolicitudPropiaV2; readonly token: string; readonly sinA3: boolean; readonly empezada: boolean; readonly abrir: () => void }) {
  const p = s.pendingProposal;
  const quien = p?.professional ?? s.professional;
  const dice = p ? `Lo cargó con lo que le contaste, el ${dia(p.loadedAt)}` : `Te lo pidió el ${dia(s.createdAt)}`;
  // En pausa con algo cargado: se puede ver y descartar. En pausa sin nada cargado, no hay nada para abrir.
  // Sin el permiso de datos de salud no se abre ninguno: arriba está el aviso, con el camino.
  const seAbre = !sinA3 && (s.respondable || p !== null);
  const boton = p ? 'Revisar' : empezada ? 'Seguir' : 'Responder';
  const adentro = (
    <>
      <View style={estilos.quien}>
        <Avatar token={token} identidad={quien.identityId} nombre={quien.displayName} diametro={44} />
        <View style={estilos.crece}>
          <Texto clase="nombre">{quien.displayName}</Texto>
          <Texto clase="nota" color="tenue">
            {dice}
          </Texto>
        </View>
      </View>
      <Texto clase="seccion">{s.templateName}</Texto>
      <Texto clase="nota" color="tenue">
        {s.purpose}
      </Texto>
      {empezada ? <Texto clase="nota">Lo empezaste: seguís desde donde lo dejaste.</Texto> : null}
      {s.respondable || sinA3 ? null : (
        <Texto clase="nota" color="tenue">
          {p ? T.porAhoraNoSePuedeResponder : F.yaNoSePuedeResponder}
        </Texto>
      )}
    </>
  );
  if (!seAbre) return <View style={estilos.pedido}>{adentro}</View>;
  return (
    <View style={[estilos.pedido, estilos.espera]}>
      {adentro}
      <Boton texto={boton} etiqueta={`${boton}: ${s.templateName}, ${quien.displayName}`} tipo="principal" alTocar={abrir} style={estilos.boton} />
    </View>
  );
}

const estilos = estilosPorTema((C) => ({
  pantalla: { gap: ESPACIO.grande },
  nada: { alignItems: 'center', gap: ESPACIO.chico, paddingVertical: ESPACIO.enorme },
  // Lo que espera otra persona va en ámbar; lo que no se puede abrir, sin señal.
  pedido: { gap: ESPACIO.chico, padding: ESPACIO.normal, borderRadius: RADIO.tarjeta, borderWidth: 1, borderColor: C.linea, backgroundColor: C.superficie },
  espera: { borderColor: C.senalBorde },
  quien: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.medio },
  crece: { flex: 1, gap: 2 },
  boton: { alignSelf: 'stretch', marginTop: ESPACIO.chico },
}));
