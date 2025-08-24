const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const Photo = require('../models/Photo');
const s3Service = require('../services/s3Service');
const { protect, admin } = require('../middleware/auth');

const router = express.Router();

// Configure multer for memory storage (we'll upload directly to S3)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5 // Max 5 files at once
  },
  fileFilter: (req, file, cb) => {
    // Check file type
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed.'), false);
    }
  }
});

// @desc    Upload single image to S3
// @route   POST /api/s3-images/upload
// @access  Private/Admin
router.post('/upload', protect, admin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const {
      title,
      description,
      category = 'slideshow',
      tags,
      altText,
      photographer,
      location
    } = req.body;

    // Upload to S3
    const uploadResult = await s3Service.uploadImage(
      req.file.buffer, 
      req.file.originalname,
      {
        folder: 'images',
        mimeType: req.file.mimetype,
        createThumbnail: true,
        optimizeImage: true
      }
    );

    if (!uploadResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to upload image to S3'
      });
    }

    // Create photo record in database
    const photoData = {
      title: title || req.file.originalname,
      description: description || '',
      filename: uploadResult.main.key.split('/').pop(), // Extract filename from S3 key
      originalName: req.file.originalname,
      imagePath: uploadResult.main.key, // Store S3 key instead of file path
      thumbnailPath: uploadResult.thumbnail ? uploadResult.thumbnail.key : null,
      imageUrl: uploadResult.main.url,
      thumbnailUrl: uploadResult.thumbnail ? uploadResult.thumbnail.url : null,
      mimeType: req.file.mimetype,
      size: uploadResult.originalSize,
      dimensions: {
        width: uploadResult.metadata.width,
        height: uploadResult.metadata.height
      },
      category,
      tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
      uploadedBy: req.user.id,
      metadata: {
        altText: altText || '',
        photographer: photographer || '',
        location: location || '',
        s3Key: uploadResult.main.key,
        s3ThumbnailKey: uploadResult.thumbnail ? uploadResult.thumbnail.key : null
      }
    };

    const photo = new Photo(photoData);
    await photo.save();
    await photo.populate('uploadedBy', 'name profile.department');

    res.status(201).json({
      success: true,
      message: 'Image uploaded successfully to S3',
      data: {
        photo: photo.toJSON(),
        s3Data: uploadResult
      }
    });

  } catch (error) {
    console.error('S3 upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Error uploading image to S3',
      error: error.message
    });
  }
});

// @desc    Upload multiple images to S3
// @route   POST /api/s3-images/upload-multiple
// @access  Private/Admin
router.post('/upload-multiple', protect, admin, upload.array('images', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    const {
      title,
      description,
      category = 'slideshow',
      tags,
      altText,
      photographer,
      location
    } = req.body;

    const uploadedPhotos = [];
    const errors = [];

    // Prepare files for S3 upload
    const filesToUpload = req.files.map(file => ({
      buffer: file.buffer,
      originalName: file.originalname,
      mimetype: file.mimetype
    }));

    // Upload to S3
    const s3Results = await s3Service.uploadMultipleImages(filesToUpload, {
      folder: 'images',
      createThumbnail: true,
      optimizeImage: true
    });

    // Process successful uploads
    for (const result of s3Results.results) {
      try {
        const file = req.files.find(f => f.originalname === result.originalName);
        
        const photoData = {
          title: title || result.originalName,
          description: description || '',
          filename: result.main.key.split('/').pop(),
          originalName: result.originalName,
          imagePath: result.main.key,
          thumbnailPath: result.thumbnail ? result.thumbnail.key : null,
          imageUrl: result.main.url,
          thumbnailUrl: result.thumbnail ? result.thumbnail.url : null,
          mimeType: file.mimetype,
          size: result.originalSize,
          dimensions: {
            width: result.metadata.width,
            height: result.metadata.height
          },
          category,
          tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
          uploadedBy: req.user.id,
          metadata: {
            altText: altText || '',
            photographer: photographer || '',
            location: location || '',
            s3Key: result.main.key,
            s3ThumbnailKey: result.thumbnail ? result.thumbnail.key : null
          }
        };

        const photo = new Photo(photoData);
        await photo.save();
        await photo.populate('uploadedBy', 'name profile.department');
        
        uploadedPhotos.push(photo.toJSON());

      } catch (dbError) {
        errors.push({
          filename: result.originalName,
          error: `Database error: ${dbError.message}`
        });

        // Clean up S3 upload if database save fails
        try {
          await s3Service.deleteImage(result.main.key);
          if (result.thumbnail) {
            await s3Service.deleteImage(result.thumbnail.key);
          }
        } catch (cleanupError) {
          console.error('Error cleaning up S3 after DB failure:', cleanupError);
        }
      }
    }

    // Add S3 upload errors to errors array
    errors.push(...s3Results.errors);

    const response = {
      success: true,
      message: `${uploadedPhotos.length} image(s) uploaded successfully to S3`,
      data: {
        photos: uploadedPhotos,
        uploaded: uploadedPhotos.length,
        failed: errors.length,
        total: req.files.length
      }
    };

    if (errors.length > 0) {
      response.errors = errors;
      response.message += `, ${errors.length} failed`;
    }

    res.status(201).json(response);

  } catch (error) {
    console.error('S3 multiple upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Error uploading multiple images to S3',
      error: error.message
    });
  }
});

