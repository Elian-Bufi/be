'use client';

/**
 * El Resumen de Antropometría (la versión corta de la maqueta aprobada por Elián el 2026-12-03): no tiene plan ni
 * revisiones en BE, así que lo nuevo se mira en el período. Las tomas numeradas como ciclo y cinco cifras de la última;
 * la composición toma a toma; los pliegues y los perímetros de la anterior y la última; y cómo se tomó.
 *
 * Una sola lectura: API-ANT-06 en el período de la ficha (la misma de la tarjeta de la Vista general), cuando la primera
 * pieza entra en pantalla. Ubica, no califica: subir o bajar no es mejor ni peor, y solo se comparan valores del mismo
 * protocolo, método y unidad (REG-06-162).
 */
import { clavesDelEncuadre, nombreDeLaSumaDePliegues, numero, numeroConPrecision, type FamiliaDeLaLamina } from '@be/domain';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Enlace } from '../../../../components/enlace';
import { diaYMesCivil } from '../../../../lib/formato';
import { filaDeLaMedida, tomasDeLaComposicion, CLAVES_CON_SITIO } from '../anthropometry/silueta-de-las-tomas';
import { composicionDe, loQueLeFaltaParaRepartir, METRICAS_DE_LA_COMPOSICION, METRICAS_DEL_REPARTO, pesosDeLasTomas, repartoDe, textoDeLoQueLeFalta, type TomaDeLaComposicion } from '../seguimiento/composicion';
import { useLecturaDeLaComposicion } from '../seguimiento/composicion-en-pantalla';
import { useSeguimiento } from '../seguimiento/contexto';
import { diasDesdeLaAnterior, ritmoDeLasTomas } from '@be/domain';
import { CincoCifras, diaConSemana, LeyendaDeLaPieza, Pieza, PiezaCargando, PiezaConFalla, PiezaSinAcceso, PiezaVacia, Segmentos, useAncho, useGloboDelGrafico, usePedido, useResumenDelArea } from './base';

const METRICAS: readonly string[] = [...new Set([...METRICAS_DE_LA_COMPOSICION, ...CLAVES_CON_SITIO, ...METRICAS_DEL_REPARTO])];
const COLOR = { grasa: 'var(--vg-grasa)', musculo: 'var(--vg-musc)', libre: 'var(--vg-musc)', resto: 'var(--vg-resto)' } as const;

/** Las tomas del período, una sola lectura para las cuatro piezas. */
function useTomas(pedida: boolean) {
  const { token, asesoradoId, periodo, sesionPerdida } = useSeguimiento();
  return useLecturaDeLaComposicion(token, asesoradoId, pedida ? periodo.desde : null, periodo.hasta, sesionPerdida, METRICAS);
}

/**
 * El método de la grasa y el del músculo, de las palabras del reparto: «la grasa, Durnin y Womersley, con Siri; el músculo,
 * Lee, con perímetros» → cada uno con su nombre. Con un solo método, el mismo para los dos.
 */
function metodosDelReparto(metodo: string | null): { readonly grasa: string; readonly musculo: string } {
  if (!metodo) return { grasa: '', musculo: '' };
  const [a, b] = metodo.split('; ');
  const limpio = (x: string) => x.replace(/^(la grasa|el músculo), /, '').replace(/^./, (c) => c.toUpperCase());
  return b ? { grasa: limpio(a ?? ''), musculo: limpio(b) } : { grasa: limpio(metodo), musculo: limpio(metodo) };
}

