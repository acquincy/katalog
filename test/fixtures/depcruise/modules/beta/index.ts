// VIOLATION (fixture): reaches into another module's internals instead of its index.ts
import { secret } from '../alpha/internal/secret.js';
// allowed: through the public index
import { secret as viaIndex } from '../alpha/index.js';
export const beta = secret + viaIndex;
