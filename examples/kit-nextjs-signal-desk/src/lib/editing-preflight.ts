import type { NextRequest } from 'next/server';

export function editingPreflight(handler: (request: NextRequest) => Response | Promise<Response>) {
  return async (request: NextRequest) => {
    if (!process.env.SITECORE_EDITING_SECRET) return new Response(null, { status: 404 });

    const response = await handler(request);
    if (response.ok && response.headers.has('Access-Control-Allow-Origin') &&
        request.headers.get('Access-Control-Request-Private-Network') === 'true') {
      response.headers.set('Access-Control-Allow-Private-Network', 'true');
    }
    return response;
  };
}
