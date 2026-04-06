export function json(data: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...(init?.headers ?? {}),
    },
  })
}

export function notFound(message = "Not found") {
  return json({ error: message }, { status: 404 })
}

export function badRequest(message: string) {
  return json({ error: message }, { status: 400 })
}

export function unauthorized(message = "Authentication required") {
  return json({ error: message }, { status: 401 })
}

export function forbidden(message = "Forbidden") {
  return json({ error: message }, { status: 403 })
}

export function methodNotAllowed() {
  return json({ error: "Method not allowed" }, { status: 405 })
}

export function serverError(message = "Internal server error") {
  return json({ error: message }, { status: 500 })
}

