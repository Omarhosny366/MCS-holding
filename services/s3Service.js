const AWS = require('aws-sdk');
const sharp = require('sharp');
const path = require('path');
const crypto = require('crypto');

class S3Service {
  constructor() {
    this.s3 = null;
    this.bucketName = process.env.AWS_S3_BUCKET_NAME;
    this.region = process.env.AWS_REGION;
    this.init();
  }

  init() {
    // Configure AWS
    AWS.config.update({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: this.region
    });

    this.s3 = new AWS.S3();
  }

  /**
   * Generate unique filename with timestamp and random string
   * @param {string} originalName - Original filename
   * @param {string} prefix - Optional prefix for organization
   * @returns {string} - Unique filename
   */
  generateFileName(originalName, prefix = '') {
    const timestamp = Date.now();
    const randomString = crypto.randomBytes(8).toString('hex');
    const ext = path.extname(originalName);
    const baseName = path.basename(originalName, ext);
    return prefix ? `${prefix}/${timestamp}-${randomString}-${baseName}${ext}` : `${timestamp}-${randomString}-${baseName}${ext}`;
  }

  /**
   * Upload image buffer to S3
   * @param {Buffer} buffer - Image buffer
   * @param {string} originalName - Original filename
   * @param {Object} options - Upload options
   * @returns {Promise<Object>} - Upload result with S3 key and URL
   */
  async uploadImage(buffer, originalName, options = {}) {
    try {
      const { 
        folder = 'images',
        mimeType = 'image/jpeg',
        createThumbnail = true,
        optimizeImage = true
      } = options;

      let processedBuffer = buffer;
      let thumbnailBuffer = null;

      // Optimize main image if requested
      if (optimizeImage) {
        processedBuffer = await sharp(buffer)
          .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();
      }

      // Create thumbnail if requested
      if (createThumbnail) {
        thumbnailBuffer = await sharp(buffer)
          .resize(300, 300, { fit: 'cover' })
          .jpeg({ quality: 80 })
          .toBuffer();
      }

      // Generate unique filenames
      const mainKey = `${folder}/${this.generateFileName(originalName)}`;
      const thumbnailKey = createThumbnail ? `${folder}/thumbnails/${this.generateFileName(originalName, 'thumb')}` : null;

      // Upload main image
      const mainUploadParams = {
        Bucket: this.bucketName,
        Key: mainKey,
        Body: processedBuffer,
        ContentType: mimeType,
        // ACL removed - bucket should have public read policy instead
        Metadata: {
          originalName: originalName,
          uploadedAt: new Date().toISOString()
        }
      };

      const mainUpload = await this.s3.upload(mainUploadParams).promise();

      let thumbnailUpload = null;
      if (createThumbnail && thumbnailBuffer) {
        const thumbnailUploadParams = {
          Bucket: this.bucketName,
          Key: thumbnailKey,
          Body: thumbnailBuffer,
          ContentType: 'image/jpeg',
          // ACL removed - bucket should have public read policy instead
          Metadata: {
            originalName: `thumb_${originalName}`,
            uploadedAt: new Date().toISOString(),
            type: 'thumbnail'
          }
        };

        thumbnailUpload = await this.s3.upload(thumbnailUploadParams).promise();
      }

      // Get image metadata
      const metadata = await sharp(buffer).metadata();

      return {
        success: true,
        main: {
          key: mainUpload.Key,
          url: mainUpload.Location,
          bucket: mainUpload.Bucket,
          etag: mainUpload.ETag
        },
        thumbnail: thumbnailUpload ? {
          key: thumbnailUpload.Key,
          url: thumbnailUpload.Location,
          bucket: thumbnailUpload.Bucket,
          etag: thumbnailUpload.ETag
        } : null,
        metadata: {
          width: metadata.width,
          height: metadata.height,
          format: metadata.format,
          size: processedBuffer.length
        },
        originalSize: buffer.length
      };

    } catch (error) {
      console.error('S3 Upload Error:', error);
      throw new Error(`Failed to upload image: ${error.message}`);
    }
  }

  /**
   * Upload multiple images to S3
   * @param {Array} files - Array of file objects with buffer and originalName
   * @param {Object} options - Upload options
   * @returns {Promise<Object>} - Upload results
   */
  async uploadMultipleImages(files, options = {}) {
    try {
      const results = [];
      const errors = [];

      for (const file of files) {
        try {
          const result = await this.uploadImage(file.buffer, file.originalName, options);
          results.push({
            originalName: file.originalName,
            ...result
          });
        } catch (error) {
          errors.push({
            originalName: file.originalName,
            error: error.message
          });
        }
      }

      return {
        success: true,
        results,
        errors,
        uploaded: results.length,
        failed: errors.length,
        total: files.length
      };

    } catch (error) {
      throw new Error(`Failed to upload multiple images: ${error.message}`);
    }
  }

  /**
   * Delete image from S3
   * @param {string} key - S3 object key
   * @returns {Promise<boolean>} - Success status
   */
  async deleteImage(key) {
    try {
      const params = {
        Bucket: this.bucketName,
        Key: key
      };

      await this.s3.deleteObject(params).promise();
      return true;
    } catch (error) {
      console.error('S3 Delete Error:', error);
      throw new Error(`Failed to delete image: ${error.message}`);
    }
  }