// @desc    Delete image from S3 and database
// @route   DELETE /api/s3-images/:id
// @access  Private/Admin
router.delete('/:id', protect, admin, async (req, res) => {
  try {
    const photo = await Photo.findById(req.params.id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    // Delete from S3
    const s3Keys = [];
    if (photo.metadata && photo.metadata.s3Key) {
      s3Keys.push(photo.metadata.s3Key);
    } else if (photo.imagePath) {
      // Fallback to imagePath if s3Key is not in metadata
      s3Keys.push(photo.imagePath);
    }

    if (photo.metadata && photo.metadata.s3ThumbnailKey) {
      s3Keys.push(photo.metadata.s3ThumbnailKey);
    } else if (photo.thumbnailPath) {
      // Fallback to thumbnailPath if s3ThumbnailKey is not in metadata
      s3Keys.push(photo.thumbnailPath);
    }

    if (s3Keys.length > 0) {
      try {
        await s3Service.deleteMultipleImages(s3Keys);
      } catch (s3Error) {
        console.error('Error deleting from S3:', s3Error);
        // Continue with database deletion even if S3 deletion fails
      }
    }

    // Delete from database
    await photo.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Image deleted successfully from S3 and database'
    });

  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting image',
      error: error.message
    });
  }
});

// @desc    Get S3 image by ID
// @route   GET /api/s3-images/:id
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const photo = await Photo.findById(req.params.id)
      .populate('uploadedBy', 'name profile.department profile.position');

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    // Check if image exists in S3
    const s3Key = photo.metadata?.s3Key || photo.imagePath;
    if (s3Key) {
      try {
        const exists = await s3Service.imageExists(s3Key);
        if (!exists) {
          return res.status(404).json({
            success: false,
            message: 'Image not found in S3 storage'
          });
        }
      } catch (s3Error) {
        console.error('Error checking S3 image existence:', s3Error);
      }
    }

    // Increment view count
    await photo.incrementViews();

    res.status(200).json({
      success: true,
      data: { 
        photo: photo.toJSON(),
        storageType: 's3'
      }
    });

  } catch (error) {
    console.error('Get S3 image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching S3 image',
      error: error.message
    });
  }
});

// @desc    Update S3 image metadata
// @route   PUT /api/s3-images/:id
// @access  Private/Admin
router.put('/:id', protect, admin, async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      isActive,
      isPinned,
      displayOrder,
      tags,
      altText,
      photographer,
      location,
      status
    } = req.body;

    const photo = await Photo.findById(req.params.id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    // Update fields
    if (title !== undefined) photo.title = title;
    if (description !== undefined) photo.description = description;
    if (category !== undefined) photo.category = category;
    if (isActive !== undefined) photo.isActive = isActive;
    if (isPinned !== undefined) photo.isPinned = isPinned;
    if (displayOrder !== undefined) photo.displayOrder = displayOrder;
    if (status !== undefined) photo.status = status;
    
    if (tags !== undefined) {
      photo.tags = Array.isArray(tags) ? tags : tags.split(',').map(tag => tag.trim());
    }

    if (altText !== undefined) photo.metadata.altText = altText;
    if (photographer !== undefined) photo.metadata.photographer = photographer;
    if (location !== undefined) photo.metadata.location = location;

    await photo.save();
    await photo.populate('uploadedBy', 'name profile.department');

    res.status(200).json({
      success: true,
      message: 'S3 image metadata updated successfully',
      data: { photo: photo.toJSON() }
    });

  } catch (error) {
    console.error('Update S3 image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating S3 image metadata',
      error: error.message
    });
  }
});

// @desc    Get all S3 images with filtering
// @route   GET /api/s3-images
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { 
      category = 'slideshow', 
      active = 'true', 
      limit = 20, 
      page = 1,
      storageType = 's3'
    } = req.query;

    const query = {
      // Filter by photos that have S3 keys (indicating they're stored in S3)
      $or: [
        { 'metadata.s3Key': { $exists: true } },
        { imageUrl: { $regex: 's3\\.amazonaws\\.com', $options: 'i' } }
      ]
    };

    if (category !== 'all') query.category = category;
    if (active === 'true') query.isActive = true;

    const photos = await Photo.find(query)
      .populate('uploadedBy', 'name profile.department')
      .sort({ isPinned: -1, displayOrder: 1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Photo.countDocuments(query);

    res.status(200).json({
      success: true,
      count: photos.length,
      total,
      pagination: {
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit)),
        limit: parseInt(limit)
      },
      data: { 
        photos: photos.map(photo => ({
          ...photo.toJSON(),
          storageType: 's3'
        }))
      }
    });

  } catch (error) {
    console.error('Get S3 images error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching S3 images',
      error: error.message
    });
  }
});

