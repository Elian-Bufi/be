'use client';

/**
 * Las sesiones de la fase que se mira: cuál se arma, cuánto lleva y qué se le puede hacer. Una sesión nueva nace con su nombre y vacía;
 * copiarla a otra fase la deja al final de esa fase y se sigue mirando la copia.
 */
import { COMO_SE_ESTIMA_LA_DURACION, duracionEstimadaDeLaSesion, seHaceDeAUnLado } from '@be/domain';
import { useMemo } from 'react';
import { ExplicacionAPedido } from '../../../../components/explicacion-a-pedido';
import { Icono } from '../../../../components/icono';
import { MenuDeAcciones } from '../../../../components/menu-de-acciones';
import { COPY_DE_LOS_EDITORES as E } from '../../../pro/advisees/editar-la-estructura';
import { destinosDeLaSesion } from '../../../pro/advisees/training/copiar-a';
import { COPY_DESHACER } from '../../../pro/advisees/training/deshacer-del-editor';
import { Desplegable } from '../../piezas/desplegable';
import { Segmento } from '../../piezas/segmento';
import { agendaALaVista, conSuSesion, copiarSesionA, duplicarSesion, moverSesion, nombreDeSesion, quitarSesion, sesionesEn, sumarSesion, topeDeSesiones } from './cambios';
import { enUnaLista } from './bloques';
import { useMesa } from './contexto';
import { diasDe, diasEnPalabras } from './dias';
import { losQueEstanParaSubir } from './la-ultima-vez';

const nuevoId = () => crypto.randomUUID();

export function Sesiones() {
  const { borrador, lugar, mirar, fase, sesiones, sesion, cambiar, abrir, persona, nombreDe, loQueHizo, hoy } = useMesa();
  const { estado, citados } = borrador;
  const suben = useMemo(() => losQueEstanParaSubir(estado, lugar, citados, nombreDe, loQueHizo.veces, hoy).length, [estado, lugar, citados, nombreDe, loQueHizo.veces, hoy]);
  if (!fase) return null;
  const agenda = agendaALaVista(estado);
  const tope = topeDeSesiones(lugar);
  const entran = sesiones.length < tope;
  const semanas = fase.microcycles ?? [];
  return (
    <section className="be-mesaent__sesiones" aria-label="Las sesiones de la fase">
      {lugar.micro !== null ? (
        <Desplegable etiqueta="Qué semana" valor={String(lugar.micro)} opciones={semanas.map((m, n) => ({ valor: String(n), texto: m.label.trim() || `Semana ${n + 1}` }))} alElegir={(v) => mirar({ ...lugar, micro: Number(v), sesion: 0 })} />
      ) : null}
      {sesiones.length > 0 ? (
        <Segmento
          etiqueta="Qué sesión armás"
          valor={String(lugar.sesion)}
          opciones={sesiones.map((s, n) => ({ valor: String(n), texto: nombreDeSesion(s, n), detalle: diasEnPalabras(diasDe(agenda, s.sessionId)) || null }))}
          alElegir={(v) => mirar({ ...lugar, sesion: Number(v) })}
        />
      ) : null}
      {sesion ? <Acciones entran={entran} /> : null}
      {entran ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => cambiar((e) => sumarSesion(e, lugar, nuevoId))}>
          <Icono nombre="mas" tamano={18} />
          Sesión
        </button>
      ) : (
        <p className="be-nota">Llegaste al tope de {tope} sesiones.</p>
      )}
      {persona && sesiones.length > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'dias' })}>
          <Icono nombre="calendario" tamano={18} />
          Días
        </button>
      ) : null}
      {suben > 0 ? (
        <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={() => abrir({ que: 'subir' })}>
          <Icono nombre="arriba" tamano={18} />
          {suben} para subir
        </button>
      ) : null}
      <Minutos />
    </section>
  );

  function Acciones({ entran: cabe }: { entran: boolean }) {
    const nombre = nombreDeSesion(sesion!, lugar.sesion);
    const lleno = cabe ? null : `La fase ya tiene ${tope} sesiones, el máximo.`;
    const mover = (hacia: number) => cambiar((e) => moverSesion(e, lugar, hacia));
    return (
      <MenuDeAcciones
        conCartel={false}
        rotulo={`Más de la sesión «${nombre}»`}
        alineado="izquierda"
        acciones={[
          { clave: 'nombre', texto: 'Cambiar el nombre…', icono: <Icono nombre="a-mano" tamano={18} />, alElegir: () => abrir({ que: 'nombre' }) },
          { clave: 'duplicar', texto: 'Duplicar', detalle: persona ? 'La copia queda al lado, sin días' : 'La copia queda al lado', icono: <Icono nombre="duplicar" tamano={18} />, noSePuede: lleno, alElegir: () => cambiar((e) => duplicarSesion(e, lugar, nuevoId)) },
          ...destinosDeLaSesion(estado.bloques, { i: lugar.fase, j: lugar.micro }).map((g) => {
            const destino = { fase: g.i, micro: g.j, sesion: 0 };
            const llena = sesionesEn(estado.bloques, destino).length >= topeDeSesiones(destino);
            return {
              clave: `a-${g.i}-${g.j ?? ''}`,
              texto: `Copiar a «${g.nombre}»`,
              icono: <Icono nombre="duplicar" tamano={18} />,
              noSePuede: llena ? 'Ya tiene todas las sesiones que entran.' : null,
              alElegir: () => cambiar((e) => copiarSesionA(e, lugar, g, nuevoId) ?? e, { que: `Copiaste «${nombre}» a «${g.nombre}».` }),
            };
          }),
          { clave: 'antes', texto: 'Moverla antes', icono: <Icono nombre="izquierda" tamano={18} />, noSePuede: lugar.sesion === 0 ? E.yaEsElPrimero : null, alElegir: () => mover(lugar.sesion - 1) },
          { clave: 'despues', texto: 'Moverla después', icono: <Icono nombre="derecha" tamano={18} />, noSePuede: lugar.sesion === sesiones.length - 1 ? E.yaEsElUltimo : null, alElegir: () => mover(lugar.sesion + 1) },
          {
            clave: 'habitual',
            texto: 'Guardarla para otros planes…',
            detalle: 'Entera, o un bloque con algunos ejercicios',
            icono: <Icono nombre="habitual" tamano={18} />,
            noSePuede: sesion!.prescriptions.length === 0 ? 'Todavía no tiene ejercicios.' : null,
            alElegir: () => abrir({ que: 'guardar-habitual', ejercicio: null }),
          },
          { clave: 'quitar', texto: 'Quitar la sesión', icono: <Icono nombre="cerrar" tamano={18} />, alElegir: () => cambiar((e) => quitarSesion(e, lugar), { que: COPY_DESHACER.quitasteLaSesion(nombre) }) },
        ]}
      />
    );
  }
}

