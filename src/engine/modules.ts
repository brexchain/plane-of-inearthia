/** Module registry (lead-owned). Order = draw/update order. */
import type { EngineModule } from '../types/earth';
import { createAurora } from './aurora';
import { createBathymetryFlow } from './bathymetryFlow';
import { createConstellations } from './constellations';
import { createDisasters } from './disasters';
import { createDomeRaytracer } from './domeRaytracer';
import { createFlightRoutes } from './flightRoutes';
import { createGeoOverlay3D } from './geoOverlay3D';
import { createHistoricalMaps } from './historicalMaps';
import { createHistoryNamesOverlay } from './historyNamesOverlay';
import { createIssOrbit } from './issOrbit';
import { createJetStreams } from './jetStreams';
import { createKobayashiOuterWorlds } from './kobayashiOuterWorlds';
import { createLighthouse } from './lighthouse';
import { createLocalStage } from './localStage';
import { createMagnetism } from './magnetism';
import { createMoonSurface } from './moonSurface';
import { createSolarClock } from './solarClock';
import { createSubseaCables } from './subseaCables';
import { createTimeZonesOverlay } from './timeZonesOverlay';
import { createWanderingStars } from './wanderingStars';
import { createWeatherClouds } from './weatherClouds';
import { createYachtRoutes } from './yachtRoutes';
import { createVolcanoes } from './volcanoes';
export const createModules = (): EngineModule[] => [
  createHistoricalMaps(), createKobayashiOuterWorlds(), createBathymetryFlow(), createSolarClock(), createTimeZonesOverlay(),
  createSubseaCables(), createYachtRoutes(), createFlightRoutes(), createJetStreams(), createDisasters(), createIssOrbit(), createVolcanoes(), createGeoOverlay3D(), createHistoryNamesOverlay(),
  createLighthouse(), createWeatherClouds(), createAurora(), createMagnetism(), createDomeRaytracer(), createConstellations(), createWanderingStars(),
  createMoonSurface(), createLocalStage(),
];
