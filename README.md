# BE

BE acompaña el seguimiento de una persona con sus profesionales de Nutrición, Entrenamiento y Antropometría a lo largo del tiempo. La persona registra lo que hace desde la app; cada profesional ve la historia de su área, la revisa y decide, y con el permiso de la persona planifica teniendo en cuenta lo de las otras áreas.

Trabajo final de Analista de Sistemas · Elián Bufi · Escuela Da Vinci.

BE se especificó por completo antes de escribir código. **La fuente de verdad es el legajo en [`docs/legajo`](docs/legajo).** El código implementa lo que el legajo dice, y cada cambio lo demuestra con un bloque `TRACE` y sus pruebas.

## Qué hay en el repositorio

| Ruta | Contenido |
|---|---|
| `apps/api` | API en NestJS, un monolito modular sobre PostgreSQL |
| `apps/web` | Website en Next.js (export estático): el escritorio del profesional y la cuenta |
| `apps/mobile` | App de Android en Expo / React Native, para la persona |
| `packages/domain` | Lo que comparten la API, el website y la app: tipos, contratos, textos de las pantallas y reglas puras, con sus pruebas |
| `prisma` | Esquema y migraciones de la base |
| `test/integration` | Pruebas de integración contra un PostgreSQL 16 real |
| `docs/legajo` · `docs/actas` | El legajo canónico y las actas |
| `docs/MANIFEST.sha256` | Los hashes del legajo: `npm run legajo:verificar` |
| `docs/DEUDA_LEGAJO.md` | Las decisiones tomadas donde la implementación necesitó precisar el legajo |
| `DECISIONES_TECNICAS.md` | Las tecnologías elegidas y por qué |
| `docs/DESPLIEGUE.md` | Cómo se despliega y cómo se vuelve atrás |

## Para ver BE

| Qué | Dónde |
|---|---|
| El website, en el ambiente de prueba | `https://be-web-1ngj.onrender.com` |
| La app de Android | La última versión, siempre en `https://github.com/Elian-Bufi/be/releases/latest` |
| Para entender BE: guía central, cuaderno de datos y plan de estudio | [`docs/guias/ENTENDER-BE/LEEME.md`](docs/guias/ENTENDER-BE/LEEME.md) |
| La demostración, paso a paso | [`EVIDENCIA/ENTREGA/GUIA-DEMO.md`](EVIDENCIA/ENTREGA/GUIA-DEMO.md) |
| Qué demuestra cada parte | `DEFENSA/` (la lectura razonada) y `EVIDENCIA/` (pruebas, capturas y resultados de la integración continua) |
| Las buenas prácticas de UX y UI | [`docs/ux/GUIA-UX-UI.md`](docs/ux/GUIA-UX-UI.md) |

## Desarrollo

Requiere Node 22 (`.nvmrc`).

```bash
npm ci
npx prisma generate
npm run typecheck
npm test                  # dominio + API (sin base de datos)
npm run test:integration  # requiere Docker
npm run build:api && npm run build:web
npm run audit:prod        # falla con vulnerabilidades altas o críticas
```

Solo datos sintéticos, en todos los ambientes.

## Licencia

Todos los derechos reservados. Ver [LICENSE](LICENSE): que el repositorio sea visible no otorga ninguna licencia de uso.