/** Cuánto lleva, con la cuenta a la vista: es una estimación de lo indicado, no algo que se midió. */
function Minutos() {
  const { sesion, lugar, nombreDe, cambiar } = useMesa();
  const d = sesion ? duracionEstimadaDeLaSesion(sesion) : null;
  if (!sesion || !d) return null;
  // Se hacen de a un lado y nadie dijo cómo se cuentan: el tiempo saldría corto.
  const sinDecir = new Set(sesion.prescriptions.filter((p) => !p.repetitionBasis && seHaceDeAUnLado(nombreDe(p.exerciseVersionId))).map((p) => p.exerciseVersionId));
  const porLado = () => cambiar((e) => conSuSesion(e, lugar, (s) => ({ ...s, prescriptions: s.prescriptions.map((p) => (!p.repetitionBasis && sinDecir.has(p.exerciseVersionId) ? { ...p, repetitionBasis: 'PER_SIDE' } : p)) })), { que: 'Ahora van por lado: el tiempo de sus series cuenta doble.' });
  const partes = [d.descansosMinutos > 0 ? `descansos ${d.descansosMinutos}` : null, d.seriesMinutos > 0 ? `series ${d.seriesMinutos}` : null, d.cardioMinutos > 0 ? `cardio ${d.cardioMinutos}` : null].filter(Boolean);
  return (
    <div className="be-mesaent__minutos">
      <p>
        <strong>≈ {d.totalMinutos} min</strong> {partes.join(' + ')}
      </p>
      <ExplicacionAPedido nombre="Cómo se estima el tiempo" como="div" lugar="esquina" conCartel={false}>
        <p className="nota">{COMO_SE_ESTIMA_LA_DURACION}</p>
        {d.seriesSinRepeticiones > 0 ? <p className="nota">{d.seriesSinRepeticiones === 1 ? 'Hay 1 serie sin repeticiones: no suma tiempo.' : `Hay ${d.seriesSinRepeticiones} series sin repeticiones: no suman tiempo.`}</p> : null}
        {sinDecir.size > 0 ? (
          <>
            <p className="nota">{enUnaLista([...sinDecir].map(nombreDe))}: de a un lado, pero sin decir que las repeticiones son por lado. Por ahora cuentan una sola vez.</p>
            <button type="button" className="be-boton be-boton--secundario be-boton--compacto" onClick={porLado}>
              Contar por lado
            </button>
          </>
        ) : null}
      </ExplicacionAPedido>
    </div>
  );
}
