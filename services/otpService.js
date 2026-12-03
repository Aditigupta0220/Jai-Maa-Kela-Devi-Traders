const crypto = require('crypto');
const bcrypt = require('bcrypt');
const Otp = require('../models/Otp');
const { sendOtpEmail } = require('./emailService');

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_ATTEMPTS = 5;

/**
 * Generate a cryptographically random 6-digit OTP string.
 */
function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Check whether enough time (60s) has elapsed since the last OTP was sent.
 */
async function canResendOtp(email) {
  const normalizedEmail = email.trim().toLowerCase();
  const latestOtp = await Otp.findOne({ email: normalizedEmail }).sort({ createdAt: -1 });

  if (!latestOtp || !latestOtp.createdAt) {
    return { allowed: true, waitSeconds: 0 };
  }

  const elapsed = Date.now() - latestOtp.createdAt.getTime();
  if (elapsed >= RESEND_COOLDOWN_MS) {
    return { allowed: true, waitSeconds: 0 };
  }

  const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
  return { allowed: false, waitSeconds };
}

/**
 * Replace any previous OTP for the email, save a hashed OTP, and send it by email.
 */
async function createAndSendOtp(email) {
  const normalizedEmail = email.trim().toLowerCase();
  await Otp.deleteMany({ email: normalizedEmail });

  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

  const otpDoc = await Otp.create({
    email: normalizedEmail,
    otpHash,
    expiresAt,
  });

  try {
    await sendOtpEmail(normalizedEmail, otp);
  } catch (err) {
    console.error('OTP email failed:', err.code, err.message);
    // Remove unsent OTP record so cooldown does not block a retry
    await Otp.deleteOne({ _id: otpDoc._id });
    throw err;
  }
}

/**
 * Verify a user-submitted OTP against the stored hash with a 5-attempt cap.
 */
async function verifyOtp(email, otp) {
  const normalizedEmail = email.trim().toLowerCase();
  const otpDoc = await Otp.findOne({ email: normalizedEmail });

  if (!otpDoc || otpDoc.expiresAt <= new Date()) {
    if (otpDoc) {
      await Otp.deleteOne({ _id: otpDoc._id });
    }
    return {
      status: 'expired',
      message: 'OTP has expired or was not found. Please request a new one.',
    };
  }

  if (otpDoc.attempts >= MAX_ATTEMPTS) {
    await Otp.deleteOne({ _id: otpDoc._id });
    return {
      status: 'too_many_attempts',
      message: 'Too many failed attempts. Please request a new OTP.',
    };
  }

  const isMatch = await bcrypt.compare(otp, otpDoc.otpHash);
  if (isMatch) {
    await Otp.deleteOne({ _id: otpDoc._id });
    return { status: 'success' };
  }

  // Atomically increment attempts and check if limit has been reached
  const updated = await Otp.findOneAndUpdate(
    { _id: otpDoc._id },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' }
  );

  if (!updated) {
    return {
      status: 'expired',
      message: 'OTP has expired. Please request a new one.',
    };
  }

  if (updated.attempts >= MAX_ATTEMPTS) {
    await Otp.deleteOne({ _id: updated._id });
    return {
      status: 'too_many_attempts',
      message: 'Too many failed attempts. Your OTP has been invalidated. Please request a new one.',
    };
  }

  const remaining = MAX_ATTEMPTS - updated.attempts;
  return {
    status: 'wrong',
    remainingAttempts: remaining,
    message: `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
  };
}

module.exports = {
  generateOtp,
  canResendOtp,
  createAndSendOtp,
  verifyOtp,
};
