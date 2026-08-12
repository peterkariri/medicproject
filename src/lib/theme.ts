/**
 * Theme constants shared by the server and the client.
 *
 * These deliberately live outside `ThemeProvider`, which is a `'use client'`
 * module. A server component importing a plain value from a client module does
 * not get the value — Next replaces it with a stub that throws when called, and
 * interpolating that stub into the pre-paint theme script produced a script
 * that failed to parse. The result was silent: the bootstrap never ran, so
 * every load repainted from light to the stored theme.
 */

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'ghmp-theme';
