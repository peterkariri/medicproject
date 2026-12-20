-- Two-factor sign-in (an emailed 6-digit code) is now required for every
-- account; the app ignores this flag at sign-in. Set it on everywhere so the
-- data says the same thing.
update users set "twoFactorEnabled" = true where "twoFactorEnabled" is distinct from true;
