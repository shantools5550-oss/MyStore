const mongoose = require('mongoose');
const Category = require('../models/Category');
const Subcategory = require('../models/Subcategory');
const Product = require('../models/Product');

async function seedDatabase() {
  try {
    const categoryCount = await Category.countDocuments();
    if (categoryCount > 0) {
      console.log('Database already has data. Skipping seeder.');
      return;
    }

    console.log('MongoDB is empty. Seeding default premium categories, subcategories, and products...');

    // 1. Seed Categories
    const categoriesData = [
      {
        name: '3D Printing',
        description: 'Custom figurines, plastic prototypes, and precision 3D structural designs.',
        imageUrl: 'https://images.unsplash.com/photo-1615840287214-7fe58a8f3685?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: '3d-cube'
      },
      {
        name: 'Nameboards',
        description: 'Glowing warm LED panels, wooden plates, and customizable office nameplates.',
        imageUrl: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'nameboard'
      },
      {
        name: 'Engraving',
        description: 'Precision laser engraving on wood plaques, leather keychains, and glassware.',
        imageUrl: 'https://images.unsplash.com/photo-1618090584126-129cd1f3fbaa?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'laser'
      },
      {
        name: 'Digital Carving',
        description: 'CNC routing and deep 3D carving on premium hardwoods and MDF boards.',
        imageUrl: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'carving'
      },
      {
        name: 'LED Sign Boards',
        description: 'Striking neon glow signs, letters, and custom backlit business boards.',
        imageUrl: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'neon'
      },
      {
        name: 'Customized Gifts',
        description: 'Personalized anniversary frames, gift boxes, wooden engravings, and customized presents.',
        imageUrl: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?q=80&w=600&auto=format&fit=crop',
        displayOnHome: true,
        icon: 'gift'
      }
    ];

    const seededCategories = await Category.insertMany(categoriesData);
    console.log(`Seeded ${seededCategories.length} categories.`);

    // Find category refs
    const cat3D = seededCategories.find(c => c.name === '3D Printing');
    const catNB = seededCategories.find(c => c.name === 'Nameboards');
    const catEng = seededCategories.find(c => c.name === 'Engraving');
    const catDC = seededCategories.find(c => c.name === 'Digital Carving');
    const catLED = seededCategories.find(c => c.name === 'LED Sign Boards');
    const catGifts = seededCategories.find(c => c.name === 'Customized Gifts');

    // 2. Seed Subcategories
    const subcategoriesData = [
      // 3D Printing Subcategories
      { categoryId: cat3D._id, name: 'Figurines & Toys', description: 'Action figures, character replicas, and custom sculpture designs.' },
      { categoryId: cat3D._id, name: 'Industrial Prototypes', description: 'Functional parts, enclosures, and high-accuracy engineering models.' },

      // Nameboards Subcategories
      { categoryId: catNB._id, name: 'Acrylic LED Nameboards', description: 'Glossy acrylic plates with backlit warm or RGB LED illumination.' },
      { categoryId: catNB._id, name: 'Wooden Nameboards', description: 'Elegant solid mahogany, teak, and pinewood signages.' },

      // Engraving Subcategories
      { categoryId: catEng._id, name: 'Wood Engravings', description: 'Photo engraving, plaques, and decorative wooden panels.' },
      { categoryId: catEng._id, name: 'Metal Engravings', description: 'Laser marked bottles, tumblers, and metal tags.' },
      { categoryId: catEng._id, name: 'Leather Accessories', description: 'Custom engraved leather keychains, wallets, and journals.' },

      // Digital Carving Subcategories
      { categoryId: catDC._id, name: 'CNC Wooden Medallions', description: 'Intricate round floral carvings and traditional wall plaques.' },
      { categoryId: catDC._id, name: 'Furniture Accents', description: 'Carved legs, headboards, and decorative trims.' },

      // LED Sign Boards Subcategories
      { categoryId: catLED._id, name: 'Neon Signs', description: 'Vibrant flexible neon ropes mounted on acrylic backings.' },
      { categoryId: catLED._id, name: 'Backlit Letters', description: 'Professional 3D channel letters for commercial branding.' },

      // Customized Gifts Subcategories
      { categoryId: catGifts._id, name: 'Wooden Gift Boxes', description: 'Handcrafted premium wooden boxes with custom lids.' },
      { categoryId: catGifts._id, name: 'Photo Frames & Plaques', description: 'Laser-etched custom message displays and portraits.' }
    ];

    const seededSubcategories = await Subcategory.insertMany(subcategoriesData);
    console.log(`Seeded ${seededSubcategories.length} subcategories.`);

    // Find subcategory refs
    const subNB = seededSubcategories.find(s => s.name === 'Acrylic LED Nameboards');
    const subFig = seededSubcategories.find(s => s.name === 'Figurines & Toys');
    const subWoodEng = seededSubcategories.find(s => s.name === 'Wood Engravings');
    const subMed = seededSubcategories.find(s => s.name === 'CNC Wooden Medallions');
    const subNeon = seededSubcategories.find(s => s.name === 'Neon Signs');
    const subLeather = seededSubcategories.find(s => s.name === 'Leather Accessories');
    const subMetal = seededSubcategories.find(s => s.name === 'Metal Engravings');

    // 3. Seed Products
    const productsData = [
      {
        subcategoryId: subNB._id,
        name: 'Acrylic LED Nameboard',
        description: 'Exquisite warm-white LED glowing nameboard with premium golden text lettering. Includes mounting hardware.',
        price: 1200,
        imageUrl: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?q=80&w=600&auto=format&fit=crop',
        stock: 45,
        popular: true
      },
      {
        subcategoryId: subFig._id,
        name: '3D Printed Figurine',
        description: 'Highly detailed resin-printed model, perfect for desktop display or painting. Made of high-toughness grey resin.',
        price: 599,
        imageUrl: 'https://images.unsplash.com/photo-1560942485-b2a11cc13456?q=80&w=600&auto=format&fit=crop',
        stock: 30,
        popular: true
      },
      {
        subcategoryId: subWoodEng._id,
        name: 'Photo Engraving on Wood',
        description: 'Capture memories forever. Laser engraved detailed portrait on premium high-density birch plywood block.',
        price: 499,
        imageUrl: 'https://images.unsplash.com/photo-1606744824163-985d376605aa?q=80&w=600&auto=format&fit=crop',
        stock: 25,
        popular: true
      },
      {
        subcategoryId: subMed._id,
        name: 'CNC Wood Carving',
        description: 'Intricately carved circular floral medallion made from premium teak wood. Ideal for wall hanging decor.',
        price: 1500,
        imageUrl: 'https://images.unsplash.com/photo-1601242364387-95730ee225c0?q=80&w=600&auto=format&fit=crop',
        stock: 15,
        popular: true
      },
      {
        subcategoryId: subNeon._id,
        name: 'LED Neon Sign Board',
        description: 'Glowing "Good Vibes Only" pink and purple LED neon sign mounted on clean transparent acrylic background board.',
        price: 1800,
        imageUrl: 'https://images.unsplash.com/photo-1517260911058-0fcfd733c0f6?q=80&w=600&auto=format&fit=crop',
        stock: 12,
        popular: true
      },
      {
        subcategoryId: subLeather._id,
        name: 'Engraved Leather Keychain',
        description: 'Top-grain brown leather key strap with custom text debossed. Features solid brass keyring clasp.',
        price: 199,
        imageUrl: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?q=80&w=600&auto=format&fit=crop',
        stock: 150,
        popular: true
      },
      {
        subcategoryId: subWoodEng._id,
        name: 'Engraved Wooden Pen',
        description: 'Sophisticated bamboo ballpoint pen with client logo or name engraved. Comes inside a matching wooden pen box.',
        price: 349,
        imageUrl: 'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?q=80&w=600&auto=format&fit=crop',
        stock: 80,
        popular: true
      },
      {
        subcategoryId: subMetal._id,
        name: 'Engraved Metal Bottle',
        description: 'Matte black double-walled insulated stainless steel water bottle (750ml) with custom laser engraving.',
        price: 899,
        imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?q=80&w=600&auto=format&fit=crop',
        stock: 60,
        popular: true
      }
    ];

    const seededProducts = await Product.insertMany(productsData);
    console.log(`Seeded ${seededProducts.length} products.`);
    console.log('Database seeded successfully.');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
}

module.exports = seedDatabase;
