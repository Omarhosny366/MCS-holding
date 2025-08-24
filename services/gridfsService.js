const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');

class GridFSService {
  constructor() {
    this.bucket = null;
    this.init();
  }

  init() {
    // Initialize GridFS bucket when MongoDB connection is ready
    if (mongoose.connection.readyState === 1) {
      this.bucket = new GridFSBucket(mongoose.connection.db, {
        bucketName: 'photos'
      });
    } else {
      mongoose.connection.once('open', () => {
        this.bucket = new GridFSBucket(mongoose.connection.db, {
          bucketName: 'photos'
        });
      });
    }
  }

  /**
   * Upload file buffer to GridFS
   * @param {Buffer} buffer - File buffer
   * @param {string} filename - Original filename
   * @param {Object} metadata - File metadata
   * @returns {Promise} - Upload stream promise
   */
  uploadBuffer(buffer, filename, metadata = {}) {
    return new Promise((resolve, reject) => {
      if (!this.bucket) {
        return reject(new Error('GridFS not initialized'));
      }

      const uploadStream = this.bucket.openUploadStream(filename, {
        metadata: {
          ...metadata,
          uploadDate: new Date(),
          contentType: metadata.contentType || 'application/octet-stream'
        }
      });

      uploadStream.on('error', reject);
      uploadStream.on('finish', () => {
        resolve({
          id: uploadStream.id,
          filename: uploadStream.filename,
          length: uploadStream.length,
          uploadDate: uploadStream.uploadDate,
          metadata: uploadStream.metadata
        });
      });

      // Write buffer to stream
      uploadStream.end(buffer);
    });
  }

  /**
   * Download file from GridFS
   * @param {ObjectId} fileId - GridFS file ID
   * @returns {Promise<Buffer>} - File buffer
   */
  downloadBuffer(fileId) {
    return new Promise((resolve, reject) => {
      if (!this.bucket) {
        return reject(new Error('GridFS not initialized'));
      }

      const chunks = [];
      const downloadStream = this.bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));

      downloadStream.on('data', (chunk) => {
        chunks.push(chunk);
      });

      downloadStream.on('error', reject);
      downloadStream.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
    });
  }

  /**
   * Get file info from GridFS
   * @param {ObjectId} fileId - GridFS file ID
   * @returns {Promise<Object>} - File metadata
   */
  getFileInfo(fileId) {
    return new Promise((resolve, reject) => {
      if (!this.bucket) {
        return reject(new Error('GridFS not initialized'));
      }

      this.bucket.find({ _id: new mongoose.Types.ObjectId(fileId) }).toArray((err, files) => {
        if (err) return reject(err);
        if (!files || files.length === 0) {
          return reject(new Error('File not found'));
        }
        resolve(files[0]);
      });
    });
  }

  /**
   * Delete file from GridFS
   * @param {ObjectId} fileId - GridFS file ID
   * @returns {Promise} - Deletion promise
   */
  deleteFile(fileId) {
    return new Promise((resolve, reject) => {
      if (!this.bucket) {
        return reject(new Error('GridFS not initialized'));
      }

      this.bucket.delete(new mongoose.Types.ObjectId(fileId), (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  /**
   * Stream file from GridFS
   * @param {ObjectId} fileId - GridFS file ID
   * @returns {ReadStream} - GridFS download stream
   */
  getDownloadStream(fileId) {
    if (!this.bucket) {
      throw new Error('GridFS not initialized');
    }
    return this.bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));
  }

  /**
   * List files in GridFS
   * @param {Object} filter - MongoDB filter
   * @param {Object} options - Query options
   * @returns {Promise<Array>} - Array of file metadata
   */
  listFiles(filter = {}, options = {}) {
    return new Promise((resolve, reject) => {
      if (!this.bucket) {
        return reject(new Error('GridFS not initialized'));
      }

      const cursor = this.bucket.find(filter, options);
      cursor.toArray((err, files) => {
        if (err) return reject(err);
        resolve(files || []);
      });
    });
  }

  /**
   * Get storage statistics (fast version)
   * @returns {Promise<Object>} - Storage stats
   */
  async getStats() {
    try {
      if (!this.bucket) {
        return {
          totalFiles: 0,
          totalSize: 0,
          avgSize: 0,
          oldestFile: null,
          newestFile: null
        };
      }

      // Use simple count instead of complex aggregation for speed
      const totalFiles = await mongoose.connection.db.collection('photos.files').countDocuments();
      
      return {
        totalFiles,
        totalSize: 0, // Skip expensive calculation for now
        avgSize: 0,
        oldestFile: null,
        newestFile: null
      };
    } catch (error) {
      console.error('GridFS stats error:', error);
      return {
        totalFiles: 0,
        totalSize: 0,
        avgSize: 0,
        oldestFile: null,
        newestFile: null
      };
    }
  }
}

// Export singleton instance
module.exports = new GridFSService();
