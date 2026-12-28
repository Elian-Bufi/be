'use client';

/**
 * Las Plantillas de BE: los planes de Entrenamiento que ven todos los profesionales. Cada una con su tapa, igual que como la van a ver.
 * Se crean, se cambian por versiones, se retiran y se vuelven a ofrecer: nada se borra, y los planes que ya salieron de una no cambian.
 */
import { COPY_PLANTILLAS_DE_BE_EN_ADMINISTRACION as C, type PlantillaDeBeParaAdministrar } from '@be/domain';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { usePlantillasDeBe } from '../../datos/administracion';
import type { ParaDibujar } from '../../datos/plantillas';
import { Buscar } from '../../piezas/buscar';
import { EscalaDeSeries } from '../../piezas/matriz';
import { Segmento } from '../../piezas/segmento';
import { useEnLaDireccion } from '../../piezas/usar-en-la-direccion';
import { usePausa } from '../../piezas/usar-pausa';
import { leerPlantillaDeBe, renglonDeLaTapa } from '../../plantillas/lectura';
import { EsperaDelDibujo, Tapa } from '../../plantillas/tapa';
import { elAbierto } from '../catalogo';
import { CUALES_PLANTILLAS, EN_PLANTILLAS } from '../direccion';
import { useAvisar } from '../marco';
import { ListaLeida } from '../piezas';
import { useElCatalogo } from './del-catalogo';
import { EscribirPlantilla } from './escribir';
import { PlantillaDeBeAbierta } from './una';

const UN_MOMENTO = 300;
const CUALES = { ofrecidas: 'PUBLISHED', retiradas: 'WITHDRAWN', todas: 'ALL' } as const;

export function Plantillas() {
  const { filtros, abierto, abrir, filtrar, cerrar } = useEnLaDireccion(EN_PLANTILLAS, useSearchParams());
  const avisar = useAvisar();
  const [texto, setTexto] = useState('');
  const [nueva, setNueva] = useState(false);
  const buscado = usePausa(texto.trim(), UN_MOMENTO);
  const cuales = CUALES[filtros.cuales];
  const lista = usePlantillasDeBe(cuales, buscado);
  const catalogo = useElCatalogo();
  const clave = elAbierto('plantilla', abierto);
  return (
    <>
      <header className="be-cabeza">
        <h1>Plantillas</h1>
        <button type="button" className="be-boton be-admin-cabeza__accion" aria-haspopup="dialog" onClick={() => setNueva(true)}>
          <Icono nombre="mas" tamano={18} />
          {C.nueva}
        </button>
      </header>
      <div className="be-filtros be-filtros--juntos">
        <Buscar etiqueta={C.buscar} ayuda="Una plantilla" texto={texto} alEscribir={(t) => setTexto(t.slice(0, 80))} />
        <Segmento etiqueta="Cuáles se miran" valor={filtros.cuales} opciones={CUALES_PLANTILLAS.map((c) => ({ valor: c, texto: C.filtro[CUALES[c]] }))} alElegir={(c) => filtrar((f) => ({ ...f, cuales: c }))} />
      </div>
      <ListaLeida lista={lista} que="las plantillas de BE" mientras={<LasQueVienen />} vacio={<p className="be-vacio">{buscado ? C.ningunaConBusqueda : C.ningunaSinBuscar[cuales]}</p>}>
        {(filas) => (
          <>
            <ul className="be-tapas">
              {filas.map((p) => (
                <SuTapa key={p.key} plantilla={p} ejercicios={catalogo.paraDibujar} href={EN_PLANTILLAS.href(filtros, `plantilla.${p.key}`)} />
              ))}
            </ul>
            <div className="be-pie-de-tapas">
              <p className="be-nota">Al lado del cuerpo, qué trabaja cada día. De las que tienen varias fases, se ve la primera.</p>
              <span className="be-pie-de-tapas__escala">
                <EscalaDeSeries />
              </span>
            </div>
          </>
        )}
      </ListaLeida>
      {clave ? <PlantillaDeBeAbierta key={clave} clave={clave} catalogo={catalogo} alCerrar={cerrar} /> : null}
      {nueva ? (
        <EscribirPlantilla
          plantilla={null}
          catalogo={catalogo}
          alCerrar={() => setNueva(false)}
          alGuardar={(p) => {
            setNueva(false);
            avisar({ texto: C.creada(p.name) });
            abrir(`plantilla.${p.key}`);
          }}
        />
      ) : null}
    </>
  );
}

function SuTapa({ plantilla: p, ejercicios, href }: { plantilla: PlantillaDeBeParaAdministrar; ejercicios: ParaDibujar; href: string }) {
  const leida = useMemo(() => leerPlantillaDeBe(p, p.content), [p]);
  const retirada = p.state === 'WITHDRAWN';
  return <Tapa href={href} de="BE" nombre={p.name} retirada={retirada} leida={leida} ejercicios={ejercicios} falla={null} renglon={`${renglonDeLaTapa(leida)}${retirada ? ` · ${C.estado.WITHDRAWN.toLowerCase()}` : ''}`} aviso={null} />;
}

function LasQueVienen() {
  return (
    <ul className="be-tapas" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="be-tapa">
          <div className="be-tapa__dibujo">
            <EsperaDelDibujo />
          </div>
          <span className="be-espera be-tapa__nombre-que-viene" />
        </li>
      ))}
    </ul>
  );
}
