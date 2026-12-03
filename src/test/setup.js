import { expect, vi } from 'vitest'
import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom'

// Usa el almacenamiento aislado de jsdom, incluso si Node expone localStorage.
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: globalThis.jsdom.window.localStorage,
})

// No need for afterEach(() => cleanup()) and mock clearing anymore, 
// enabled clearMocks and restoreMocks in vitest.config.js


// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  takeRecords() {
    return []
  }
  unobserve() {}
}
