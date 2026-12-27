'use client';

/** Lo que se lee: los textos legales vigentes, con su versión, y de dónde sale el catálogo. */
import { COPY_FUENTES_DEL_CATALOGO as F, VERSION_VIGENTE, type VersionDeTexto } from '@be/domain';
import { useState } from 'react';
import { dia } from '../../../lib/formato';
import { Segmento } from '../piezas/segmento';
import { Ventana } from '../piezas/ventana';

const TEXTOS = [
  { valor: 'terminos', texto: 'Términos', version: VERSION_VIGENTE.TERMINOS },
  { valor: 'privacidad', texto: 'Privacidad', version: VERSION_VIGENTE.PRIVACIDAD_INFO },
  { valor: 'salud', texto: 'Datos de salud', version: VERSION_VIGENTE.DATOS_SALUD_BE },
] as const satisfies readonly { valor: string; texto: string; version: VersionDeTexto }[];

export function TextosLegales({ alCerrar }: { alCerrar: () => void }) {
  const [cual, setCual] = useState<(typeof TEXTOS)[number]['valor']>('terminos');
  const { version } = TEXTOS.find((t) => t.valor === cual)!;
  const [titulo, ...parrafos] = version.texto.split('\n\n');
  return (
    <Ventana titulo="Textos legales" ancho="media" enLaDireccion alCerrar={alCerrar}>
      <Segmento etiqueta="Qué texto" valor={cual} opciones={TEXTOS} alElegir={setCual} />
      <article className="be-cuenta2__texto">
        <h3>{titulo}</h3>
        <p className="be-nota">Vigente desde el {dia(version.vigenteDesde)}</p>
        {parrafos.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {/* Identifican el texto exacto que se aceptó. */}
        <dl className="be-cuenta2__version">
          <div>
            <dt>Versión</dt>
            <dd>{version.id}</dd>
          </div>
          <div>
            <dt>Huella</dt>
            <dd>{version.hash}</dd>
          </div>
        </dl>
      </article>
    </Ventana>
  );
}

const FUENTES: readonly { readonly titulo: string; readonly texto: string; readonly cita?: string; readonly enlaces: readonly (readonly [string, string])[] }[] = [
  {
    ...F.alimentos,
    enlaces: [
      ['https://fdc.nal.usda.gov/', 'FoodData Central'],
      ['https://creativecommons.org/publicdomain/zero/1.0/deed.es', 'CC0 1.0'],
    ],
  },
  {
    ...F.ejercicios,
    enlaces: [
      ['https://github.com/Elian-Bufi/be/blob/main/docs/catalogo/FUENTES.md', F.ejercicios.lista],
      ['https://wger.de/', 'wger'],
      ['https://creativecommons.org/licenses/by-sa/4.0/deed.es', 'CC BY-SA 4.0'],
      ['https://creativecommons.org/licenses/by-sa/3.0/deed.es', 'CC BY-SA 3.0'],
    ],
  },
  {
    ...F.importados,
    enlaces: [
      ['https://world.openfoodfacts.org/', 'Open Food Facts'],
      ['https://opendatacommons.org/licenses/odbl/1-0/', 'ODbL 1.0'],
    ],
  },
  { ...F.demostracion, enlaces: [] },
];

export function FuentesDelCatalogo({ alCerrar }: { alCerrar: () => void }) {
  return (
    <Ventana titulo={F.titulo} bajada="De dónde salen los alimentos y los ejercicios, y con qué licencia." ancho="media" enLaDireccion alCerrar={alCerrar}>
      <div className="be-cuenta2__texto">
        {FUENTES.map((f) => (
          <section key={f.titulo}>
            <h3>{f.titulo}</h3>
            <p>{f.texto}</p>
            {f.cita ? <p className="be-nota">{f.cita}</p> : null}
            {f.enlaces.length > 0 ? (
              <ul>
                {f.enlaces.map(([href, dice]) => (
                  <li key={href}>
                    <a href={href} target="_blank" rel="noopener noreferrer">
                      {dice}
                      <span className="visualmente-oculto"> (se abre en otra pestaña)</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </Ventana>
  );
}
