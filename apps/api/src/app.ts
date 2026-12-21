import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { adminController } from './controllers/adminController';
import { eventController } from './controllers/eventController';
import { meController } from './controllers/meController';
import { cityController } from './controllers/cityController';
import type { CityService } from './services/cityService';
import { FRANCE_REGIONS } from './data/franceGeo';
import { statsController } from './controllers/statsController';
import { AppError } from './errors';
import { requireActive, type AppEnv } from './middlewares/auth';
import { listingController } from './controllers/listingController';
import { historyController } from './controllers/historyController';
import type { HistoryService } from './services/historyService';
import type { ListingService } from './services/listingService';
import type { EventService } from './services/eventService';
import type { ProfileService } from './services/profileService';
import type { StatsService } from './services/statsService';
import type { ImportService } from './services/importService';
import { importController } from './controllers/importController';
import type { TokenVerifier } from './types';

export interface Deps {
  eventService: EventService;
  profileService: ProfileService;
  listingService: ListingService;
  historyService: HistoryService;
  statsService: StatsService;
  cityService: CityService;
  /** Import des tournois FFE (absent : routes non montées). */
  importService?: ImportService;
  verifyToken: TokenVerifier;
  /** Origines de sites autorisées à appeler l'API depuis un navigateur (jamais de joker). */
  allowedOrigins?: string[];
}

const err = (code: string, message: string, details?: unknown) => ({ error: { code, message, details } });

export function createApp({ eventService, profileService, listingService, historyService, statsService, cityService, importService, verifyToken, allowedOrigins = [] }: Deps) {
  const app = new Hono<AppEnv>();

  app.use('*', secureHeaders());
  app.use(
    '*',
    cors({
      origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    }),
  );
  app.get('/health', (c) => c.json({ status: 'ok' }));
  app.route('/stats', statsController(statsService));
  app.route('/cities', cityController(cityService));
  app.get('/geo/france', (c) => {
    c.header('Cache-Control', 'public, max-age=86400');
    return c.json({ regions: FRANCE_REGIONS });
  });
  app.route('/events', eventController(eventService, verifyToken, requireActive(profileService)));
  app.route('/', listingController(listingService, verifyToken));
  app.route('/me/history', historyController(historyService, verifyToken));
  app.route('/me', meController(profileService, verifyToken));
  app.route('/admin/users', adminController(profileService, verifyToken));
  if (importService) app.route('/admin/import', importController(importService, profileService, verifyToken));

  app.notFound((c) => c.json(err('NOT_FOUND', 'Ressource introuvable'), 404));
  app.onError((e, c) => {
    if (e instanceof AppError) return c.json(err(e.code, e.message, e.details), e.status);
    console.error(e); // détail uniquement dans les logs serveur
    return c.json(err('INTERNAL_ERROR', 'Erreur interne'), 500);
  });

  return app;
}
