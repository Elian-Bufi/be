/**
 * El cuerpo de mujer del dibujo de los músculos: las mismas capas, zonas y encuadre que el de varón
 * (`pantallas/miniaturas-de-la-sesion.tsx`). Son las imágenes que usa la web (`apps/web/public/zonas`).
 */
import type { IdDeZonaMuscular, VistaAnatomica } from '@be/domain';
import type { ImageSourcePropType } from 'react-native';

export const CUERPO_DE_MUJER: Readonly<Record<VistaAnatomica, ImageSourcePropType>> = {
  ANTERIOR: require('../../../assets/zonas/be-body-f-front.webp') as ImageSourcePropType,
  POSTERIOR: require('../../../assets/zonas/be-body-f-back.webp') as ImageSourcePropType,
};

export const MASCARAS_DE_MUJER: Readonly<Record<VistaAnatomica, Partial<Record<IdDeZonaMuscular, ImageSourcePropType>>>> = {
  ANTERIOR: {
    deltoides: require('../../../assets/zonas/be-mask-f-front-deltoides.png') as ImageSourcePropType,
    pectoral: require('../../../assets/zonas/be-mask-f-front-pectoral.png') as ImageSourcePropType,
    biceps: require('../../../assets/zonas/be-mask-f-front-biceps.png') as ImageSourcePropType,
    antebrazo: require('../../../assets/zonas/be-mask-f-front-antebrazo.png') as ImageSourcePropType,
    'recto-abdominal': require('../../../assets/zonas/be-mask-f-front-recto-abdominal.png') as ImageSourcePropType,
    oblicuos: require('../../../assets/zonas/be-mask-f-front-oblicuos.png') as ImageSourcePropType,
    cuadriceps: require('../../../assets/zonas/be-mask-f-front-cuadriceps.png') as ImageSourcePropType,
    aductores: require('../../../assets/zonas/be-mask-f-front-aductores.png') as ImageSourcePropType,
    tibial: require('../../../assets/zonas/be-mask-f-front-tibial.png') as ImageSourcePropType,
  },
  POSTERIOR: {
    trapecio: require('../../../assets/zonas/be-mask-f-back-trapecio.png') as ImageSourcePropType,
    deltoides: require('../../../assets/zonas/be-mask-f-back-deltoides.png') as ImageSourcePropType,
    romboides: require('../../../assets/zonas/be-mask-f-back-romboides.png') as ImageSourcePropType,
    dorsal: require('../../../assets/zonas/be-mask-f-back-dorsal.png') as ImageSourcePropType,
    triceps: require('../../../assets/zonas/be-mask-f-back-triceps.png') as ImageSourcePropType,
    antebrazo: require('../../../assets/zonas/be-mask-f-back-antebrazo.png') as ImageSourcePropType,
    erectores: require('../../../assets/zonas/be-mask-f-back-erectores.png') as ImageSourcePropType,
    gluteos: require('../../../assets/zonas/be-mask-f-back-gluteos.png') as ImageSourcePropType,
    isquios: require('../../../assets/zonas/be-mask-f-back-isquios.png') as ImageSourcePropType,
    gemelos: require('../../../assets/zonas/be-mask-f-back-gemelos.png') as ImageSourcePropType,
  },
};
