'use client';

/**
 * La forma del cuerpo según Heath y Carter, y hacia dónde fue: la somatocarta entera, para ver en qué lugar está, y el pedazo donde se
 * movió, de cerca, para ver el camino. Hueca, la primera; llena, la que se mira. No dice si un lugar es mejor que otro.
 */
import { elDiaCivil } from '../../lectura';
import { deCerca, enLaCarta, LA_CARTA, losTres, type Forma } from './cuentas';

/** Cada unidad de la carta, agrandada: una letra de menos de un punto sale mal dibujada. */
const DE_GRANDE = 20;
const [ancho, arriba, abajo] = [LA_CARTA.ancho, LA_CARTA.arriba, LA_CARTA.abajo].map((n) => n * DE_GRANDE) as [number, number, number];
const MEDIO = ancho / 2;
/** Las tres puntas y, entre ellas, un arco con centro en la de enfrente. */
const CONTORNO = `M0 ${-arriba}A${ancho} ${ancho} 0 0 1 ${MEDIO} ${-abajo}A${ancho} ${ancho} 0 0 1 ${-MEDIO} ${-abajo}A${ancho} ${ancho} 0 0 1 0 ${-arriba}Z`;
/** Del centro a cada punta. */
const EJES = `M0 0V${-arriba}M0 0L${MEDIO} ${-abajo}M0 0L${-MEDIO} ${-abajo}`;

export function Somatocarta({ formas, mirada, hoy }: { formas: readonly Forma[]; mirada: string; hoy: string }) {
  const lugar = formas.findIndex((f) => f.toma === mirada);
  const camino = lugar >= 0 ? formas.slice(0, lugar + 1) : formas;
  const [primera, ultima] = [camino[0]!, camino[camino.length - 1]!];
  const alrededor = deCerca(camino);
  const cerca = { x: alrededor.x * DE_GRANDE, y: alrededor.y * DE_GRANDE, lado: alrededor.lado * DE_GRANDE };
  const puntos = camino.map(enLaCarta).map((p) => ({ x: p.x * DE_GRANDE, y: p.y * DE_GRANDE }));
  const [de, a] = [puntos[0]!, puntos[puntos.length - 1]!];
  const linea = puntos.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join('');
  // De cerca, los números de la hoja van en unidades de la carta: un punto de letra es la parte del lado que le toca.
  const u = cerca.lado / 100;
  const [masArriba, masAbajo] = [Math.min(...puntos.map((p) => p.y)), Math.max(...puntos.map((p) => p.y))];
  // La fecha va por afuera del camino, del lado del punto: encima de la línea no se lee.
  const rotulo = (p: { readonly x: number; readonly y: number }, texto: string, arribaDelCamino: boolean) => (
    <text x={p.x} y={arribaDelCamino ? masArriba - 5 * u : masAbajo + 8.5 * u} textAnchor="middle" fontSize={5 * u}>
      {texto}
    </text>
  );
  return (
    <div className="be-calculos-forma">
      <figure>
        <svg viewBox={`${-MEDIO - 52} ${-arriba - 40} ${ancho + 104} ${arriba - abajo + 128}`} aria-hidden="true">
          <path className="be-calculos-forma__carta" d={CONTORNO} />
          <path className="be-calculos-forma__ejes" d={EJES} />
          <text x={0} y={-arriba - 14} textAnchor="middle" fontSize={26}>
            mesomorfia
          </text>
          <text x={-MEDIO - 48} y={-abajo + 38} fontSize={26}>
            endomorfia
          </text>
          <text x={MEDIO + 48} y={-abajo + 38} textAnchor="end" fontSize={26}>
            ectomorfia
          </text>
          <rect className="be-calculos-forma__lupa" x={cerca.x} y={cerca.y} width={cerca.lado} height={cerca.lado} rx={8} />
          <path className="be-calculos-forma__camino" d={linea} />
          <circle className="be-calculos-forma__punto" data-ultima="" cx={a.x} cy={a.y} r={9} />
        </svg>
        <figcaption className="be-nota">Dónde está</figcaption>
      </figure>
      <figure>
        <svg viewBox={`${cerca.x} ${cerca.y} ${cerca.lado} ${cerca.lado}`} aria-hidden="true">
          <path className="be-calculos-forma__carta" d={CONTORNO} />
          <path className="be-calculos-forma__ejes" d={EJES} />
          <path className="be-calculos-forma__camino" d={linea} />
          {puntos.slice(1, -1).map((p, i) => (
            <circle key={camino[i + 1]!.toma} className="be-calculos-forma__punto" cx={p.x} cy={p.y} r={0.9 * u} />
          ))}
          {camino.length > 1 ? <circle className="be-calculos-forma__punto" data-primera="" cx={de.x} cy={de.y} r={2 * u} /> : null}
          <circle className="be-calculos-forma__punto" data-ultima="" cx={a.x} cy={a.y} r={2.2 * u} />
          {camino.length > 1 ? rotulo(de, elDiaCivil(primera.dia, hoy), de.y <= a.y) : null}
          {rotulo(a, elDiaCivil(ultima.dia, hoy), a.y < de.y)}
        </svg>
        <figcaption className="be-nota">{camino.length > 1 ? 'De cerca, hacia dónde fue' : 'De cerca'}</figcaption>
      </figure>
      <table>
        <caption className="visualmente-oculto">Los tres números del somatotipo</caption>
        <thead>
          <tr>
            <td />
            {camino.length > 1 ? <th scope="col">{elDiaCivil(primera.dia, hoy)}</th> : null}
            <th scope="col">{elDiaCivil(ultima.dia, hoy)}</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ['Endomorfia', 'grasa, para su altura', 'endo'],
              ['Mesomorfia', 'huesos y músculos, para su altura', 'meso'],
              ['Ectomorfia', 'cuánta altura, para su peso', 'ecto'],
            ] as const
          ).map(([nombre, que, clave], i) => (
            <tr key={clave}>
              <th scope="row">
                {nombre} <small>{que}</small>
              </th>
              {camino.length > 1 ? <td>{losTres(primera).split(' – ')[i]}</td> : null}
              <td>
                <strong>{losTres(ultima).split(' – ')[i]}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
