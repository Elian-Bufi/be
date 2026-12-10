'use client';

/**
 * DL-241 (críticas 8 a 10 de Elián, 10/12) · el método manda. Arriba de la figura, «Elegí el método»: cuatro tarjetas
 * (Básico, ISAK 6 y 8 pliegues, Perfil ISAK completo) y los otros métodos de % de grasa en una línea; cada una dice qué
 * medís y qué te da. Abajo, «Lo que vas a obtener»: cada cálculo del método, listo o con lo que le falta, y «Ajustar
 * cálculos» plegado, para sumar o sacar a mano (la elección de antes, `EleccionDeMetodos`).
 */
import { loQueDaElPaquete, loQuePideEnPalabras, loQueSeVaAObtener, medicionesDelPaquete, PAQUETES_DE_MEDICION, type PaqueteDeMedicion, type SexoDeLaCadena } from '@be/domain';
import { useId, type ReactNode } from 'react';
import { conNumerosPegados } from '../../../../components/en-partes';
import { Icono } from '../../../../components/icono';

export function EleccionDelMetodo({ elegido, sexo, onElegir }: { elegido: PaqueteDeMedicion | null; sexo: SexoDeLaCadena; onElegir: (p: PaqueteDeMedicion) => void }) {
  const id = useId();
  const principales = PAQUETES_DE_MEDICION.filter((p) => p.principal);
  const otros = PAQUETES_DE_MEDICION.filter((p) => !p.principal);
  return (
    <section className="tarjeta metodo-de-la-toma" aria-labelledby={`${id}-titulo`} data-metodo-de-la-toma>
      <div className="metodo-de-la-toma__cabecera">
        <h3 id={`${id}-titulo`}>1 · Elegí el método</h3>
        <p className="nota">Dice qué medís y qué te da. Al registrar, BE calcula todo lo que da.</p>
      </div>
      <ul className="metodo-de-la-toma__tarjetas">
        {principales.map((p) => {
          const pide = medicionesDelPaquete(p, sexo);
          const es = elegido?.clave === p.clave;
          return (
            <li key={p.clave}>
              <button type="button" className="tarjeta-de-metodo" aria-pressed={es} onClick={() => onElegir(p)} data-paquete={p.clave}>
                <span className="tarjeta-de-metodo__cabecera">
                  <span className="tarjeta-de-metodo__nombre">{p.nombre}</span>
                  {es ? (
                    <span className="tarjeta-de-metodo__marca">
                      <Icono nombre="tilde" tamano={15} />
                      Elegido
                    </span>
                  ) : null}
                </span>
                <span className="tarjeta-de-metodo__rotulo">Medís · {pide.length}</span>
                <span className="tarjeta-de-metodo__texto">{conNumerosPegados(loQuePideEnPalabras(pide))}</span>
                <span className="tarjeta-de-metodo__rotulo">Te da</span>
                <span className="tarjeta-de-metodo__texto">{loQueDaElPaquete(p)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="metodo-de-la-toma__otros">
        <span>Otros métodos de % de grasa:</span>
        {otros.map((p) => (
          <button key={p.clave} type="button" className="boton boton--discreto boton--compacto" aria-pressed={elegido?.clave === p.clave} onClick={() => onElegir(p)} data-paquete={p.clave}>
            {p.nombre}
          </button>
        ))}
      </p>
    </section>
  );
}

export function LoQueVasAObtener({
  programas,
  sexo,
  conFraccionamiento,
  conDato,
  ajustar,
}: {
  programas: readonly string[];
  sexo: SexoDeLaCadena;
  conFraccionamiento: boolean;
  conDato: ReadonlySet<string>;
  /** «Ajustar cálculos», plegado: la elección a mano de antes. */
  ajustar: ReactNode;
}) {
  const id = useId();
  const lista = loQueSeVaAObtener(programas, sexo, conFraccionamiento, conDato);
  return (
    <section className="tarjeta lo-que-vas-a-obtener" aria-labelledby={`${id}-titulo`} data-lo-que-vas-a-obtener>
      <h3 id={`${id}-titulo`}>Lo que vas a obtener</h3>
      {lista.length === 0 ? (
        <p className="nota">Elegí un método y acá ves qué calcula BE al registrar la toma.</p>
      ) : (
        <ul className="lo-que-vas-a-obtener__lista">
          {lista.map((r) => (
            <li key={r.programa} data-programa={r.programa} data-listo={r.listo ? 'si' : 'no'}>
              <span className="lo-que-vas-a-obtener__nombre">{conNumerosPegados(r.nombre)}</span>
              {r.listo ? (
                <span className="lo-que-vas-a-obtener__listo">
                  <Icono nombre="tilde" tamano={15} />
                  Listo
                </span>
              ) : (
                <>
                  <span className="pildora-de-aviso">Falta</span>
                  <span className="lo-que-vas-a-obtener__que-falta">{conNumerosPegados(r.falta)}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <details className="lo-que-vas-a-obtener__ajustar">
        <summary>Ajustar cálculos</summary>
        {ajustar}
      </details>
    </section>
  );
}

/** «Al registrar se calcula lo que alcanza: 4 de 8.» El resto, con lo que le falta, está en «Lo que vas a obtener». */
export function cuantoAlcanza(programas: readonly string[], sexo: SexoDeLaCadena, conFraccionamiento: boolean, conDato: ReadonlySet<string>): string | null {
  const lista = loQueSeVaAObtener(programas, sexo, conFraccionamiento, conDato);
  if (lista.length === 0) return null;
  const listos = lista.filter((r) => r.listo).length;
  return listos === lista.length ? 'Al registrar se calcula todo lo que da el método.' : `Al registrar se calcula lo que alcanza: ${listos} de ${lista.length}.`;
}
