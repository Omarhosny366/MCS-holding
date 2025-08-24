const express = require('express');
const multer = require('multer');
const sharp = require('sharp'); // For image processing
const path = require('path');
const fs = require('fs').promises;
const Photo = require('../models/Photo');
const s3Service = require('../services/s3Service');
const { protect, admin } = require('../middleware/auth');

const router = express.Router();

// Configure multer for filesystem storage
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'images');
    const thumbnailDir = path.join(__dirname, '..', 'uploads', 'images', 'thumbnails');
    
    // Ensure directories exist
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      await fs.mkdir(thumbnailDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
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

// @desc    Get all photos
// @route   GET /api/photos
// @access  Public
router.get('/', async (req, res) => {
  try {
    const { 
      category = 'slideshow', 
      active = 'true', 
      limit = 20, 
      page = 1 
    } = req.query;

    const query = {};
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
      data: { photos }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching photos',
      error: error.message
    });
  }
});

// @desc    Get single photo
// @route   GET /api/photos/:id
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

    // Increment view count
    await photo.incrementViews();

    res.status(200).json({
      success: true,
      data: { photo: photo.toJSON() }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching photo',
      error: error.message
    });
  }
});

// @desc    Get photo image stream (optimized for serving images)
// @route   GET /api/photos/:id/image
// @access  Public
router.get('/:id/image', async (req, res) => {
  try {
    const photo = await Photo.findById(req.params.id);

    if (!photo || !photo.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Photo not found'
      });
    }

    // Check if file exists
    const imagePath = path.resolve(photo.imagePath);
    try {
      await fs.access(imagePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: 'Image file not found'
      });
    }

    // Set proper headers
    res.set({
      'Content-Type': photo.mimeType,
      'Cache-Control': 'public, max-age=31536000' // Cache for 1 year
    });

    // Send file
    res.sendFile(imagePath);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error serving image',
      error: error.message
    });
  }
});

// @desc    Upload photos
// @route   POST /api/photos
// @access  Private/Admin
router.post('/', protect, admin, upload.array('photos', 5), async (req, res) => {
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
      location,
      useS3 = false // New parameter to optionally use S3
    } = req.body;

    const uploadedPhotos = [];
    const errors = [];
    const baseUrl = `${req.protocol}://${req.get('host')}`;

    // Check if we should use S3 for uploads
    const shouldUseS3 = useS3 === 'true' || useS3 === true;

    if (shouldUseS3) {
      // Handle S3 uploads
      try {
        const filesToUpload = req.files.map(file => ({
          buffer: file.buffer,
          originalName: file.originalname,
          mimetype: file.mimetype
        }));

        const s3Results = await s3Service.uploadMultipleImages(filesToUpload, {
          folder: 'images',
          createThumbnail: true,
          optimizeImage: true
        });

        // Process S3 upload results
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
                s3ThumbnailKey: result.thumbnail ? result.thumbnail.key : null,
                s3Bucket: process.env.AWS_S3_BUCKET_NAME,
                s3Region: process.env.AWS_REGION,
                storageType: 's3'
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
          }
        }

        // Add S3 upload errors
        errors.push(...s3Results.errors);

      } catch (s3Error) {
        return res.status(500).json({
          success: false,
          message: 'Error uploading to S3',
          error: s3Error.message
        });
      }
    } else {
      // Handle filesystem uploads (existing logic)
      // Process each file
    for (const file of req.files) {
      try {
        // Get image dimensions
        const metadata = await sharp(file.path).metadata();
        
        // Get file stats
        const stats = await fs.stat(file.path);
        
        // Create thumbnail
        const thumbnailFilename = `thumb_${file.filename}`;
        const thumbnailPath = path.join(__dirname, '..', 'uploads', 'images', 'thumbnails', thumbnailFilename);
        
        await sharp(file.path)
          .resize(300, 300, { fit: 'cover' })
          .jpeg({ quality: 80 })
          .toFile(thumbnailPath);

        // Optimize main image if too large
        if (stats.size > 2 * 1024 * 1024) { // If larger than 2MB
          await sharp(file.path)
            .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
            .jpeg({ quality: 85 })
            .toFile(file.path); // Overwrite original
            
          // Get updated stats after optimization
          const newStats = await fs.stat(file.path);
          stats.size = newStats.size;
        }

        const photoData = {
          title: title || file.originalname,
          description: description || '',
          filename: file.filename,
          originalName: file.originalname,
          imagePath: file.path,
          thumbnailPath: thumbnailPath,
          imageUrl: `${baseUrl}/api/photos/file/${file.filename}`,
          thumbnailUrl: `${baseUrl}/api/photos/thumbnail/${thumbnailFilename}`,
          mimeType: file.mimetype,
          size: stats.size,
          dimensions: {
            width: metadata.width,
            height: metadata.height
          },
          category,
          tags: tags ? tags.split(',').map(tag => tag.trim()) : [],
          uploadedBy: req.user.id,
          metadata: {
            altText: altText || '',
            photographer: photographer || '',
            location: location || ''
          }
        };

        const photo = new Photo(photoData);
        await photo.save();
        
        // Populate the uploaded photo
        await photo.populate('uploadedBy', 'name profile.department');
        
        uploadedPhotos.push(photo.toJSON());

      } catch (error) {
        errors.push({
          filename: file.originalname,
          error: error.message
        });
        
        // Clean up uploaded file on error
        try {
          await fs.unlink(file.path);
        } catch (unlinkError) {
          console.error('Error cleaning up file:', unlinkError);
        }
      }
    }
    }

    const response = {
      success: true,
      message: `${uploadedPhotos.length} photo(s) uploaded successfully`,
      data: {
        photos: uploadedPhotos,
        uploaded: uploadedPhotos.length,
        total: req.files.length
      }
    };

    if (errors.length > 0) {
      response.errors = errors;
      response.message += `, ${errors.length} failed`;
    }

    res.status(201).json(response);

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error uploading photos',
      error: error.message
    });
  }
});

