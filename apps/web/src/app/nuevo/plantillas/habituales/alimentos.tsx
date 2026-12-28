'use client';

/** Tus alimentos habituales: una marca, como la de los ejercicios. Cada uno con el dibujo de su grupo y lo que trae cada 100. */
import { COPY_MIS_ALIMENTOS, iconoDelAlimento, type Composicion, type ElementoDeCatalogo, type NombreDeIcono } from '@be/domain';
import { useState } from 'react';
import { Enlace } from '../../../../components/enlace';
import { Icono } from '../../../../components/icono';
import { hrefDeAlimentos, SIN_FILTROS } from '../../alimentos/lectura';
import type { LosAlimentos } from '../../datos/comidas';
import type { LoMarcado } from '../../datos/habituales';
import { textoDelPorQue, type SesionPerdida } from '../../datos/usar-estante';
import type { AvisoDeLaPagina } from '../../piezas/aviso';
import { Falla } from '../../piezas/falla';
import { siNoEspera } from '../../piezas/si-no-espera';
import { useSeguirEnLaLista } from '../../piezas/usar-seguir';
import { ConLetras } from '../comidas/instrumentos';
import { conSuUnidad } from '../comidas/lectura';
import { AgregarAlimentos } from './agregar';
import { RenglonesQueVienen } from './guardados';
import { cadaCien, conSuNombre } from './lectura';

const LOS_TUYOS = hrefDeAlimentos({ ...SIN_FILTROS, de: 'tuyos' });

interface AlimentosTuyos {
  readonly token: string;
  readonly sesionPerdida: SesionPerdida;
  readonly marcado: LoMarcado<ElementoDeCatalogo>;
  readonly alimentos: LosAlimentos;
  /** Los que llevan tus comidas habituales: se proponen al agregar. */
  readonly deTusComidas: readonly string[];
  readonly avisar: (a: AvisoDeLaPagina) => void;
}

export function AlimentosHabituales({ marcado, alimentos, deTusComidas, avisar, ...cuenta }: AlimentosTuyos) {
  const { lectura, releer, enCurso, quitar, agregar } = marcado;
  const { seccion, seguirEn } = useSeguirEnLaLista();
  const [agregando, setAgregando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lista = lectura.tipo === 'lista' ? lectura.valor : null;

  const volver = async (a: ElementoDeCatalogo, lugar: number) => {
    const r = await agregar(a, lugar);
    if (r && 'noSePudo' in r) setError(conSuNombre(a.name, r.noSePudo));
    else if (r) avisar({ texto: `«${a.name}» está de nuevo entre tus habituales.` });
  };
  const sacar = async (a: ElementoDeCatalogo) => {
    setError(null);
    const r = await quitar(a);
    if (!r) return;
    if ('noSePudo' in r) return setError(conSuNombre(a.name, r.noSePudo));
    seguirEn(r.lugar);
    avisar({ texto: `Quitaste «${a.name}» de tus habituales.`, accion: { texto: 'Deshacer', alTocar: () => void volver(a, r.lugar) } });
  };

  return (
    <section ref={seccion} className="be-seccion" aria-labelledby="titulo-de-los-alimentos">
      <div className="be-seccion__cabeza">
        <div className="be-seccion__titulo">
          <h2 id="titulo-de-los-alimentos" tabIndex={-1}>
            Alimentos
          </h2>
          <p className="be-nota">Salen primero cuando buscás un alimento para un plan. {COPY_MIS_ALIMENTOS.dondeSeCorrigen} «Mis alimentos».</p>
        </div>
        <div className="be-seccion__acciones">
          <Enlace href={LOS_TUYOS} className="be-boton be-boton--secundario">
            {COPY_MIS_ALIMENTOS.irAMisAlimentos}
          </Enlace>
          <button type="button" className="be-boton be-boton--secundario" disabled={!lista} aria-haspopup="dialog" onClick={() => setAgregando(true)}>
            <Icono nombre="mas" tamano={18} />
            Agregar<span className="visualmente-oculto"> alimentos</span>
          </button>
        </div>
      </div>
      {error ? <Falla texto={error} alCerrar={() => setError(null)} /> : null}
      {lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(lectura.motivo, 'tus alimentos habituales')} reintentar={releer} /> : null}
      {lectura.tipo === 'cargando' ? <RenglonesQueVienen que="los alimentos" /> : null}
      {lista && lista.length === 0 ? <p className="be-vacio">Todavía no marcaste ninguno. Los que marques salen primero al armar una comida.</p> : null}
      {lista && lista.length > 0 ? (
        <ul className="be-alimentos">
          {lista.map((a) => (
            <li key={a.catalogItemId}>
              <LoQueTrae nombre={a.name} composicion={a.composition} icono={iconoDelAlimento(alimentos.delCatalogo(a.catalogItemId)?.foodGroup)} />
              <button type="button" className="be-redondo" data-seguir aria-label={`Quitar «${a.name}» de tus habituales`} {...siNoEspera(enCurso.has(a.catalogItemId), () => void sacar(a))}>
                <Icono nombre="cerrar" tamano={18} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {agregando ? <AgregarAlimentos {...cuenta} marcado={marcado} alimentos={alimentos} deTusComidas={deTusComidas} alCerrar={() => setAgregando(false)} /> : null}
    </section>
  );
}

/** El dibujo de su grupo, su nombre y lo que trae cada 100 g: «389 kcal · 17 P 66 C 7 G». */
export function LoQueTrae({ nombre, composicion, icono, origen = null }: { nombre: string; composicion: Composicion; icono: NombreDeIcono; /** De dónde sale el dato, donde se elige uno del catálogo. */ origen?: string | null }) {
  const { total, de } = cadaCien(composicion);
  return (
    <>
      <span className="be-plato__dibujo" aria-hidden="true">
        <Icono nombre={icono} tamano={18} />
      </span>
      <span className="be-alimento">
        <strong>{nombre}</strong>
        <span className="be-alimento__trae">
          <b>{conSuUnidad(total.energyKcal, 'energyKcal')}</b>
          <ConLetras de={(n) => total[n]} />
          <small>
            cada {de}
            {origen ? ` · ${origen}` : null}
          </small>
        </span>
      </span>
    </>
  );
}
