import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {UPLOAD_DIR} from './security.ts';

export type ImageUploadTarget = 'backdrop' | 'portrait' | 'card';

interface TargetProfile {
  maxDimension: number;
  targetBytes: number;
}

const TARGET_PROFILES: Record<ImageUploadTarget, TargetProfile> = {
  portrait: {maxDimension: 640, targetBytes: 140 * 1024},
  card: {maxDimension: 1080, targetBytes: 220 * 1024},
  backdrop: {maxDimension: 1440, targetBytes: 360 * 1024},
};

export async function optimizeUploadedImage(
  inputBuffer: Buffer,
  target: ImageUploadTarget = 'card',
): Promise<{buffer: Buffer; ext: '.webp'; width?: number; height?: number}> {
  const profile = TARGET_PROFILES[target] || TARGET_PROFILES.card;
  const meta = await sharp(inputBuffer, {failOn: 'error'}).metadata();
  const baseW = meta.width || profile.maxDimension;
  const baseH = meta.height || profile.maxDimension;

  let currentMaxDim = Math.min(profile.maxDimension, Math.max(baseW, baseH));
  const qualities = [82, 72, 62, 52];

  let bestBuffer: Buffer | null = null;
  let bestMeta: {width?: number; height?: number} = {};

  for (let pass = 0; pass < qualities.length; pass += 1) {
    const quality = qualities[pass];
    const {data, info} = await sharp(inputBuffer, {failOn: 'error'})
      .rotate()
      .resize({
        width: currentMaxDim,
        height: currentMaxDim,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality,
        effort: 4,
        alphaQuality: 88,
      })
      .toBuffer({resolveWithObject: true});

    bestBuffer = data;
    bestMeta = {width: info.width, height: info.height};

    if (data.length <= profile.targetBytes) {
      return {
        buffer: data,
        ext: '.webp',
        width: info.width,
        height: info.height,
      };
    }

    // Step down dimensions slightly on later passes if still heavy
    if (pass >= 1 && currentMaxDim > 560) {
      currentMaxDim = Math.round(currentMaxDim * 0.85);
    }
  }

  return {
    buffer: bestBuffer!,
    ext: '.webp',
    width: bestMeta.width,
    height: bestMeta.height,
  };
}

async function optimizeSingleFileInPlace(
  filePath: string,
  options: {maxDimension: number; sizeThresholdBytes: number},
): Promise<void> {
  if (!fs.existsSync(filePath)) return;
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size <= options.sizeThresholdBytes) return;

  const ext = path.extname(filePath).toLowerCase();
  const inputBuffer = fs.readFileSync(filePath);

  let pipeline = sharp(inputBuffer, {failOn: 'error'}).rotate().resize({
    width: options.maxDimension,
    height: options.maxDimension,
    fit: 'inside',
    withoutEnlargement: true,
  });

  if (ext === '.png') {
    pipeline = pipeline.png({
      compressionLevel: 9,
      palette: true,
      quality: 82,
    });
  } else if (ext === '.webp') {
    pipeline = pipeline.webp({quality: 80, effort: 4});
  } else {
    pipeline = pipeline.jpeg({quality: 80, mozjpeg: true, progressive: true});
  }

  const output = await pipeline.toBuffer();
  if (output.length > 0 && output.length < inputBuffer.length * 0.92) {
    fs.writeFileSync(filePath, output);
  }
}

export async function optimizeExistingOversizedAssets(): Promise<void> {
  try {
    // 1. Optimize oversized user uploads in-place keeping existing URLs valid
    if (fs.existsSync(UPLOAD_DIR)) {
      const files = fs.readdirSync(UPLOAD_DIR);
      for (const file of files) {
        const full = path.join(UPLOAD_DIR, file);
        try {
          await optimizeSingleFileInPlace(full, {
            maxDimension: 1200,
            sizeThresholdBytes: 240 * 1024,
          });
        } catch {
          // Skip unreadable or unsupported files safely
        }
      }
    }

    // 2. Optimize default studio portrait (keeps exact /assets/aistudio/... path & alpha)
    const defaultPortrait = path.resolve(
      process.cwd(),
      'public',
      'assets',
      'aistudio',
      'Nabel_logo_2b3305ee.png',
    );
    await optimizeSingleFileInPlace(defaultPortrait, {
      maxDimension: 640,
      sizeThresholdBytes: 180 * 1024,
    });

    // 3. Optimize bundled backdrop & showcase JPEGs in src/assets/images
    const assetsDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
    if (fs.existsSync(assetsDir)) {
      const assetFiles = fs.readdirSync(assetsDir);
      for (const file of assetFiles) {
        if (!/\.(jpg|jpeg|png|webp)$/i.test(file)) continue;
        try {
          await optimizeSingleFileInPlace(path.join(assetsDir, file), {
            maxDimension: 1440,
            sizeThresholdBytes: 260 * 1024,
          });
        } catch {
          // Ignore non-image files
        }
      }
    }
  } catch {
    // Never crash server startup on background asset optimization
  }
}