export function ResumenDeAntropometria({ pedidas, onPreparar }: { pedidas: ReadonlySet<string>; onPreparar: string }) {
  const { lectura, recargar } = useTomas(pedidas.has('tomas'));
  const { hoy, destino } = useResumenDelArea();
  const primera = useRef<HTMLDivElement>(null);
  usePedido(['tomas'], primera);
  const tomas = lectura.tipo === 'lista' ? [...lectura.tomas].sort((a, b) => a.instante.localeCompare(b.instante)) : null;
  const estado: ReactNode =
    lectura.tipo === 'cargando' ? (
      <PiezaCargando que="las tomas del período" />
    ) : lectura.tipo === 'error' ? (
      <PiezaConFalla que="las tomas del período" motivo={lectura.motivo} onReintentar={recargar} />
    ) : lectura.tipo === 'no-disponible' ? (
      <PiezaSinAcceso que="Antropometría" />
    ) : tomas && tomas.length === 0 ? (
      <PiezaVacia>Ninguna toma en el período: con la primera aparecen acá el peso, la composición y las medidas, toma a toma.</PiezaVacia>
    ) : null;
  return (
    <div className="ra-rejilla" data-area="ANTROPOMETRIA">
      <Pieza titulo="Las tomas del período" ancla="tomas-del-periodo" destino={{ href: destino('evaluaciones'), texto: 'Tomas' }} clase="ra-pieza--entera" cuerpo={primera}>
        {estado ?? (tomas ? <TomasDelPeriodo tomas={tomas} hoy={hoy} /> : null)}
      </Pieza>
      {tomas && tomas.length > 0 ? (
        <>
          <ComposicionDeCadaToma tomas={tomas} />
          <PlieguesYPerimetros tomas={tomas} />
          <ComoSeTomo tomas={tomas} preparar={onPreparar} />
        </>
      ) : null}
    </div>
  );
}

