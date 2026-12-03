const transporter = require('../config/mailer');

/**
 * Send a 6-digit OTP verification email to the user.
 */
exports.sendOtpEmail = async (to, otp) => {
  const mailOptions = {
    from: `"Maa Kela Devi Traders" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'Verify Your Email - Maa Kela Devi Traders',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="margin-top: 0; color: #212529;">Maa Kela Devi Traders</h2>
        <p style="color: #495057;">Use the verification code below to verify your email address:</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; padding: 16px; margin: 20px 0; background-color: #f8f9fa; border-radius: 6px; color: #0d6efd;">
          ${otp}
        </div>
        <p style="color: #6c757d; margin-bottom: 0;">This OTP is <strong>valid for 10 minutes</strong>. If you did not request this, please ignore this email.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};
