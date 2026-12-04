const cloudinary = require('../config/cloudinary');

const PRODUCT_FOLDER = 'maa-kela-devi-traders/products';

/**
 * Upload an image buffer to Cloudinary using upload_stream.
 */
function uploadImage(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: PRODUCT_FOLDER,
        resource_type: 'image',
      },
      (err, result) => {
        if (err) {
          return reject(err);
        }
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Delete an image from Cloudinary by publicId; logs only publicId and message on failure.
 */
async function deleteImage(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('Cloudinary delete failed:', publicId, err.message);
  }
}

module.exports = {
  uploadImage,
  deleteImage,
};
