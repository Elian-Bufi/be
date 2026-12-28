'use client';

/**
 * Contar cómo es el lugar y escribirnos. Nada se guarda ni se manda desde acá: se arma el mensaje, y se abre el correo de quien
 * mira o se copia. La dirección es la del canal de ayuda, que se lee de la API para que no quede escrita en la página.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Icono } from '../../../../components/icono';
import { api } from '../../../../lib/api';
import { Segmento } from '../../../nuevo/piezas/segmento';
import { mensajeDelLugar, type Lugar, type TipoDeLugar } from './cuentas';

const TIPOS: readonly { valor: TipoDeLugar; texto: string }[] = [
  { valor: 'gimnasio', texto: 'Gimnasio' },
  { valor: 'estudio', texto: 'Estudio' },
  { valor: 'club', texto: 'Club' },
  { valor: 'consultorio', texto: 'Consultorio' },
];

const PASOS = [
  { titulo: 'Contanos cómo es tu lugar', dice: 'Te respondemos en qué está y, antes de empezar, te pasamos el precio.' },
  { titulo: 'Vas a sumar a tu equipo con su correo', dice: 'Administración revisa la matrícula o la formación de cada profesional antes de habilitarlo; no es una certificación. Esos papeles no van a pasar por vos.' },
  { titulo: 'Cada persona va a recibir un enlace', dice: 'Al aceptar va a elegir con quién va y qué comparte.' },
  { titulo: 'Vas a marcar cómo es el lugar', dice: 'Máquinas, horarios, cuota y vencimiento. Lo vas a poder cambiar cuando quieras.' },
];

const PREGUNTAS = [
  { pregunta: '¿Ya se puede usar?', respuesta: 'Todavía no. BE ya funciona para profesionales por su cuenta; lo de esta página lo estamos armando. Si nos escribís, te avisamos cuando puedas empezar.' },
  { pregunta: 'Tengo más de una sede. ¿Se va a pagar por cada una?', respuesta: 'No. Se van a contar juntas las personas de todas tus sedes. Cada sede va a tener su salón, su equipo, sus horarios y sus gastos.' },
  { pregunta: '¿Y si un profesional también atiende por su cuenta?', respuesta: 'Va a usar la misma cuenta de BE. Vos vas a ver solo a las personas que acompaña en tu lugar; las demás no te van a llegar.' },
  { pregunta: '¿Va a servir para un consultorio, sin máquinas?', respuesta: 'Sí. En vez del salón, vas a armar la grilla de consultorios: quién usa cada uno, qué día y a qué hora.' },
  { pregunta: '¿Y si después dejamos de usar BE?', respuesta: 'Cada persona se queda con su historia y cada profesional, con su cuenta. Lo que hayas anotado de los pagos lo vas a poder bajar en una planilla.' },
];

function Contador({ nombre, valor, de, a, paso = 1, alCambiar }: { nombre: string; valor: number; de: number; a: number; paso?: number; alCambiar: (v: number) => void }) {
  const id = useId();
  /** Mientras se escribe, lo escrito; al salir vuelve a mandar el número. */
  const [escrito, setEscrito] = useState<string | null>(null);
  const entra = (v: number) => Math.max(de, Math.min(a, v));
  return (
    <div className="be-inst-forma__cuantos">
      <label htmlFor={id}>{nombre}</label>
      <div className="be-inst-paso" role="group" aria-label={nombre}>
        <button type="button" aria-label="Menos" aria-disabled={valor <= de} onClick={() => alCambiar(entra((Math.ceil(valor / paso) - 1) * paso))}>−</button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={7}
          autoComplete="off"
          value={escrito ?? valor}
          // Al entrar queda todo elegido: lo que se escribe reemplaza, no se suma a lo que estaba.
          onFocus={(ev) => ev.currentTarget.select()}
          onChange={(ev) => {
            const solo = ev.target.value.replace(/\D/g, '');
            setEscrito(solo);
            if (Number(solo) >= de && Number(solo) <= a) alCambiar(Number(solo));
          }}
          onBlur={() => {
            if (escrito) alCambiar(entra(Number(escrito)));
            setEscrito(null);
          }}
        />
        <button type="button" aria-label="Más" aria-disabled={valor >= a} onClick={() => alCambiar(entra((Math.floor(valor / paso) + 1) * paso))}>+</button>
      </div>
    </div>
  );
}

