import { VALID_FILENAME } from './formats.js';

export { VALID_FILENAME };

export function validateFilename(f) {
  return VALID_FILENAME.test(f) && !f.includes('..');
}
