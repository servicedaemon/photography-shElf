import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { countImages, findImageFolders } from './image-discovery.js';

const execFileAsync = promisify(execFile);

// Fallback for camera cards that don't follow the strict /DCIM/<subdir>/
// layout — some action cams, drones, or third-party SD card writers use
// other folder names. Returns just the paths of image-bearing directories.
// Pre-v1.5.1 these cards were invisible to Scan-for-Camera.
function findImageDirs(rootPath, maxDepth) {
  return findImageFolders(rootPath, '', maxDepth).map((r) => r.path);
}

// Where Linux desktops mount cards: Debian and Ubuntu use /media/<user>,
// while udisks2 on Fedora, Arch and openSUSE uses /run/media/<user>. /mnt
// covers cards mounted by hand.
export function linuxCardRoots(user) {
  return user ? [`/media/${user}`, `/run/media/${user}`, '/mnt'] : ['/mnt'];
}

// Standard DCF camera layout: list the subdirs of DCIM that actually
// contain images. Filtering by image count keeps stale empty folders
// (e.g. 101EOS5D after a card reformat copied off and deleted contents)
// out of the drive picker — the fallback path via findImageFolders has
// always done this; the standard path matches now too.
export function listDcimImageDirs(dcimPath) {
  return fs
    .readdirSync(dcimPath)
    .map((d) => path.join(dcimPath, d))
    .filter((p) => {
      try {
        return fs.statSync(p).isDirectory() && countImages(p) > 0;
      } catch {
        return false;
      }
    });
}

export async function detectCameraDrives() {
  const drives = [];

  if (process.platform === 'darwin') {
    // macOS: scan /Volumes/ for dirs containing DCIM/. If a volume has no
    // DCIM at its root, fall back to a shallow scan for any image-bearing
    // subdirectory — covers cards from cameras that don't follow the DCF
    // standard layout (e.g., some drones, action cams, or hand-organized cards).
    const volumesDir = '/Volumes';
    if (fs.existsSync(volumesDir)) {
      const volumes = fs.readdirSync(volumesDir);
      for (const vol of volumes) {
        const volPath = path.join(volumesDir, vol);
        const dcimPath = path.join(volPath, 'DCIM');
        let subDirs = [];
        let dcim = null;
        if (fs.existsSync(dcimPath) && fs.statSync(dcimPath).isDirectory()) {
          // Standard DCF layout — find subdirectories with images
          // (e.g., 100CANON, 101CANON).
          subDirs = listDcimImageDirs(dcimPath);
          dcim = dcimPath;
        } else {
          // No DCIM at root — try a shallow image-folder scan. Skip the
          // system volume (`/`) since that would scan the whole disk.
          if (volPath === '/' || vol === 'Macintosh HD') continue;
          subDirs = findImageDirs(volPath, 3);
          if (subDirs.length === 0) continue;
        }

        drives.push({
          name: vol,
          mountPoint: volPath,
          dcimPath: dcim,
          imageDirs: subDirs,
        });
      }
    }
  } else if (process.platform === 'win32') {
    // Windows: use PowerShell to find removable drives
    try {
      const { stdout } = await execFileAsync('powershell', [
        '-Command',
        'Get-Volume | Where-Object { $_.DriveType -eq "Removable" } | Select-Object -Property DriveLetter,FileSystemLabel | ConvertTo-Json',
      ]);

      let volumes = JSON.parse(stdout || '[]');
      if (!Array.isArray(volumes)) volumes = [volumes];

      for (const vol of volumes) {
        if (!vol.DriveLetter) continue;
        const drivePath = `${vol.DriveLetter}:\\`;
        const dcimPath = path.join(drivePath, 'DCIM');
        let subDirs = [];
        let dcim = null;
        if (fs.existsSync(dcimPath) && fs.statSync(dcimPath).isDirectory()) {
          subDirs = listDcimImageDirs(dcimPath);
          dcim = dcimPath;
        } else {
          subDirs = findImageDirs(drivePath, 3);
          if (subDirs.length === 0) continue;
        }

        drives.push({
          name: vol.FileSystemLabel || vol.DriveLetter,
          mountPoint: drivePath,
          dcimPath: dcim,
          imageDirs: subDirs,
        });
      }
    } catch {
      // PowerShell not available or failed
    }
  } else {
    const searchDirs = linuxCardRoots(process.env.USER || process.env.LOGNAME);

    for (const searchDir of searchDirs) {
      if (!fs.existsSync(searchDir)) continue;
      const entries = fs.readdirSync(searchDir);
      for (const entry of entries) {
        const entryPath = path.join(searchDir, entry);
        const dcimPath = path.join(entryPath, 'DCIM');
        let subDirs = [];
        let dcim = null;
        if (fs.existsSync(dcimPath) && fs.statSync(dcimPath).isDirectory()) {
          subDirs = listDcimImageDirs(dcimPath);
          dcim = dcimPath;
        } else {
          subDirs = findImageDirs(entryPath, 3);
          if (subDirs.length === 0) continue;
        }

        drives.push({
          name: entry,
          mountPoint: entryPath,
          dcimPath: dcim,
          imageDirs: subDirs,
        });
      }
    }
  }

  return drives;
}
