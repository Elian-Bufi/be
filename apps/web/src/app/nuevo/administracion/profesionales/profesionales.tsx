'use client';

/**
 * Los profesionales de BE, y las cuentas que piden serlo. Dos listas que se miran por separado, con la misma cabeza.
 * - **Cada renglón dice cómo está en las tres áreas:** la palabra siempre, y el color la acompaña. Tocarlo abre su ficha al costado.
 * - **Se busca por nombre o correo,** en BE entero y no solo en lo que se ve. Lo que se escribe no va en la dirección: es de alguien.
 */
import { ALCANCES, COPY_ADMINISTRACION, ETIQUETA_DE_ALCANCE, fechaCivil, numero, SITUACIONES_DE_AREA, type Alcance, type ProfesionalDeLaLista, type SituacionDeArea } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Icono } from '../../../../components/icono';
import { Retrato } from '../../../../components/retrato';
import { cuantasHay, useProfesionales, useQuienesQuierenSerlo } from '../../datos/administracion';
import { Buscar } from '../../piezas/buscar';
import { Desplegable } from '../../piezas/desplegable';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { usePausa } from '../../piezas/usar-pausa';
import { claveDe, deQuienQuiereSerlo, queDiceLaClave, ZONA } from '../cola';
import { EN_PROFESIONALES, type FiltrosDeProfesionales } from '../direccion';
import { useAvisar } from '../marco';
import { ListaLeida, Renglon } from '../piezas';
import { IconoDelAlcance, Situacion } from '../situacion';
import { FichaAbierta } from './ficha';
import { Incorporar } from './incorporar';
import { PedidoParaSerloAbierto } from './un-pedido';

const L = COPY_ADMINISTRACION.lista;
const CUALQUIERA = 'cualquiera';
const UN_MOMENTO = 300;

export function Profesionales() {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_PROFESIONALES, useSearchParams());
  const avisar = useAvisar();
  const pedidos = useQuienesQuierenSerlo();
  const quieren = cuantasHay(pedidos);
  const [incorporando, setIncorporando] = useState(false);
  const hoy = fechaCivil(new Date().toISOString(), ZONA);
  const loAbierto = queDiceLaClave(abierto);
  const abrirLaFicha = (id: string) => abrir(claveDe('area', id));
  return (
    <>
      <header className="be-cabeza">
        <h1>{L.titulo}</h1>
        <Segmento
          etiqueta="Quiénes se miran"
          valor={filtros.quienes}
          opciones={[
            { valor: 'lo-son', texto: 'Todos' },
            { valor: 'quieren-serlo', texto: 'Quieren serlo', ...(quieren ? { cuantas: quieren.n, alMenos: quieren.alMenos } : {}) },
          ]}
          alElegir={(quienes) => filtrar(() => ({ quienes, area: null, situacion: null }))}
        />
        <div className="be-cabeza__acciones">
          <button type="button" className="be-boton" aria-haspopup="dialog" onClick={() => setIncorporando(true)}>
            <Icono nombre="mas" tamano={18} />
            {COPY_ADMINISTRACION.incorporacion.abrir}
          </button>
        </div>
      </header>
      {filtros.quienes === 'lo-son' ? (
        <LosQueLoSon filtros={filtros} alFiltrar={filtrar} abierta={loAbierto?.tipo === 'area' ? loAbierto.id : null} alAbrir={abrirLaFicha} />
      ) : (
        <ListaLeida lista={pedidos} que="quiénes quieren ser profesionales" vacio={<p className="be-vacio">No hay pedidos esperando.</p>}>
          {(filas) => (
            <ul className="be-admin-renglones">
              {filas.map((p) => (
                <Renglon key={p.requestId} cosa={{ ...deQuienQuiereSerlo(p, hoy), titulo: p.professionalName }} abierto={claveDe('quiere-serlo', p.requestId) === abierto} alAbrir={abrir} />
              ))}
            </ul>
          )}
        </ListaLeida>
      )}
      <p className="be-nota be-admin-al-pie">{COPY_ADMINISTRACION.noCertifica}</p>
      {loAbierto?.tipo === 'area' ? <FichaAbierta key={loAbierto.id} id={loAbierto.id} alCerrar={cerrar} /> : null}
      {loAbierto?.tipo === 'quiere-serlo' ? <PedidoParaSerloAbierto id={loAbierto.id} lista={pedidos} hoy={hoy} alCerrar={cerrar} alAbrirLaFicha={abrirLaFicha} /> : null}
      {incorporando ? (
        <Incorporar
          alCerrar={() => setIncorporando(false)}
          alIncorporar={(nuevo) => {
            setIncorporando(false);
            avisar({ texto: COPY_ADMINISTRACION.incorporacion.incorporado(nuevo.nombre), accion: { texto: 'Abrir su ficha', alTocar: () => abrirLaFicha(nuevo.id) } });
          }}
        />
      ) : null}
    </>
  );
}

