import api from './api';

class PhotoService {
  constructor() {
    this.baseURL = '/api/photos';
    this.s3BaseURL = '/api/s3-images';
  }

  // Get all photos with filtering
  async getPhotos(params = {}) {
    try {
      const queryString = new URLSearchParams(params).toString();
      const response = await api.get(`${this.baseURL}?${queryString}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching photos:', error);
      throw error;
    }
  }

  // Get S3 photos specifically
  async getS3Photos(params = {}) {
    try {
      const queryString = new URLSearchParams(params).toString();
      const response = await api.get(`${this.s3BaseURL}?${queryString}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching S3 photos:', error);
      throw error;
    }
  }

  // Get single photo by ID
  async getPhotoById(id) {
    try {
      const response = await api.get(`${this.baseURL}/${id}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching photo:', error);
      throw error;
    }
  }

  // Get single S3 photo by ID
  async getS3PhotoById(id) {
    try {
      const response = await api.get(`${this.s3BaseURL}/${id}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching S3 photo:', error);
      throw error;
    }
  }

  // Upload single photo to filesystem
  async uploadPhoto(formData) {
    try {
      const response = await api.post(this.baseURL, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error uploading photo:', error);
      throw error;
    }
  }

  // Upload single photo to S3
  async uploadPhotoToS3(formData) {
    try {
      const response = await api.post(`${this.s3BaseURL}/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error uploading photo to S3:', error);
      throw error;
    }
  }

  // Upload multiple photos to S3
  async uploadMultiplePhotosToS3(formData) {
    try {
      const response = await api.post(`${this.s3BaseURL}/upload-multiple`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error uploading multiple photos to S3:', error);
      throw error;
    }
  }

  // Update photo metadata
  async updatePhoto(id, updateData) {
    try {
      const response = await api.put(`${this.baseURL}/${id}`, updateData);
      return response.data;
    } catch (error) {
      console.error('Error updating photo:', error);
      throw error;
    }
  }

  // Update S3 photo metadata
  async updateS3Photo(id, updateData) {
    try {
      const response = await api.put(`${this.s3BaseURL}/${id}`, updateData);
      return response.data;
    } catch (error) {
      console.error('Error updating S3 photo:', error);
      throw error;
    }
  }

  // Delete photo
  async deletePhoto(id) {
    try {
      const response = await api.delete(`${this.baseURL}/${id}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting photo:', error);
      throw error;
    }
  }

  // Delete S3 photo
  async deleteS3Photo(id) {
    try {
      const response = await api.delete(`${this.s3BaseURL}/${id}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting S3 photo:', error);
      throw error;
    }
  }

  // Get slideshow photos (optimized for homepage)
  async getSlideshowPhotos() {
    try {
      const response = await api.get(`${this.baseURL}?category=slideshow&active=true&limit=20`);
      return response.data;
    } catch (error) {
      console.error('Error fetching slideshow photos:', error);
      throw error;
    }
  }

  // Get S3 slideshow photos (optimized for homepage)
  async getS3SlideshowPhotos() {
    try {
      const response = await api.get(`${this.s3BaseURL}?category=slideshow&active=true&limit=20`);
      return response.data;
    } catch (error) {
      console.error('Error fetching S3 slideshow photos:', error);
      throw error;
    }
  }

  // Reorder photos
  async reorderPhotos(photoOrders) {
    try {
      const response = await api.put(`${this.baseURL}/reorder`, { photoOrders });
      return response.data;
    } catch (error) {
      console.error('Error reordering photos:', error);
      throw error;
    }
  }

  // Get photo statistics
  async getPhotoStats() {
    try {
      const response = await api.get(`${this.baseURL}/admin/stats`);
      return response.data;
    } catch (error) {
      console.error('Error fetching photo stats:', error);
      throw error;
    }
  }

  // Get S3 photo statistics
  async getS3PhotoStats() {
    try {
      const response = await api.get(`${this.s3BaseURL}/admin/stats`);
      return response.data;
    } catch (error) {
      console.error('Error fetching S3 photo stats:', error);
      throw error;
    }
  }

  // Get signed URL for private S3 access
  async getSignedUrl(id, expires = 3600) {
    try {
      const response = await api.get(`${this.s3BaseURL}/${id}/signed-url?expires=${expires}`);
      return response.data;
    } catch (error) {
      console.error('Error getting signed URL:', error);
      throw error;
    }
  }

  // Copy S3 image
  async copyS3Image(id, destinationFolder, newTitle) {
    try {
      const response = await api.post(`${this.s3BaseURL}/${id}/copy`, {
        destinationFolder,
        newTitle
      });
      return response.data;
    } catch (error) {
      console.error('Error copying S3 image:', error);
      throw error;
    }
  }

  // Helper methods for creating FormData
  createPhotoFormData(file, metadata = {}) {
    const formData = new FormData();
    
    if (file) {
      if (file instanceof File) {
        formData.append('image', file);
      } else if (Array.isArray(file)) {
        file.forEach((f, index) => {
          formData.append('images', f);
        });
      }
    }

    // Add metadata
    Object.keys(metadata).forEach(key => {
      if (metadata[key] !== undefined && metadata[key] !== null) {
        formData.append(key, metadata[key]);
      }
    });

    return formData;
  }

  createMultiplePhotosFormData(files, metadata = {}) {
    const formData = new FormData();
    
    if (files && Array.isArray(files)) {
      files.forEach(file => {
        formData.append('images', file);
      });
    }

    // Add metadata
    Object.keys(metadata).forEach(key => {
      if (metadata[key] !== undefined && metadata[key] !== null) {
        formData.append(key, metadata[key]);
      }
    });

    return formData;
  }

  // Utility method to check if photo is stored in S3
  isS3Photo(photo) {
    return photo && (
      photo.storageType === 's3' ||
      (photo.metadata && photo.metadata.s3Key) ||
      (photo.imageUrl && photo.imageUrl.includes('s3.amazonaws.com'))
    );
  }

  // Get optimized image URL based on storage type
  getOptimizedImageUrl(photo, size = 'medium') {
    if (!photo) return null;

    // If it's an S3 photo, return the appropriate URL
    if (this.isS3Photo(photo)) {
      // For S3, we can add query parameters for CloudFront optimization if needed
      switch (size) {
        case 'thumbnail':
          return photo.thumbnailUrl || photo.imageUrl;
        case 'small':
        case 'medium':
        case 'large':
        default:
          return photo.imageUrl;
      }
    }

    // For filesystem photos, use the existing URL structure
    switch (size) {
      case 'thumbnail':
        return photo.thumbnailUrl || photo.imageUrl;
      case 'small':
      case 'medium':
      case 'large':
      default:
        return photo.imageUrl;
    }
  }

  // Format file size for display
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Validate image file
  validateImageFile(file, maxSizeMB = 10) {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSizeBytes = maxSizeMB * 1024 * 1024;

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.');
    }

    if (file.size > maxSizeBytes) {
      throw new Error(`File too large. Maximum size is ${maxSizeMB}MB.`);
    }

    return true;
  }

  // Batch validate image files
  validateImageFiles(files, maxSizeMB = 10, maxFiles = 5) {
    if (!Array.isArray(files)) {
      throw new Error('Files must be an array');
    }

    if (files.length > maxFiles) {
      throw new Error(`Too many files. Maximum is ${maxFiles} files.`);
    }

    files.forEach((file, index) => {
      try {
        this.validateImageFile(file, maxSizeMB);
      } catch (error) {
        throw new Error(`File ${index + 1} (${file.name}): ${error.message}`);
      }
    });

    return true;
  }
}

export default new PhotoService();