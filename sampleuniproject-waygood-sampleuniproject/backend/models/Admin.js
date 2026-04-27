/**
 * models/Admin.js
 * ─────────────────────────────────────────────────────────────
 * Mongoose schema for admin users.
 *
 * SECURITY NOTES
 * ──────────────
 * • Passwords are hashed with bcrypt (salt rounds = 12) in a
 *   pre-save hook – the plain-text password is NEVER stored.
 * • The `toJSON` transform strips the password field so it is
 *   never accidentally serialised into an API response.
 * • `failedLoginAttempts` / `lockedUntil` support basic brute-
 *   force protection (implemented in the auth controller).
 * ─────────────────────────────────────────────────────────────
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name must be ≤ 100 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      // Never send password back in responses (see toJSON transform)
      select: false,
    },

    role: {
      type: String,
      enum: ['admin', 'superadmin'],
      default: 'admin',
    },

    // Brute-force protection fields
    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },

    lastLogin: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true, // createdAt, updatedAt
    toJSON: {
      // Remove sensitive fields when serialising to JSON
      transform(doc, ret) {
        delete ret.password;
        delete ret.failedLoginAttempts;
        delete ret.lockedUntil;
        return ret;
      },
    },
  }
);

// ─── Pre-save hook: hash password only when it is modified ───

adminSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// ─── Instance method: compare plain-text password with hash ───

/**
 * comparePassword
 * @param {string} candidatePassword – plain-text input from request
 * @returns {Promise<boolean>}
 */
adminSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// ─── Instance method: check if account is locked ───

/**
 * isLocked
 * @returns {boolean}
 */
adminSchema.methods.isLocked = function () {
  return this.lockedUntil && this.lockedUntil > new Date();
};

module.exports = mongoose.model('Admin', adminSchema);
