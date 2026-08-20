import { NextResponse } from 'next/server';

/** Standard JSON envelope helpers shared by every route handler. */

export const ok = <T,>(data: T, init?: ResponseInit) => NextResponse.json({ data }, init);

export const created = <T,>(data: T) => NextResponse.json({ data }, { status: 201 });

export const badRequest = (message: string) =>
  NextResponse.json({ error: message }, { status: 400 });

export const notFound = (message = 'Not found') =>
  NextResponse.json({ error: message }, { status: 404 });

export const conflict = (message: string) =>
  NextResponse.json({ error: message }, { status: 409 });

/** Parses a JSON body, returning `null` rather than throwing on malformed input. */
export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/** Next 15 delivers dynamic route params as a promise. */
export type RouteContext<T extends Record<string, string>> = { params: Promise<T> };
