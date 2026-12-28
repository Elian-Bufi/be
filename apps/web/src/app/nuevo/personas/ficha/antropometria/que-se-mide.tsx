'use client';

/**
 * Qué se mide en una toma: el protocolo, un conjunto entero de un toque, lo que pide cada ecuación de grasa, o de a una.
 * - **Antes de medir se lee qué va a salir** con lo elegido.
 * - **Lo que ya tiene un valor no se puede sacar desde acá:** se vería como que se perdió. Se borra en su renglón.
 * - **Una que no está en la lista** se agrega con su nombre y su unidad.
 */
import { medicionesDelPrograma, PROGRAMAS_DE_RESULTADO, type Especificacion, type MetricaDelProtocolo } from '@be/domain';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { Icono } from '../../../../../components/icono';
import { Campo, Casilla } from '../../../piezas/campo';
import { Desplegable } from '../../../piezas/desplegable';
import { Pastillas } from '../../../piezas/pastillas';
import { Cancelar, Ventana } from '../../../piezas/ventana';
import { enUnRenglon, nombreCorto, type Sexo } from './cuentas';
import { claveDeOtra, elConjunto, GRUPO, GRUPOS, lasPrendidas, losConjuntos, losQueHay, loQueVale, SUELTAS, tocarUnaSuelta, type LoDeLaMesa, type OtraMedida } from './mesa';

const LA_VEZ_PASADA = 'la-vez-pasada';
/** Lo que acepta BE. */
const [LARGO_DEL_NOMBRE, LARGO_DE_LA_UNIDAD] = [60, 24];

