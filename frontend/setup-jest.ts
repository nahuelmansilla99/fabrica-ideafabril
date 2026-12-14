import { setupZoneTestEnv } from 'jest-preset-angular/setup-env/zone';

setupZoneTestEnv();

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  value: jest.fn(() => null),
});
