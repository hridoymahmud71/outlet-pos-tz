import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';

// Animations would only slow the tests down and make "is it gone yet" checks flaky.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no matchMedia; the theme code asks for the system colour scheme.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }),
});

afterEach(() => cleanup());
window.scrollTo = () => undefined;
