'use client';

/**
 * Tomas y medidas: cada medida de una persona, toma por toma. Se puede mirar en el tiempo, en números o en el cuerpo, y de a una
 * familia; desde las tres se abre una toma.
 */
import { Enlace } from '../../../../../components/enlace';
import { Icono } from '../../../../../components/icono';
import { SE_ABRE_EN_LA_ANTERIOR } from '../../../marco/secciones';
import { Segmento } from '../../../piezas/segmento';
import { useFicha } from '../usar-ficha';
import { EnElCuerpo } from './en-el-cuerpo';
import { EnElTiempo } from './en-el-tiempo';
import { EnNumeros } from './en-numeros';
import { FAMILIA, FAMILIAS, FORMA, FORMAS, hrefDeLaLamina, hrefDeTomaNueva, lasDe, type Familia } from './lectura';
import type { LoLeido, QueSeMira } from './usar-lo-leido';

export function Tomas({ leido, mira }: { leido: LoLeido; mira: QueSeMira }) {
  const { id } = useFicha();
  const { forma } = mira.filtros;
  const hay = FAMILIAS.filter((f) => f !== 'basicas' && lasDe(leido.medidas, f).length > 0);
  // Lo que pide la dirección puede no estar en sus tomas: ahí se muestran todas.
  const familia = mira.filtros.familia !== null && hay.includes(mira.filtros.familia) ? mira.filtros.familia : null;
  const medidas = lasDe(leido.medidas, familia);
  return (
    <>
      <div className="be-antropo__barra">
        <Segmento etiqueta="Cómo mirarlas" valor={forma} opciones={FORMAS.map((f) => ({ valor: f, texto: FORMA[f] }))} alElegir={(v) => mira.filtrar((f) => ({ ...f, forma: v }))} />
        {forma !== 'cuerpo' && hay.length > 1 ? (
          <Segmento<Familia | 'todas'>
            etiqueta="Qué medidas"
            valor={familia ?? 'todas'}
            opciones={[{ valor: 'todas', texto: 'Todas' }, ...hay.map((f) => ({ valor: f, texto: f === 'calculos' ? 'Calculado' : FAMILIA[f] }))]}
            alElegir={(v) => mira.filtrar((f) => ({ ...f, familia: v === 'todas' ? null : v }))}
          />
        ) : null}
        <div className="be-antropo__acciones">
          <Enlace href={hrefDeLaLamina(id)} className="be-boton be-boton--secundario">
            Armar la lámina
            <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
          </Enlace>
          <Enlace href={hrefDeTomaNueva(id)} className="be-boton">
            <Icono nombre="mas" tamano={18} />
            Nueva toma
            <span className="visualmente-oculto">. {SE_ABRE_EN_LA_ANTERIOR}</span>
          </Enlace>
        </div>
      </div>
      {forma === 'numeros' ? <EnNumeros leido={leido} medidas={medidas} mira={mira} /> : forma === 'cuerpo' ? <EnElCuerpo leido={leido} mira={mira} /> : <EnElTiempo leido={leido} medidas={medidas} mira={mira} />}
    </>
  );
}
