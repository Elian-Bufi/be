'use client';

/**
 * La zona del mapa, escrita: de las calorías y de lo que se está mirando, desde cuánto y hasta cuánto. Es lo mismo que arrastrar
 * una caja, para el teclado, el dedo y quien ya sabe los números. Se aplica al salir del campo o con Enter; uno que no se entiende
 * se marca y no cambia nada.
 */
import { leerNumero, motivoDeNumeroIlegible } from '@be/domain';
import { useId, useState, type KeyboardEvent } from 'react';
import { numeroEnCampo } from '../../../lib/formato';
import { alDerecho, NUTRIENTE, type Nutriente, type Rango, type Rangos } from './lectura';

export function CamposDeLaZona({ nutrientes, rangos, alCambiar }: { nutrientes: readonly Nutriente[]; rangos: Rangos; alCambiar: (n: Nutriente, r: Rango) => void }) {
  return (
    <div className="be-zona">
      {nutrientes.map((n) => (
        <DesdeHasta key={n} nutriente={n} rango={rangos[n] ?? { desde: null, hasta: null }} alCambiar={(r) => alCambiar(n, r)} />
      ))}
    </div>
  );
}

const LADOS = ['desde', 'hasta'] as const;
type Lado = (typeof LADOS)[number];
type Escrito = Readonly<Record<Lado, string>>;
const enLosCampos = (r: Rango): Escrito => ({ desde: numeroEnCampo(r.desde), hasta: numeroEnCampo(r.hasta) });

function DesdeHasta({ nutriente, rango, alCambiar }: { nutriente: Nutriente; rango: Rango; alCambiar: (r: Rango) => void }) {
  const id = useId();
  const { nombre, unidad } = NUTRIENTE[nutriente];
  const como = enLosCampos(rango);
  const [escrito, setEscrito] = useState<Escrito>(como);
  /** En cuál se escribió algo que todavía no se aplicó. */
  const [escribiendo, setEscribiendo] = useState<Lado | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  // Si la zona cambió (arrastrando en el mapa, soltándola, volviendo atrás), los campos dicen cómo quedó. En el que se está
  // escribiendo no se toca nada: lo que se aplicó al salir del primero llega cuando ya se va por la mitad del segundo.
  const [vista, setVista] = useState(rango);
  if (vista.desde !== rango.desde || vista.hasta !== rango.hasta) {
    setVista(rango);
    setProblema(null);
    setEscrito(escribiendo ? { ...como, [escribiendo]: escrito[escribiendo] } : como);
  }

  const aplicar = () => {
    if (!escribiendo) return;
    setEscribiendo(null);
    const leido: Record<Lado, number | null> = { desde: null, hasta: null };
    for (const lado of LADOS) {
      const texto = escrito[lado].trim();
      if (texto === '') continue;
      const valor = leerNumero(texto);
      if (valor === null) return setProblema(motivoDeNumeroIlegible(texto));
      if (valor < 0) return setProblema('No puede ser menor que cero.');
      leido[lado] = valor;
    }
    const pedido = alDerecho(leido);
    setEscrito(enLosCampos(pedido));
    alCambiar(pedido);
  };
  const campo = (lado: Lado) => (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      maxLength={7}
      aria-label={lado}
      aria-invalid={problema ? true : undefined}
      aria-describedby={problema ? `${id}-problema` : undefined}
      placeholder={lado}
      value={escrito[lado]}
      onChange={(e) => {
        const valor = e.target.value;
        setProblema(null);
        setEscribiendo(lado);
        setEscrito((antes) => ({ ...antes, [lado]: valor }));
      }}
      onBlur={aplicar}
      onKeyDown={(e: KeyboardEvent) => (e.key === 'Enter' ? aplicar() : undefined)}
    />
  );
  return (
    <div className="be-zona__uno" role="group" aria-labelledby={id} data-puesta={rango.desde !== null || rango.hasta !== null ? '' : undefined}>
      <span id={id}>
        {nombre}
        <small> ({unidad})</small>
      </span>
      {campo('desde')}
      <span aria-hidden="true">a</span>
      {campo('hasta')}
      {problema ? (
        <p id={`${id}-problema`} role="alert">
          {problema}
        </p>
      ) : null}
    </div>
  );
}