// @desc    Serve uploaded image file
// @route   GET /api/photos/file/:filename
// @access  Public
router.get('/file/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, '..', 'uploads', 'images', filename);
    
    // Check if file exists
    try {
      await fs.access(filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    // Set proper headers
    res.set({
      'Cache-Control': 'public, max-age=31536000' // Cache for 1 year
    });

    res.sendFile(path.resolve(filePath));

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error serving file',
      error: error.message
    });
  }
});

// @desc    Serve thumbnail image file
// @route   GET /api/photos/thumbnail/:filename
// @access  Public
router.get('/thumbnail/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, '..', 'uploads', 'images', 'thumbnails', filename);
    
    // Check if file exists
    try {
      await fs.access(filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        message: 'Thumbnail not found'
      });
    }

    // Set proper headers
    res.set({
      'Cache-Control': 'public, max-age=31536000' // Cache for 1 year
    });

    res.sendFile(path.resolve(filePath));

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error serving thumbnail',
      error: error.message
    });
  }
});

// @desc    Update photo
// @route   PUT /api/photos/:id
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
      message: 'Photo updated successfully',
      data: { photo }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating photo',
      error: error.message
    });
  }
});

// @desc    Delete photo
// @route   DELETE /api/photos/:id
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

    // Delete files from storage (filesystem or S3)
    try {
      if (photo.isS3Stored && photo.isS3Stored()) {
        // Delete from S3
        const s3Keys = [];
        if (photo.metadata && photo.metadata.s3Key) {
          s3Keys.push(photo.metadata.s3Key);
        }
        if (photo.metadata && photo.metadata.s3ThumbnailKey) {
          s3Keys.push(photo.metadata.s3ThumbnailKey);
        }
        
        if (s3Keys.length > 0) {
          await s3Service.deleteMultipleImages(s3Keys);
        }
      } else {
        // Delete from filesystem
        if (photo.imagePath) {
          await fs.unlink(photo.imagePath);
        }
        if (photo.thumbnailPath) {
          await fs.unlink(photo.thumbnailPath);
        }
      }
    } catch (error) {
      console.error('Error deleting files:', error);
      // Continue with database deletion even if file deletion fails
    }

    await photo.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Photo deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting photo',
      error: error.message
    });
  }
});

// @desc    Reorder photos
// @route   PUT /api/photos/reorder
// @access  Private/Admin
router.put('/reorder', protect, admin, async (req, res) => {
  try {
    const { photoOrders } = req.body;

    if (!Array.isArray(photoOrders)) {
      return res.status(400).json({
        success: false,
        message: 'photoOrders must be an array'
      });
    }

    await Photo.reorderPhotos(photoOrders);

    res.status(200).json({
      success: true,
      message: 'Photos reordered successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error reordering photos',
      error: error.message
    });
  }
});

// @desc    Get photo statistics (optimized)
// @route   GET /api/photos/stats
// @access  Private/Admin
router.get('/admin/stats', protect, admin, async (req, res) => {
  try {
    // Set timeout for the operation
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Stats request timeout')), 5000)
    );

    const statsPromise = (async () => {
      const [photoStats, gridfsStats] = await Promise.all([
        Photo.getPhotoStats().catch(err => {
          console.error('Photo stats error:', err);
          return [{ totalPhotos: 0, totalSize: 0, statusBreakdown: [] }];
        }),
        gridfsService.getStats().catch(err => {
          console.error('GridFS stats error:', err);
          return { totalFiles: 0, totalSize: 0 };
        })
      ]);

      return {
        photos: photoStats[0] || { totalPhotos: 0, totalSize: 0, statusBreakdown: [] },
        gridfs: gridfsStats,
        combined: {
          totalFiles: (photoStats[0]?.totalPhotos || 0) + gridfsStats.totalFiles,
          totalSize: (photoStats[0]?.totalSize || 0) + gridfsStats.totalSize
        }
      };
    })();

    const stats = await Promise.race([statsPromise, timeoutPromise]);

    res.status(200).json({
      success: true,
      data: { stats }
    });

  } catch (error) {
    console.error('Stats endpoint error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stats',
      error: error.message === 'Stats request timeout' ? 'Request timeout' : 'Server error'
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