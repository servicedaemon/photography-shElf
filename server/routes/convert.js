import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { exiftool } from 'exiftool-vendored';
import { invalidateCache } from '../lib/thumbnails.js';
import { RAW_RE as RAW_EXTENSIONS } from '../lib/formats.js';

const execFileAsync = promisify(execFile);

export const convertRoutes = Router();

function dnglabCandidates() {
  const list = [
    '/opt/homebrew/bin/dnglab', // macOS Apple Silicon
    '/usr/local/bin/dnglab', // macOS Intel
    '/usr/bin/dnglab', // Linux-style
  ];
  if (process.platform === 'win32') {
    const home = process.env.USERPROFILE || '';
    const localAppData = process.env.LOCALAPPDATA || '';
    list.push(
      'C:\\ProgramData\\chocolatey\\bin\\dnglab.exe',
      'C:\\Program Files\\dnglab\\dnglab.exe',
      home ? path.join(home, '.cargo', 'bin', 'dnglab.exe') : '',
      localAppData ? path.join(localAppData, 'Programs', 'dnglab', 'dnglab.exe') : '',
    );
  }
  return list.filter(Boolean);
}

// Adobe DNG Converter (free) is the fallback engine. It shares Adobe
// Camera Raw's decoders, so it reads formats dnglab can't, most notably
// Nikon's High Efficiency / High Efficiency* NEFs (Z5 II, Z6 III, Z8, Z9…),
// whose TicoRAW codec has no open-source decoder at all.
function findAdobeDng() {
  const list =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Adobe\\Adobe DNG Converter\\Adobe DNG Converter.exe',
          'C:\\Program Files (x86)\\Adobe\\Adobe DNG Converter\\Adobe DNG Converter.exe',
        ]
      : ['/Applications/Adobe DNG Converter.app/Contents/MacOS/Adobe DNG Converter'];
  return list.find((p) => fs.existsSync(p)) || null;
}

// Pure: does this NEFCompression tag mean dnglab will refuse the file?
// exiftool reports "High Efficiency" or "High Efficiency*".
export function isHighEfficiencyNef(nefCompression) {
  return /high\s*efficiency/i.test(String(nefCompression || ''));
}

// Read NEFCompression for the NEFs in a folder. Returns the subset that
// only Adobe can convert, plus the camera model for a friendlier message.
async function findHighEfficiencyNefs(sourcePath, rawFiles) {
  const nefs = rawFiles.filter((f) => /\.nef$/i.test(f));
  const he = [];
  let model = null;
  await Promise.all(
    nefs.map(async (f) => {
      try {
        // Just the two tags we need, as raw strings.
        const tags = await exiftool.readRaw(path.join(sourcePath, f), [
          '-NEFCompression',
          '-Model',
        ]);
        if (isHighEfficiencyNef(tags.NEFCompression)) {
          he.push(f);
          model = model || tags.Model || null;
        }
      } catch {
        /* unreadable here → let the converter report it */
      }
    }),
  );
  return { he: new Set(he), model };
}

function listRawFiles(sourcePath) {
  return fs
    .readdirSync(sourcePath)
    .filter((f) => RAW_EXTENSIONS.test(f) && !f.includes('..'))
    .sort();
}

async function convertWithDnglab(bin, srcFile, dngFile) {
  await execFileAsync(bin, ['convert', srcFile, dngFile], { timeout: 60000 });
}

async function convertWithAdobe(bin, srcFile, dngFile) {
  // -c lossless compressed, -p1 medium preview (what Lightroom shows
  // before it renders its own), -d/-o pin the exact output path.
  await execFileAsync(
    bin,
    ['-c', '-p1', '-d', path.dirname(dngFile), '-o', path.basename(dngFile), srcFile],
    { timeout: 120000 },
  );
  // Adobe exits 0 even on some failures; trust the file, not the code.
  if (!fs.existsSync(dngFile) || fs.statSync(dngFile).size === 0) {
    throw new Error('Adobe DNG Converter produced no file');
  }
}

async function findDnglab() {
  for (const p of dnglabCandidates()) {
    if (fs.existsSync(p)) return p;
  }
  // Last resort: ask the shell (dev mode, inherits PATH).
  // Use `where` on Windows, `which` on Unix.
  const finder = process.platform === 'win32' ? 'where' : 'which';
  try {
    const { stdout } = await execFileAsync(finder, ['dnglab']);
    // `where` on Windows may return multiple lines; take the first.
    const p = stdout.split(/\r?\n/)[0].trim();
    return p || null;
  } catch {
    return null;
  }
}

