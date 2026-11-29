/**
 * Quick script to create (or reset password of) ravi@example.com
 * Run: node seed/createRaviUser.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../.env') });

import User from '../models/User.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/architecture_advisor';

async function createRaviUser() {
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB:', MONGO_URI);

  const email = 'ravi@example.com';
  const name  = 'Ravi';
  const password = 'password123'; // matches the other device

  // Delete existing user so we can reset password cleanly
  const deleted = await User.deleteOne({ email });
  if (deleted.deletedCount > 0) {
    console.log(`🗑️  Removed existing user: ${email}`);
  }

  const user = await User.create({ name, email, password });
  console.log(`🎉 User created!`);
  console.log(`   Email    : ${user.email}`);
  console.log(`   Password : ${password}   ← use this to log in`);
  console.log(`   ID       : ${user._id}`);

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB.');
}

createRaviUser().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
