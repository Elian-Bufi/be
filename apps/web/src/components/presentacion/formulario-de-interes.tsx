'use client';

/**
 * «Quiero empezar», en la página del servicio de seguimiento (app/seguimiento/page.tsx). Pedido de Elián del 21/12: un
 * embudo de ventas. Por ahora los interesados llegan por WhatsApp; la lista de interesados dentro de BE (un CRM, con sus
 * estados) viene después.
 *
 * El formulario no envía nada a BE ni guarda nada: arma el mensaje con lo que la persona eligió y abre su WhatsApp con
 * ese mensaje, para que lo mande ella. El número es el de `BE_WHATSAPP_DEL_SERVICIO` (next.config.mjs), que se carga en
 * el build y no es secreto: está en la página. Sin número, el mensaje se puede copiar para mandarlo por Instagram.
 */
import { useId, useState, type FormEvent } from 'react';

export const OBJETIVOS = ['Bajar grasa', 'Ganar músculo', 'Rendir más en mi deporte', 'Ordenar mis comidas', 'Otro'] as const;
export const CUANDO = ['Esta semana', 'Este mes', 'Primero quiero saber más'] as const;
export const INSTAGRAM_DEL_SERVICIO = 'be_fitsystem';

export interface Interes {
  readonly nombre: string;
  readonly zona: string;
  readonly objetivo: string;
  readonly cuando: string;
  readonly comentario: string;
}

/** El mensaje que la persona manda, en su voz. Lo que dejó vacío no aparece. */
export function mensajeDeInteres(i: Interes): string {
  const lineas = [
    `Hola, Elián. Soy ${i.nombre.trim()}.`,
    'Me interesa el seguimiento de 5 semanas.',
    i.zona.trim() ? `Vivo en ${i.zona.trim()}.` : '',
    i.objetivo ? `Mi objetivo: ${i.objetivo.toLowerCase()}.` : '',
    i.cuando ? `¿Cuándo podría empezar? ${i.cuando}.` : '',
    i.comentario.trim() ? i.comentario.trim() : '',
  ];
  return lineas.filter(Boolean).join('\n');
}

/** El enlace de WhatsApp con el mensaje armado. El número va solo con dígitos, con el código de país (54 9 …). */
export function enlaceDeWhatsApp(numero: string, mensaje: string): string {
  return `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(mensaje)}`;
}

const NUMERO = process.env.BE_WHATSAPP_DEL_SERVICIO ?? '';

export function FormularioDeInteres() {
  const id = useId();
  const [nombre, setNombre] = useState('');
  const [zona, setZona] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [cuando, setCuando] = useState('');
  const [comentario, setComentario] = useState('');
  const [copiado, setCopiado] = useState(false);
  const mensaje = mensajeDeInteres({ nombre, zona, objetivo, cuando, comentario });

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!nombre.trim()) return;
    if (NUMERO) window.location.href = enlaceDeWhatsApp(NUMERO, mensaje);
    else
      void navigator.clipboard?.writeText(mensaje).then(
        () => setCopiado(true),
        () => setCopiado(false),
      );
  }

  return (
    <form className="pt-interes" aria-labelledby={`${id}-titulo`} onSubmit={enviar}>
      <p className="pt-interes__titulo" id={`${id}-titulo`}>
        Contame de vos
      </p>
      <div className="pt-interes__campo">
        <label htmlFor={`${id}-nombre`}>Tu nombre</label>
        <input id={`${id}-nombre`} autoComplete="given-name" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>
      <div className="pt-interes__campo">
        <label htmlFor={`${id}-zona`}>¿Dónde vivís?</label>
        <input id={`${id}-zona`} autoComplete="address-level2" placeholder="Barrio o localidad" value={zona} onChange={(e) => setZona(e.target.value)} />
      </div>
      <fieldset className="pt-interes__opciones">
        <legend>¿Qué querés lograr?</legend>
        {OBJETIVOS.map((o) => (
          <label key={o} className="pt-opcion">
            <input type="radio" name={`${id}-objetivo`} value={o} checked={objetivo === o} onChange={() => setObjetivo(o)} /> {o}
          </label>
        ))}
      </fieldset>
      <fieldset className="pt-interes__opciones">
        <legend>¿Cuándo podrías empezar?</legend>
        {CUANDO.map((c) => (
          <label key={c} className="pt-opcion">
            <input type="radio" name={`${id}-cuando`} value={c} checked={cuando === c} onChange={() => setCuando(c)} /> {c}
          </label>
        ))}
      </fieldset>
      <div className="pt-interes__campo">
        <label htmlFor={`${id}-comentario`}>
          Algo más que quieras contarme <span>(si querés)</span>
        </label>
        <textarea id={`${id}-comentario`} rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} />
      </div>
      <div className="pt-interes__envio">
        <button className="pt-boton pt-boton--primario" type="submit">
          {NUMERO ? 'Mandarme el mensaje por WhatsApp' : 'Copiar el mensaje'}{' '}
          <span className="pt-flechita" aria-hidden="true">
            →
          </span>
        </button>
        <p className="pt-interes__nota" aria-live="polite">
          {NUMERO ? (
            'Se abre tu WhatsApp con el mensaje armado: lo mandás vos. Esta página no guarda nada.'
          ) : copiado ? (
            <>
              Copiado. Pegámelo por Instagram, en{' '}
              <a href={`https://www.instagram.com/${INSTAGRAM_DEL_SERVICIO}/`} rel="noopener noreferrer" target="_blank">
                @{INSTAGRAM_DEL_SERVICIO}
              </a>
              .
            </>
          ) : (
            <>
              El mensaje se copia y me lo mandás por Instagram, en @{INSTAGRAM_DEL_SERVICIO}. Esta página no guarda nada.
            </>
          )}
        </p>
      </div>
    </form>
  );
}
