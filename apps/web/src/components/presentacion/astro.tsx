/**
 * El astro de la portada: la esfera de la tapa de los PDF, entera, dentro de un cuadrante de 12 semanas. Es la marca y es
 * el instrumento: 84 marcas (los días), la semana más larga, los números de semana, «hoy» arriba en cian y las tres áreas
 * que giran despacio en sus órbitas (quietas con `prefers-reduced-motion`). Abre la página y la cierra.
 * Es decorativo (`aria-hidden`): lo que dice está en el texto de al lado.
 * El cuadrante se arma acá, en el servidor: un viewBox de 1000 con el centro en 500.
 */
const C = 500;
const f = (n: number) => n.toFixed(1);
function polar(r: number, grados: number): [number, number] {
  const a = ((grados - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

const MARCAS = Array.from({ length: 84 }, (_, i) => {
  const g = (i * 360) / 84;
  const [x1, y1] = polar(372, g);
  const [x2, y2] = polar(i % 7 === 0 ? 398 : 383, g);
  return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
}).join('');

const NUMEROS = Array.from({ length: 12 }, (_, w) => {
  const [x, y] = polar(424, ((w * 7 + 3.5) * 360) / 84);
  return { x: f(x), y: f(y + 4.5), texto: String(w + 1).padStart(2, '0') };
});

const [hx1, hy1] = polar(366, 359.99);
const [hx2, hy2] = polar(404, 359.99);
const HOY = `M${f(hx1)} ${f(hy1)}L${f(hx2)} ${f(hy2)}`;

function Cuadrante() {
  return (
    <svg className="pt-dial" viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      <circle className="pt-d-anillo pt-d-anillo--4" cx="500" cy="500" r="494" />
      <circle className="pt-d-anillo pt-d-anillo--3" cx="500" cy="500" r="456" />
      <circle className="pt-d-anillo pt-d-anillo--1" cx="500" cy="500" r="372" />
      <circle className="pt-d-anillo pt-d-anillo--0" cx="500" cy="500" r="330" />
      <path className="pt-d-marca" d={MARCAS} />
      {NUMEROS.map((n) => (
        <text key={n.texto} className="pt-d-num" x={n.x} y={n.y} textAnchor="middle">
          {n.texto}
        </text>
      ))}
      <path className="pt-d-hoy" d={HOY} />
      <path className="pt-d-indice" d="M500 92l-7 -14h14z" />
      <g className="pt-d-orbita pt-d-orbita--n">
        <circle cx="500" cy={500 - 456} r="5.5" />
      </g>
      <g className="pt-d-orbita pt-d-orbita--e">
        <circle cx="500" cy={500 + 372} r="5" />
      </g>
      <g className="pt-d-orbita pt-d-orbita--a">
        <circle cx={500 - 494} cy="500" r="4.5" />
      </g>
    </svg>
  );
}

/**
 * `arriba`: la de la portada, que se pide enseguida y con prioridad; la del cierre, recién cuando se acerca.
 * `clase`: dónde va (`pt-astro` en la portada, `pt-cierre__astro` en el cierre).
 */
export function Astro({ clase, arriba = false }: { clase: string; arriba?: boolean }) {
  return (
    <div className={clase} aria-hidden="true">
      <div className="pt-astro__luz" />
      <Cuadrante />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="pt-astro__esfera"
        src="/presentacion/esfera-de-be.webp"
        width={768}
        height={768}
        alt=""
        loading={arriba ? 'eager' : 'lazy'}
        fetchPriority={arriba ? 'high' : 'auto'}
        decoding="async"
      />
    </div>
  );
}
