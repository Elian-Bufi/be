'use client';

/**
 * Lo que come hoy, para decidir en la charla qué se mantiene, en qué se ajusta la porción, qué se mejora y qué se cambia. Sale de lo que
 * respondió en «Cómo comés hoy» y se lee recién al abrirlo. Nada viene elegido y nada se guarda (DL-164, D-9): se puede copiar.
 */
import { fechaCivil } from '@be/domain';
import { useState } from 'react';
import { Icono } from '../../../../../../components/icono';
import { diaDelAnioEnCurso } from '../../../../../../lib/formato';
import { campoDeComidas, CLAVE_DE_NUTRICION_INICIO, comidasDeclaradas, DECISIONES } from '../../../../../pro/advisees/forms/comidas-declaradas';
import { useLoQueRespondio, useUnaSolicitud } from '../../../../datos/contexto';
import { usePreguntas } from '../../../../datos/pedidos';
import { textoDelPorQue } from '../../../../datos/usar-estante';
import { Falla } from '../../../../piezas/falla';
import { Pastillas } from '../../../../piezas/pastillas';
import { Ventana } from '../../../../piezas/ventana';
import { useFicha } from '../../usar-ficha';
import { decidir, paraLlevar, type LoDecidido } from './para-charlar';

export function VentanaDeLoQueCome({ alCerrar }: { alCerrar: () => void }) {
  const ficha = useFicha();
  const { nombre, hoy, zona, abrir } = ficha;
  const respuestas = useLoQueRespondio(ficha);
  const form = respuestas.lectura.tipo === 'lista' ? ([...respuestas.lectura.valor].filter((f) => f.templateKey === CLAVE_DE_NUTRICION_INICIO).sort((a, b) => b.answeredAt.localeCompare(a.answeredAt))[0] ?? null) : null;
  // Las palabras de cada opción están en las preguntas de la versión que respondió.
  const pedido = useUnaSolicitud(ficha, form?.formRequestId ?? null, 'si-falta');
  const d = pedido.lectura.tipo === 'lista' ? pedido.lectura.valor : null;
  const preguntas = usePreguntas(ficha, d?.request.templateId ?? null, d?.request.templateVersionId ?? null);
  const [van, setVan] = useState<LoDecidido>(() => new Map());
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);

  const falla = respuestas.lectura.tipo === 'falla' ? respuestas : form && pedido.lectura.tipo === 'falla' ? pedido : d && preguntas.lectura.tipo === 'falla' ? preguntas : null;
  const version = preguntas.lectura.tipo === 'lista' ? preguntas.lectura.valor : null;
  const campo = version ? campoDeComidas(version.sections) : null;
  const dijo = campo ? form?.sections.flatMap((s) => s.answers).find((x) => x.fieldCode === campo.fieldCode)?.answer : null;
  const comidas = campo && dijo ? comidasDeclaradas(campo, dijo) : [];
  const leyendo = !falla && (respuestas.lectura.tipo === 'cargando' || (form !== null && !version));

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(paraLlevar(comidas, van));
      setCopiado('si');
    } catch {
      setCopiado('no');
    }
  };
  return (
    <Ventana
      titulo="Lo que come hoy"
      bajada={form ? `Lo contó el ${diaDelAnioEnCurso(fechaCivil(form.answeredAt, zona), hoy)}. Es para charlarlo: lo que elijas acá no se guarda.` : null}
      ancho="media"
      alCerrar={alCerrar}
      pie={
        comidas.length > 0 ? (
          <>
            <span className="be-nota" role="status">
              {copiado === 'si' ? 'Copiado.' : copiado === 'no' ? 'El navegador no dejó copiarlo.' : ''}
            </span>
            <button type="button" className="be-boton" onClick={() => void copiar()}>
              <Icono nombre="duplicar" tamano={18} />
              Copiar la lista
            </button>
          </>
        ) : null
      }
    >
      {falla && falla.lectura.tipo === 'falla' ? <Falla texto={textoDelPorQue(falla.lectura.motivo, 'lo que contó')} reintentar={() => falla.releer(true)} /> : null}
      {leyendo ? <span className="be-espera be-plan__leyendo" role="status" aria-label="Leyendo lo que contó" /> : null}
      {!falla && !leyendo && comidas.length === 0 ? (
        <div className="be-plan__empezar">
          <p>{form ? `${nombre} no contó sus comidas de la semana en «Cómo comés hoy».` : `${nombre} todavía no respondió «Cómo comés hoy».`}</p>
          {!form ? (
            <button type="button" className="be-boton be-boton--secundario" aria-haspopup="dialog" onClick={() => abrir({ que: 'pedir', area: 'nutricion' })}>
              Pedírselo
            </button>
          ) : null}
        </div>
      ) : null}
      {comidas.length > 0 ? (
        <ol className="be-plan__come">
          {comidas.map((c) => (
            <li key={c.numero}>
              <p>
                {c.momento ? <small>{c.momento}</small> : null}
                {c.que ?? 'No dijo qué come.'}
                {c.detalle ? <small>{c.detalle}</small> : null}
              </p>
              <Pastillas
                etiqueta={`Qué hacemos con ${c.texto}`}
                opciones={DECISIONES.map((x) => ({ valor: x.clave, texto: x.texto, icono: <Icono nombre={x.icono} tamano={15} /> }))}
                elegidas={van.has(c.numero) ? [van.get(c.numero)!] : []}
                alTocar={(x) => {
                  setCopiado(null);
                  setVan(decidir(van, c.numero, x));
                }}
              />
            </li>
          ))}
        </ol>
      ) : null}
    </Ventana>
  );
}