function Formulario() {
  const [lugar, setLugar] = useState<Lugar>({ tipo: 'gimnasio', sedes: 1, profesionales: 6, personas: 40 });
  const [correo, setCorreo] = useState<{ readonly estado: 'leyendo' | 'leido' | 'no-se-pudo'; readonly direccion: string | null }>({ estado: 'leyendo', direccion: null });
  const [intento, setIntento] = useState(0);
  const [copia, setCopia] = useState<'copiado' | 'no-se-pudo' | null>(null);
  const texto = useRef<HTMLParagraphElement>(null);
  const mensaje = mensajeDelLugar(lugar);
  const con = (cambio: Partial<Lugar>) => {
    setLugar((antes) => ({ ...antes, ...cambio }));
    setCopia(null);
  };

  useEffect(() => {
    let sigue = true;
    void api.consultarCanalDeContacto().then((r) => {
      if (sigue) setCorreo(r.ok ? { estado: 'leido', direccion: r.datos.data.supportEmail } : { estado: 'no-se-pudo', direccion: null });
    });
    return () => {
      sigue = false;
    };
  }, [intento]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopia('copiado');
    } catch {
      // Sin permiso para copiar, el mensaje queda seleccionado para copiarlo a mano.
      if (texto.current) getSelection()?.selectAllChildren(texto.current);
      setCopia('no-se-pudo');
    }
  };

  return (
    <div className="be-inst-forma" role="group" aria-labelledby="forma-titulo">
      <h3 id="forma-titulo">Contanos cómo es tu lugar</h3>
      <Segmento className="be-inst-opciones" etiqueta="Qué es" valor={lugar.tipo} opciones={TIPOS} alElegir={(tipo) => con({ tipo })} />
      <Contador nombre="Sedes" valor={lugar.sedes} de={1} a={999} alCambiar={(sedes) => con({ sedes })} />
      <Contador nombre="Profesionales que trabajan ahí" valor={lugar.profesionales} de={1} a={9999} alCambiar={(profesionales) => con({ profesionales })} />
      <Contador nombre="Personas que acompañan" valor={lugar.personas} de={1} a={99999} paso={5} alCambiar={(personas) => con({ personas })} />
      <div className="be-inst-forma__mensaje">
        <small>Lo que nos vas a mandar</small>
        <p ref={texto}>{mensaje}</p>
      </div>
      <div className="be-inst-forma__acciones">
        {correo.direccion ? (
          <a className="be-boton be-inst__grande" href={`mailto:${correo.direccion}?subject=${encodeURIComponent('BE para instituciones')}&body=${encodeURIComponent(mensaje)}`}>
            Escribirnos por correo
          </a>
        ) : null}
        {correo.estado === 'no-se-pudo' ? (
          <button type="button" className="be-boton be-inst__grande" onClick={() => setIntento((n) => n + 1)}>
            Buscar la dirección de nuevo
          </button>
        ) : null}
        <button type="button" className="be-boton be-boton--secundario be-inst__grande" onClick={() => void copiar()}>
          Copiar el mensaje
        </button>
      </div>
      <p className="be-inst__nota" role="status">
        {copia === 'copiado' ? 'Copiado. ' : copia === 'no-se-pudo' ? 'No se pudo copiar: quedó seleccionado para que lo copies. ' : ''}
        {correo.direccion ? `Va a ${correo.direccion}. ` : ''}
        {correo.estado === 'leido' && !correo.direccion ? 'La dirección para escribirnos todavía no está publicada; por ahora podés copiar el mensaje. ' : ''}
        {correo.estado === 'no-se-pudo' ? 'No pudimos leer la dirección para escribirnos. ' : ''}
        El precio depende de cuántos son.
      </p>
    </div>
  );
}

export function Empezar() {
  return (
    <section id="empezar" className="be-inst__banda" data-tema="azul-noche" aria-labelledby="empezar-titulo">
      <div className="be-inst__dos be-inst__dos--arriba">
        <div>
          <h2 id="empezar-titulo">Se empieza <em>con tu equipo</em></h2>
          <ol className="be-inst-pasos">
            {PASOS.map((p) => (
              <li key={p.titulo}>
                <b>{p.titulo}</b>
                {p.dice}
              </li>
            ))}
          </ol>
        </div>
        <Formulario />
      </div>
      <div className="be-inst-preguntas">
        <h2>Antes de escribir</h2>
        <div>
          {PREGUNTAS.map((p, i) => (
            <details key={p.pregunta} open={i === 0}>
              <summary className="be-inst-preguntas__pregunta">
                {p.pregunta}
                <Icono nombre="abajo" tamano={20} />
              </summary>
              <p>{p.respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
