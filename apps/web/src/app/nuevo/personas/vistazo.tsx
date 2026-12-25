'use client';

/**
 * Una persona, sin salir de la lista: su recorrido, qué hay pendiente con el camino para resolverlo, y cómo viene en cada área.
 * - **Lo pendiente, el último registro y la próxima revisión son los que dice la lista.** Lo demás se lee al abrirla, de a una
 *   (`useElTablero`): desde cuándo rige su plan, el objetivo, la última revisión y las tomas.
 * - **Se pasa a la anterior y a la que sigue** en el orden de la lista, con los botones de abajo: el foco se queda en ellos.
 * - **La ficha y cada área** todavía son las de la versión anterior: se abren desde acá, y se dice.
 * - **El teléfono** solo sirve para armar el enlace de WhatsApp. Sin él, se abre con el saludo escrito y se elige el contacto. Con
 *   «Ocultar nombres» no está: el número y el saludo dicen quién es.
 */
import { COPY_DATOS_DEL_PERFIL, COPY_VINCULO } from '@be/domain';
import { useMemo } from 'react';
import { Enlace } from '../../../components/enlace';
import { Icono } from '../../../components/icono';
import { Retrato } from '../../../components/retrato';
import { useNombresOcultos } from '../../../lib/nombres-ocultos';
import { enlaceParaEscribirle } from '../../../lib/recordatorio-por-whatsapp';
import { telefonoALaVista } from '../../../lib/telefono-a-la-vista';
import { useElTablero } from '../datos/personas';
import { textoDelPorQue, type SesionPerdida } from '../datos/usar-estante';
import { SE_ABRE_EN_LA_ANTERIOR } from '../marco/secciones';
import { Falla } from '../piezas/falla';
import { Dato } from '../piezas/parte';
import { siNoEspera } from '../piezas/si-no-espera';
import { useAlVolver } from '../piezas/usar-al-volver';
import { Ventana } from '../piezas/ventana';
import { AREA, areasDelTablero, diasDe, elDiaDe, enDosRenglones, enPalabras, escalaDe, hrefDeLaFicha, hrefDelArea, queHacer, sinNadaPendiente, type AreaDelTablero, type Persona } from './lectura';
import { Eje, IconoDelArea, Pulso } from './pulso';

export function Vistazo({
  token,
  sesionPerdida,
  persona: p,
  lugar,
  alPasar,
  hoy,
  zona,
  alCerrar,
}: {
  token: string;
  sesionPerdida: SesionPerdida;
  persona: Persona;
  /** Dónde está en la lista: la de antes, la que sigue y qué número es. `null` si no está en lo que se ve. */
  lugar: { readonly antes: string | null; readonly despues: string | null; readonly dice: string } | null;
  alPasar: (personaId: string) => void;
  hoy: string;
  zona: string;
  alCerrar: () => void;
}) {
  const conAcceso = p.areas.length > 0;
  const tablero = useElTablero(token, conAcceso ? p.identityId : null, sesionPerdida);
  useAlVolver(tablero.enSilencio);
  const leido = tablero.lectura.tipo === 'lista' ? tablero.lectura.valor : null;
  const areas = useMemo(() => (leido ? areasDelTablero(leido, p.hilos, hoy, zona) : []), [leido, p.hilos, hoy, zona]);
  // Hasta que llega, lo que ya se sabía de la lista: cada área ya tiene su lugar.
  const hilos = leido ? areas.map((a) => a.hilo) : p.areas.map((area) => p.hilos.find((h) => h.area === area) ?? { area, ultimo: undefined, proxima: undefined, revision: null });
  const escala = escalaDe(diasDe(hilos), hoy);
  const ocultos = useNombresOcultos();
  const telefono = telefonoALaVista(leido?.adviseeProfile?.phone, ocultos);

  return (
    <Ventana
      titulo={p.nombre}
      retrato={<Retrato nombre={p.nombre} identidad={p.identityId} tamano="grande" />}
      bajada={[p.conReferencia ? p.referencia : null, p.conVosDesde ? `Con vos desde el ${elDiaDe(p.conVosDesde, hoy, zona)}` : 'Hoy no la acompañás'].filter(Boolean).join(' · ')}
      ancho="cajon"
      queMuestra={p.identityId}
      enLaDireccion
      alCerrar={alCerrar}
      pie={
        <>
          {lugar ? (
            <div className="be-vistazo__pasar" role="group" aria-label="Pasar a otra persona de la lista">
              <button type="button" className="be-redondo" aria-label="La anterior" {...siNoEspera(lugar.antes === null, () => (lugar.antes ? alPasar(lugar.antes) : undefined))}>
                <Icono nombre="izquierda" />
              </button>
              <button type="button" className="be-redondo" aria-label="La que sigue" {...siNoEspera(lugar.despues === null, () => (lugar.despues ? alPasar(lugar.despues) : undefined))}>
                <Icono nombre="derecha" />
              </button>
              <span className="be-nota" aria-live="polite">
                <span className="visualmente-oculto">{p.nombre}, </span>
                {lugar.dice}
              </span>
            </div>
          ) : null}
          {conAcceso && !ocultos ? (
            <a className="be-boton be-boton--secundario" href={enlaceParaEscribirle(telefono, p.nombre)} target="_blank" rel="noopener noreferrer">
              WhatsApp
              <span className="visualmente-oculto">: {COPY_DATOS_DEL_PERFIL.ficha.escribirPorWhatsApp.toLowerCase()} (se abre en otra pestaña{telefono ? '' : '; elegís el contacto'})</span>
            </a>
          ) : null}
          <Enlace href={hrefDeLaFicha(p.identityId)} className="be-boton">
            Abrir la ficha
            <Icono nombre="abrir" tamano={15} />
            <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
          </Enlace>
        </>
      }
    >
      {conAcceso ? (
        <>
          {diasDe(hilos).length > 0 || tablero.lectura.tipo === 'cargando' ? <Recorrido hilos={hilos} escala={escala} hoy={hoy} /> : null}
          <Pendiente persona={p} hoy={hoy} />
          {tablero.lectura.tipo === 'lista' && tablero.lectura.sinActualizar ? <Falla texto="No se pudo actualizar: lo que sigue es de cuando la abriste." reintentar={tablero.enSilencio} /> : null}
          {tablero.lectura.tipo === 'falla' ? (
            <Falla
              texto={tablero.lectura.motivo === 'NO_ESTA' ? 'Ahora no podés ver lo de esta persona: puede haber cambiado su permiso.' : textoDelPorQue(tablero.lectura.motivo, 'cómo viene esta persona')}
              reintentar={tablero.releer}
            />
          ) : null}
          {tablero.lectura.tipo === 'cargando' ? p.areas.map((a) => <span key={a} className="be-espera be-vistazo__que-viene" aria-hidden="true" />) : null}
          {areas.map((a) => (
            <UnArea key={a.area} personaId={p.identityId} area={a} />
          ))}
          {leido?.partialView ? <p className="be-nota">{COPY_VINCULO.vistaParcial}</p> : null}
        </>
      ) : (
        <p>{COPY_VINCULO.sinAccesoPorAhora}</p>
      )}
      <Vinculos persona={p} hoy={hoy} zona={zona} />
    </Ventana>
  );
}

