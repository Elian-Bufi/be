'use client';

/**
 * Devolverle el acceso a alguien que no puede recuperar su contraseña: se verifica que es esa persona, por el canal de ayuda, y se le
 * da un código que vale 24 horas y una sola vez.
 * - **Emitirlo cierra todas sus sesiones y anula el código anterior:** se confirma diciéndolo.
 * - **El código se ve una sola vez,** en la página y no en una ventana que se cierre sin querer. Irse con el código a la vista pregunta.
 * - Si se corta la conexión no se manda de nuevo solo: cada vez que se emite, es otro código.
 */
import { COPY, COPY_RECUPERACION, COPY_RESTABLECER_SEGUNDO_FACTOR, LARGO_MAXIMO_DEL_FUNDAMENTO, SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO, type RecuperacionAsistidaResponse, type ResultadoAdministrativo } from '@be/domain';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useCambiosParaSalir } from '../../../../components/salida-segura';
import { apiAdministrativa } from '../../../../lib/api-administrativa';
import { fecha } from '../../../../lib/formato';
import { esIncierto } from '../../../../lib/intento';
import { CampoDeAcceso } from '../acceso/campo-de-acceso';
import { useGuardar } from '../../datos/guardar';
import { Campo } from '../../piezas/campo';
import { Falla } from '../../piezas/falla';
import { Copiar } from '../copiar';
import { useAvisar } from '../marco';
import { BotonQueManda, Confirmacion } from '../piezas';
import { useErrores } from '../usar-mandar';
import { usePedir } from '../usar-pedir';

const A = COPY_RECUPERACION.asistida;
const R = COPY_RESTABLECER_SEGUNDO_FACTOR;
type Emitido = RecuperacionAsistidaResponse['data'] & { readonly de: string };

export function RecuperarElAcceso() {
  const [emitido, setEmitido] = useState<Emitido | null>(null);
  return (
    <>
      <header className="be-cabeza">
        <h1>Recuperar el acceso</h1>
      </header>
      <div className="be-admin-columna">{emitido ? <ElCodigo emitido={emitido} alTerminar={() => setEmitido(null)} /> : <Emitir alEmitir={setEmitido} />}</div>
      {SEGUNDO_FACTOR_DEL_PROFESIONAL_EXIGIDO ? <Restablecer /> : null}
    </>
  );
}

function ElCodigo({ emitido, alTerminar }: { emitido: Emitido; alTerminar: () => void }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus(), []);
  useCambiosParaSalir(true, 'el código, que no se vuelve a mostrar');
  const sesiones = emitido.sessionsRevoked;
  return (
    <section className="be-admin-emitido">
      <h2 ref={titulo} tabIndex={-1}>
        El código para {emitido.de}
      </h2>
      <p className="be-admin-emitido__codigo">{emitido.code}</p>
      <p>
        Dáselo por el canal de ayuda: <strong>no se vuelve a mostrar.</strong> {A.vence(fecha(emitido.expiresAt))} {sesiones === 0 ? 'No tenía sesiones abiertas.' : sesiones === 1 ? 'Se cerró su sesión.' : `Se cerraron sus ${sesiones} sesiones.`}
      </p>
      <p className="be-nota">{A.comoSigue}</p>
      <div className="be-admin-salidas">
        <Copiar que={emitido.code} texto="Copiar el código" />
        <button type="button" className="be-boton" onClick={alTerminar}>
          Listo, ya se lo di
        </button>
      </div>
    </section>
  );
}

type Escrito = { readonly email: string; readonly rationale: string };

