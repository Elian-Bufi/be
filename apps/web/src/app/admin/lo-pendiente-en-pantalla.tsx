'use client';

/**
 * Lo que espera una acción, en el inicio de la consola, arriba de la lista de profesionales (Dirección, 30/11). Seis
 * tarjetas (DL-210 sumó «Pedidos para ser profesional», que lleva a su sección en esta misma pantalla), cada una con su
 * cuenta y el enlace a su sección; la cuenta y sus reglas están en `lo-pendiente.ts`.
 * - **Cada tarjeta lee por su cuenta** y tiene su propio «Reintentar»: una falla no tapa a las demás.
 * - **Sin el segundo factor vigente, no se pide nada:** la puerta no dibuja el inicio y, por las dudas, las tarjetas
 *   tampoco leen.
 * - **«Profesionales esperando una decisión»** no cambia de pantalla: elige «Pendiente de revisión» en la lista de abajo,
 *   como «Ver las pendientes».
 */
import Link from 'next/link';
import { useCallback, useEffect, useId, useState } from 'react';
import { Icono } from '../../components/icono';
import { apiAdministrativa } from '../../lib/api-administrativa';
import { LISTA_INICIAL, useAdministracion } from '../../lib/sesion-administrativa';
import { cifraDeLoPendiente, contarDeAPaginas, COPY_LO_PENDIENTE as P, DE_A, PENDIENTES_DEL_INICIO, type ClaveDePendiente, type CuentaDeLoPendiente, type PendienteDelInicio } from './lo-pendiente';
import { alCambiarLosPedidosProfesionales, gruposDeAdministracion, irAPedidosProfesionales, seccionesAbiertas } from './secciones';

/** La dirección de cada sección. Restablecer el segundo factor no tiene tarjeta: da lo mismo si se ofrece. */
const HREF = new Map(gruposDeAdministracion(false).flatMap((g) => g.secciones.map((s) => [s.clave, s.href] as const)));

export function LoPendiente() {
  const id = useId();
  const { sesion } = useAdministracion();
  if (!sesion || !seccionesAbiertas(sesion.segundoFactor.state)) return null;
  return (
    <section className="lo-pendiente" aria-labelledby={`${id}-titulo`}>
      <p id={`${id}-titulo`} className="lo-pendiente__titulo">
        {P.titulo}
      </p>
      <ul className="lo-pendiente__tarjetas">
        {PENDIENTES_DEL_INICIO.map((p) => (
          <TarjetaDeLoPendiente key={p.clave} pendiente={p} />
        ))}
      </ul>
    </section>
  );
}

