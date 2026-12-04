// Seed script: creates demo sellers and products. Run: node scripts/seed.js
// Remove everything it created: node scripts/seed.js --clear
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();

const mongoose = require('mongoose');
const cloudinary = require('../config/cloudinary');
const User = require('../models/User');
const Product = require('../models/Product');

const SEED_PASSWORD = 'Seed@12345'; // demo accounts only
const SELLERS = [
    { name: 'Demo Seller One', email: 'seller1@seed.test' },
    { name: 'Demo Seller Two', email: 'seller2@seed.test' },
];

// [name, category, price, unit, stock, description]
const PRODUCTS = [
    ['UltraTech OPC 43 Grade Cement', 'Cement', 380, 'bag', 200, 'General purpose 50 kg cement bag for plaster and masonry.'],
    ['ACC PPC Cement', 'Cement', 365, 'bag', 150, 'Portland Pozzolana Cement, 50 kg bag, good for RCC work.'],
    ['Ambuja Plus Cement', 'Cement', 390, 'bag', 3, 'Premium 50 kg cement bag with low heat of hydration.'],
    ['Tata Tiscon TMT Bar 12mm', 'Steel & TMT', 68, 'kg', 5000, 'Fe 500D TMT bar, 12 mm diameter, earthquake resistant.'],
    ['JSW Neosteel TMT Bar 16mm', 'Steel & TMT', 70, 'kg', 3500, 'Fe 500 TMT bar, 16 mm diameter, corrosion resistant.'],
    ['Binding Wire 18 Gauge', 'Steel & TMT', 85, 'kg', 0, 'Annealed black binding wire for rebar tying.'],
    ['Red Clay Bricks', 'Bricks & Blocks', 9, 'piece', 20000, 'First class burnt red clay bricks, standard size.'],
    ['AAC Block 600x200x100', 'Bricks & Blocks', 55, 'piece', 4000, 'Lightweight autoclaved aerated concrete block.'],
    ['Fly Ash Bricks', 'Bricks & Blocks', 7, 'piece', 15000, 'Eco friendly fly ash bricks with high strength.'],
    ['River Sand', 'Sand & Aggregates', 4200, 'ton', 60, 'Washed river sand for plastering and concrete.'],
    ['20mm Aggregate', 'Sand & Aggregates', 1100, 'ton', 120, 'Crushed stone aggregate, 20 mm, for concrete mixes.'],
    ['M-Sand', 'Sand & Aggregates', 900, 'ton', 5, 'Manufactured sand, a river sand alternative.'],
    ['Glossy Vitrified Floor Tile 2x2', 'Tiles', 62, 'sq ft', 3000, 'Glossy vitrified tile, 600x600 mm, ivory finish.'],
    ['Matt Bathroom Tile 1x1', 'Tiles', 38, 'sq ft', 2000, 'Anti-skid matt ceramic tile for bathrooms.'],
    ['Wall Tile 12x18 Beige', 'Tiles', 45, 'sq ft', 0, 'Digital printed ceramic wall tile.'],
    ['Asian Paints Apex Exterior 20L', 'Paints', 6200, 'litre', 25, 'Weatherproof exterior emulsion paint, 20 litre.'],
    ['Berger Silk Interior 10L', 'Paints', 3800, 'litre', 18, 'Luxury silk finish interior emulsion.'],
    ['White Cement Putty 40kg', 'Paints', 1150, 'bag', 4, 'Wall putty for smooth finish before painting.'],
    ['Supreme CPVC Pipe 1 inch', 'Plumbing', 210, 'meter', 800, 'CPVC hot and cold water pipe, 1 inch.'],
    ['Ashirvad PVC Elbow 2 inch', 'Plumbing', 45, 'piece', 500, 'PVC 90 degree elbow fitting.'],
    ['Havells FR Wire 1.5 sq mm', 'Electrical', 1850, 'piece', 90, 'Fire retardant copper wire, 90 meter coil.'],
    ['Anchor Modular Switch Set', 'Electrical', 320, 'piece', 2, 'Modular switch and socket plate set.'],
    ['Godrej Mortise Lock', 'Hardware', 1450, 'piece', 40, 'Heavy duty mortise lock with 3 keys.'],
    ['Stainless Steel Door Hinges 4 inch', 'Hardware', 120, 'piece', 300, 'Pack of corrosion resistant SS hinges.'],
];

async function clear() {
    const sellers = await User.find({ email: { $in: SELLERS.map((s) => s.email) } });
    const ids = sellers.map((s) => s._id);
    const products = await Product.find({ seller: { $in: ids } });
    for (const p of products) {
        for (const img of p.images) {
            try { await cloudinary.uploader.destroy(img.publicId); }
            catch (e) { console.error('Image delete failed:', img.publicId, e.message); }
        }
    }
    await Product.deleteMany({ seller: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
    console.log(`Removed ${products.length} products and ${sellers.length} demo sellers.`);
}

async function seed() {
    const existing = await User.countDocuments({ email: { $in: SELLERS.map((s) => s.email) } });
    if (existing) {
        console.log('Seed data already exists. Run with --clear first.');
        return;
    }
    const sellers = [];
    for (const s of SELLERS) {
        const user = new User({
            ...s, password: SEED_PASSWORD, role: 'seller',
            isVerified: true, roleSelected: true,
        });
        await user.save(); // pre-save hook hashes the password
        sellers.push(user);
    }

    let created = 0;
    for (let i = 0; i < PRODUCTS.length; i++) {
        const [name, category, price, unit, stock, description] = PRODUCTS[i];
        try {
            const src = `https://placehold.co/800x800/png?text=${encodeURIComponent(name)}`;
            const r = await cloudinary.uploader.upload(src, {
                folder: 'maa-kela-devi-traders/products',
            });
            await Product.create({
                name, category, price, unit, stock, description,
                images: [{ url: r.secure_url, publicId: r.public_id }],
                seller: sellers[i % sellers.length]._id,
                isActive: true,
            });
            created++;
            console.log(`Created: ${name}`);
        } catch (e) {
            console.error(`Skipped "${name}":`, e.message);
        }
    }
    console.log(`Done. ${created}/${PRODUCTS.length} products created.`);
    console.log(`Demo seller logins: seller1@seed.test and seller2@seed.test`);
}

(async () => {
    if (process.env.NODE_ENV === 'production') {
        console.log('Refusing to run in production.');
        process.exit(1);
    }
    await mongoose.connect(process.env.MONGO_URI);
    try {
        if (process.argv.includes('--clear')) await clear();
        else await seed();
    } finally {
        await mongoose.disconnect();
    }
})().catch((e) => { console.error('Seed failed:', e.message); process.exit(1); });