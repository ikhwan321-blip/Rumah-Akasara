import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, unknown>;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => ApiResponse | void;
  send?: (body: unknown) => ApiResponse | void;
}

export function getHeader(req: ApiRequest, name: string): string {
  const key = name.toLowerCase();
  const val = req.headers[key];
  if (Array.isArray(val)) return val[0] || '';
  return typeof val === 'string' ? val : '';
}

export function getQueryParam(req: ApiRequest, name: string): string {
  if (req.query && req.query[name] !== undefined) {
    const v = req.query[name];
    return Array.isArray(v) ? String(v[0] || '') : String(v || '');
  }
  const urlStr = req.url || '/';
  const parsed = new URL(urlStr, 'http://localhost');
  return parsed.searchParams.get(name) || '';
}

export async function readJsonBody<T = Record<string, unknown>>(req: ApiRequest): Promise<T> {
  if (req.body && typeof req.body === 'object') {
    return req.body as T;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as T;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  return JSON.parse(raw) as T;
}

export function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const r = res.status(statusCode);
    if (r && typeof r.json === 'function') {
      r.json(payload);
    } else {
      res.json(payload);
    }
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export function sendBuffer(
  res: ApiResponse,
  statusCode: number,
  buffer: Buffer,
  contentType: string,
  contentDisposition?: string
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', contentType);
  if (contentDisposition) {
    res.setHeader('Content-Disposition', contentDisposition);
  }
  res.setHeader('Content-Length', String(buffer.length));
  if (typeof res.send === 'function') {
    res.send(buffer);
    return;
  }
  res.end(buffer);
}

export function sendHtml(res: ApiResponse, statusCode: number, html: string): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (typeof res.send === 'function') {
    res.send(html);
    return;
  }
  res.end(html);
}

export function resolveAppBaseUrl(req?: ApiRequest): string {
  const fromEnv = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (fromEnv && fromEnv !== 'MY_APP_URL') {
    return fromEnv;
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim().replace(/^https?:\/\//, '')}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL.trim().replace(/^https?:\/\//, '')}`;
  }
  if (req) {
    const proto = getHeader(req, 'x-forwarded-proto') || 'http';
    const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host');
    if (host) return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}