/** El correo de la cuenta y cómo se verificó a la persona; después, qué pasa al confirmarlo. */
function ConLaCuentaDe<T>({
  dice,
  problemas,
  hacer,
  alHacerlo,
}: {
  dice: { readonly titulo: string; readonly queEs: string; readonly correo: string; readonly fundamento: string; readonly ayuda: string; readonly boton: string; readonly haciendo: string; readonly pregunta: string; readonly pasa: (correo: string) => ReactNode; readonly sinSaber: string; readonly sinCuenta: string };
  problemas: Readonly<Record<string, string>>;
  hacer: (token: string, p: Escrito) => Promise<ResultadoAdministrativo<{ readonly data: T }>>;
  alHacerlo: (datos: T, correo: string) => void;
}) {
  const pedir = usePedir();
  const { guardando: haciendo, guardar } = useGuardar();
  const { formulario, errores, marcar } = useErrores<'correo' | 'fundamento'>();
  const [correo, setCorreo] = useState('');
  const [fundamento, setFundamento] = useState('');
  const [falla, setFalla] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  useCambiosParaSalir(fundamento !== '', 'lo que escribiste');

  function revisar(e: FormEvent) {
    e.preventDefault();
    setFalla(null);
    if (marcar({ correo: correo.trim() ? undefined : problemas.INVALID_LOCAL_IDENTIFIER, fundamento: fundamento.trim() ? undefined : problemas.RATIONALE_REQUIRED })) return;
    setConfirmando(true);
  }
  async function confirmar() {
    const r = await guardar(() => pedir((token) => hacer(token, { email: correo.trim(), rationale: fundamento.trim() })));
    if (!r) return;
    setConfirmando(false);
    if (r.ok) {
      const de = correo.trim();
      setCorreo('');
      setFundamento('');
      return alHacerlo(r.datos.data, de);
    }
    if (r.tipo === 'API' && r.codigo === 'VALIDATION_FAILED' && r.issues.length > 0) {
      const nuevos: { correo?: string; fundamento?: string } = {};
      for (const i of r.issues) nuevos[i.path === 'rationale' ? 'fundamento' : 'correo'] ??= problemas[i.code] ?? 'Revisá este dato.';
      return void marcar(nuevos);
    }
    if (r.tipo === 'API' && r.codigo === 'RESOURCE_NOT_FOUND') return void marcar({ correo: dice.sinCuenta });
    setFalla(esIncierto(r) ? dice.sinSaber : r.tipo === 'API' && r.codigo === 'RATE_LIMITED' ? COPY.demasiadosIntentos : COPY.noDisponible);
  }
  return (
    <section>
      <h2>{dice.titulo}</h2>
      <p>{dice.queEs}</p>
      <form ref={formulario} className="be-formulario" onSubmit={revisar} noValidate>
        {falla ? <Falla texto={falla} /> : null}
        <CampoDeAcceso que="correo-de-otra-persona" etiqueta={dice.correo} valor={correo} alCambiar={setCorreo} error={errores.correo} enviando={haciendo} />
        <Campo etiqueta={dice.fundamento} ayuda={dice.ayuda} valor={fundamento} alCambiar={setFundamento} error={errores.fundamento} maximo={LARGO_MAXIMO_DEL_FUNDAMENTO} renglones={3} deshabilitado={haciendo} />
        <div className="be-admin-salidas">
          <button type="submit" className="be-boton" aria-haspopup="dialog">
            {dice.boton}
          </button>
        </div>
      </form>
      {confirmando ? (
        <Confirmacion titulo={dice.pregunta} confirmar={dice.boton} mandandoDice={dice.haciendo} mandando={haciendo} alConfirmar={() => void confirmar()} alCerrar={() => setConfirmando(false)}>
          {dice.pasa(correo.trim())}
        </Confirmacion>
      ) : null}
    </section>
  );
}

function Emitir({ alEmitir }: { alEmitir: (e: Emitido) => void }) {
  return (
    <ConLaCuentaDe
      dice={{
        titulo: 'Cuando no puede cambiar su contraseña',
        queEs: 'Primero verificá, por el canal de ayuda, que es la persona de la cuenta. Después le das un código, y con él define una contraseña nueva: su cuenta, su historia y sus vínculos siguen iguales.',
        correo: A.correo,
        fundamento: A.fundamento,
        ayuda: A.fundamentoAyuda,
        boton: A.emitir,
        haciendo: A.emitiendo,
        pregunta: '¿Emitir el código?',
        pasa: (correo) => (
          <>
            <p>
              Se cierran <strong>todas las sesiones de {correo}</strong>, en el website y en la app: va a tener que entrar de nuevo, con este código y una contraseña nueva.
            </p>
            <p>Si ya le habías dado otro código, deja de valer.</p>
          </>
        ),
        sinSaber: 'Se cortó la conexión y no sabemos si se emitió. Emitilo otra vez: el código nuevo anula al anterior.',
        sinCuenta: A.sinCuenta,
      }}
      problemas={A.problemas}
      hacer={(token, p) => apiAdministrativa.emitirRecuperacionAsistida(token, p)}
      alHacerlo={(datos, de) => alEmitir({ ...datos, de })}
    />
  );
}

/** Solo mientras BE le pida un segundo factor a los profesionales: hoy no se lo pide. */
function Restablecer() {
  const avisar = useAvisar();
  return (
    <div className="be-admin-columna">
      <ConLaCuentaDe
        dice={{
          titulo: R.titulo,
          queEs: `${R.queEs} ${R.siHayDudas}`,
          correo: R.correo,
          fundamento: R.fundamento,
          ayuda: R.fundamentoAyuda,
          boton: R.restablecer,
          haciendo: R.restableciendo,
          pregunta: '¿Restablecer su segundo factor?',
          pasa: (correo) => (
            <p>
              El autenticador y los códigos de {correo} dejan de valer, y se cierran <strong>todas sus sesiones</strong>, también las de la app.
            </p>
          ),
          sinSaber: 'Se cortó la conexión y no sabemos si se restableció. Hacelo otra vez: no cambia nada más.',
          sinCuenta: R.sinCuenta,
        }}
        problemas={R.problemas}
        hacer={(token, p) => apiAdministrativa.restablecerSegundoFactor(token, p)}
        alHacerlo={(datos) => avisar({ texto: R.hecho(datos.authenticatorRevoked, datos.sessionsRevoked) })}
      />
    </div>
  );
}
