/**
 * La hoja de la máquina tal como viene en la página, sin esperar a la web: la llena `public/abrir/maquina-primero.js` apenas contesta BE, y
 * `Hoja` la reemplaza, con las mismas clases y en el mismo lugar, cuando está lista. Lo que solo anda con la web (la figura, el plano) deja
 * acá su lugar guardado. Es del servidor: no suma nada a lo que baja el teléfono.
 */
import { LARGO_DEL_CODIGO_DE_MAQUINA, LETRAS_DEL_CODIGO_DE_MAQUINA, ZONAS_MUSCULARES } from '@be/domain';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Enlace } from '../../../components/enlace';

const GUION = '/abrir/maquina-primero.js';
/** El nombre cambia con lo que tiene adentro: el teléfono nunca usa uno viejo con una hoja nueva. */
const version = createHash('sha256').update(readFileSync(join(process.cwd(), 'public', GUION))).digest('hex').slice(0, 10);

export function Primero() {
  return (
    <>
      <script
        async
        fetchPriority="high"
        src={`${GUION}?v=${version}`}
        data-api={`${process.env.BE_API_BASE_URL ?? ''}/api/v1`}
        data-codigo={`^[${LETRAS_DEL_CODIGO_DE_MAQUINA}]{${LARGO_DEL_CODIGO_DE_MAQUINA}}$`}
        data-zonas={JSON.stringify(ZONAS_MUSCULARES.map((z) => [z.zoneId, z.name]))}
      />
      <div data-primero="" role="status">
        <div className="maq-hoja">
          <span className="visualmente-oculto">Buscando la máquina…</span>
          <span className="be-espera maq-espera-titulo" aria-hidden="true" />
          <span className="be-espera maq-espera-cuerpo" aria-hidden="true" />
        </div>
        <template>
          <article className="maq-hoja">
            <header>
              <p className="maq-donde">
                <span data-va="lugar" />
              </p>
              <h1 data-va="nombre" />
            </header>
            <div className="maq-ver">
              <div className="maq-escenario">
                <fieldset className="be-segmento maq-quien maq-por-venir" aria-hidden="true">
                  <legend className="visualmente-oculto">Qué cuerpo lo hace</legend>
                  <span className="be-segmento__opcion">Ella</span>
                </fieldset>
                <div className="po-cuerpo3d">
                  <div className="po-cuerpo3d__foto" data-va="foto">
                    <span className="be-espera maq-espera-foto" aria-hidden="true" />
                  </div>
                </div>
              </div>
              <fieldset className="maq-tira">
                <legend className="visualmente-oculto">Qué se hace en esta máquina</legend>
                <label>
                  <input type="radio" name="primero" />
                  <span className="maq-tira__foto be-espera" />
                  <span />
                </label>
              </fieldset>
            </div>
            <div className="maq-dice">
              <h2 data-va="ejercicio" />
              <dl className="maq-musculos">
                <div>
                  <dt>Trabajan</dt>
                  <dd data-va="trabajan" />
                </div>
                <div data-acompanan="">
                  <dt>Acompañan</dt>
                  <dd data-va="acompanan" />
                </div>
              </dl>
              <p className="maq-guia">Se encienden más fuerte al empujar y más suave al volver. Es una guía visual, no una medición.</p>
              <section className="maq-lugar" aria-busy="true">
                <h2>Dónde está</h2>
                <span className="be-espera maq-espera-plano" aria-hidden="true" />
              </section>
              <section className="maq-seguir">
                <h2>¿Entrenás con BE?</h2>
                <p>Tus series, tus kilos y tus descansos están en la app.</p>
                <a className="be-boton" href="be://abrir/maquina?c=" data-abrir-be="">
                  Abrir BE
                </a>
                <Enlace className="be-boton be-boton--secundario" href="/#la-app" prefetch={false}>
                  Todavía no la tengo
                </Enlace>
              </section>
            </div>
          </article>
        </template>
      </div>
    </>
  );
}
