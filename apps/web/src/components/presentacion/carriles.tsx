/**
 * Los carriles que cierran la portada: una persona de muestra, tres áreas y 12 semanas (84 días, del 7 sep al 30 nov), con
 * la misma regla del cierre. Cada marca es un hecho con su fecha: una comida registrada, una sesión, una toma, una
 * revisión o una versión del plan; la semana del 16 nov va marcada, como si estuviera elegida en «Patrones».
 * Es un dibujo (`aria-hidden`): lo que cuenta lo dicen el título y la bajada de la portada, y el instrumento de más abajo
 * lo deja recorrer semana por semana.
 */
import type { CSSProperties, ReactNode } from 'react';
import { SESIONES_POR_SEMANA } from './muestra';

const DIAS = 84;
const pct = (d: number) => `${((d / DIAS) * 100).toFixed(3)}%`;

function Marca({ clase, dia, estilo, children }: { clase: string; dia: number; estilo?: CSSProperties; children?: ReactNode }) {
  return (
    <i className={clase} style={{ left: pct(dia), ...estilo }}>
      {children}
    </i>
  );
}

function Version({ dia, texto }: { dia: number; texto: string }) {
  return (
    <>
      <Marca clase="pt-m-version" dia={dia} />
      <Marca clase="pt-m-version-texto" dia={dia}>
        {texto}
      </Marca>
    </>
  );
}

const SemanaElegida = () => <Marca clase="pt-m-semana" dia={70} estilo={{ width: pct(7) }} />;

const REGISTROS = Array.from({ length: DIAS }, (_, d) => d).filter((d) => d % 9 !== 4 && d % 13 !== 7 && !(d > 30 && d < 34));
const SESIONES = SESIONES_POR_SEMANA.flatMap((n, semana) => [0, 2, 4].slice(0, n).map((o) => semana * 7 + o + 0.5));
const FECHAS: readonly [number, string, string?][] = [
  [0, '7 sep'],
  [28, '5 oct'],
  [56, '2 nov'],
  [73.5, '16 nov', 'pt-elegida'],
  [84, '30 nov', 'pt-fin'],
];

export function Carriles() {
  return (
    <div className="pt-carriles" aria-hidden="true">
      <div className="pt-carriles__cabeza">
        <span>
          <b>Una persona de muestra</b> · tres áreas · 12 semanas
        </span>
        <span>7 sep — 30 nov 2026</span>
      </div>
      <div className="pt-carril pt-de-nutricion">
        <span className="pt-carril__nombre">Nutrición</span>
        <div className="pt-pista">
          <SemanaElegida />
          {REGISTROS.map((d) => (
            <Marca key={d} clase="pt-m-registro" dia={d + 0.5} />
          ))}
          <Version dia={0.3} texto="v3" />
          <Version dia={21} texto="v4" />
          {[21, 49, 77].map((d) => (
            <Marca key={d} clase="pt-m-revision" dia={d} />
          ))}
        </div>
      </div>
      <div className="pt-carril pt-de-entrenamiento">
        <span className="pt-carril__nombre">Entrenamiento</span>
        <div className="pt-pista">
          <SemanaElegida />
          {SESIONES.map((d) => (
            <Marca key={d} clase="pt-m-sesion" dia={d} />
          ))}
          <Version dia={0.3} texto="v1" />
          <Version dia={42} texto="v2" />
          <Marca clase="pt-m-revision" dia={42} />
        </div>
      </div>
      <div className="pt-carril pt-de-antropometria">
        <span className="pt-carril__nombre">Antropometría</span>
        <div className="pt-pista">
          <SemanaElegida />
          {[0.5, 28.5, 56.5, 77.5].map((d) => (
            <Marca key={d} clase="pt-m-toma" dia={d} />
          ))}
        </div>
      </div>
      <div className="pt-carril pt-carril--fechas">
        <span className="pt-carril__nombre" />
        <div className="pt-pista pt-fechas">
          {FECHAS.map(([d, texto, clase]) => (
            <span key={texto} className={clase} style={{ left: pct(d), transform: clase === 'pt-fin' ? 'translateX(-100%)' : undefined }}>
              {texto}
            </span>
          ))}
        </div>
      </div>
      <div className="pt-carril">
        <span />
        <div className="pt-carriles__leyenda">
          <span>
            <i className="pt-m-version" style={{ height: 12 }} />
            versión del plan
          </span>
          <span>
            <i className="pt-m-revision" />
            revisión
          </span>
          <span>
            <i className="pt-m-registro" />
            comida registrada
          </span>
          <span>
            <i className="pt-m-sesion" />
            sesión
          </span>
          <span>
            <i className="pt-m-toma" />
            toma
          </span>
        </div>
      </div>
    </div>
  );
}
