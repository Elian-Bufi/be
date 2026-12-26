'use client';

/**
 * La cabeza de la ficha: quién es, lo que se puede hacer desde cualquier pestaña y las pestañas. A 1480 entra en dos renglones, como en
 * la maqueta: lo que se mira empieza arriba.
 * - **Un solo botón lleno,** el del momento (`momento.ts`); con todo al día, o ya estando ahí, ninguno.
 * - Si lo que comparte no entra al lado del nombre, va debajo: el nombre no se corta.
 */
import { usePathname, useSearchParams } from 'next/navigation';
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { Retrato } from '../../../../../components/retrato';
import { SegmentoDePaginas, useLoQueSigue } from '../../../piezas/segmento';
import { AREA, AREAS, elDiaDe, RUTA_DE_PERSONAS } from '../../lectura';
import type { ElContexto } from '../contexto/usar-contexto';
import { hrefDeFicha, PESTANAS, pestanaDe, vistaDe } from '../rutas';
import { useFicha } from '../usar-ficha';
import { Mas } from './mas';
import { botonDelMomento, yaEstaAhi } from './momento';

export function Cabeza({ contexto }: { contexto: ElContexto }) {
  const ruta = usePathname();
  const parametros = useSearchParams();
  const { persona: p, areas, hoy, zona, tablero, abrir } = useFicha();
  const pestana = pestanaDe(ruta);
  const vista = vistaDe(pestana, parametros.get('vista'));
  // Cuáles son lo dicen las pestañas, abajo: acá, cuántas. Con el nombre de dos, el renglón se partía.
  const deQue = areas.length === AREAS.length ? 'Comparte las tres áreas' : areas.length === 2 ? 'Comparte dos áreas' : areas[0] ? `Comparte ${AREA[areas[0]].nombre}` : null;
  const momento = botonDelMomento(tablero.domains, hoy, p.identityId);
  const pestanas = PESTANAS.filter((x) => x.area === null || areas.includes(x.area));
  // En el teléfono no entran todas: la que se mira queda a la vista y se dice si hay más para algún lado.
  const sigue = useLoQueSigue<HTMLElement>(pestana.clave, pestanas.map((x) => x.clave).join());
  return (
    <header className="be-ficha">
      <div className="be-ficha__alto">
        <div className="be-ficha__quien" data-recorrido="ficha-persona">
          <Enlace href={RUTA_DE_PERSONAS} className="be-redondo" aria-label="Volver a Personas">
            <Icono nombre="volver" />
          </Enlace>
          <Retrato nombre={p.nombre} identidad={p.identityId} tamano="grande" />
          <div className="be-ficha__nombre">
            <h1>{p.nombre}</h1>
            <p className="be-nota">{[p.conReferencia ? p.referencia : null, [deQue, p.conVosDesde ? `desde el ${elDiaDe(p.conVosDesde, hoy, zona)}` : null].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="be-ficha__acciones">
          <button type="button" className="be-boton be-boton--secundario" data-recorrido="ficha-contexto" aria-expanded={contexto.ver !== null} aria-keyshortcuts="Alt+C" onClick={() => (contexto.ver ? contexto.cerrar() : contexto.abrir())}>
            Contexto
          </button>
          {areas.length > 0 ? (
            <button type="button" className="be-boton be-boton--secundario" data-recorrido="ficha-pedir" aria-haspopup="dialog" onClick={() => abrir({ que: 'pedir', ...(pestana.area ? { area: pestana.area } : {}) })}>
              Pedir información
            </button>
          ) : null}
          {momento && !yaEstaAhi(momento.href, ruta, parametros) ? (
            <Enlace href={momento.href} className="be-boton" data-recorrido="ficha-momento">
              <Icono nombre={momento.icono} tamano={18} />
              {momento.texto}
            </Enlace>
          ) : null}
          <div data-recorrido="ficha-mas">
            <Mas />
          </div>
        </div>
      </div>
      <div className="be-ficha__donde">
        <nav {...sigue} className="be-ficha__pestanas" aria-label="La ficha" data-recorrido="ficha-pestanas">
          {pestanas.map((x) => (
            <Enlace key={x.clave} href={hrefDeFicha(p.identityId, x.clave)} aria-current={x.clave === pestana.clave ? 'page' : undefined}>
              {x.texto}
            </Enlace>
          ))}
        </nav>
        {vista && (pestana.area === null || areas.includes(pestana.area)) ? <SegmentoDePaginas etiqueta={`Qué mirar de ${pestana.texto}`} paginas={pestana.vistas.map((v) => ({ href: hrefDeFicha(p.identityId, pestana.clave, v.clave), texto: v.texto }))} actual={hrefDeFicha(p.identityId, pestana.clave, vista)} /> : null}
      </div>
    </header>
  );
}
