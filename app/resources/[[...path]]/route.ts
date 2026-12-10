export const dynamic = "force-dynamic";

const UPSTREAM_HOST = "hinthar-resources.netlify.app";
const PUBLIC_HOST = "hinthar.education";

const STRIP_REQUEST_HEADERS = [
  "host",
  "cookie",
  "authorization",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "accept-encoding",
  "x-forwarded-host",
  "x-forwarded-proto",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "cf-worker",
];

const STRIP_RESPONSE_HEADERS = [
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
];

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

async function proxyToResources(request: Request): Promise<Response> {
  const url = new URL(request.url);
  url.hostname = UPSTREAM_HOST;
  url.protocol = "https:";
  url.port = "";

  const forwardHeaders = new Headers(request.headers);
  for (const header of STRIP_REQUEST_HEADERS) {
    forwardHeaders.delete(header);
  }

  const init: RequestInit = {
    method: request.method,
    headers: forwardHeaders,
    redirect: "manual",
  };

  if (request.method !== "GET" && request.method !== "HEAD" && request.body) {
    init.body = await request.arrayBuffer();
  }

  let res: Response;
  try {
    res = await fetch(url.toString(), init);
  } catch {
    return new Response("Upstream resources service unavailable.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }

  const headers = new Headers(res.headers);
  for (const header of STRIP_RESPONSE_HEADERS) {
    headers.delete(header);
  }

  const location = headers.get("location");
  if (location?.includes(UPSTREAM_HOST)) {
    headers.set("location", location.replaceAll(UPSTREAM_HOST, PUBLIC_HOST));
  }

  const isNullBody =
    request.method === "HEAD" || NULL_BODY_STATUSES.has(res.status);
  if (isNullBody) {
    res.body?.cancel().catch(() => {});
  }

  return new Response(isNullBody ? null : res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export const GET = proxyToResources;
export const HEAD = proxyToResources;
export const POST = proxyToResources;
export const PUT = proxyToResources;
export const PATCH = proxyToResources;
export const DELETE = proxyToResources;
export const OPTIONS = proxyToResources;
