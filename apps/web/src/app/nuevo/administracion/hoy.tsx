'use client';

/**
 * Hoy: todo lo que espera a Administración, en una sola cola y resuelto desde acá (`cola.ts` dice en qué orden).
 * - **Se abre en el lugar:** cada cosa abre la misma ventana que en su sección, y al resolverla se sigue con la que viene.
 * - **Si una parte no se pudo leer** se dice cuál, y las demás se ven igual: una cola corta no puede parecer una cola vacía.
 * - Al costado, cuántas cuentas hay en cada área. Son solo cantidades: nunca quiénes.
 */
import { fechaCivil, numero } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { diaEnUnaFrase } from '../../../lib/formato';
import { cuantasHay, useLoQueEspera } from '../datos/administracion';
import { textoDelPorQue } from '../datos/usar-estante';
import { Falla } from '../piezas/falla';
import { Pastillas } from '../piezas/pastillas';
import { useAlVolver } from '../piezas/usar-al-volver';
import { useEnLaDireccion } from '../piezas/usar-en-la-direccion';
import { armarLaCola, enCifra, queDiceLaClave, TIPO, TIPOS, ZONA } from './cola';
import { CuentasPorArea } from './cuentas-por-area';
import { EN_HOY } from './direccion';
import { IncidenciaAbierta } from './incidencias/una-incidencia';
import { PedidoDeDatosAbierto } from './pedidos-de-datos/un-pedido';
import { Renglon, RenglonesQueVienen } from './piezas';
import { FichaAbierta } from './profesionales/ficha';
import { PedidoParaSerloAbierto } from './profesionales/un-pedido';

const NADA = { filas: [], n: { n: 0, alMenos: false } } as const;

export function Hoy() {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_HOY, useSearchParams());
  const espera = useLoQueEspera();
  const [ahora, setAhora] = useState(() => new Date().toISOString());
  const hoy = fechaCivil(ahora, ZONA);
  // Con la página abierta de un día para el otro, los plazos se dicen desde hoy.
  useAlVolver(() => setAhora(new Date().toISOString()));
  const { datos, 'quiere-serlo': quierenSerlo, area, incidencia, alimentos, recetas } = espera;
  const cola = useMemo(
    () =>
      armarLaCola(
        {
          datos: datos.lectura.tipo === 'lista' ? datos.lectura.valor.filas : NADA.filas,
          quierenSerlo: quierenSerlo.lectura.tipo === 'lista' ? quierenSerlo.lectura.valor.filas : NADA.filas,
          areas: area.lectura.tipo === 'lista' ? area.lectura.valor.filas : NADA.filas,
          incidencias: incidencia.lectura.tipo === 'lista' ? incidencia.lectura.valor.filas : NADA.filas,
          alimentos: cuantasHay(alimentos) ?? NADA.n,
          recetas: cuantasHay(recetas) ?? NADA.n,
        },
        hoy,
      ),
    [datos, quierenSerlo, area, incidencia, alimentos, recetas, hoy],
  );
  const leyendo = TIPOS.some((t) => espera[t].lectura.tipo === 'cargando');
  const conFalla = TIPOS.filter((t) => espera[t].lectura.tipo === 'falla');
  const deAntes = TIPOS.filter((t) => {
    const { lectura } = espera[t];
    return lectura.tipo === 'lista' && lectura.sinActualizar !== undefined;
  });
  const hayDe = TIPOS.filter((t) => cola.some((c) => c.tipo === t));
  const tipo = filtros.tipo && hayDe.includes(filtros.tipo) ? filtros.tipo : null;
  const aLaVista = tipo ? cola.filter((c) => c.tipo === tipo) : cola;
  const loAbierto = queDiceLaClave(abierto);
  const enPalabras = diaEnUnaFrase(ahora);
  return (
    <>
      <header className="be-cabeza">
        <h1>Hoy</h1>
        <p className="be-nota">{enPalabras.charAt(0).toUpperCase() + enPalabras.slice(1)}</p>
      </header>
      {conFalla.map((t) => {
        const { lectura, releer } = espera[t];
        return lectura.tipo === 'falla' ? <Falla key={t} texto={textoDelPorQue(lectura.motivo, TIPO[t].noLeido)} reintentar={releer} /> : null;
      })}
      {deAntes.length > 0 ? <Falla texto="No se pudo actualizar todo: hay cosas de la última vez que se leyó." reintentar={() => deAntes.forEach((t) => espera[t].releer())} /> : null}
      <div className="be-admin-hoy">
        <section aria-labelledby="lo-que-espera">
          <h2 id="lo-que-espera" tabIndex={-1}>
            {leyendo ? 'Por resolver' : aLaVista.length === 0 ? (conFalla.length > 0 ? 'De lo que se pudo leer, no hay nada por resolver' : 'No hay nada por resolver') : `${numero(aLaVista.length)} por resolver`}
          </h2>
          {leyendo ? (
            <RenglonesQueVienen cuantos={8} />
          ) : (
            <>
              {hayDe.length > 1 ? (
                <Pastillas
                  etiqueta="Qué se mira"
                  opciones={hayDe.map((t) => {
                    const deEse = cola.filter((c) => c.tipo === t).length;
                    return { valor: t, texto: TIPO[t].texto, dice: t === 'alimentos' || t === 'recetas' ? enCifra(cuantasHay(espera[t]) ?? NADA.n) : numero(deEse), deQue: 'por resolver' };
                  })}
                  elegidas={tipo ? [tipo] : []}
                  alTocar={(t) => filtrar((f) => ({ tipo: f.tipo === t ? null : t }))}
                />
              ) : null}
              {aLaVista.length > 0 ? (
                <ul className="be-admin-renglones">
                  {aLaVista.map((c) => (
                    <Renglon key={c.clave} cosa={c} abierto={c.clave === abierto} alAbrir={abrir} />
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </section>
        <CuentasPorArea />
      </div>
      {loAbierto?.tipo === 'datos' ? <PedidoDeDatosAbierto id={loAbierto.id} lista={datos} hoy={hoy} alCerrar={cerrar} /> : null}
      {loAbierto?.tipo === 'quiere-serlo' ? <PedidoParaSerloAbierto id={loAbierto.id} lista={quierenSerlo} hoy={hoy} alCerrar={cerrar} /> : null}
      {loAbierto?.tipo === 'area' ? <FichaAbierta id={loAbierto.id} alCerrar={cerrar} /> : null}
      {loAbierto?.tipo === 'incidencia' ? <IncidenciaAbierta id={loAbierto.id} hoy={hoy} alCerrar={cerrar} /> : null}
    </>
  );
}
