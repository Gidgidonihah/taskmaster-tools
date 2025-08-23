const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;

// Process and optimize uploaded images
async function processImage(inputPath, options = {}) {
  try {
    const {
      width = 400,
      height = 400,
      quality = 85,
      format = 'jpeg',
      preserveOriginal = false
    } = options;

    // Generate output path
    const dir = path.dirname(inputPath);
    const basename = path.basename(inputPath, path.extname(inputPath));
    const currentExt = path.extname(inputPath).toLowerCase();

    // Check if we need to use a temporary file to avoid same input/output issue
    let outputPath;
    let useTempFile = false;

    if ((currentExt === '.jpeg' || currentExt === '.jpg') && format === 'jpeg') {
      // Same format, use temp file to avoid overwriting input while reading
      outputPath = path.join(dir, `${basename}_temp.${format}`);
      useTempFile = true;
    } else {
      outputPath = path.join(dir, `${basename}.${format}`);
    }

    // Process image
    await sharp(inputPath)
      .rotate() // Auto-rotate based on EXIF orientation data
      .resize(width, height, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality })
      .toFile(outputPath);

    // If we used a temp file, rename it to the original path
    if (useTempFile) {
      // Delete the original file first
      await fs.unlink(inputPath);
      // Rename temp file to original name
      const finalPath = path.join(dir, `${basename}.${format}`);
      await fs.rename(outputPath, finalPath);
      outputPath = finalPath;
    } else if (!preserveOriginal && inputPath !== outputPath) {
      // Only delete original if not preserving AND we didn't already handle it with temp file
      await fs.unlink(inputPath);
    }

    return outputPath;
  } catch (error) {
    console.error('Error processing image:', error);
    throw new Error('Failed to process image');
  }
}

// Generate thumbnail
async function generateThumbnail(inputPath, options = {}) {
  try {
    const {
      width = 150,
      height = 150,
      quality = 80
    } = options;

    const dir = path.dirname(inputPath);
    const basename = path.basename(inputPath, path.extname(inputPath));
    const thumbPath = path.join(dir, `${basename}_thumb.jpeg`);

    await sharp(inputPath)
      .rotate() // Auto-rotate based on EXIF orientation data
      .resize(width, height, {
        fit: 'cover',
        position: 'center'
      })
      .jpeg({ quality })
      .toFile(thumbPath);

    return thumbPath;
  } catch (error) {
    console.error('Error generating thumbnail:', error);
    throw new Error('Failed to generate thumbnail');
  }
}

// Get image metadata
async function getImageMetadata(imagePath) {
  try {
    const metadata = await sharp(imagePath).metadata();
    return {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      size: metadata.size,
      density: metadata.density,
      hasAlpha: metadata.hasAlpha,
      orientation: metadata.orientation
    };
  } catch (error) {
    console.error('Error getting image metadata:', error);
    throw new Error('Failed to get image metadata');
  }
}

// Validate image dimensions
async function validateImageDimensions(imagePath, minWidth = 100, minHeight = 100) {
  try {
    const metadata = await sharp(imagePath).metadata();

    if (metadata.width < minWidth || metadata.height < minHeight) {
      throw new Error(`Image must be at least ${minWidth}x${minHeight} pixels`);
    }

    return true;
  } catch (error) {
    if (error.message.includes('Image must be')) {
      throw error;
    }
    console.error('Error validating image dimensions:', error);
    throw new Error('Failed to validate image');
  }
}

// Convert image format
async function convertImageFormat(inputPath, outputFormat = 'jpeg', options = {}) {
  try {
    const {
      quality = 85,
      deleteOriginal = true
    } = options;

    const dir = path.dirname(inputPath);
    const basename = path.basename(inputPath, path.extname(inputPath));
    const currentExt = path.extname(inputPath).toLowerCase().slice(1); // Remove the dot

    // Check if we're converting to the same format
    let outputPath;
    let useTempFile = false;

    if ((currentExt === outputFormat) ||
        (currentExt === 'jpg' && outputFormat === 'jpeg') ||
        (currentExt === 'jpeg' && outputFormat === 'jpg')) {
      // Same format, use temp file to avoid overwriting input while reading
      outputPath = path.join(dir, `${basename}_temp.${outputFormat}`);
      useTempFile = true;
    } else {
      outputPath = path.join(dir, `${basename}.${outputFormat}`);
    }

    const image = sharp(inputPath);

    // Apply format-specific options
    switch (outputFormat) {
      case 'jpeg':
      case 'jpg':
        await image.jpeg({ quality }).toFile(outputPath);
        break;
      case 'png':
        await image.png({ quality }).toFile(outputPath);
        break;
      case 'webp':
        await image.webp({ quality }).toFile(outputPath);
        break;
      default:
        throw new Error(`Unsupported format: ${outputFormat}`);
    }

    // If we used a temp file, handle the renaming
    if (useTempFile) {
      const finalPath = path.join(dir, `${basename}.${outputFormat}`);
      // Delete the original file first if needed
      if (deleteOriginal) {
        await fs.unlink(inputPath);
      }
      // Rename temp file to final name
      await fs.rename(outputPath, finalPath);
      outputPath = finalPath;
    } else if (deleteOriginal && inputPath !== outputPath) {
      // Delete original if requested and paths are different
      await fs.unlink(inputPath);
    }

    return outputPath;
  } catch (error) {
    console.error('Error converting image format:', error);
    throw new Error('Failed to convert image format');
  }
}

// Rotate image based on EXIF orientation
async function autoRotate(imagePath) {
  try {
    const outputPath = imagePath + '.tmp';

    await sharp(imagePath)
      .rotate() // Auto-rotate based on EXIF
      .toFile(outputPath);

    // Replace original with rotated version
    await fs.rename(outputPath, imagePath);

    return imagePath;
  } catch (error) {
    console.error('Error auto-rotating image:', error);
    throw new Error('Failed to auto-rotate image');
  }
}

// Create a placeholder image
async function createPlaceholder(outputPath, options = {}) {
  try {
    const {
      width = 400,
      height = 400,
      text = 'No Image',
      backgroundColor = '#cccccc',
      textColor = '#666666'
    } = options;

    // Create SVG with text
    const svg = `
      <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        <rect width="${width}" height="${height}" fill="${backgroundColor}"/>
        <text x="50%" y="50%" font-family="Arial" font-size="24" fill="${textColor}"
              text-anchor="middle" dominant-baseline="middle">${text}</text>
      </svg>
    `;

    await sharp(Buffer.from(svg))
      .jpeg()
      .toFile(outputPath);

    return outputPath;
  } catch (error) {
    console.error('Error creating placeholder:', error);
    throw new Error('Failed to create placeholder image');
  }
}

// Batch process images
async function batchProcessImages(imagePaths, options = {}) {
  const results = [];

  for (const imagePath of imagePaths) {
    try {
      const processed = await processImage(imagePath, options);
      results.push({
        success: true,
        original: imagePath,
        processed
      });
    } catch (error) {
      results.push({
        success: false,
        original: imagePath,
        error: error.message
      });
    }
  }

  return results;
}

module.exports = {
  processImage,
  generateThumbnail,
  getImageMetadata,
  validateImageDimensions,
  convertImageFormat,
  autoRotate,
  createPlaceholder,
  batchProcessImages
};
