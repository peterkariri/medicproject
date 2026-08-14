#!/usr/bin/env bash
# Lightweight secrets scanner. Run locally and inspect before taking action.
set -euo pipefail

echo "Searching for likely secrets in Git history and files..."

# Find common env-like lines
grep -RIn --exclude-dir=.git --exclude=README.md -E "(AWS|AWS_SECRET|SUPABASE|SESSION_SECRET|GEMINI|GEMINI_API_KEY|RECAPTCHA|PRIVATE_KEY|SECRET_KEY|PASSWORD)=" || true

# Find long base64-looking strings in repo
grep -RIn --exclude-dir=.git -E "[A-Za-z0-9+/]{40,}={0,2}" || true

# Find PEM private keys
grep -RIn --exclude-dir=.git -E "-----BEGIN (RSA|EC|PRIVATE) KEY-----" || true

echo "Scan complete. Review matches carefully. For removal use 'git filter-repo' or 'bfg'."
