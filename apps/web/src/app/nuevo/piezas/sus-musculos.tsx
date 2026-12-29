/**
 * Los músculos de un ejercicio, sobre el cuerpo: cada uno con su nombre al costado y una línea fina hasta su lugar, como en la
 * lámina de una plantilla pero en chico. Los principales van fuertes y los que acompañan, suaves.
 *
 * Las medidas son fijas, en rem: entra en un cajón o al costado de una ventana y no hace falta medir nada. Donde no entran los
 * nombres (un teléfono), quedan el cuerpo y el renglón que los nombra, que está siempre para el lector de pantalla.
 */
import { nombreDeZona } from '@be/domain';
import type { CSSProperties } from 'react';
import { nivelesDe, QueMusculos } from '../plantillas/lamina';
import { acomodar, ANCLAS, ANCLAS_DE_MUJER, vistaDe, VISTAS } from '../plantillas/rotulos';
import { Cuerpo } from './cuerpo';
import { useFiguraDelCuerpo } from './figura-del-cuerpo';
import { EscalaDePapeles } from './matriz';

const ALTO = 16;
const DE_UNA_FIGURA = (ALTO * 320) / 944;
const ENTRE_FIGURAS = 0.625;
/** De donde termina el nombre a donde empieza la figura. */
const PARA_LA_LINEA = 1.5;
const DE_UN_NOMBRE = 1.5;
const ANCHO = DE_UNA_FIGURA * 2 + ENTRE_FIGURAS + PARA_LA_LINEA * 2;
/** El dibujo se mide en décimas de rem: sus trazos quedan iguales a cualquier tamaño de letra. */
const EN_EL_DIBUJO = 10;

export function SusMusculos({ principales, acompanan }: { principales: readonly string[]; acompanan: readonly string[] }) {
  const anclas = useFiguraDelCuerpo() === 'f' ? ANCLAS_DE_MUJER : ANCLAS;
  const lados = VISTAS.map((vista, i) => {
    const suyos = [...principales, ...acompanan]
      .flatMap((zona) => {
        const ancla = vistaDe(zona, principales) === vista ? (anclas[vista] as Readonly<Record<string, readonly [number, number] | undefined>>)[zona] : undefined;
        return ancla ? [{ zona, principal: principales.includes(zona), x: PARA_LA_LINEA + i * (DE_UNA_FIGURA + ENTRE_FIGURAS) + (DE_UNA_FIGURA * ancla[0]) / 100, y: (ALTO * ancla[1]) / 100 }] : [];
      })
      .sort((a, b) => a.y - b.y);
    const desde = acomodar(
      suyos.map((s) => s.y - DE_UN_NOMBRE / 2),
      suyos.map(() => DE_UN_NOMBRE),
      ALTO,
    );
    return suyos.map((s, j) => ({ ...s, desde: desde[j] }));
  });
  return (
    <div className="be-sus-musculos" style={{ '--alto': `${ALTO}rem`, '--ancho': `${ANCHO}rem`, '--entre-figuras': `${ENTRE_FIGURAS}rem` } as CSSProperties}>
      <div className="be-sus-musculos__dibujo" aria-hidden="true">
        <Cuerpo niveles={nivelesDe({ principales, acompanan })} />
        <svg className="be-sus-musculos__lineas" viewBox={`0 0 ${ANCHO * EN_EL_DIBUJO} ${ALTO * EN_EL_DIBUJO}`} focusable="false">
          {lados.flatMap((l, i) =>
            l.map((s) => {
              const [x0, y0, x1, y1] = [i === 0 ? 0 : ANCHO, s.desde + DE_UN_NOMBRE / 2, s.x, s.y].map((n) => (n * EN_EL_DIBUJO).toFixed(1));
              const codo = ((i === 0 ? PARA_LA_LINEA * 0.5 : ANCHO - PARA_LA_LINEA * 0.5) * EN_EL_DIBUJO).toFixed(1);
              return (
                <g key={s.zona} data-papel={s.principal ? 'principal' : 'acompana'}>
                  <path d={`M${x0} ${y0}H${codo}L${x1} ${y1}`} />
                  <circle cx={x1} cy={y1} r={1.9} />
                </g>
              );
            }),
          )}
        </svg>
        {lados.map((l, i) => (
          <ul key={VISTAS[i]} className="be-sus-musculos__lado" data-lado={VISTAS[i]}>
            {l.map((s) => (
              <li key={s.zona} data-papel={s.principal ? 'principal' : 'acompana'} style={{ '--desde': `${s.desde}rem` } as CSSProperties}>
                {nombreDeZona(s.zona)}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <p className="be-sus-musculos__renglon">
        <QueMusculos principales={principales} acompanan={acompanan} />
      </p>
      {principales.length > 0 && acompanan.length > 0 ? <EscalaDePapeles /> : null}
    </div>
  );
}
