/**
 * Un profesional: todo lo que ve de lo tuyo, y el vínculo. Reemplaza a la pantalla «Vínculo», que era de un área sola: si te
 * acompaña en tres, acá está todo junto.
 *
 * - **Una llave por cosa**, en cuatro grupos: su área, tus otras áreas, los hábitos y lo de antes, y tus fotos. Prenderla
 *   muestra qué se comparte y el texto que se acepta; apagarla dice qué deja de verse. Nada cambia con un solo toque.
 * - **Lo que falta para que pueda acompañarte está arriba**, con el botón que lo resuelve. Un vínculo en pausa también.
 * - **La llave dice lo que decidiste; el renglón, lo que pasa hoy.** Algo puede estar compartido y no verse (con el vínculo
 *   en pausa, por ejemplo), y se dice.
 * - **Quien ya no te acompaña no tiene nada para prender:** quedan sus fechas y su historial.
 */
import { COPY_COMPARTIR as C, COPY_VINCULO as V, enumerarNombres } from '@be/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useAyudaDeLaPantalla } from '../../ayuda-en-la-cabecera';
import { dia, fechaCivilDeUnInstante } from '../../formato';
import { vistasDeLaHistoriaAnterior } from '../../historia-anterior-en-el-telefono';
import { useSesionPerdida, type Ir, type Salida } from '../../navegacion';
import { lineaDe, quienMiro } from '../../quien-miro';
import { TEXTOS_DE_LA_VUELTA as T } from '../../textos-de-la-vuelta';
import { Boton } from '../boton';
import { Columnas } from '../columnas';
import { Icono } from '../icono';
import { NoSePudo, SinActualizar, Verificando } from '../inicio/bloques';
import { Aviso, Renglon, Seccion } from '../tarjeta';
import { ESPACIO, estilosPorTema } from '../tema';
import { Texto } from '../texto';
import { useEsCompu } from '../usar-compu';
import { Avatar } from './avatar';
import { Llaves } from './llaves';
import { TEXTOS_DE_QUIEN_VE, areasEnUnaFrase, cuantasVe, hayPermisoDeSalud, iconoDeLaFila, loQueFalta, quienVe, rutaDeLoQueFalta, type AreaQueAcompana, type Profesional } from './quien-ve';
import { useUnaCosa } from './una-cosa';
import { ESTADO_EN_PALABRAS, HojaDelVinculo } from './vinculo';
import { useQuienVe } from './usar-quien-ve';

const AYUDA = {
  titulo: 'Cómo decidir qué ve',
  pasos: [
    { titulo: 'Una llave por cosa', texto: 'Prendida, se la compartís. Al tocarla te contamos qué ve y para qué, antes de cambiar nada.' },
    { titulo: 'Dejar de compartir', texto: 'Apagás la llave y deja de verlo en ese momento. No se borra nada, y lo podés volver a compartir.' },
    { titulo: 'El vínculo', texto: 'Tocá un área para pausarla un tiempo, terminarla o ver todo lo que pasó.' },
  ],
} as const;

