'use client';

/**
 * WP-SUSCRIPCIONES (DL-206) · «Cuentas y permisos» en la consola de Administración:
 * - **Cuentas por rol** (API-SUS-15): profesionales, personas y Administración, con el total, las altas del mes y las
 *   activas en 30 días. Una cuenta cuenta en un solo rol; las cerradas, en ninguno.
 * - **Habilitaciones por área:** la matriz profesional × área con la situación de cada una, la misma de la lista y la ficha
 *   (API-ADM-10, reutilizada tal cual, de a 20), con la suscripción de cada profesional al lado (API-SUS-10 con sus ids).
 *   La suscripción no cambia la habilitación: son dos cosas aparte (SUS-D01).
 */
import {
  ALCANCES,
  COPY,
  COPY_ADMINISTRACION,
  COPY_COMERCIAL_EN_ADMINISTRACION as K,
  ETIQUETA_DE_ALCANCE,
  nombreDelPlan,
  type ListaAdministrativaDeSuscripcionesResponse,
  type ListaDeProfesionalesResponse,
  type ResumenDeCuentasResponse,
} from '@be/domain';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import { ChipDeEstado } from '../../../components/estado-de-suscripcion';
import { BloqueDeEstado, Cargando } from '../../../components/estados';
import { EncabezadoConAyuda } from '../../../components/explicacion-a-pedido';
import { Icono } from '../../../components/icono';
import { apiAdministrativa } from '../../../lib/api-administrativa';
import { useAdministracion } from '../../../lib/sesion-administrativa';
import { Situacion } from '../situacion';

type Suscripcion = ListaAdministrativaDeSuscripcionesResponse['data'][number];
const C = K.cuentas;

