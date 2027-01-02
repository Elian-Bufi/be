/** Las medidas que tienen su «Cómo se toma». Va aparte para preguntarlo sin traer los dibujos; una prueba mira que sean las mismas. */
export const TIENE_COMO_SE_TOMA: ReadonlySet<string> = new Set([
  'peso',
  'talla',
  ...['cintura', 'cadera', 'brazo-relajado', 'muslo', 'pantorrilla'].map((x) => `perimetro-${x}`),
  ...['triceps', 'biceps', 'subescapular', 'cresta-iliaca', 'supraespinal', 'abdominal', 'muslo-frontal', 'pantorrilla'].map((x) => `pliegue-${x}`),
  ...['humero', 'biestiloideo', 'biacromial', 'biiliocrestal'].map((x) => `diametro-${x}`),
]);
