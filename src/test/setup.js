import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  if (typeof window !== 'undefined' && /\/play\/?$/i.test(window.location?.pathname || '')) {
    window.history.replaceState({}, '', '/');
  }
});
