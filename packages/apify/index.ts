/**
 * Branded Type for Port
 */
export type Port = number & { readonly __brand: "Port" };

type Handler = (req: Request) => Response | Promise<Response>;

export class Apify {
  private routes: { [key: string]: { [method: string]: Handler } } = {};

  get(path: string, handler: (req: Request) => Response | Promise<Response>) {
    this.addRoute('GET', path, handler);
    return this;
  }

  post(path: string, handler: (req: Request) => Response | Promise<Response>) {
    this.addRoute('POST', path, handler);
    return this;
  }

  private addRoute(method: string, path: string, handler: Handler) {
    if (!this.routes[path]) this.routes[path] = {};
    this.routes[path][method] = handler;
  }

  listen(port: Port | number, callback?: () => void) {
    const server = Bun.serve({
      port: port as number,
      fetch: async (req) => {
        const url = new URL(req.url);
        const path = url.pathname;
        const method = req.method;

        if (this.routes[path] && this.routes[path][method]) {
          try {
            return await this.routes[path][method](req);
          } catch (e) {
            console.error(e);
            return new Response("Internal Server Error", { status: 500 });
          }
        }

        return new Response("Not Found", { status: 404 });
      },
    });

    if (callback) callback();
    return server;
  }
}

/**
 * Helper to create JSON responses easily
 */
export const json = (data: any, init?: ResponseInit) => {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      ...init?.headers,
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
};

export default Apify;
