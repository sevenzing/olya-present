export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function isUuid(value: string) {
  return /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);
}

export function isPublicRoomId(value: string) {
  return /^[A-Z0-9]{6}$/.test(value);
}
