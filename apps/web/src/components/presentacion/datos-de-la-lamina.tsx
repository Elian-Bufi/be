/**
 * «Ver los datos»: la tabla de una lámina de la portada, plegada debajo del gráfico. Es el texto alternativo completo del
 * dibujo (con su resumen en el `<desc>` del SVG): lo mismo, fila por fila. Sale de los mismos datos de muestra.
 */
import { COMIDAS, COMIDAS_DE_NOVIEMBRE, diaDeNoviembre, fechaConDia, fechaCorta, kcalDelDia, kg, masaLibre, numero, porcentajeDeGrasa, SERIES_DE_NOVIEMBRE, TOMAS, type Comida } from './muestra';

const PALABRA: Readonly<Record<Comida, string>> = { registrada: 'registrada', diferente: 'diferente', 'sin-registro': 'sin registro' };

const TABLAS = {
  nutricion: () => ({
    cabeza: ['Día', ...COMIDAS.map(([c]) => c), 'kcal de las opciones registradas'],
    filas: COMIDAS_DE_NOVIEMBRE.map((dia, i) => [fechaConDia(diaDeNoviembre(i)), ...dia.map((e) => PALABRA[e]), numero(kcalDelDia(i))]),
  }),
  series: () => ({
    cabeza: ['Sesión', 'Indicado', 'Serie 1', 'Serie 2', 'Serie 3', 'Serie 4'],
    filas: SERIES_DE_NOVIEMBRE.map((s) => [fechaConDia(diaDeNoviembre(s.dia)), `4 × ${s.plan[1]} · ${kg(s.plan[0])} kg`, ...s.hecho.map((sh) => `${kg(sh[0])} kg × ${sh[1]}`)]),
  }),
  composicion: () => ({
    cabeza: ['Toma', 'Peso', 'Masa libre de grasa', 'Masa grasa', '% grasa', 'Cintura', 'Σ 8 pliegues'],
    filas: TOMAS.map((t) => [
      fechaCorta(t.fecha),
      `${numero(t.peso, 1)} kg`,
      `${numero(masaLibre(t), 1)} kg`,
      `${numero(t.grasa, 1)} kg`,
      `${numero(porcentajeDeGrasa(t), 1)} %`,
      `${numero(t.cintura, 1)} cm`,
      `${numero(t.pliegues, 1)} mm`,
    ]),
  }),
} as const;

export function DatosDeLaLamina({ grafico }: { grafico: keyof typeof TABLAS }) {
  const { cabeza, filas } = TABLAS[grafico]();
  return (
    <details className="pt-datos">
      <summary className="pt-datos__ver">Ver los datos</summary>
      <div className="pt-datos__caja">
        <table>
          <thead>
            <tr>
              {cabeza.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila[0]}>
                {fila.map((c, k) =>
                  k ? (
                    <td key={k}>{c}</td>
                  ) : (
                    <th key={k} scope="row">
                      {c}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
