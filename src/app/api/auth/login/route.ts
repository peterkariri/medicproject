import { NextResponse } from 'next/server';
import { hydrate } from '@/lib/data/hydrate';
import { badRequest, ok, readJson } from '@/lib/api';
import { login } from '@/lib/auth/service';

/** POST /api/auth/login — password check, then either a code or a session. */
export async function POST(request: Request) {
  await hydrate();

  const body = await readJson<{ email?: string; password?: string }>(request);
  if (!body?.email || !body?.password) return badRequest('Email and password are required.');

  const result = await login(body.email, body.password);

  if (!result.ok) {
    // 423 marks a locked account so the client can offer a reset link.
    return NextResponse.json(
      { error: result.error },
      { status: result.code === 'locked' ? 423 : 401 },
    );
  }

  return ok(result);
}
