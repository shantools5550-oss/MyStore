const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Import Mongoose Models
const Category = require('./models/Category');
const Subcategory = require('./models/Subcategory');
const Product = require('./models/Product');
const Order = require('./models/Order');
const Settings = require('./models/Settings');
const Review = require('./models/Review');
const {
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  collectProductImageUrls,
  urlsRemoved,
  deleteStoredImages,
  deleteStoredAsset,
  deleteProductMedia,
} = require('./utils/imageStorage');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/nandha_designs';

// Enable CORS and JSON parsing
app.use(cors());
app.use(express.json());

// Ensure upload directories exist
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Serve uploaded files statically
app.use('/uploads', express.static(uploadDir));

// Root & health — friendly response when opening the backend URL in a browser
app.get('/', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbLabel =
    dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';

  res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nandha Design Store API</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 28rem; margin: 3rem auto; padding: 0 1.25rem; color: #0f172a; line-height: 1.5; }
    h1 { font-size: 1.25rem; margin: 0 0 0.5rem; color: #059669; }
    p { margin: 0.5rem 0; color: #475569; }
    code { background: #f1f5f9; padding: 0.12rem 0.35rem; border-radius: 4px; font-size: 0.9em; }
  </style>
</head>
<body>
  <h1>API is running</h1>
  <p>Nandha Design Store backend is up and accepting requests.</p>
  <p>MongoDB: <strong>${dbLabel}</strong></p>
  <p>JSON health check: <code>GET /api/health</code></p>
</body>
</html>`);
});

app.get('/api/health', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  res.json({
    success: true,
    message: 'Nandha Design Store API is running',
    timestamp: new Date().toISOString(),
    mongodb:
      dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected',
  });
});

// --- Connect to MongoDB ---
mongoose.connect(MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB successfully.');
  })
  .catch(err => {
    console.error('MongoDB connection error:', err);
  });

// --- Helper to map MongoDB _id to string id for Frontend compatibility ---
function formatDoc(doc) {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : doc;
  obj.id = obj._id.toString();
  return obj;
}

// --- JWT Authentication Middleware ---
const authenticateAdmin = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({ error: 'No authorization token provided' });
  }
  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Malformed token' });
  }
  
  const jwtSecret = process.env.JWT_SECRET || 'nandha_super_secret_jwt_key_2026';
  jwt.verify(token, jwtSecret, (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: 'Session expired. Please log in again.' });
    }
    req.admin = decoded;
    next();
  });
};

// --- Cloudinary Configuration ---
let cloudinaryEnabled = false;
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
  cloudinaryEnabled = true;
  console.log('Cloudinary integration: ENABLED');
} else if (process.env.CLOUDINARY_URL) {
  cloudinaryEnabled = true;
  console.log('Cloudinary integration: ENABLED via CLOUDINARY_URL');
} else {
  console.log('Cloudinary integration: DISABLED (falling back to local disk storage)');
}

// --- Multer File Upload Setup ---
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed.'));
    }
    cb(null, true);
  },
});

const uploadVideo = multer({
  storage,
  limits: { fileSize: MAX_VIDEO_SIZE_BYTES },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('video/')) {
      return cb(new Error('Only video files are allowed.'));
    }
    cb(null, true);
  },
});

// --- Admin Authentication API ---
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  const adminPassword = process.env.ADMIN_PASSWORD || 'nandha_admin_2026';
  const jwtSecret = process.env.JWT_SECRET || 'nandha_super_secret_jwt_key_2026';

  if (password === adminPassword) {
    const token = jwt.sign({ role: 'admin' }, jwtSecret, { expiresIn: '24h' });
    return res.json({ token });
  } else {
    return res.status(401).json({ error: 'Invalid admin credentials' });
  }
});

// --- Upload Route ---
app.post('/api/upload', authenticateAdmin, (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Image must be 2 MB or smaller.' });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (req.file.size > MAX_IMAGE_SIZE_BYTES) {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Image must be 2 MB or smaller.' });
    }

    if (cloudinaryEnabled) {
      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: 'nandha_designs',
      });
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.json({ imageUrl: result.secure_url });
    }

    const fileUrl = `/uploads/${req.file.filename}`;
    return res.json({ imageUrl: fileUrl });
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        /* ignore cleanup errors */
      }
    }
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload image', details: error.message });
  }
});

// --- Product video upload (one per product, max 10 MB) ---
app.post('/api/upload/video', authenticateAdmin, (req, res, next) => {
  uploadVideo.single('video')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Video must be 10 MB or smaller.' });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video uploaded' });
    }

    if (req.file.size > MAX_VIDEO_SIZE_BYTES) {
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Video must be 10 MB or smaller.' });
    }

    if (cloudinaryEnabled) {
      const result = await cloudinary.uploader.upload(req.file.path, {
        folder: 'nandha_designs',
        resource_type: 'video',
      });
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.json({ videoUrl: result.secure_url });
    }

    const fileUrl = `/uploads/${req.file.filename}`;
    return res.json({ videoUrl: fileUrl });
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        /* ignore cleanup errors */
      }
    }
    console.error('Video upload error:', error);
    res.status(500).json({ error: 'Failed to upload video', details: error.message });
  }
});

// --- Categories API ---
app.get('/api/categories', async (req, res) => {
  try {
    const list = await Category.find({});
    res.json(list.map(formatDoc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/categories/:id', async (req, res) => {
  try {
    const cat = await Category.findById(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    res.json(formatDoc(cat));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/categories', authenticateAdmin, async (req, res) => {
  try {
    const { name, description, imageUrl, displayOnHome, icon } = req.body;
    if (!name) return res.status(400).json({ error: 'Category name is required' });
    
    const cat = new Category({ name, description, imageUrl, displayOnHome, icon });
    await cat.save();
    res.status(201).json(formatDoc(cat));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/categories/:id', authenticateAdmin, async (req, res) => {
  try {
    const existing = await Category.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Category not found' });

    const cat = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true });

    if (existing.imageUrl && existing.imageUrl !== cat.imageUrl) {
      await deleteStoredImages([existing.imageUrl], cloudinary, cloudinaryEnabled);
    }

    res.json(formatDoc(cat));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/categories/:id', authenticateAdmin, async (req, res) => {
  try {
    const cat = await Category.findById(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found' });

    const subcats = await Subcategory.find({ categoryId: req.params.id });
    const subcatIds = subcats.map((s) => s._id);
    const products = await Product.find({ subcategoryId: { $in: subcatIds } });

    const imageUrls = [];
    if (cat.imageUrl) imageUrls.push(cat.imageUrl);
    subcats.forEach((s) => {
      if (s.imageUrl) imageUrls.push(s.imageUrl);
    });
    await deleteStoredImages(imageUrls, cloudinary, cloudinaryEnabled);
    await Promise.all(
      products.map((p) => deleteProductMedia(p, cloudinary, cloudinaryEnabled))
    );

    await Product.deleteMany({ subcategoryId: { $in: subcatIds } });
    await Subcategory.deleteMany({ categoryId: req.params.id });
    await Category.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Category and all associated subcategories and products deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Subcategories API ---
app.get('/api/subcategories', async (req, res) => {
  try {
    const { categoryId } = req.query;
    let filter = {};
    if (categoryId) filter.categoryId = categoryId;
    
    const list = await Subcategory.find(filter);
    res.json(list.map(formatDoc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/subcategories/:id', async (req, res) => {
  try {
    const subcat = await Subcategory.findById(req.params.id);
    if (!subcat) return res.status(404).json({ error: 'Subcategory not found' });
    res.json(formatDoc(subcat));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/subcategories', authenticateAdmin, async (req, res) => {
  try {
    const { categoryId, name, description, imageUrl } = req.body;
    if (!categoryId || !name) {
      return res.status(400).json({ error: 'Category ID and Subcategory name are required' });
    }
    const subcat = new Subcategory({ categoryId, name, description, imageUrl });
    await subcat.save();
    res.status(201).json(formatDoc(subcat));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/subcategories/:id', authenticateAdmin, async (req, res) => {
  try {
    const existing = await Subcategory.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Subcategory not found' });

    const subcat = await Subcategory.findByIdAndUpdate(req.params.id, req.body, { new: true });

    if (existing.imageUrl && existing.imageUrl !== subcat.imageUrl) {
      await deleteStoredImages([existing.imageUrl], cloudinary, cloudinaryEnabled);
    }

    res.json(formatDoc(subcat));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/subcategories/:id', authenticateAdmin, async (req, res) => {
  try {
    const subcat = await Subcategory.findById(req.params.id);
    if (!subcat) return res.status(404).json({ error: 'Subcategory not found' });

    const products = await Product.find({ subcategoryId: req.params.id });
    if (subcat.imageUrl) {
      await deleteStoredImages([subcat.imageUrl], cloudinary, cloudinaryEnabled);
    }
    await Promise.all(
      products.map((p) => deleteProductMedia(p, cloudinary, cloudinaryEnabled))
    );

    await Product.deleteMany({ subcategoryId: req.params.id });
    await Subcategory.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Subcategory and all associated products deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Products API ---
app.get('/api/products', async (req, res) => {
  try {
    const { subcategoryId, categoryId, q, minPrice, maxPrice, sort } = req.query;
    let filter = {};

    if (subcategoryId) {
      filter.subcategoryId = subcategoryId;
    }

    if (categoryId) {
      const subcats = await Subcategory.find({ categoryId });
      const subcatIds = subcats.map((s) => s._id);
      filter.subcategoryId = { $in: subcatIds };
    }

    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } }
      ];
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = Number(minPrice);
      if (maxPrice !== undefined) filter.price.$lte = Number(maxPrice);
    }

    let query = Product.find(filter);

    if (sort === 'price-asc') query = query.sort({ price: 1 });
    else if (sort === 'price-desc') query = query.sort({ price: -1 });
    else if (sort === 'name-asc') query = query.sort({ name: 1 });
    else if (sort === 'name-desc') query = query.sort({ name: -1 });
    else if (sort === 'newest') query = query.sort({ createdAt: -1 });
    else query = query.sort({ createdAt: -1 });

    const list = await query;
    res.json(list.map(formatDoc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Review routes must be registered before /api/products/:id
app.get('/api/products/:productId/reviews', async (req, res) => {
  try {
    const list = await Review.find({ productId: req.params.productId }).sort({ createdAt: -1 });
    res.json(list.map(formatDoc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/products/:productId/reviews', async (req, res) => {
  try {
    const { authorName, rating, comment } = req.body;
    if (!authorName?.trim() || !comment?.trim()) {
      return res.status(400).json({ error: 'Name and comment are required' });
    }
    const ratingNum = Number(rating);
    if (!ratingNum || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    const product = await Product.findById(req.params.productId);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const review = new Review({
      productId: req.params.productId,
      authorName: authorName.trim(),
      rating: ratingNum,
      comment: comment.trim()
    });
    await review.save();
    res.status(201).json(formatDoc(review));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(formatDoc(product));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

function computeGstAmount(price, gstPercent) {
  const base = Math.max(0, Number(price) || 0);
  const pct = Math.max(0, Math.min(100, Number(gstPercent) || 0));
  return Math.round(((base * pct) / 100) * 100) / 100;
}

function normalizeProductPayload(body) {
  const imageUrls = Array.isArray(body.imageUrls)
    ? body.imageUrls.filter((u) => u && String(u).trim()).slice(0, 4)
    : [];
  const imageUrl = imageUrls[0] || body.imageUrl || '';
  const videoUrl = body.videoUrl ? String(body.videoUrl).trim() : '';
  const price = Number(body.price) || 0;
  const discount = Math.max(0, Number(body.discount) || 0);
  const gstPercent =
    body.gstPercent !== undefined && body.gstPercent !== null && body.gstPercent !== ''
      ? Math.max(0, Math.min(100, Number(body.gstPercent) || 0))
      : null;
  const gst =
    gstPercent !== null
      ? computeGstAmount(price, gstPercent)
      : Math.max(0, Number(body.gst) || 0);

  return {
    ...body,
    imageUrls,
    imageUrl,
    videoUrl,
    discount,
    gstPercent: gstPercent !== null ? gstPercent : Math.max(0, Number(body.gstPercent) || 0),
    gst,
  };
}

app.post('/api/products', authenticateAdmin, async (req, res) => {
  try {
    const { subcategoryId, name, price } = req.body;
    if (!subcategoryId || !name || price === undefined) {
      return res.status(400).json({ error: 'Subcategory ID, Name, and Price are required' });
    }

    const product = new Product(normalizeProductPayload(req.body));
    await product.save();
    res.status(201).json(formatDoc(product));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/products/:id', authenticateAdmin, async (req, res) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const product = await Product.findByIdAndUpdate(
      req.params.id,
      normalizeProductPayload(req.body),
      { new: true }
    );

    const removedUrls = urlsRemoved(
      collectProductImageUrls(existing),
      collectProductImageUrls(product)
    );
    await deleteStoredImages(removedUrls, cloudinary, cloudinaryEnabled);

    if (existing.videoUrl && existing.videoUrl !== product.videoUrl) {
      await deleteStoredAsset(existing.videoUrl, cloudinary, cloudinaryEnabled);
    }

    res.json(formatDoc(product));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/products/:id', authenticateAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    await deleteProductMedia(product, cloudinary, cloudinaryEnabled);

    await Review.deleteMany({ productId: req.params.id });
    await Product.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Product Reviews API (admin) ---
app.get('/api/reviews', authenticateAdmin, async (req, res) => {
  try {
    const list = await Review.find({}).sort({ createdAt: -1 });
    const productIds = [...new Set(list.map((r) => r.productId.toString()))];
    const products = await Product.find({ _id: { $in: productIds } });
    const productMap = Object.fromEntries(products.map((p) => [p._id.toString(), p.name]));

    res.json(list.map((doc) => {
      const formatted = formatDoc(doc);
      formatted.productName = productMap[doc.productId.toString()] || 'Unknown Product';
      return formatted;
    }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/reviews/:id', authenticateAdmin, async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) return res.status(404).json({ error: 'Review not found' });
    res.json({ success: true, message: 'Review deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/reviews/:id/reply', authenticateAdmin, async (req, res) => {
  try {
    const { adminReply } = req.body;
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { adminReply: adminReply?.trim() || '' },
      { new: true }
    );
    if (!review) return res.status(404).json({ error: 'Review not found' });
    res.json(formatDoc(review));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Orders API ---
app.get('/api/orders', authenticateAdmin, async (req, res) => {
  try {
    const list = await Order.find({}).sort({ createdAt: -1 });
    res.json(list.map(formatDoc));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { customerName, customerPhone, customerEmail, customerAddress, customerNotes, items, total } = req.body;
    if (!customerName || !customerPhone || !items || items.length === 0) {
      return res.status(400).json({ error: 'Missing required customer or items details' });
    }

    const order = new Order({ customerName, customerPhone, customerEmail, customerAddress, customerNotes, items, total });
    await order.save();

    // Deduct stock
    for (const item of items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: -item.quantity }
      });
    }

    // Send email notification to store owner (async) - DISABLED
    // sendOrderEmail(order).catch(err => console.error('Failed to send order email:', err));

    // Send Telegram background alert to admin (async)
    sendTelegramAlert(order);

    res.status(201).json(formatDoc(order));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/orders/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'Status is required' });
    
    const order = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(formatDoc(order));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/orders/:id', authenticateAdmin, async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ success: true, message: 'Order deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Settings (Marquee Offer Bar) API ---
app.get('/api/settings', async (req, res) => {
  try {
    let settings = await Settings.findOne({});
    if (!settings) {
      settings = new Settings();
      await settings.save();
    }
    res.json(formatDoc(settings));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/settings', authenticateAdmin, async (req, res) => {
  try {
    const { offerBarText, offerBarEnabled, heroImages } = req.body;
    let settings = await Settings.findOne({});

    if (!settings) {
      settings = new Settings({ offerBarText, offerBarEnabled, heroImages });
    } else {
      if (offerBarText !== undefined) settings.offerBarText = offerBarText;
      if (offerBarEnabled !== undefined) settings.offerBarEnabled = offerBarEnabled;
      if (heroImages !== undefined) {
        const previousHero = settings.heroImages || [];
        const nextHero = heroImages.slice(0, 5);
        const removedHero = urlsRemoved(previousHero, nextHero);
        await deleteStoredImages(removedHero, cloudinary, cloudinaryEnabled);
        settings.heroImages = nextHero;
      }
    }

    await settings.save();
    res.json(formatDoc(settings));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Nodemailer Order Email Sender Helper ---
async function sendOrderEmail(order) {
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT || 587;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const contactEmail = process.env.CONTACT_EMAIL || smtpUser;

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.log('Nodemailer SMTP configurations not provided in .env. Order email notification skipped.');
    return;
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: parseInt(smtpPort),
    secure: smtpPort == 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });

  const itemsHtml = order.items.map(item => `
    <tr>
      <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: left;">${item.name}</td>
      <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">₹${item.price.toLocaleString('en-IN')}</td>
      <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${item.quantity}</td>
      <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right; font-weight: bold; color: #1f2937;">₹${(item.price * item.quantity).toLocaleString('en-IN')}</td>
    </tr>
  `).join('');

  const mailOptions = {
    from: `"Nandha Designs Store" <${smtpUser}>`,
    to: contactEmail,
    subject: `🌟 New Order Received! Order #${order._id.toString().substring(0, 8).toUpperCase()}`,
    html: `
      <div style="font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 30px auto; padding: 25px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff; color: #1f2937; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
        <div style="text-align: center; border-bottom: 2px solid #f3f4f6; padding-bottom: 20px; margin-bottom: 25px;">
          <h1 style="color: #c5a880; font-size: 24px; margin: 0; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase;">Nandha Designs</h1>
          <p style="color: #6b7280; font-size: 14px; margin: 5px 0 0 0;">New Order Notification Received</p>
        </div>
        
        <div style="background-color: #f9fafb; padding: 15px; border-radius: 8px; margin-bottom: 25px; font-size: 14px; line-height: 1.6;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="font-weight: 600; color: #4b5563; width: 130px; padding: 4px 0;">Order ID:</td>
              <td style="color: #111827; padding: 4px 0; font-family: monospace; font-weight: bold;">#${order._id}</td>
            </tr>
            <tr>
              <td style="font-weight: 600; color: #4b5563; padding: 4px 0;">Customer Name:</td>
              <td style="color: #111827; padding: 4px 0;">${order.customerName}</td>
            </tr>
            <tr>
              <td style="font-weight: 600; color: #4b5563; padding: 4px 0;">Phone Number:</td>
              <td style="color: #111827; padding: 4px 0;">
                <a href="tel:${order.customerPhone}" style="color: #c5a880; text-decoration: none; font-weight: 600;">${order.customerPhone}</a>
              </td>
            </tr>
          </table>
        </div>
        
        <h2 style="color: #c5a880; font-size: 18px; margin: 0 0 12px 0; font-weight: 600; border-bottom: 1px solid #f3f4f6; padding-bottom: 8px;">Order Details</h2>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <thead>
            <tr style="background-color: #f9fafb; color: #4b5563; font-weight: 600;">
              <th style="padding: 10px; text-align: left;">Item</th>
              <th style="padding: 10px; text-align: right;">Price</th>
              <th style="padding: 10px; text-align: center;">Qty</th>
              <th style="padding: 10px; text-align: right;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>
        
        <div style="display: flex; justify-content: flex-end; margin-top: 20px; border-top: 2px solid #f3f4f6; padding-top: 15px;">
          <table style="font-size: 16px; font-weight: bold;">
            <tr>
              <td style="color: #4b5563; padding-right: 15px; text-align: right;">Grand Total:</td>
              <td style="color: #c5a880; text-align: right; font-size: 20px;">₹${order.total.toLocaleString('en-IN')}</td>
            </tr>
          </table>
        </div>
        
        <div style="margin-top: 40px; text-align: center; font-size: 12px; color: #9ca3af; border-top: 1px solid #f3f4f6; padding-top: 15px;">
          This is an automated order notification from the server of Nandha Designs.
        </div>
      </div>
    `
  };

  await transporter.sendMail(mailOptions);
  console.log(`Order notification email sent successfully to ${contactEmail}`);
}

// --- Telegram Order Notification Sender Helper ---
function sendTelegramAlert(order) {
  const https = require('https');
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    console.log('Telegram bot configurations not provided in .env. Telegram background alert skipped.');
    return;
  }

  let itemsText = "";
  order.items.forEach((item, index) => {
    itemsText += `${index + 1}. *${item.name}* x ${item.quantity} (₹${(item.price * item.quantity).toLocaleString('en-IN')})\n`;
  });

  const text = `🌟 *New Order Received at Nandha Designs!* 🌟\n` +
               `----------------------------------------\n` +
               `*Order ID:* \`#${order._id.toString().toUpperCase()}\`\n` +
               `*Customer Name:* ${order.customerName}\n` +
               `*Phone Number:* ${order.customerPhone}\n` +
               (order.customerNotes ? `*Notes:* ${order.customerNotes}\n\n` : `\n`) +
               `*Ordered Items:*\n${itemsText}\n` +
               `*Grand Total:* *₹${order.total.toLocaleString('en-IN')}*\n` +
               `----------------------------------------\n` +
               `Please visit your Admin Dashboard to manage this order.`;

  const payload = JSON.stringify({
    chat_id: chatId,
    text: text,
    parse_mode: 'Markdown'
  });

  const options = {
    hostname: 'api.telegram.org',
    port: 443,
    path: `/bot${botToken}/sendMessage`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };

  const req = https.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      if (res.statusCode === 200) {
        console.log('Telegram background notification successfully dispatched to Admin!');
      } else {
        console.error('Telegram notification responded with status:', res.statusCode, data);
      }
    });
  });

  req.on('error', (error) => {
    console.error('Error dispatching Telegram background notification:', error);
  });

  req.write(payload);
  req.end();
}

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