export function QueSeMide({
  mesa,
  admiteDe,
  protocolos,
  deLaAnterior,
  otroQueAntes,
  sexo,
  alUsar,
  alCerrar,
}: {
  mesa: LoDeLaMesa;
  admiteDe: (protocolo: string) => readonly MetricaDelProtocolo[];
  protocolos: readonly Especificacion[];
  deLaAnterior: readonly string[];
  /** Si ese protocolo no es el de la toma anterior. */
  otroQueAntes: (protocolo: string) => boolean;
  sexo: Sexo;
  /** `otras`: solo si cambiaron. */
  alUsar: (nuevo: { readonly protocolo: string; readonly elegidas: readonly string[]; readonly otras: readonly OtraMedida[] | null }) => void;
  alCerrar: () => void;
}) {
  const id = useId();
  const [protocolo, setProtocolo] = useState(mesa.protocolo);
  const [elegidas, setElegidas] = useState<readonly string[]>(mesa.elegidas);
  const [otras, setOtras] = useState<readonly OtraMedida[] | null>(null);
  const [nombre, setNombre] = useState('');
  const [unidad, setUnidad] = useState('');
  const [faltaAlgo, setFaltaAlgo] = useState<'nombre' | 'unidad' | 'repetida' | null>(null);
  const suyas = otras ?? mesa.otras;
  const conValor = useMemo(() => new Set(Object.entries(mesa.escritos).flatMap(([clave, v]) => (v.some((x) => x.trim() !== '') ? [clave] : []))), [mesa.escritos]);
  const todas = losQueHay(admiteDe(protocolo));
  const conjuntos = [...(deLaAnterior.length > 0 ? [{ clave: LA_VEZ_PASADA, nombre: 'Las de la vez pasada', medidas: deLaAnterior }] : []), ...losConjuntos(sexo)];
  const van = new Set([...elegidas, ...conValor]);
  const sale = PROGRAMAS_DE_RESULTADO.filter((p) => medicionesDelPrograma(p.clave, sexo).every((m) => van.has(m))).map((p) => enUnRenglon(nombreCorto(p.clave)));
  const cuantas = todas.filter((r) => van.has(r.clave)).length + suyas.length;
  const tocar = (clave: string, va: boolean) => setElegidas((x) => (va ? [...x, clave] : x.filter((c) => c !== clave)));
  const agregar = () => {
    const [n, u] = [nombre.trim(), unidad.trim()];
    const repetida = suyas.some((o) => o.nombre.toLowerCase() === n.toLowerCase() && o.unidad === u);
    const falta = n === '' ? 'nombre' : u === '' ? 'unidad' : repetida ? 'repetida' : null;
    setFaltaAlgo(falta);
    if (falta) return document.getElementById(`${id}-${falta === 'unidad' ? 'unidad' : 'nombre'}`)?.focus();
    setOtras([...suyas, { nombre: n, unidad: u }]);
    setNombre('');
    setUnidad('');
    document.getElementById(`${id}-nombre`)?.focus();
  };
  const usar = (e: FormEvent) => {
    e.preventDefault();
    // Quedó escrita una sin agregar: se agrega, no se pierde.
    if (nombre.trim() || unidad.trim()) return agregar();
    alUsar({ protocolo, elegidas, otras });
  };
  const cual = protocolos.find((p) => p.versionId === protocolo);
  return (
    <Ventana
      titulo="Qué se mide"
      bajada="Elegí un conjunto o marcá de a una. Lo que ya tiene un valor se queda."
      ancho="grande"
      alCerrar={alCerrar}
      pie={
        <>
          <p className="be-nota be-tomanueva__pie">{sale.length === 0 ? 'Con estas no sale ningún cálculo.' : `Con estas ${sale.length === 1 ? 'sale 1 cálculo' : `salen ${sale.length} cálculos`}: ${sale.slice(0, 4).join('; ')}${sale.length > 4 ? ` y ${sale.length - 4} más` : ''}.`}</p>
          <Cancelar />
          <button type="submit" form={id} className="be-boton" disabled={cuantas === 0}>
            {cuantas === 0 ? 'Elegí al menos una' : cuantas === 1 ? 'Medir esta' : `Medir estas ${cuantas}`}
          </button>
        </>
      }
    >
      <form id={id} className="be-tomanueva-que" noValidate onSubmit={usar}>
        {protocolos.length > 1 ? (
          <div className="be-tomanueva-que__protocolo">
            <span aria-hidden="true">Protocolo</span>
            <Desplegable
              etiqueta="Protocolo"
              valor={protocolo}
              opciones={protocolos.map((p) => ({ valor: p.versionId, texto: p.name, ...(p.status === 'CURRENT' ? {} : { detalle: 'Ya no se usa: está porque la toma se empezó con ese' }) }))}
              alElegir={setProtocolo}
            />
            {otroQueAntes(protocolo) ? <p className="be-nota">No es el de la toma anterior: lo que se mida se va a ver, y no se va a restar con lo de antes.</p> : null}
          </div>
        ) : cual ? (
          <p className="be-nota">Protocolo: {cual.name}.</p>
        ) : null}
        <Pastillas etiqueta="Un conjunto" aLaVista opciones={conjuntos.map((c) => ({ valor: c.clave, texto: c.nombre }))} elegidas={[elConjunto(elegidas, conjuntos) ?? '']} alTocar={(c) => setElegidas(conjuntos.find((x) => x.clave === c)?.medidas ?? [])} />
        <Pastillas etiqueta="Sumar lo que pide una ecuación de grasa" aLaVista opciones={SUELTAS.map((c) => ({ valor: c, texto: nombreCorto(c).nombre, dice: nombreCorto(c).detalle }))} elegidas={lasPrendidas(elegidas, sexo)} alTocar={(c) => setElegidas((x) => tocarUnaSuelta(x, c, sexo))} />
        <div className="be-tomanueva-que__todas">
          {GRUPOS.filter((g) => g !== 'otras').map((g) => (
            <fieldset key={g}>
              <legend>{GRUPO[g]}</legend>
              {todas
                .filter((r) => r.grupo === g)
                .map((r) => (
                  <Casilla key={r.clave} marcada={van.has(r.clave)} deshabilitada={conValor.has(r.clave)} detalle={conValor.has(r.clave) ? 'ya tiene su valor' : null} alCambiar={(v) => tocar(r.clave, v)}>
                    {r.nombre}
                  </Casilla>
                ))}
            </fieldset>
          ))}
        </div>
        <fieldset className="be-tomanueva-que__otra">
          <legend>Una que no está en la lista</legend>
          {suyas.length > 0 ? (
            <ul>
              {suyas.map((o) => {
                const clave = claveDeOtra(o);
                const vale = loQueVale(mesa.escritos[clave], 'otras').valor;
                return (
                  <li key={clave}>
                    <span>
                      {o.nombre} <small>en {o.unidad}</small>
                    </span>
                    {conValor.has(clave) ? (
                      <small>{vale === null ? 'tiene algo escrito' : 'ya tiene su valor'}</small>
                    ) : (
                      <button type="button" className="be-redondo" aria-label={`Quitar ${o.nombre}`} onClick={() => setOtras(suyas.filter((x) => x !== o))}>
                        <Icono nombre="cerrar" tamano={18} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : null}
          <div className="be-tomanueva-que__nueva">
            <Campo id={`${id}-nombre`} etiqueta="Nombre" valor={nombre} alCambiar={setNombre} maximo={LARGO_DEL_NOMBRE} error={faltaAlgo === 'nombre' ? 'Escribí cómo se llama.' : faltaAlgo === 'repetida' ? 'Ya está agregada.' : null} />
            <Campo id={`${id}-unidad`} etiqueta="Unidad" valor={unidad} alCambiar={setUnidad} maximo={LARGO_DE_LA_UNIDAD} error={faltaAlgo === 'unidad' ? 'Decí en qué se mide.' : null} />
            <button type="button" className="be-boton be-boton--secundario" onClick={agregar}>
              Agregar
            </button>
          </div>
        </fieldset>
      </form>
    </Ventana>
  );
}
