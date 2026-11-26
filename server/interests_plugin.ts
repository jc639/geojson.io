import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { FALLBACK_CATEGORIES, SOURCE_ID_RE } from '../app/unguided/schema';

/**
 * Dev-only file backend: lists/reads/writes/deletes interest
 * `<source_id>.json` files in a local folder.
 *
 *   GET    /api/interests/config
 *   GET    /api/interests
 *   PUT    /api/interests/:id     body = file text
 *   DELETE /api/interests/:id
 */
export function parseCategoriesYaml(text: string): string[] {
  return text
    .split('\n')
    .map((l) => /^\s*-\s*([A-Za-z0-9_-]+)\s*(#.*)?$/.exec(l)?.[1])
    .filter((c): c is string => !!c);
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > 5_000_000) {
        reject(new Error('Body too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function interestsPlugin({
  dir,
  categoriesFile
}: {
  dir: string;
  categoriesFile?: string;
}): Plugin {
  const root = path.resolve(dir);

  function categories(): string[] {
    const candidates = [
      categoriesFile,
      path.join(root, '..', 'unguided_processing', 'configs', 'categories.yaml')
    ].filter(Boolean) as string[];
    for (const file of candidates) {
      try {
        const cats = parseCategoriesYaml(fs.readFileSync(file, 'utf8'));
        if (cats.length) return cats;
      } catch {
        // try next
      }
    }
    return FALLBACK_CATEGORIES;
  }

  return {
    name: 'unguided-interests',
    apply: 'serve',
    configureServer(server) {
      fs.mkdirSync(root, { recursive: true });
      server.middlewares.use('/api/interests', (req, res, next) => {
        void (async () => {
          try {
            const url = new URL(req.url ?? '/', 'http://x');
            const id = decodeURIComponent(url.pathname.replace(/^\//, ''));

            if (req.method === 'GET' && id === 'config') {
              return send(res, 200, { dir: root, categories: categories() });
            }
            if (req.method === 'GET' && id === '') {
              const items = fs
                .readdirSync(root)
                .filter((f) => f.endsWith('.json'))
                .sort()
                .map((f) => {
                  const sourceId = f.slice(0, -5);
                  try {
                    const json = JSON.parse(
                      fs.readFileSync(path.join(root, f), 'utf8')
                    );
                    return { sourceId, json };
                  } catch (e) {
                    return { sourceId, error: String(e) };
                  }
                });
              return send(res, 200, items);
            }
            if (!SOURCE_ID_RE.test(id)) {
              return send(res, 400, { error: 'Invalid source id' });
            }
            const file = path.join(root, `${id}.json`);
            if (path.dirname(file) !== root) {
              return send(res, 400, { error: 'Invalid path' });
            }
            if (req.method === 'PUT') {
              const text = await readBody(req);
              JSON.parse(text); // refuse non-JSON
              const create = url.searchParams.get('create') === '1';
              if (create && fs.existsSync(file)) {
                return send(res, 409, { error: `${id}.json already exists` });
              }
              const tmp = `${file}.tmp`;
              fs.writeFileSync(tmp, text);
              fs.renameSync(tmp, file);
              return send(res, 200, { ok: true });
            }
            if (req.method === 'DELETE') {
              fs.rmSync(file, { force: true });
              return send(res, 200, { ok: true });
            }
            next();
          } catch (e) {
            send(res, 500, { error: String(e) });
          }
        })();
      });
    }
  };
}