export function CuentasYPermisos() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [cuentas, setCuentas] = useState<ResumenDeCuentasResponse['data'] | 'falla' | null>(null);
  useEffect(() => {
    if (!token) return;
    void apiAdministrativa.resumenDeCuentas(token).then((r) => {
      if (r.ok) return setCuentas(r.datos.data);
      if (!revisar(r)) setCuentas('falla');
    });
  }, [token, revisar]);
  return (
    <div className="cuentas-y-permisos" data-cuentas-y-permisos>
      <h1>{C.titulo}</h1>
      <p className="bajada">{C.bajada}</p>
      <section className="comercial__seccion" aria-labelledby={`${id}-cuentas`} data-cuentas-por-rol>
        <EncabezadoConAyuda nivel={2} id={`${id}-cuentas`} titulo="Cuentas por rol" nombre="Cómo se cuentan las cuentas" como="div" ayuda={<p>{C.ayuda}</p>} />
        {cuentas === null ? <Cargando /> : null}
        {cuentas === 'falla' ? <BloqueDeEstado tipo="error" icono="aviso" titulo="No pudimos cargar las cuentas" rol="alert">{COPY.noDisponible}</BloqueDeEstado> : null}
        {cuentas && cuentas !== 'falla' ? (
          <>
            <div className="desplazable-x">
              <table className="tabla comercial-tabla">
                <caption className="visualmente-oculto">Cuentas por rol, {cuentas.month.label}</caption>
                <thead>
                  <tr>
                    <th scope="col">Rol</th>
                    <th scope="col">{C.total}</th>
                    <th scope="col">{C.altas}</th>
                    <th scope="col">{C.activas}</th>
                  </tr>
                </thead>
                <tbody>
                  {cuentas.roles.map((r) => (
                    <tr key={r.role} data-rol={r.role}>
                      <th scope="row">{C.rol[r.role]}</th>
                      <td data-etiqueta={C.total}>{r.total}</td>
                      <td data-etiqueta={C.altas}>{r.newThisMonth}</td>
                      <td data-etiqueta={C.activas}>{r.activeLast30Days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {cuentas.closedAccounts > 0 ? <p className="nota">{C.cerradas(cuentas.closedAccounts)}</p> : null}
          </>
        ) : null}
      </section>
      <Matriz />
    </div>
  );
}

function Matriz() {
  const id = useId();
  const { sesion, revisar } = useAdministracion();
  const token = sesion?.token ?? null;
  const [cursores, setCursores] = useState<readonly (string | null)[]>([null]);
  const [pagina, setPagina] = useState<{ datos: ListaDeProfesionalesResponse; suscripciones: ReadonlyMap<string, Suscripcion> } | 'falla' | null>(null);
  const cursor = cursores[cursores.length - 1] ?? null;
  useEffect(() => {
    if (!token) return;
    let vigente = true;
    setPagina(null);
    void (async () => {
      const r = await apiAdministrativa.consultarProfesionales(token, { ...(cursor ? { cursor } : {}), limit: 20 });
      if (!vigente) return;
      if (!r.ok) return void (revisar(r) || setPagina('falla'));
      const ids = r.datos.data.map((p) => p.professionalId);
      const s = ids.length > 0 ? await apiAdministrativa.consultarSuscripciones(token, { professionalIds: ids, limit: 50 }) : null;
      if (!vigente) return;
      if (s && !s.ok) return void (revisar(s) || setPagina('falla'));
      // De cada profesional, la vigente (pendiente, activa o pausada); si no tiene, ninguna: está en el plan gratuito.
      const porProfesional = new Map<string, Suscripcion>();
      for (const x of s?.ok ? s.datos.data : []) if (['PENDING', 'ACTIVE', 'PAUSED'].includes(x.state) && !porProfesional.has(x.professional.professionalId)) porProfesional.set(x.professional.professionalId, x);
      setPagina({ datos: r.datos, suscripciones: porProfesional });
    })();
    return () => {
      vigente = false;
    };
  }, [token, cursor, revisar]);
  const L = COPY_ADMINISTRACION.lista;
  return (
    <section className="comercial__seccion" aria-labelledby={`${id}-permisos`} data-matriz-de-permisos>
      <EncabezadoConAyuda nivel={2} id={`${id}-permisos`} titulo={C.permisos} nombre="Qué dice la matriz" como="div" ayuda={<p>{C.permisosAyuda}</p>} />
      {pagina === null ? <Cargando /> : null}
      {pagina === 'falla' ? <BloqueDeEstado tipo="error" icono="aviso" titulo="No pudimos cargar los profesionales" rol="alert">{COPY.noDisponible}</BloqueDeEstado> : null}
      {pagina && pagina !== 'falla' ? (
        <>
          <p className="metadatos" role="status">
            {L.coinciden(pagina.datos.totals.matching)}
            {cursores.length > 1 || pagina.datos.page.hasMore ? ` · ${L.pagina(cursores.length)}` : ''}
          </p>
          <div className="desplazable-x">
            <table className="tabla tabla--profesionales comercial-tabla--matriz">
              <thead>
                <tr>
                  <th scope="col">{L.profesional}</th>
                  {ALCANCES.map((a) => (
                    <th key={a} scope="col">
                      {ETIQUETA_DE_ALCANCE[a]}
                    </th>
                  ))}
                  <th scope="col">{C.suscripcion}</th>
                  <th scope="col">
                    <span className="visualmente-oculto">{L.abrir}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagina.datos.data.map((p) => {
                  const s = pagina.suscripciones.get(p.professionalId);
                  return (
                    <tr key={p.professionalId} data-profesional={p.professionalId}>
                      <th scope="row" className="profesional-de-la-lista">
                        <span className="profesional-de-la-lista__nombre">{p.displayName}</span>
                        <span className="nota">{p.email ?? L.sinCorreo}</span>
                      </th>
                      {ALCANCES.map((a) => {
                        const area = p.scopes.find((x) => x.scope === a);
                        return (
                          <td key={a} data-etiqueta={ETIQUETA_DE_ALCANCE[a]}>
                            {area ? <Situacion situacion={area.situation} /> : null}
                          </td>
                        );
                      })}
                      <td data-etiqueta={C.suscripcion} data-suscripcion-del-profesional>
                        {s ? (
                          <Link className="suscripcion-en-la-matriz" href={`/admin/commercial?vista=suscripciones&id=${encodeURIComponent(s.subscriptionId)}`}>
                            <ChipDeEstado estado={s.state} />
                            <span className="nota">{nombreDelPlan(s)}</span>
                          </Link>
                        ) : (
                          <span className="chip-de-estado chip-de-estado--gratuito">
                            <Icono nombre="acceso" tamano={15} />
                            {C.planGratuito}
                          </span>
                        )}
                      </td>
                      <td>
                        <Link className="boton boton--secundario boton--compacto" href={`/admin/professional?id=${encodeURIComponent(p.professionalId)}`}>
                          {L.abrir}
                          <span className="visualmente-oculto"> de {p.displayName}</span>
                          <Icono nombre="derecha" tamano={18} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {cursores.length > 1 || pagina.datos.page.hasMore ? (
            <nav aria-label={L.paginacion} className="paginacion">
              <button type="button" className="boton boton--secundario boton--compacto" disabled={cursores.length === 1} onClick={() => setCursores((c) => c.slice(0, -1))}>
                <Icono nombre="izquierda" tamano={18} />
                {L.anterior}
              </button>
              <span className="nota">{L.pagina(cursores.length)}</span>
              <button type="button" className="boton boton--secundario boton--compacto" disabled={!pagina.datos.page.hasMore || !pagina.datos.page.nextCursor} onClick={() => setCursores((c) => [...c, pagina.datos.page.nextCursor])}>
                {L.siguiente}
                <Icono nombre="derecha" tamano={18} />
              </button>
            </nav>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
