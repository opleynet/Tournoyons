import * as pub from '$env/static/public';
import { env as dyn } from '$env/dynamic/public';

/**
 * Adresse de l'API : valeur figée à la construction, sinon variable d'exécution.
 * (Les variables créées à la main dans le tableau de bord Cloudflare sont effacées à chaque déploiement :
 * l'adresse publique vit aussi dans wrangler.toml.)
 */
export const apiBase = (): string => (pub as Record<string, string | undefined>).PUBLIC_API_URL || dyn.PUBLIC_API_URL || '';
