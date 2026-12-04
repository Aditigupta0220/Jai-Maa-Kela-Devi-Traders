const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const emailEntry = profile.emails && profile.emails[0];
        const isEmailVerified =
          emailEntry &&
          (emailEntry.verified === true || (profile._json && profile._json.email_verified === true));

        // Only accept emails Google reports as verified
        if (!emailEntry || !emailEntry.value || !isEmailVerified) {
          return done(null, false);
        }

        const email = emailEntry.value.trim().toLowerCase();

        // 1. Existing Google-linked user
        let user = await User.findOne({ googleId: profile.id });
        if (user) {
          return done(null, user);
        }

        // 2. Existing user with matching email
        user = await User.findOne({ email });
        if (user) {
          // Clear unverified local password since local ownership was never proven
          if (!user.isVerified) {
            user.password = undefined;
          }
          user.googleId = profile.id;
          user.isVerified = true;
          await user.save();
          return done(null, user);
        }

        // 3. New Google user (requires role selection)
        const name = profile.displayName || (profile.name && profile.name.givenName) || email.split('@')[0];
        user = await User.create({
          name,
          email,
          googleId: profile.id,
          isVerified: true,
          role: 'buyer',
          roleSelected: false,
        });

        return done(null, user);
      } catch (err) {
        return done(err);
      }
    }
  )
);

module.exports = passport;