// GET /api/convert-preflight?source=/path
// Before converting, tell the client what will and won't work so it can
// explain instead of letting the user watch 38 identical failures.
convertRoutes.get('/convert-preflight', async (req, res) => {
  const sourcePath = path.resolve(String(req.query.source || ''));
  if (!req.query.source || !fs.existsSync(sourcePath)) {
    return res.status(404).json({ error: 'Source directory not found' });
  }
  let rawFiles;
  try {
    rawFiles = listRawFiles(sourcePath);
  } catch {
    return res.status(400).json({ error: 'Cannot read source directory' });
  }
  const pending = rawFiles.filter(
    (f) => !fs.existsSync(path.join(sourcePath, f.replace(RAW_EXTENSIONS, '') + '.DNG')),
  );
  const adobe = Boolean(findAdobeDng());
  // With Adobe installed every file is convertible; skip the EXIF scan.
  const { he, model } = adobe
    ? { he: new Set(), model: null }
    : await findHighEfficiencyNefs(sourcePath, pending);
  res.json({
    total: pending.length,
    highEfficiency: he.size,
    model,
    engines: { dnglab: Boolean(await findDnglab()), adobe },
  });
});

// POST /api/convert
// Body: { source: "/path/to/folder", keepOriginals: true|false }
//
// Engine per file: dnglab first (fast, ~0.4s), Adobe DNG Converter for
// files dnglab can't decode (HE/HE* NEFs) or when dnglab fails. Files
// neither can handle are reported with a reason, not just a count.
convertRoutes.post('/convert', async (req, res) => {
  const { source, keepOriginals } = req.body;

  if (!source) {
    return res.status(400).json({ error: 'source is required' });
  }

  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isDirectory()) {
    return res.status(404).json({ error: 'Source directory not found' });
  }

  const dnglabPath = await findDnglab();
  const adobePath = findAdobeDng();
  if (!dnglabPath && !adobePath) {
    return res.status(501).json({
      error: 'dnglab is not installed',
      hint:
        process.platform === 'win32'
          ? 'Install via Chocolatey: choco install dnglab (or download from https://github.com/dnglab/dnglab/releases)'
          : process.platform === 'darwin'
            ? 'Install via Homebrew: brew install dnglab'
            : 'Install from https://github.com/dnglab/dnglab/releases',
    });
  }

  let rawFiles;
  try {
    rawFiles = listRawFiles(sourcePath);
  } catch {
    return res.status(400).json({ error: 'Cannot read source directory' });
  }

  if (rawFiles.length === 0) {
    return res.json({ total: 0, converted: 0, skipped: 0, errors: [] });
  }

  // Route HE NEFs straight to Adobe (or report them) instead of letting
  // dnglab fail first. Without dnglab everything goes to Adobe anyway.
  const { he } = dnglabPath
    ? await findHighEfficiencyNefs(sourcePath, rawFiles)
    : { he: new Set() };

  let converted = 0;
  let skipped = 0;
  const errors = [];

  const originalsDir = path.join(sourcePath, 'originals');

  for (const filename of rawFiles) {
    const baseName = filename.replace(RAW_EXTENSIONS, '');
    const dngName = baseName + '.DNG';
    const srcFile = path.join(sourcePath, filename);
    const dngFile = path.join(sourcePath, dngName);

    // Skip if DNG already exists
    if (fs.existsSync(dngFile)) {
      skipped++;
      continue;
    }

    try {
      if (he.has(filename)) {
        if (!adobePath) {
          errors.push({ filename, reason: 'high-efficiency-nef' });
          continue;
        }
        await convertWithAdobe(adobePath, srcFile, dngFile);
      } else if (dnglabPath) {
        try {
          await convertWithDnglab(dnglabPath, srcFile, dngFile);
        } catch (e) {
          if (!adobePath) throw e;
          fs.rmSync(dngFile, { force: true }); // don't let a partial DNG block the retry
          await convertWithAdobe(adobePath, srcFile, dngFile);
        }
      } else {
        await convertWithAdobe(adobePath, srcFile, dngFile);
      }

      // Invalidate old thumbnail cache for the source file
      invalidateCache(srcFile);

      // Handle originals
      if (keepOriginals) {
        fs.mkdirSync(originalsDir, { recursive: true });
        fs.renameSync(srcFile, path.join(originalsDir, filename));
      } else {
        fs.unlinkSync(srcFile);
      }

      converted++;
    } catch (e) {
      // Never leave a partial DNG: the next run's "DNG exists, skip" check
      // would trust it, and Remove After Converting could then delete the
      // original it was meant to replace.
      fs.rmSync(dngFile, { force: true });
      // dnglab's stderr carries the useful line ("Decoder failed: …");
      // e.message is mostly the command echo.
      const detail = String(e.stderr || e.message || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .pop();
      errors.push({ filename, error: detail || 'conversion failed' });
    }
  }

  res.json({
    total: rawFiles.length,
    converted,
    skipped,
    errors: errors.length > 0 ? errors : [],
  });
});

// GET /api/has-convertible?source=/path
// Quick check if a folder has raw files that could be converted
convertRoutes.get('/has-convertible', (req, res) => {
  const source = req.query.source;
  if (!source) return res.json({ hasConvertible: false, count: 0 });

  const sourcePath = path.resolve(source);
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isDirectory()) {
    return res.json({ hasConvertible: false, count: 0 });
  }

  try {
    const count = fs.readdirSync(sourcePath).filter((f) => RAW_EXTENSIONS.test(f)).length;
    res.json({ hasConvertible: count > 0, count });
  } catch {
    res.json({ hasConvertible: false, count: 0 });
  }
});