/** Un hilo por renglón, con el nombre de su área. */
function Recorrido({ hilos, escala, hoy }: { hilos: Persona['hilos']; escala: ReturnType<typeof escalaDe>; hoy: string }) {
  return (
    <div className="be-recorrido">
      <Eje escala={escala} />
      {hilos.map((h) => (
        <div key={h.area} className="be-recorrido__area">
          <span aria-hidden="true">
            <IconoDelArea area={h.area} />
            {AREA[h.area].nombre}
          </span>
          <Pulso escala={escala} hilos={[h]} />
          <span className="visualmente-oculto">{enPalabras(h, hoy)}</span>
        </div>
      ))}
    </div>
  );
}

function Pendiente({ persona: p, hoy }: { persona: Persona; hoy: string }) {
  const hay = p.pendientes ?? [];
  return (
    <section className="be-parte">
      <h3>Pendiente</h3>
      {hay.length > 0 ? (
        <ul className="be-por-hacer">
          {hay.map((x) => {
            const { que, como } = enDosRenglones(x, hoy);
            const { texto, href } = queHacer(p.identityId, x);
            return (
              <li key={`${x.area}-${x.que}-${x.dia}`}>
                <IconoDelArea area={x.area} tamano={20} />
                <p>
                  <strong>{que}</strong>
                  <small>{como}</small>
                </p>
                <Enlace href={href} className="be-boton be-boton--secundario be-boton--compacto">
                  {texto}
                  <Icono nombre="abrir" tamano={15} />
                  <span className="visualmente-oculto">
                    : {que}. {SE_ABRE_EN_LA_ANTERIOR}
                  </span>
                </Enlace>
              </li>
            );
          })}
        </ul>
      ) : null}
      {sinNadaPendiente(p) ? <p className="be-nota">Nada pendiente con lo registrado.</p> : p.pendienteEntero ? null : <p className="be-nota">{hay.length > 0 ? 'Puede haber más: no se terminó de leer.' : 'No se pudo leer qué hay pendiente.'}</p>}
    </section>
  );
}

function UnArea({ personaId, area: { area, datos } }: { personaId: string; area: AreaDelTablero }) {
  return (
    <section className="be-parte">
      <div className="be-parte__cabeza">
        <h3>
          <IconoDelArea area={area} tamano={20} />
          {AREA[area].nombre}
        </h3>
        <Enlace href={hrefDelArea(personaId, area)} className="be-boton be-boton--secundario be-boton--compacto">
          Abrir
          <Icono nombre="abrir" tamano={15} />
          <span className="visualmente-oculto">
            {' '}
            {AREA[area].nombre}. {SE_ABRE_EN_LA_ANTERIOR}
          </span>
        </Enlace>
      </div>
      <dl className="be-datos">
        {datos.map((d) => (
          <Dato key={d.nombre} {...d} />
        ))}
      </dl>
    </section>
  );
}

/** Los que no dan acceso: qué área, para qué y en qué quedó. Los activos ya se ven arriba, cada uno con lo suyo. */
function Vinculos({ persona: p, hoy, zona }: { persona: Persona; hoy: string; zona: string }) {
  const sinAcceso = p.vinculos.filter((v) => !v.conAcceso);
  if (sinAcceso.length === 0) return null;
  return (
    <section className="be-parte">
      <h3>{p.areas.length > 0 ? 'Otros vínculos' : 'Sus vínculos'}</h3>
      <ul className="be-por-hacer">
        {sinAcceso.map((v) => (
          <li key={v.relationshipId}>
            <p>
              <strong>{v.area}</strong>
              <small>
                {v.finalidad} · {[v.estado, v.detalle].filter(Boolean).join(' · ').toLowerCase()} · aceptado el {elDiaDe(v.desde, hoy, zona)}
              </small>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