function LosQueLoSon({ filtros, alFiltrar, abierta, alAbrir }: { filtros: FiltrosDeProfesionales; alFiltrar: (cambio: (f: FiltrosDeProfesionales) => FiltrosDeProfesionales) => void; abierta: string | null; alAbrir: (id: string) => void }) {
  const [texto, setTexto] = useState('');
  const buscado = usePausa(texto.trim(), UN_MOMENTO);
  const lista = useProfesionales(filtros.area, filtros.situacion, buscado);
  const cuantos = cuantasHay(lista);
  const conFiltros = filtros.area !== null || filtros.situacion !== null || buscado !== '';
  return (
    <>
      <div className="be-filtros be-filtros--juntos">
        <Buscar etiqueta={L.buscar} ayuda="Un nombre o un correo" texto={texto} alEscribir={setTexto} />
        <Segmento
          etiqueta="Qué área se mira"
          valor={filtros.area ?? CUALQUIERA}
          opciones={[{ valor: CUALQUIERA as Alcance | typeof CUALQUIERA, texto: 'Todas' }, ...ALCANCES.map((a) => ({ valor: a, texto: ETIQUETA_DE_ALCANCE[a], icono: <IconoDelAlcance alcance={a} /> }))]}
          alElegir={(a) => alFiltrar((f) => ({ ...f, area: a === CUALQUIERA ? null : a }))}
        />
        <Desplegable
          etiqueta={L.situacion}
          className={filtros.situacion ? 'be-desplegable--puesto' : ''}
          valor={filtros.situacion ?? CUALQUIERA}
          opciones={[{ valor: CUALQUIERA as SituacionDeArea | typeof CUALQUIERA, texto: 'Cualquier situación' }, ...SITUACIONES_DE_AREA.map((s) => ({ valor: s, texto: COPY_ADMINISTRACION.situacion[s] }))]}
          alElegir={(s) => alFiltrar((f) => ({ ...f, situacion: s === CUALQUIERA ? null : s }))}
        />
      </div>
      <p className="visualmente-oculto" role="status">
        {cuantos ? L.coinciden(cuantos.n) : ''}
      </p>
      <ListaLeida
        lista={lista}
        que={L.noLeida}
        vacio={
          <div className="be-vacio">
            <p>{conFiltros ? L.vacio : L.vacioSinFiltros}</p>
            {conFiltros ? (
              <button
                type="button"
                className="be-boton be-boton--secundario"
                onClick={() => {
                  setTexto('');
                  alFiltrar((f) => ({ ...f, area: null, situacion: null }));
                }}
              >
                {L.quitarFiltros}
              </button>
            ) : null}
          </div>
        }
      >
        {(filas) => (
          <section className="be-admin-gente" aria-labelledby="cuantos-profesionales">
            <div className="be-admin-gente__cabeza">
              <h2 id="cuantos-profesionales" tabIndex={-1}>
                {cuantos ? (cuantos.n === 1 ? '1 profesional' : `${numero(cuantos.n)} profesionales`) : ''}
              </h2>
              {ALCANCES.map((a) => (
                <span key={a} aria-hidden="true">
                  <IconoDelAlcance alcance={a} />
                  {ETIQUETA_DE_ALCANCE[a]}
                </span>
              ))}
            </div>
            <ul>
              {filas.map((p) => (
                <Fila key={p.professionalId} profesional={p} abierta={p.professionalId === abierta} alAbrir={alAbrir} />
              ))}
            </ul>
          </section>
        )}
      </ListaLeida>
    </>
  );
}

function Fila({ profesional: p, abierta, alAbrir }: { profesional: ProfesionalDeLaLista; abierta: boolean; alAbrir: (id: string) => void }) {
  return (
    <li className="be-admin-persona" data-abierto={abierta ? '' : undefined}>
      <button type="button" className="be-persona__abrir" aria-haspopup="dialog" onClick={() => alAbrir(p.professionalId)}>
        <Retrato nombre={p.displayName} identidad={p.professionalId} tamano="medio" />
        <strong>
          {p.displayName}
          <small>
            {p.email ?? L.sinCorreo}
            {p.accountState === 'OPERATIVA' ? '' : ` · ${COPY_ADMINISTRACION.cuentaEnPalabras[p.accountState]}`}
          </small>
        </strong>
      </button>
      {ALCANCES.map((alcance) => (
        <span key={alcance} className="be-admin-persona__area">
          <span className="be-admin-persona__cual">{ETIQUETA_DE_ALCANCE[alcance]}</span>
          <Situacion situacion={p.scopes.find((a) => a.scope === alcance)?.situation ?? 'NOT_PRESENTED'} />
        </span>
      ))}
      <Icono nombre="derecha" tamano={18} />
    </li>
  );
}
