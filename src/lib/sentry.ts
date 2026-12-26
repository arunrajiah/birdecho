import * as Sentry from '@sentry/react-native';
import { scrubEvent } from './scrub';

export function initSentry(): void {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) return;

  const rawRate = parseFloat(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? '');
  const tracesSampleRate = Number.isNaN(rawRate) ? 0.2 : Math.min(1, Math.max(0, rawRate));

  Sentry.init({
    dsn,
    tracesSampleRate,
    environment: process.env.NODE_ENV ?? 'development',

    // Credentials, Base setup codes, Wi-Fi passwords and exact coordinates never leave the phone in a report:
    // headers, URLs, request bodies, messages, extra data and breadcrumbs all go through scrubEvent (scrub.ts).
    sendDefaultPii: false,
    beforeSend(event) {
      return scrubEvent(event);
    },
    beforeBreadcrumb(breadcrumb) {
      return scrubEvent(breadcrumb);
    },
  });
}

// L-1: Capture unexpected exceptions (e.g. store hydration failures) via Sentry
// rather than console.error so they appear in the error dashboard.
export function captureException(error: unknown): void {
  if (process.env.EXPO_PUBLIC_SENTRY_DSN) {
    Sentry.captureException(error);
  } else {
    console.error(error);
  }
}