// @desc    Get S3 bucket statistics
// @route   GET /api/s3-images/stats
// @access  Private/Admin
router.get('/admin/stats', protect, admin, async (req, res) => {
  try {
    // Get database stats for S3 images
    const dbStats = await Photo.aggregate([
      {
        $match: {
          $or: [
            { 'metadata.s3Key': { $exists: true } },
            { imageUrl: { $regex: 's3\\.amazonaws\\.com', $options: 'i' } }
          ]
        }
      },
      {
        $group: {
          _id: null,
          totalPhotos: { $sum: 1 },
          totalSize: { $sum: '$size' },
          avgSize: { $avg: '$size' }
        }
      }
    ]);

    // Get S3 bucket stats
    let s3Stats = { success: false };
    try {
      s3Stats = await s3Service.getBucketStats();
    } catch (error) {
      console.error('S3 stats error:', error);
    }

    const dbResult = dbStats[0] || { totalPhotos: 0, totalSize: 0, avgSize: 0 };

    res.status(200).json({
      success: true,
      data: {
        database: {
          totalS3Photos: dbResult.totalPhotos,
          totalSize: dbResult.totalSize,
          averageSize: Math.round(dbResult.avgSize || 0)
        },
        s3Bucket: s3Stats.success ? {
          totalImages: s3Stats.totalImages,
          totalSize: s3Stats.totalSize,
          averageSize: s3Stats.averageSize
        } : { error: 'Unable to fetch S3 bucket stats' },
        combined: {
          storageType: 'AWS S3',
          region: process.env.AWS_REGION,
          bucket: process.env.AWS_S3_BUCKET_NAME
        }
      }
    });

  } catch (error) {
    console.error('S3 stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching S3 statistics',
      error: error.message
    });
  }
});

// @desc    Get signed URL for private S3 access
// @route   GET /api/s3-images/:id/signed-url
// @access  Private
router.get('/:id/signed-url', protect, async (req, res) => {
  try {
    const { expires = 3600 } = req.query; // Default 1 hour

    const photo = await Photo.findById(req.params.id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    const s3Key = photo.metadata?.s3Key || photo.imagePath;
    
    if (!s3Key) {
      return res.status(400).json({
        success: false,
        message: 'Photo is not stored in S3'
      });
    }

    const signedUrl = await s3Service.getSignedUrl(s3Key, parseInt(expires));

    res.status(200).json({
      success: true,
      data: {
        signedUrl,
        expires: parseInt(expires),
        expiresAt: new Date(Date.now() + parseInt(expires) * 1000).toISOString()
      }
    });

  } catch (error) {
    console.error('Signed URL error:', error);
    res.status(500).json({
      success: false,
      message: 'Error generating signed URL',
      error: error.message
    });
  }
});

// @desc    Copy/Move image within S3
// @route   POST /api/s3-images/:id/copy
// @access  Private/Admin
router.post('/:id/copy', protect, admin, async (req, res) => {
  try {
    const { destinationFolder = 'images/archive', newTitle } = req.body;

    const photo = await Photo.findById(req.params.id);

    if (!photo) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    const sourceKey = photo.metadata?.s3Key || photo.imagePath;
    
    if (!sourceKey) {
      return res.status(400).json({
        success: false,
        message: 'Photo is not stored in S3'
      });
    }

    // Generate new key for destination
    const destinationKey = `${destinationFolder}/${Date.now()}-${photo.filename}`;

    const copyResult = await s3Service.copyImage(sourceKey, destinationKey);

    if (copyResult.success) {
      // Create new photo record for the copy
      const newPhotoData = {
        ...photo.toObject(),
        _id: undefined,
        title: newTitle || `Copy of ${photo.title}`,
        imagePath: destinationKey,
        imageUrl: copyResult.url,
        metadata: {
          ...photo.metadata,
          s3Key: destinationKey
        },
        createdAt: undefined,
        updatedAt: undefined
      };

      const newPhoto = new Photo(newPhotoData);
      await newPhoto.save();

      res.status(200).json({
        success: true,
        message: 'Image copied successfully within S3',
        data: {
          originalPhoto: photo.toJSON(),
          copiedPhoto: newPhoto.toJSON(),
          s3Data: copyResult
        }
      });
    } else {
      throw new Error('Failed to copy image in S3');
    }

  } catch (error) {
    console.error('Copy S3 image error:', error);
    res.status(500).json({
      success: false,
      message: 'Error copying S3 image',
      error: error.message
    });
  }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 10MB.'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Too many files. Maximum is 5 files.'
      });
    }
  }
  
  if (error.message.includes('Invalid file type')) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  next(error);
});

module.exports = router;