function TomasDelPeriodo({ tomas, hoy }: { tomas: readonly TomaDeLaComposicion[]; hoy: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const W = useAncho(caja, 900);
  const { eje } = useResumenDelArea();
  const fechas = tomas.map((t) => t.fecha);
  const desde = diasDesdeLaAnterior(fechas);
  const ritmo = ritmoDeLasTomas(fechas);
  const peso = pesosDeLasTomas(tomas).at(-1) ?? null;
  const ultima = tomas[tomas.length - 1]!;
  const familia = composicionDe(tomas).familia;
  const reparto = repartoDe(ultima, familia);
  const metodos = metodosDelReparto(reparto?.metodo ?? null);
  const grasa = reparto?.partes.find((p) => p.clave === 'grasa') ?? null;
  const musculo = reparto?.partes.find((p) => p.clave === 'musculo' || p.clave === 'libre') ?? null;
  const pliegues = [...new Set(clavesDelEncuadre('PLIEGUES', 'ENTERO').flat())];
  const sumaDe = (t: TomaDeLaComposicion, claves: readonly string[]) => (claves.every((c) => t.datos.get(c)?.unidad === 'mm') ? claves.reduce((s, c) => s + (t.datos.get(c)?.valor ?? 0), 0) : null);
  const deLaUltima = pliegues.filter((c) => ultima.datos.has(c));
  const suma = deLaUltima.length > 0 ? sumaDe(ultima, deLaUltima) : null;
  const sumaPrimera = tomas.length > 1 && deLaUltima.length > 0 && deLaUltima.every((c) => tomas[0]!.datos.has(c)) ? sumaDe(tomas[0]!, deLaUltima) : null;
  const inicio = eje.semanas[0]?.lunes ?? eje.desde;
  const total = Math.max(1, Math.round((Date.parse(`${hoy}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000) + 7);
  const x0 = 120;
  const x1 = W - 40;
  const x = (f: string) => x0 + ((x1 - x0) * Math.round((Date.parse(`${f}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / 86_400_000)) / total;
  return (
    <>
      <div ref={caja}>
        <svg className="ra-grafico" width={W} height={72} viewBox={`0 0 ${W} 72`} role="img" aria-label={`Las ${numero(tomas.length)} tomas del período: ${tomas.map((t) => diaYMesCivil(t.fecha)).join(', ')}.`}>
          <text x={0} y={22} className="ra-fila">
            Tomas
          </text>
          <line x1={x0} x2={x1 + 30} y1={18} y2={18} className="ra-pista" />
          {tomas.length > 1 ? <line x1={x(tomas[0]!.fecha)} x2={x(ultima.fecha)} y1={18} y2={18} className="ra-ciclo__linea" /> : null}
          <line x1={x(hoy)} x2={x(hoy)} y1={8} y2={30} className="ra-hoy" />
          <text x={x(hoy)} y={6} textAnchor="middle" className="ra-hoy__texto">
            hoy
          </text>
          {tomas.map((t, i) => (
            <g key={t.evaluacionId}>
              <circle cx={x(t.fecha)} cy={18} r={9} className="ra-ciclo__toma" />
              <text x={x(t.fecha)} y={22} textAnchor="middle" className="ra-ciclo__numero">
                {i + 1}
              </text>
              <text x={x(t.fecha)} y={46} textAnchor="middle" className="ra-fuerte">
                {diaConSemana(t.fecha, hoy)}
              </text>
              <text x={x(t.fecha)} y={62} textAnchor="middle" className="ra-tenue">
                {i === 0 ? 'la primera del período' : `${numero(desde[i] ?? 0)} días después`}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <CincoCifras
        cifras={[
          { rotulo: 'Peso', valor: peso ? numeroConPrecision(peso.valor, 1) : '—', unidad: 'kg', base: peso ? `toma del ${diaYMesCivil(peso.fecha)}` : 'sin peso en el período' },
          { rotulo: 'Grasa', valor: grasa ? numeroConPrecision(grasa.kg, 1) : '—', unidad: 'kg', base: reparto ? metodos.grasa : 'sin un método que la calcule' },
          { rotulo: musculo?.clave === 'libre' ? 'Libre de grasa' : 'Músculo', valor: musculo ? numeroConPrecision(musculo.kg, 1) : '—', unidad: 'kg', base: reparto ? (musculo?.clave === 'libre' ? 'por diferencia' : metodos.musculo) : 'sin un método que lo calcule' },
          { rotulo: deLaUltima.length > 0 ? nombreDeLaSumaDePliegues(deLaUltima) : 'Suma de pliegues', valor: suma !== null ? numeroConPrecision(suma, 1) : '—', unidad: 'mm', base: deLaUltima.length === 0 ? 'la última toma no tiene pliegues' : sumaPrimera !== null ? `${numeroConPrecision(sumaPrimera, 1)} en la primera del período` : 'sin otra toma con los mismos sitios' },
          { rotulo: 'Tomas', valor: numero(tomas.length), unidad: 'en el período', base: ritmo !== null ? `una cada ${numero(ritmo)} días` : 'el ritmo aparece con la segunda' },
        ]}
      />
    </>
  );
}

function ComposicionDeCadaToma({ tomas }: { tomas: readonly TomaDeLaComposicion[] }) {
  const { destino, hoy } = useResumenDelArea();
  const caja = useRef<HTMLDivElement>(null);
  const W = useAncho(caja, 520);
  const { nodo, props } = useGloboDelGrafico();
  const familia = composicionDe(tomas).familia;
  const repartidas = tomas.map((t) => ({ t, r: repartoDe(t, familia) })).filter((x) => x.r !== null).slice(-6);
  const alto = 190;
  const base = 160;
  const max = Math.max(20, Math.ceil((Math.max(...repartidas.map((x) => x.r!.peso)) * 1.1) / 20) * 20);
  const y = (v: number) => base - (v / max) * 130;
  const ancho = Math.min(56, (W - 60) / Math.max(1, repartidas.length) - 24);
  const cx = (i: number) => 44 + ((W - 54) * (i + 0.5)) / Math.max(1, repartidas.length);
  return (
    <Pieza
      titulo="La composición de cada toma"
      ancla="composicion-de-cada-toma"
      destino={{ href: destino('composicion'), texto: 'Composición' }}
      numeros={{ titulo: 'La composición de cada toma', cabecera: ['Toma', 'Peso', 'Partes'], filas: repartidas.map((x) => [diaConSemana(x.t.fecha, hoy), `${numeroConPrecision(x.r!.peso, 1)} kg`, x.r!.partes.map((p) => `${p.nombre.toLowerCase()} ${numeroConPrecision(p.kg, 1)} kg`).join(', ')]) }}
      pie={
        <LeyendaDeLaPieza
          items={[
            [<i key="a" className="ra-muestra" style={{ background: COLOR.grasa }} aria-hidden="true" />, 'grasa'],
            [<i key="b" className="ra-muestra" style={{ background: COLOR.musculo }} aria-hidden="true" />, 'músculo o libre de grasa'],
            [<i key="c" className="ra-muestra" style={{ background: COLOR.resto }} aria-hidden="true" />, 'resto'],
          ]}
        />
      }
    >
      <div ref={caja}>
        {repartidas.length === 0 ? (
          <FaltaParaRepartir tomas={tomas} />
        ) : (
          <>
            <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`La composición de cada toma: ${repartidas.map((x) => `${diaYMesCivil(x.t.fecha)}, ${numeroConPrecision(x.r!.peso, 1)} kg`).join('; ')}.`} {...props}>
              {[20, 40, 60, 80, 100, 120].filter((v) => v < max).map((v) => (
                <g key={v}>
                  <line x1={34} x2={W - 4} y1={y(v)} y2={y(v)} className="ra-grilla" />
                  <text x={28} y={y(v) + 4} textAnchor="end" className="ra-tenue">
                    {v}
                  </text>
                </g>
              ))}
              {repartidas.map((x, i) => {
                let acumulado = 0;
                // De abajo hacia arriba: el músculo (o la libre de grasa), el resto y la grasa, como en la maqueta.
                const ORDEN = { musculo: 0, libre: 0, resto: 1, grasa: 2 } as const;
                const partes = [...x.r!.partes].sort((a, b) => ORDEN[a.clave] - ORDEN[b.clave]);
                return (
                  <g key={x.t.evaluacionId}>
                    {partes.map((p) => {
                      const y1 = y(acumulado + p.kg);
                      const h = y(acumulado) - y1;
                      acumulado += p.kg;
                      return <rect key={p.clave} x={cx(i) - ancho / 2} y={y1} width={ancho} height={Math.max(0, h - 1)} rx={2} style={{ fill: COLOR[p.clave] }} data-globo={`${diaYMesCivil(x.t.fecha)} · ${p.nombre}: ${numeroConPrecision(p.kg, 1)} kg`} />;
                    })}
                    <text x={cx(i)} y={y(x.r!.peso) - 6} textAnchor="middle" className="ra-fuerte">
                      {numeroConPrecision(x.r!.peso, 1)} kg
                    </text>
                    <text x={cx(i)} y={alto - 6} textAnchor="middle" className="ra-tenue">
                      {diaConSemana(x.t.fecha, hoy)}
                    </text>
                  </g>
                );
              })}
            </svg>
            {nodo}
          </>
        )}
      </div>
    </Pieza>
  );
}

function PlieguesYPerimetros({ tomas }: { tomas: readonly TomaDeLaComposicion[] }) {
  const { destino, hoy } = useResumenDelArea();
  const caja = useRef<HTMLDivElement>(null);
  const W = useAncho(caja, 520);
  const s = useMemo(() => tomasDeLaComposicion(tomas, (f) => diaYMesCivil(f)), [tomas]);
  const hay = (f: FamiliaDeLaLamina) => (s ? [...new Set(clavesDelEncuadre(f, 'ENTERO').flat())].some((c) => s.ultima.valores.has(c)) : false);
  const [familia, setFamilia] = useState<FamiliaDeLaLamina>(hay('PLIEGUES') ? 'PLIEGUES' : 'PERIMETROS');
  const claves = [...new Set(clavesDelEncuadre(familia, 'ENTERO').flat())];
  const filas = s
    ? claves.flatMap((c) => {
        const u = s.ultima.valores.get(c);
        if (!u) return [];
        const a = s.anterior?.valores.get(c) ?? null;
        const fila = filaDeLaMedida(c, s.ultima.valores, s.anterior?.valores ?? null);
        return [{ clave: c, rotulo: fila?.rotulo ?? c, ultima: u.valor, anterior: a && a.grupo === u.grupo ? a.valor : null, unidad: u.unidad }];
      })
    : [];
  const vs = filas.flatMap((f) => [f.ultima, ...(f.anterior !== null ? [f.anterior] : [])]);
  const lo = vs.length ? Math.floor(Math.min(...vs) / 5) * 5 : 0;
  const hi = vs.length ? Math.ceil(Math.max(...vs) / 5) * 5 : 10;
  const x0 = 150;
  const x1 = W - 120;
  const x = (v: number) => x0 + ((v - lo) / (hi - lo || 1)) * (x1 - x0);
  const fila = 22;
  const alto = 18 + filas.length * fila + 22;
  const paso = hi - lo > 40 ? 10 : 5;
  const marcas = Array.from({ length: Math.floor((hi - lo) / paso) + 1 }, (_, i) => lo + i * paso);
  return (
    <Pieza
      titulo="Pliegues y perímetros, toma a toma"
      ancla="pliegues-y-perimetros"
      destino={{ href: destino('evolucion'), texto: 'Evolución' }}
      controles={<Segmentos etiqueta="Qué medidas" opciones={[{ clave: 'PLIEGUES' as const, texto: 'Pliegues' }, { clave: 'PERIMETROS' as const, texto: 'Perímetros' }]} valor={familia} onElegir={setFamilia} />}
      numeros={filas.length > 0 ? { titulo: `${familia === 'PLIEGUES' ? 'Pliegues' : 'Perímetros'}: la toma anterior y la última`, cabecera: ['Sitio', s?.anterior ? `Toma del ${s.anterior.texto}` : 'Anterior', `Toma del ${s?.ultima.texto ?? ''}`], filas: filas.map((f) => [f.rotulo, f.anterior !== null ? `${numeroConPrecision(f.anterior, 1)} ${f.unidad}` : '—', `${numeroConPrecision(f.ultima, 1)} ${f.unidad}`]) } : null}
      pie={
        s ? (
          <LeyendaDeLaPieza
            items={[
              ...(s.anterior ? ([[<svg key="a" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3} className="ra-aro" /></svg>, `toma del ${s.anterior.texto}`]] as const) : []),
              [<svg key="b" viewBox="0 0 14 10" aria-hidden="true"><circle cx={7} cy={5} r={3.4} className="ra-dato" /></svg>, `toma del ${s.ultima.texto}`],
            ]}
          />
        ) : null
      }
    >
      <div ref={caja}>
        {filas.length === 0 ? (
          <PiezaVacia>La última toma con medidas no tiene {familia === 'PLIEGUES' ? 'pliegues' : 'perímetros'}.</PiezaVacia>
        ) : (
          <svg className="ra-grafico" width={W} height={alto} viewBox={`0 0 ${W} ${alto}`} role="img" aria-label={`${familia === 'PLIEGUES' ? 'Pliegues' : 'Perímetros'} de la toma anterior y de la última, por sitio. La tabla de los números está debajo.`}>
            {marcas.map((v) => (
              <g key={v}>
                <line x1={x(v)} x2={x(v)} y1={8} y2={alto - 20} className="ra-grilla" />
                <text x={x(v)} y={alto - 4} textAnchor="middle" className="ra-tenue">
                  {v} {filas[0]!.unidad}
                </text>
              </g>
            ))}
            {filas.map((f, i) => {
              const cy = 18 + i * fila;
              return (
                <g key={f.clave}>
                  <text x={0} y={cy + 4} className="ra-fila">
                    {f.rotulo}
                  </text>
                  {f.anterior !== null ? <line x1={x(f.anterior)} x2={x(f.ultima)} y1={cy} y2={cy} className="ra-linea ra-linea--fina" /> : null}
                  {f.anterior !== null ? <circle cx={x(f.anterior)} cy={cy} r={4} className="ra-aro" /> : null}
                  <circle cx={x(f.ultima)} cy={cy} r={4.2} className="ra-dato" />
                  <text x={W - 2} y={cy + 4} textAnchor="end">
                    {f.anterior !== null ? <tspan className="ra-tenue">{numeroConPrecision(f.anterior, 1)} · </tspan> : null}
                    <tspan className="ra-fuerte">{numeroConPrecision(f.ultima, 1)}</tspan>
                    <tspan className="ra-tenue"> {f.unidad}</tspan>
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      <span hidden>{hoy}</span>
    </Pieza>
  );
}

function ComoSeTomo({ tomas, preparar }: { tomas: readonly TomaDeLaComposicion[]; preparar: string }) {
  const { destino } = useResumenDelArea();
  const ultima = tomas[tomas.length - 1]!;
  const reparto = repartoDe(ultima, composicionDe(tomas).familia);
  const medidas = [...ultima.datos.keys()].filter((c) => CLAVES_CON_SITIO.includes(c));
  const pliegues = [...new Set(clavesDelEncuadre('PLIEGUES', 'ENTERO').flat())].filter((c) => ultima.datos.has(c)).length;
  const perimetros = [...new Set(clavesDelEncuadre('PERIMETROS', 'ENTERO').flat())].filter((c) => ultima.datos.has(c)).length;
  const peso = ultima.datos.get('peso');
  const fichas: { rotulo: string; valor: string; fuente?: string }[] = [
    ...(pliegues > 0 ? [{ rotulo: 'Pliegues', valor: `${numero(pliegues)} sitios`, fuente: 'medido' }] : []),
    ...(perimetros > 0 ? [{ rotulo: 'Perímetros', valor: `${numero(perimetros)} sitios`, fuente: 'medido' }] : []),
    ...(reparto ? reparto.partes.filter((p) => p.clave !== 'resto').map((p) => ({ rotulo: p.nombre, valor: p.clave === 'libre' ? 'por diferencia' : p.clave === 'grasa' ? metodosDelReparto(reparto.metodo).grasa : metodosDelReparto(reparto.metodo).musculo, fuente: 'calculado, estimación' })) : []),
    ...(reparto?.resto ? [{ rotulo: 'Resto', valor: 'por diferencia con el peso', fuente: 'calculado' }] : []),
    ...(peso ? [{ rotulo: 'Peso', valor: `${numeroConPrecision(peso.valor, 1)} ${peso.unidad}`, fuente: peso.clase === 'MEASURED' ? 'medido' : 'informado' }] : []),
    { rotulo: 'Sin revisiones', valor: 'lo nuevo se mira en el período' },
  ];
  return (
    <Pieza titulo="Cómo se tomó" ancla="como-se-tomo" destino={{ href: destino('evaluaciones', { evaluacion: ultima.evaluacionId }), texto: 'Última toma' }} clase="ra-pieza--entera" bajada={`La última toma, del ${diaYMesCivil(ultima.fecha)}${medidas.length ? `, con ${numero(medidas.length)} medidas con sitio` : ''}.`}>
      <ul className="ra-fichas">
        {fichas.map((f) => (
          <li key={f.rotulo}>
            <b>{f.rotulo}</b> {f.valor}
            {f.fuente ? <small> {f.fuente}</small> : null}
          </li>
        ))}
      </ul>
      <p>
        <Enlace className="boton boton--secundario" href={preparar}>
          Preparar una toma
        </Enlace>
      </p>
    </Pieza>
  );
}

/** DL-240 (crítica 9): sin reparto, qué le falta a la última toma para que un método reparta el peso, con un botón a ella. */
function FaltaParaRepartir({ tomas }: { tomas: readonly TomaDeLaComposicion[] }) {
  const { destino } = useResumenDelArea();
  const falta = loQueLeFaltaParaRepartir(tomas);
  if (!falta) return <PiezaVacia>Sin tomas en el período.</PiezaVacia>;
  return (
    <PiezaVacia>
      <span data-falta-para-repartir>{textoDeLoQueLeFalta(falta, diaYMesCivil)}</span>{' '}
      <Enlace className="boton boton--secundario boton--compacto" href={destino('evaluaciones', { evaluacion: falta.evaluacionId })}>
        Ir a la toma
      </Enlace>
    </PiezaVacia>
  );
}