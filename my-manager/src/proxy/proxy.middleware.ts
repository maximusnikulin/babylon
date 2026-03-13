import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { request as undiciRequest } from 'undici';
import { AuthService } from '../auth/auth.service';
import { PasswordsService } from '../passwords/passwords.service';
import { loginHtml } from './login.html';
import { statsHtml } from './stats.html';

const UPSTREAM =
  process.env.UPSTREAM_URL || 'http://remnawave-subscription-page:3010';

const SKIP_REQUEST_HEADERS = new Set([
  'host',
  'content-length',
  'transfer-encoding',
  'connection',
  'keep-alive',
  'upgrade',
  'te',
  'trailers',
]);

const SKIP_RESPONSE_HEADERS = new Set([
  'transfer-encoding',
  'connection',
  'keep-alive',
]);

const STATIC_PREFIXES = ['assets/', 'favicon', '_next/', 'static/'];

const PANEL_URL = process.env.PANEL_URL || '';
const PANEL_API_TOKEN = process.env.PANEL_API_TOKEN || '';

@Injectable()
export class ProxyMiddleware implements NestMiddleware {
  constructor(
    private readonly auth: AuthService,
    private readonly passwords: PasswordsService,
  ) {}

  async use(req: Request, res: Response, _next: NextFunction): Promise<void> {
    const urlParts = req.path.split('/').filter(Boolean);

    if (!urlParts.length) {
      res.status(404).send('Not found');
      return;
    }

    // Stats page
    if (urlParts[0] === 'stats') {
      if (urlParts[1] === 'data') {
        await this.handleStatsData(res);
      } else {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(statsHtml());
      }
      return;
    }

    const userToken = urlParts[0];
    const restPath = urlParts.slice(1).join('/');

    // Login page (GET)
    if (restPath === 'login' && req.method === 'GET') {
      const next = typeof req.query.next === 'string' ? req.query.next : '';
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(loginHtml(userToken, false, next));
      return;
    }

    // Login submit (POST)
    if (restPath === 'login' && req.method === 'POST') {
      await this.handleLogin(req, res, userToken);
      return;
    }

    // Static assets — no auth required
    const fullPath = urlParts.join('/');
    if (STATIC_PREFIXES.some((p) => fullPath.startsWith(p))) {
      await this.proxyRequest(req, res, userToken, restPath);
      return;
    }

    // VPN apps (e.g. Happ) — bypass auth by User-Agent
    const ua = req.headers['user-agent'] ?? '';
    if (ua.includes('Happ/')) {
      await this.proxyRequest(req, res, userToken, restPath);
      return;
    }

    // Auth via session cookie (browser)
    const cookie: string = (req.cookies?.[this.auth.cookieName] as string) ?? '';
    if (this.auth.verifySessionToken(cookie, userToken)) {
      await this.proxyRequest(req, res, userToken, restPath);
      return;
    }

    // No password set for this token — open access
    if (!(await this.passwords.hasPassword(userToken))) {
      await this.proxyRequest(req, res, userToken, restPath);
      return;
    }

    // Redirect to login, preserving the original path
    res.redirect(303, `/${userToken}/login?next=${encodeURIComponent(req.path)}`);
  }

  private async handleStatsData(res: Response): Promise<void> {
    try {
      const resp = await undiciRequest(
        `${PANEL_URL}/api/users?limit=1`,
        { headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` } },
      );
      const body = await resp.body.json() as any;
      res.json({ total: body.response.total });
    } catch (e) {
      res.status(502).json({ error: 'upstream error' });
    }
  }

  private async handleLogin(
    req: Request,
    res: Response,
    userToken: string,
  ): Promise<void> {
    const bodyStr = await this.readRawBody(req);
    const params = new URLSearchParams(bodyStr);
    const password = params.get('password') ?? '';

    const next = typeof req.query.next === 'string' ? req.query.next : '';
    const safeNext =
      next.startsWith(`/${userToken}`) && !next.includes('//') ? next : `/${userToken}`;

    if (
      !(await this.passwords.hasPassword(userToken)) ||
      !(await this.passwords.checkPassword(userToken, password))
    ) {
      res
        .status(401)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .send(loginHtml(userToken, true, next));
      return;
    }

    const sessionToken = this.auth.makeSessionToken(userToken);
    res.cookie(this.auth.cookieName, sessionToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: this.auth.cookieTtlSeconds * 1000,
    });
    res.redirect(303, safeNext);
  }

  private async proxyRequest(
    req: Request,
    res: Response,
    userToken: string,
    path: string,
  ): Promise<void> {
    let url = `${UPSTREAM}/${userToken}`;
    if (path) url += `/${path}`;

    const queryIndex = req.url.indexOf('?');
    if (queryIndex !== -1) {
      const queryString = req.url.slice(queryIndex + 1);
      if (queryString) url += `?${queryString}`;
    }

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (
        !SKIP_REQUEST_HEADERS.has(k.toLowerCase()) &&
        typeof v === 'string'
      ) {
        headers[k] = v;
      }
    }

    const resp = await undiciRequest(url, {
      method: req.method as Parameters<typeof undiciRequest>[1]['method'],
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? null : req,
    });

    for (const [k, v] of Object.entries(resp.headers)) {
      if (!SKIP_RESPONSE_HEADERS.has(k.toLowerCase()) && v !== undefined) {
        res.setHeader(k, v as string | string[]);
      }
    }

    res.status(resp.statusCode);
    resp.body.pipe(res);
  }

  private readRawBody(req: Request): Promise<string> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => resolve(Buffer.concat(chunks).toString()));
      req.on('error', reject);
    });
  }
}
