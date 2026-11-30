// The photo formats Shelf works with. Every list of file extensions in the
// app (server and Electron main) comes from here, so adding a camera format
// is one edit.

// Raw formats. Shelf culls them from the JPEG the camera embedded, so a
// format only needs ExifTool to find that preview; DNG conversion is the
// only step that has to understand the raw data itself.
export const RAW_EXTENSIONS = ['cr3', 'cr2', 'arw', 'nef', 'raf', 'orf', 'rw2', 'pef'];

// Finished images a camera or editor delivers next to (or instead of) a raw.
export const DELIVERY_EXTENSIONS = ['jpg', 'jpeg', 'tif', 'tiff'];

// Everything Shelf lists, marks and sorts: the raws, DNG and the delivery
// formats.
export const PHOTO_EXTENSIONS = [...RAW_EXTENSIONS, 'dng', ...DELIVERY_EXTENSIONS];

const group = (exts) => `(${exts.join('|')})`;

// "IMG_0001.CR3" → true. Case-insensitive.
export const IMAGE_RE = new RegExp(`\\.${group(PHOTO_EXTENSIONS)}$`, 'i');

// Raws that Convert to DNG accepts.
export const RAW_RE = new RegExp(`\\.${group(RAW_EXTENSIONS)}$`, 'i');

// JPEG and TIFF: the half of a RAW+JPG pair that doesn't own the shared sidecar.
export const DELIVERY_RE = new RegExp(`\\.${group(DELIVERY_EXTENSIONS)}$`, 'i');

// A bare photo filename that's safe to join onto a folder path: starts with
// a word character, then only word characters, dots, spaces and dashes.
export const VALID_FILENAME = new RegExp(`^[\\w][\\w. -]*\\.${group(PHOTO_EXTENSIONS)}$`, 'i');