export function PantallaDeUnProfesional({ token, id, salir, ir, volver, subir }: { token: string; identidadId: string; id: string; salir: (m: Salida) => void; ir: Ir; volver: () => void; subir: () => void }) {
  const sesionPerdida = useSesionPerdida(salir);
  const foto = useQuienVe(token, sesionPerdida);
  useAyudaDeLaPantalla(AYUDA);
  const compu = useEsCompu();
  const datos = foto.r?.ok ? foto.r.datos : null;
  const p = datos ? quienVe(datos, dia).find((x) => x.areas.some((a) => a.vinculo.relationshipId === id) || datos.vinculos.some((v) => v.relationshipId === id && v.professional.identityId === x.id)) : undefined;
  const cosas = useUnaCosa({ token, propuesta: datos?.propuesta ?? null, sesionPerdida, actualizar: () => void foto.cargar(), ir, enElVinculo: true });
  const [abierta, setAbierta] = useState<{ readonly area: AreaQueAcompana; readonly paso: 'ver' | 'reanudar' } | null>(null);

  if (!foto.r) return <Verificando />;
  if (!datos) return foto.r.ok ? <Verificando /> : <NoSePudo falla={foto.r} reintentar={() => void foto.cargar()} />;
  if (!p) {
    return (
      <Aviso titulo={V.noPudimosAbrir} icono="info">
        <Boton texto={V.volver} alTocar={volver} />
      </Aviso>
    );
  }
  const hoy = fechaCivilDeUnInstante(new Date().toISOString());
  const miro = datos.compartido ? lineaDe(quienMiro(datos.compartido, hoy), p.id) : null;
  const deLaHistoria = datos.historia ? vistasDeLaHistoriaAnterior(datos.historia, dia, hoy) : null;
  const miradaDe = (vinculoId: string): string | null => deLaHistoria?.get(vinculoId)?.miro ?? null;
  const conSalud = hayPermisoDeSalud(datos.propuesta);
  const { ve, de } = cuantasVe(p);
  const loQueVe = (
    <>
      <SinActualizar visible={foto.sinActualizar} reintentar={() => void foto.cargar()} />
      <View style={estilos.cabeza}>
        <Avatar token={token} identidad={p.id} nombre={p.nombre} diametro={64} />
        <View style={estilos.textos}>
          <Texto clase="pantalla" accessibilityRole="header">
            {p.nombre}
          </Texto>
          <Texto clase="nota" color="tenue">
            {p.terminado ? `Te acompañó en ${areasEnUnaFrase(p)}` : `${areasEnUnaFrase(p)} · ${T.desde(dia(p.desde))}`}
          </Texto>
          {miro ? (
            <Texto clase="nota" color="tenue">
              {miro}
            </Texto>
          ) : null}
        </View>
      </View>

      {p.terminado ? <Aviso titulo="Ya no te acompaña" texto={`${T.terminadoNoVe} ${V.historialDisponible}`} icono="oculto" /> : <LoQueResuelve p={p} conSalud={conSalud} ir={ir} reanudar={(area) => setAbierta({ area, paso: 'reanudar' })} />}

      <Llaves
        p={p}
        conSalud={conSalud}
        titulo="Qué ve de lo tuyo"
        alLado={
          <Texto clase="nota" color="tenue">
            {`${ve} de ${de}`}
          </Texto>
        }
        miradaDe={miradaDe}
        abrir={cosas.abrir}
      />
      {p.terminado ? null : (
        <Texto clase="nota" color="tenue">
          {C.nuncaSeComparte}
        </Texto>
      )}

    </>
  );
  const losVinculos = (
    <Seccion titulo={p.areas.length === 1 ? 'El vínculo' : 'Los vínculos'} primera={compu} style={estilos.grupo}>
      <View>
        {p.areas.map((a) => (
          <Renglon
            key={a.vinculo.relationshipId}
            titulo={a.nombre}
            detalle={[ESTADO_EN_PALABRAS[a.estado], a.estado === 'terminado' ? `empezó el ${dia(a.vinculo.acceptedAt)}` : T.desde(dia(a.vinculo.acceptedAt)), p.terminado ? miradaDe(a.vinculo.relationshipId) : null].filter(Boolean).join(' · ')}
            antes={<Icono nombre={iconoDeLaFila(`AREA:${a.area}`)} tamano={22} color="tenue" />}
            alTocar={() => setAbierta({ area: a, paso: 'ver' })}
          />
        ))}
      </View>
    </Seccion>
  );
  return (
    <View style={estilos.pantalla}>
      <Columnas primera={loQueVe} segunda={losVinculos} parte="56%" separacion={ESPACIO.grande} />
      {cosas.hoja}
      {abierta ? (
        <HojaDelVinculo
          key={`${abierta.area.vinculo.relationshipId}:${abierta.paso}`}
          token={token}
          area={abierta.area}
          nombre={p.nombre}
          pasoInicial={abierta.paso}
          sesionPerdida={sesionPerdida}
          ir={ir}
          alCerrar={() => setAbierta(null)}
          alCambiar={() => {
            subir();
            void foto.cargar();
          }}
        />
      ) : null}
    </View>
  );
}

/** Lo que hay que resolver para que pueda acompañarte: un permiso que falta o un vínculo en pausa. */
function LoQueResuelve({ p, conSalud, ir, reanudar }: { readonly p: Profesional; readonly conSalud: boolean; readonly ir: Ir; readonly reanudar: (a: AreaQueAcompana) => void }) {
  const falta = loQueFalta(p, conSalud);
  return (
    <>
      {falta ? (
        <Aviso
          senal
          icono="aviso"
          titulo={falta.enParte ? `Falta tu permiso para ${enumerarNombres(falta.areas)}` : C.sinTrabajar.titulo(p.nombre)}
          texto={
            falta.enParte
              ? 'Hasta que lo compartas, no puede acompañarte en eso.'
              : [falta.salud ? TEXTOS_DE_QUIEN_VE.faltaLaSalud : null, falta.areas.length > 0 ? C.sinTrabajar.faltaElArea(enumerarNombres(falta.areas)) : null].filter(Boolean).join(' ')
          }
        >
          <Boton texto={C.sinTrabajar.compartirLoQueFalta} tipo="principal" alTocar={() => ir(rutaDeLoQueFalta(falta))} />
        </Aviso>
      ) : null}
      {p.areas
        .filter((a) => a.estado === 'en-pausa')
        .map((a) => {
          const mia = a.vinculo.pausedBy === 'ADVISEE';
          return (
            <Aviso key={a.vinculo.relationshipId} icono="pausa" titulo={`${a.nombre}, en pausa`} texto={mia ? 'La pausaste vos. Hasta que la reanudes, no ve tus datos.' : V.soloReanudaQuienPauso}>
              {mia ? <Boton texto="Reanudar" tipo="principal" alTocar={() => reanudar(a)} /> : null}
            </Aviso>
          );
        })}
    </>
  );
}

const estilos = estilosPorTema(() => ({
  pantalla: { gap: ESPACIO.grande },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: ESPACIO.normal },
  textos: { flex: 1, gap: 2 },
  grupo: { gap: ESPACIO.minimo },
}));
