const fs = require('fs');
const path = require('path');

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const MAX_VIDEO_SIZE_BYTES = 10 * 1024 * 1024;

function isCloudinaryUrl(url) {
  return typeof url === 'string' && url.includes('res.cloudinary.com');
}

function isLocalUploadUrl(url) {
  return typeof url === 'string' && url.startsWith('/uploads/');
}

function isVideoAssetUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return url.includes('/video/upload/') || /\.(mp4|webm|mov|ogg|m4v)(\?|$)/i.test(url);
}

function extractCloudinaryPublicId(url) {
  if (!isCloudinaryUrl(url)) return null;
  try {
    const match = url.match(/\/(?:image|video)\/upload\/(?:v\d+\/)?(.+)$/);
    if (!match) return null;
    let publicId = match[1];
    const queryIndex = publicId.indexOf('?');
    if (queryIndex !== -1) publicId = publicId.slice(0, queryIndex);
    const dotIndex = publicId.lastIndexOf('.');
    if (dotIndex !== -1) publicId = publicId.slice(0, dotIndex);
    return decodeURIComponent(publicId);
  } catch {
    return null;
  }
}

function collectProductImageUrls(product) {
  if (!product) return [];
  const urls = new Set();
  if (product.imageUrl) urls.add(String(product.imageUrl).trim());
  if (Array.isArray(product.imageUrls)) {
    product.imageUrls.forEach((u) => {
      if (u) urls.add(String(u).trim());
    });
  }
  return [...urls].filter(Boolean);
}

function urlsRemoved(previousUrls, nextUrls) {
  const nextSet = new Set((nextUrls || []).filter(Boolean));
  return (previousUrls || []).filter((u) => u && !nextSet.has(u));
}

async function deleteStoredAsset(url, cloudinary, cloudinaryEnabled) {
  if (!url || typeof url !== 'string') return;
  const trimmed = url.trim();
  if (!trimmed) return;

  if (cloudinaryEnabled && isCloudinaryUrl(trimmed)) {
    const publicId = extractCloudinaryPublicId(trimmed);
    if (!publicId) return;
    const resourceType = isVideoAssetUrl(trimmed) ? 'video' : 'image';
    try {
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
      if (result.result !== 'ok' && result.result !== 'not found') {
        console.warn('Cloudinary delete unexpected result:', publicId, result.result);
      }
    } catch (err) {
      console.warn('Cloudinary delete failed:', publicId, err.message);
    }
    return;
  }

  if (isLocalUploadUrl(trimmed)) {
    const filePath = path.join(__dirname, '..', 'public', trimmed.replace(/^\//, ''));
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (err) {
      console.warn('Local file delete failed:', filePath, err.message);
    }
  }
}

async function deleteStoredImage(url, cloudinary, cloudinaryEnabled) {
  return deleteStoredAsset(url, cloudinary, cloudinaryEnabled);
}

async function deleteStoredImages(urls, cloudinary, cloudinaryEnabled) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  await Promise.all(
    unique.map((url) => deleteStoredAsset(url, cloudinary, cloudinaryEnabled))
  );
}

async function deleteProductMedia(product, cloudinary, cloudinaryEnabled) {
  if (!product) return;
  await deleteStoredImages(collectProductImageUrls(product), cloudinary, cloudinaryEnabled);
  if (product.videoUrl) {
    await deleteStoredAsset(product.videoUrl, cloudinary, cloudinaryEnabled);
  }
}

module.exports = {
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  collectProductImageUrls,
  urlsRemoved,
  deleteStoredAsset,
  deleteStoredImage,
  deleteStoredImages,
  deleteProductMedia,
};
