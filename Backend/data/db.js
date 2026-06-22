const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'db.json');

class Database {
  constructor() {
    this.data = {
      categories: [],
      subcategories: [],
      products: [],
      orders: []
    };
    this.init();
  }

  init() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf8');
        this.data = JSON.parse(fileContent);
      } else {
        this.seed();
      }
    } catch (error) {
      console.error('Error initializing database:', error);
      this.seed();
    }
  }

  save() {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (error) {
      console.error('Error saving database:', error);
    }
  }

  // --- Categories CRUD ---
  getCategories() {
    return this.data.categories;
  }

  getCategoryById(id) {
    return this.data.categories.find(c => c.id === id);
  }

  createCategory(catData) {
    const newCat = {
      id: 'cat_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      name: catData.name,
      description: catData.description || '',
      imageUrl: catData.imageUrl || '',
      displayOnHome: catData.displayOnHome !== false,
      createdAt: new Date().toISOString()
    };
    this.data.categories.push(newCat);
    this.save();
    return newCat;
  }

  updateCategory(id, catData) {
    const index = this.data.categories.findIndex(c => c.id === id);
    if (index === -1) return null;

    this.data.categories[index] = {
      ...this.data.categories[index],
      name: catData.name || this.data.categories[index].name,
      description: catData.description !== undefined ? catData.description : this.data.categories[index].description,
      imageUrl: catData.imageUrl !== undefined ? catData.imageUrl : this.data.categories[index].imageUrl,
      displayOnHome: catData.displayOnHome !== undefined ? catData.displayOnHome : this.data.categories[index].displayOnHome,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.data.categories[index];
  }

  deleteCategory(id) {
    const index = this.data.categories.findIndex(c => c.id === id);
    if (index === -1) return false;

    // Delete category
    this.data.categories.splice(index, 1);

    // Cascade delete subcategories and products belonging to them
    const subcatIdsToDelete = this.data.subcategories
      .filter(s => s.categoryId === id)
      .map(s => s.id);

    this.data.subcategories = this.data.subcategories.filter(s => s.categoryId !== id);
    this.data.products = this.data.products.filter(p => !subcatIdsToDelete.includes(p.subcategoryId));

    this.save();
    return true;
  }

  // --- Subcategories CRUD ---
  getSubcategories() {
    return this.data.subcategories;
  }

  getSubcategoriesByCategoryId(catId) {
    return this.data.subcategories.filter(s => s.categoryId === catId);
  }

  getSubcategoryById(id) {
    return this.data.subcategories.find(s => s.id === id);
  }

  createSubcategory(subcatData) {
    const newSubcat = {
      id: 'subcat_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      categoryId: subcatData.categoryId,
      name: subcatData.name,
      description: subcatData.description || '',
      imageUrl: subcatData.imageUrl || '',
      createdAt: new Date().toISOString()
    };
    this.data.subcategories.push(newSubcat);
    this.save();
    return newSubcat;
  }

  updateSubcategory(id, subcatData) {
    const index = this.data.subcategories.findIndex(s => s.id === id);
    if (index === -1) return null;

    this.data.subcategories[index] = {
      ...this.data.subcategories[index],
      categoryId: subcatData.categoryId || this.data.subcategories[index].categoryId,
      name: subcatData.name || this.data.subcategories[index].name,
      description: subcatData.description !== undefined ? subcatData.description : this.data.subcategories[index].description,
      imageUrl: subcatData.imageUrl !== undefined ? subcatData.imageUrl : this.data.subcategories[index].imageUrl,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.data.subcategories[index];
  }

  deleteSubcategory(id) {
    const index = this.data.subcategories.findIndex(s => s.id === id);
    if (index === -1) return false;

    this.data.subcategories.splice(index, 1);
    // Cascade delete products
    this.data.products = this.data.products.filter(p => p.subcategoryId !== id);

    this.save();
    return true;
  }

  // --- Products CRUD ---
  getProducts() {
    return this.data.products;
  }

  getProductById(id) {
    return this.data.products.find(p => p.id === id);
  }

  getProductsBySubcategoryId(subcatId) {
    return this.data.products.filter(p => p.subcategoryId === subcatId);
  }

  createProduct(prodData) {
    const newProduct = {
      id: 'prod_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      subcategoryId: prodData.subcategoryId,
      name: prodData.name,
      description: prodData.description || '',
      price: parseFloat(prodData.price) || 0,
      imageUrl: prodData.imageUrl || '',
      stock: prodData.stock !== undefined ? parseInt(prodData.stock) : 100,
      popular: prodData.popular === true,
      createdAt: new Date().toISOString()
    };
    this.data.products.push(newProduct);
    this.save();
    return newProduct;
  }

  updateProduct(id, prodData) {
    const index = this.data.products.findIndex(p => p.id === id);
    if (index === -1) return null;

    this.data.products[index] = {
      ...this.data.products[index],
      subcategoryId: prodData.subcategoryId || this.data.products[index].subcategoryId,
      name: prodData.name || this.data.products[index].name,
      description: prodData.description !== undefined ? prodData.description : this.data.products[index].description,
      price: prodData.price !== undefined ? parseFloat(prodData.price) : this.data.products[index].price,
      imageUrl: prodData.imageUrl !== undefined ? prodData.imageUrl : this.data.products[index].imageUrl,
      stock: prodData.stock !== undefined ? parseInt(prodData.stock) : this.data.products[index].stock,
      popular: prodData.popular !== undefined ? prodData.popular === true : this.data.products[index].popular,
      updatedAt: new Date().toISOString()
    };
    this.save();
    return this.data.products[index];
  }

  deleteProduct(id) {
    const index = this.data.products.findIndex(p => p.id === id);
    if (index === -1) return false;

    this.data.products.splice(index, 1);
    this.save();
    return true;
  }

  // --- Orders CRUD ---
  getOrders() {
    return this.data.orders;
  }

  getOrderById(id) {
    return this.data.orders.find(o => o.id === id);
  }

  createOrder(orderData) {
    const newOrder = {
      id: 'ord_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      customerName: orderData.customerName,
      customerPhone: orderData.customerPhone,
      customerEmail: orderData.customerEmail,
      customerAddress: orderData.customerAddress,
      items: orderData.items || [], // Array of { productId, name, price, quantity }
      total: parseFloat(orderData.total) || 0,
      status: 'Pending', // Pending, Processing, Completed
      createdAt: new Date().toISOString()
    };

    // Deduct stock
    newOrder.items.forEach(item => {
      const prod = this.getProductById(item.productId);
      if (prod) {
        prod.stock = Math.max(0, prod.stock - item.quantity);
      }
    });

    this.data.orders.push(newOrder);
    this.save();
    return newOrder;
  }

  updateOrderStatus(id, status) {
    const index = this.data.orders.findIndex(o => o.id === id);
    if (index === -1) return null;

    this.data.orders[index].status = status;
    this.data.orders[index].updatedAt = new Date().toISOString();
    this.save();
    return this.data.orders[index];
  }

  // --- Seeder ---
  seed() {
    console.log('Seeding database with default premium categories and products...');

    // Categories
    const categories = [
      {
        id: 'cat_3d_printing',
        name: '3D Printing',
        description: 'Custom figurines, plastic prototypes, and precision 3D structural designs.',
        imageUrl: 'https://images.unsplash.com/photo-1615840287214-7fe58a8f3685?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: '3d-cube'
      },
      {
        id: 'cat_nameboards',
        name: 'Nameboards',
        description: 'Glowing warm LED panels, wooden plates, and customizable office nameplates.',
        imageUrl: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'nameboard'
      },
      {
        id: 'cat_engraving',
        name: 'Engraving',
        description: 'Precision laser engraving on wood plaques, leather keychains, and glassware.',
        imageUrl: 'https://images.unsplash.com/photo-1618090584126-129cd1f3fbaa?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'laser'
      },
      {
        id: 'cat_digital_carving',
        name: 'Digital Carving',
        description: 'CNC routing and deep 3D carving on premium hardwoods and MDF boards.',
        imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'carving'
      },
      {
        id: 'cat_led_sign_boards',
        name: 'LED Sign Boards',
        description: 'Striking neon glow signs, letters, and custom backlit business boards.',
        imageUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'neon'
      },
      {
        id: 'cat_customized_gifts',
        name: 'Customized Gifts',
        description: 'Personalized anniversary frames, gift boxes, wooden engravings, and customized presents.',
        imageUrl: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'gift'
      }
    ];

    // Subcategories
    const subcategories = [
      // 3D Printing Subcategories
      { id: 'subcat_3d_figurines', categoryId: 'cat_3d_printing', name: 'Figurines & Toys', description: 'Action figures, character replicas, and custom sculpture designs.' },
      { id: 'subcat_3d_prototypes', categoryId: 'cat_3d_printing', name: 'Industrial Prototypes', description: 'Functional parts, enclosures, and high-accuracy engineering models.' },

      // Nameboards Subcategories
      { id: 'subcat_nb_acrylic', categoryId: 'cat_nameboards', name: 'Acrylic LED Nameboards', description: 'Glossy acrylic plates with backlit warm or RGB LED illumination.' },
      { id: 'subcat_nb_wooden', categoryId: 'cat_nameboards', name: 'Wooden Nameboards', description: 'Elegant solid mahogany, teak, and pinewood signages.' },

      // Engraving Subcategories
      { id: 'subcat_eng_wood', categoryId: 'cat_engraving', name: 'Wood Engravings', description: 'Photo engraving, plaques, and decorative wooden panels.' },
      { id: 'subcat_eng_metal', categoryId: 'cat_engraving', name: 'Metal Engravings', description: 'Laser marked bottles, tumblers, and metal tags.' },
      { id: 'subcat_eng_leather', categoryId: 'cat_engraving', name: 'Leather Accessories', description: 'Custom engraved leather keychains, wallets, and journals.' },

      // Digital Carving Subcategories
      { id: 'subcat_dc_wood', categoryId: 'cat_digital_carving', name: 'CNC Wooden Medallions', description: 'Intricate round floral carvings and traditional wall plaques.' },
      { id: 'subcat_dc_furniture', categoryId: 'cat_digital_carving', name: 'Furniture Accents', description: 'Carved legs, headboards, and decorative trims.' },

      // LED Sign Boards Subcategories
      { id: 'subcat_led_neon', categoryId: 'cat_led_sign_boards', name: 'Neon Signs', description: 'Vibrant flexible neon ropes mounted on acrylic backings.' },
      { id: 'subcat_led_backlit', categoryId: 'cat_led_sign_boards', name: 'Backlit Letters', description: 'Professional 3D channel letters for commercial branding.' },

      // Customized Gifts Subcategories
      { id: 'subcat_gift_boxes', categoryId: 'cat_customized_gifts', name: 'Wooden Gift Boxes', description: 'Handcrafted premium wooden boxes with custom lids.' },
      { id: 'subcat_gift_frames', categoryId: 'cat_customized_gifts', name: 'Photo Frames & Plaques', description: 'Laser-etched custom message displays and portraits.' }
    ];

    // Products
    const products = [
      {
        id: 'prod_acrylic_led_nb',
        subcategoryId: 'subcat_nb_acrylic',
        name: 'Acrylic LED Nameboard',
        description: 'Exquisite warm-white LED glowing nameboard with premium golden text lettering. Includes mounting hardware.',
        price: 1200,
        imageUrl: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=600&auto=format&fit=crop',
        stock: 45,
        popular: true
      },
      {
        id: 'prod_3d_figurine',
        subcategoryId: 'subcat_3d_figurines',
        name: '3D Printed Figurine',
        description: 'Highly detailed resin-printed model, perfect for desktop display or painting. Made of high-toughness grey resin.',
        price: 599,
        imageUrl: 'https://images.unsplash.com/photo-1560942485-b2a11cc13456?q=80&w=600&auto=format&fit=crop',
        stock: 30,
        popular: true
      },
      {
        id: 'prod_photo_engraving',
        subcategoryId: 'subcat_eng_wood',
        name: 'Photo Engraving on Wood',
        description: 'Capture memories forever. Laser engraved detailed portrait on premium high-density birch plywood block.',
        price: 499,
        imageUrl: 'https://images.unsplash.com/photo-1606744824163-985d376605aa?q=80&w=600&auto=format&fit=crop',
        stock: 25,
        popular: true
      },
      {
        id: 'prod_cnc_wood_carving',
        subcategoryId: 'subcat_dc_wood',
        name: 'CNC Wood Carving',
        description: 'Intricately carved circular floral medallion made from premium teak wood. Ideal for wall hanging decor.',
        price: 1500,
        imageUrl: 'https://images.unsplash.com/photo-1601242364387-95730ee225c0?q=80&w=600&auto=format&fit=crop',
        stock: 15,
        popular: true
      },
      {
        id: 'prod_led_neon_vibes',
        subcategoryId: 'subcat_led_neon',
        name: 'LED Neon Sign Board',
        description: 'Glowing "Good Vibes Only" pink and purple LED neon sign mounted on clean transparent acrylic background board.',
        price: 1800,
        imageUrl: 'https://images.unsplash.com/photo-1517260911058-0fcfd733c0f6?q=80&w=600&auto=format&fit=crop',
        stock: 12,
        popular: true
      },
      {
        id: 'prod_engraved_keychain',
        subcategoryId: 'subcat_eng_leather',
        name: 'Engraved Leather Keychain',
        description: 'Top-grain brown leather key strap with custom text debossed. Features solid brass keyring clasp.',
        price: 199,
        imageUrl: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?q=80&w=600&auto=format&fit=crop',
        stock: 150,
        popular: true
      },
      {
        id: 'prod_wooden_pen',
        subcategoryId: 'subcat_eng_wood',
        name: 'Engraved Wooden Pen',
        description: 'Sophisticated bamboo ballpoint pen with client logo or name engraved. Comes inside a matching wooden pen box.',
        price: 349,
        imageUrl: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?q=80&w=600&auto=format&fit=crop',
        stock: 80,
        popular: true
      },
      {
        id: 'prod_metal_bottle',
        subcategoryId: 'subcat_eng_metal',
        name: 'Engraved Metal Bottle',
        description: 'Matte black double-walled insulated stainless steel water bottle (750ml) with custom laser engraving.',
        price: 899,
        imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?q=80&w=600&auto=format&fit=crop',
        stock: 60,
        popular: true
      }
    ];

    this.data.categories = categories;
    this.data.subcategories = subcategories;
    this.data.products = products;
    this.data.orders = [];
    
    // Ensure parent directory exists before saving
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    this.save();
  }
}

module.exports = new Database();