  /**
   * Delete multiple images from S3
   * @param {Array<string>} keys - Array of S3 object keys
   * @returns {Promise<Object>} - Deletion results
   */
  async deleteMultipleImages(keys) {
    try {
      if (!keys || keys.length === 0) {
        return { success: true, deleted: 0, errors: [] };
      }

      const params = {
        Bucket: this.bucketName,
        Delete: {
          Objects: keys.map(key => ({ Key: key })),
          Quiet: false
        }
      };

      const result = await this.s3.deleteObjects(params).promise();

      return {
        success: true,
        deleted: result.Deleted ? result.Deleted.length : 0,
        errors: result.Errors || []
      };

    } catch (error) {
      console.error('S3 Multiple Delete Error:', error);
      throw new Error(`Failed to delete multiple images: ${error.message}`);
    }
  }

  /**
   * Get signed URL for private image access
   * @param {string} key - S3 object key
   * @param {number} expires - Expiry time in seconds (default: 1 hour)
   * @returns {Promise<string>} - Signed URL
   */
  async getSignedUrl(key, expires = 3600) {
    try {
      const params = {
        Bucket: this.bucketName,
        Key: key,
        Expires: expires
      };

      return this.s3.getSignedUrl('getObject', params);
    } catch (error) {
      console.error('S3 Signed URL Error:', error);
      throw new Error(`Failed to generate signed URL: ${error.message}`);
    }
  }

  /**
   * Check if image exists in S3
   * @param {string} key - S3 object key
   * @returns {Promise<boolean>} - Existence status
   */
  async imageExists(key) {
    try {
      const params = {
        Bucket: this.bucketName,
        Key: key
      };

      await this.s3.headObject(params).promise();
      return true;
    } catch (error) {
      if (error.statusCode === 404) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Get image metadata from S3
   * @param {string} key - S3 object key
   * @returns {Promise<Object>} - Image metadata
   */
  async getImageMetadata(key) {
    try {
      const params = {
        Bucket: this.bucketName,
        Key: key
      };

      const result = await this.s3.headObject(params).promise();
      return {
        contentType: result.ContentType,
        contentLength: result.ContentLength,
        lastModified: result.LastModified,
        etag: result.ETag,
        metadata: result.Metadata
      };
    } catch (error) {
      console.error('S3 Metadata Error:', error);
      throw new Error(`Failed to get image metadata: ${error.message}`);
    }
  }

  /**
   * List images in a specific folder
   * @param {string} folder - Folder prefix
   * @param {Object} options - Listing options
   * @returns {Promise<Object>} - List of images
   */
  async listImages(folder = 'images', options = {}) {
    try {
      const { maxKeys = 1000, continuationToken = null } = options;

      const params = {
        Bucket: this.bucketName,
        Prefix: folder + '/',
        MaxKeys: maxKeys,
        ContinuationToken: continuationToken
      };

      const result = await this.s3.listObjectsV2(params).promise();

      return {
        success: true,
        images: result.Contents.map(item => ({
          key: item.Key,
          size: item.Size,
          lastModified: item.LastModified,
          etag: item.ETag,
          url: `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${item.Key}`
        })),
        isTruncated: result.IsTruncated,
        nextContinuationToken: result.NextContinuationToken,
        keyCount: result.KeyCount
      };

    } catch (error) {
      console.error('S3 List Error:', error);
      throw new Error(`Failed to list images: ${error.message}`);
    }
  }

  /**
   * Copy image to different location within S3
   * @param {string} sourceKey - Source S3 key
   * @param {string} destinationKey - Destination S3 key
   * @returns {Promise<Object>} - Copy result
   */
  async copyImage(sourceKey, destinationKey) {
    try {
      const params = {
        Bucket: this.bucketName,
        CopySource: `${this.bucketName}/${sourceKey}`,
        Key: destinationKey,
        // ACL removed - bucket should have public read policy instead
      };

      const result = await this.s3.copyObject(params).promise();
      
      return {
        success: true,
        destinationKey,
        url: `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${destinationKey}`,
        etag: result.ETag
      };

    } catch (error) {
      console.error('S3 Copy Error:', error);
      throw new Error(`Failed to copy image: ${error.message}`);
    }
  }

  /**
   * Get S3 bucket statistics
   * @returns {Promise<Object>} - Bucket statistics
   */
  async getBucketStats() {
    try {
      // This is a basic implementation - for detailed stats you might need CloudWatch
      const listResult = await this.listImages('', { maxKeys: 1000 });
      
      const totalSize = listResult.images.reduce((sum, img) => sum + img.size, 0);
      
      return {
        success: true,
        totalImages: listResult.images.length,
        totalSize,
        averageSize: listResult.images.length > 0 ? Math.round(totalSize / listResult.images.length) : 0
      };

    } catch (error) {
      console.error('S3 Stats Error:', error);
      throw new Error(`Failed to get bucket stats: ${error.message}`);
    }
  }

  /**
   * Generate public URL for S3 object
   * @param {string} key - S3 object key
   * @returns {string} - Public URL
   */
  getPublicUrl(key) {
    return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${key}`;
  }

  /**
   * Extract key from S3 URL
   * @param {string} url - S3 URL
   * @returns {string|null} - S3 key or null if invalid URL
   */
  extractKeyFromUrl(url) {
    try {
      const bucketUrl = `https://${this.bucketName}.s3.${this.region}.amazonaws.com/`;
      if (url.startsWith(bucketUrl)) {
        return url.replace(bucketUrl, '');
      }
      return null;
    } catch (error) {
      console.error('URL parsing error:', error);
      return null;
    }
  }
}

// Export singleton instance
module.exports = new S3Service();
