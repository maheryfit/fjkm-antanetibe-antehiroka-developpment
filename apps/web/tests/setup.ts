import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { forgetWebGLProbe } from '../src/motion/webgl';

afterEach(() => {
  cleanup();
  forgetWebGLProbe();
});