function TarjetaDeLoPendiente({ pendiente }: { pendiente: PendienteDelInicio }) {
  const id = useId();
  const { sesion, revisar, guardarLista } = useAdministracion();
  const token = sesion && seccionesAbiertas(sesion.segundoFactor.state) ? sesion.token : null;
  const [cuenta, setCuenta] = useState<CuentaDeLoPendiente>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  const contar = useCuenta(pendiente.clave);

  // DL-210: no habilitar un pedido en la sección de esta misma pantalla cambia la cuenta: se vuelve a leer.
  useEffect(() => (pendiente.clave === 'pedidos-profesionales' ? alCambiarLosPedidosProfesionales(() => setVuelta((n) => n + 1)) : undefined), [pendiente.clave]);

  useEffect(() => {
    if (!token) return;
    let vigente = true;
    setCuenta({ tipo: 'cargando' });
    void contar(token).then((r) => {
      if (!vigente) return;
      if (r.tipo === 'lista') return setCuenta(r);
      // La sesión que ya no sirve (o el segundo factor que venció) la atiende la consola; lo demás, «No se pudo leer».
      if (revisar(r.respuesta)) return;
      setCuenta({ tipo: 'falla' });
    });
    return () => {
      vigente = false;
    };
  }, [token, contar, revisar, vuelta]);

  const cifra = `${id}-cifra`;
  const enlace =
    pendiente.clave === 'profesionales' ? (
      <button
        type="button"
        className="tarjeta-pendiente__enlace"
        aria-describedby={cifra}
        onClick={() => {
          guardarLista({ ...LISTA_INICIAL, situacion: 'PENDING_REVIEW' });
          const lista = document.querySelector<HTMLElement>('.lista-administrativa .metadatos');
          lista?.scrollIntoView({ block: 'center' });
          lista?.focus({ preventScroll: true });
        }}
      >
        {pendiente.nombre}
      </button>
    ) : pendiente.clave === 'pedidos-profesionales' ? (
      // DL-210: la sección está en esta misma pantalla, encima de la lista; la tarjeta la lleva a la vista.
      <button type="button" className="tarjeta-pendiente__enlace" aria-describedby={cifra} onClick={irAPedidosProfesionales}>
        {pendiente.nombre}
      </button>
    ) : (
      <Link className="tarjeta-pendiente__enlace" href={`${HREF.get(pendiente.seccion) ?? '/admin'}${pendiente.consulta ?? ''}`} aria-describedby={cifra}>
        {pendiente.nombre}
      </Link>
    );

  return (
    <li
      className="tarjeta-pendiente"
      data-lo-pendiente={pendiente.clave}
      data-sin-pendientes={cuenta.tipo === 'lista' && cuenta.completa && cuenta.n === 0 ? '' : undefined}
      aria-busy={cuenta.tipo === 'cargando'}
    >
      {cuenta.tipo === 'falla' ? (
        <p id={cifra} className="tarjeta-pendiente__falla">
          <Icono nombre="sin-conexion" tamano={18} />
          {P.noSePudo}
        </p>
      ) : (
        <p id={cifra} className="tarjeta-pendiente__cifra cifra">
          {cifraDeLoPendiente(cuenta)}
          {cuenta.tipo === 'cargando' ? <span className="visualmente-oculto">{P.leyendo}</span> : null}
        </p>
      )}
      <p className="tarjeta-pendiente__nombre">
        {enlace}
        <Icono nombre="derecha" tamano={18} />
      </p>
      <p className="tarjeta-pendiente__detalle nota">{pendiente.detalle}</p>
      {cuenta.tipo === 'falla' ? (
        <button type="button" className="boton boton--secundario boton--compacto tarjeta-pendiente__reintentar" aria-label={`${P.reintentar}: ${pendiente.nombre}`} onClick={() => setVuelta((n) => n + 1)}>
          <Icono nombre="actualizar" tamano={18} />
          {P.reintentar}
        </button>
      ) : null}
    </li>
  );
}

/**
 * Cómo se cuenta cada tarjeta, con el mismo filtro que su pantalla abre por omisión. Los profesionales se cuentan con el
 * total que ya da la lista (`totals.matching`), en una sola lectura de una fila.
 */
function useCuenta(clave: ClaveDePendiente) {
  return useCallback(
    (token: string) => {
      switch (clave) {
        case 'pedidos':
          return contarDeAPaginas((cursor) => apiAdministrativa.pedidosDeDerechos(token, { state: 'RECEIVED', limit: DE_A, ...(cursor ? { cursor } : {}) }));
        case 'incidencias':
          return contarDeAPaginas((cursor) => apiAdministrativa.incidencias(token, { states: ['OPEN', 'IN_PROGRESS'], limit: DE_A, ...(cursor ? { cursor } : {}) }));
        case 'alimentos':
          return contarDeAPaginas((cursor) => apiAdministrativa.alimentosParaRevisar(token, { state: 'PENDING', limit: DE_A, ...(cursor ? { cursor } : {}) }));
        case 'recetario':
          return contarDeAPaginas((cursor) => apiAdministrativa.propuestasAlRecetario(token, { state: 'PENDING', limit: DE_A, ...(cursor ? { cursor } : {}) }));
        case 'pedidos-profesionales':
          return contarDeAPaginas((cursor) => apiAdministrativa.pedidosParaSerProfesional(token, { limit: DE_A, ...(cursor ? { cursor } : {}) }));
        case 'profesionales':
          return apiAdministrativa.consultarProfesionales(token, { situation: 'PENDING_REVIEW', limit: 1 }).then((r) =>
            r.ok ? ({ tipo: 'lista', n: r.datos.totals.matching, completa: true } as const) : ({ tipo: 'falla', respuesta: r } as const),
          );
      }
    },
    [clave],
  );
}
