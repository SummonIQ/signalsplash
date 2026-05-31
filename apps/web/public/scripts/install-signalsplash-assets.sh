#!/usr/bin/env bash
set -euo pipefail

# Copy packaged SignalSplash assets into the correct locations for a Next.js app.
#
# Usage:
#   ./install-signalsplash-assets.sh /path/to/unzipped-package /path/to/nextjs-app
#
# Example:
#   ./install-signalsplash-assets.sh ./signalsplash-final-brand-package-cleaned .
#
# This script copies files into the app's /public directory.

if [ "$#" -ne 2 ]; then
  echo "Usage: $0 /path/to/unzipped-package /path/to/nextjs-app"
  exit 1
fi

PACKAGE_DIR="$1"
APP_DIR="$2"
PUBLIC_DIR="$APP_DIR/public"

if [ ! -d "$PACKAGE_DIR" ]; then
  echo "Package directory not found: $PACKAGE_DIR"
  exit 1
fi

mkdir -p "$PUBLIC_DIR"
mkdir -p "$PUBLIC_DIR/logos"
mkdir -p "$PUBLIC_DIR/icons"

cp -f "$PACKAGE_DIR/icons/favicon.ico" "$PUBLIC_DIR/favicon.ico"
cp -f "$PACKAGE_DIR/icons/icon-16x16.png" "$PUBLIC_DIR/icon-16x16.png"
cp -f "$PACKAGE_DIR/icons/icon-32x32.png" "$PUBLIC_DIR/icon-32x32.png"
cp -f "$PACKAGE_DIR/icons/icon-48x48.png" "$PUBLIC_DIR/icon-48x48.png"
cp -f "$PACKAGE_DIR/icons/icon-128x128.png" "$PUBLIC_DIR/icon-128x128.png"
cp -f "$PACKAGE_DIR/icons/icon-256x256.png" "$PUBLIC_DIR/icon-256x256.png"
cp -f "$PACKAGE_DIR/icons/icon-512x512.png" "$PUBLIC_DIR/icon-512x512.png"
cp -f "$PACKAGE_DIR/icons/icon-128x128-grayscale.png" "$PUBLIC_DIR/icon-128x128-grayscale.png"
cp -f "$PACKAGE_DIR/icons/icon-512x512-grayscale.png" "$PUBLIC_DIR/icon-512x512-grayscale.png"
cp -f "$PACKAGE_DIR/icons/apple-touch-icon.png" "$PUBLIC_DIR/apple-touch-icon.png"
cp -f "$PACKAGE_DIR/icons/apple-touch-icon-152x152.png" "$PUBLIC_DIR/apple-touch-icon-152x152.png"
cp -f "$PACKAGE_DIR/icons/apple-touch-icon-167x167.png" "$PUBLIC_DIR/apple-touch-icon-167x167.png"
cp -f "$PACKAGE_DIR/icons/android-chrome-192x192.png" "$PUBLIC_DIR/android-chrome-192x192.png"
cp -f "$PACKAGE_DIR/icons/android-chrome-512x512.png" "$PUBLIC_DIR/android-chrome-512x512.png"
cp -f "$PACKAGE_DIR/icons/mstile-150x150.png" "$PUBLIC_DIR/mstile-150x150.png"

cp -f "$PACKAGE_DIR/meta/site.webmanifest" "$PUBLIC_DIR/site.webmanifest"
cp -f "$PACKAGE_DIR/meta/browserconfig.xml" "$PUBLIC_DIR/browserconfig.xml"

cp -f "$PACKAGE_DIR/social/og-image-1200x630.png" "$PUBLIC_DIR/og-image-1200x630.png"
cp -f "$PACKAGE_DIR/social/twitter-card-1200x600.png" "$PUBLIC_DIR/twitter-card-1200x600.png"
cp -f "$PACKAGE_DIR/social/linkedin-preview-1200x627.png" "$PUBLIC_DIR/linkedin-preview-1200x627.png"
cp -f "$PACKAGE_DIR/social/social-preview-square-1200x1200.png" "$PUBLIC_DIR/social-preview-square-1200x1200.png"

cp -Rf "$PACKAGE_DIR/logos/." "$PUBLIC_DIR/logos/"
cp -Rf "$PACKAGE_DIR/icons/." "$PUBLIC_DIR/icons/"

echo "Installed assets into: $PUBLIC_DIR"
echo
echo "Recommended primary logo:"
echo "  /logos/horizontal-logo-transparent.svg"
echo
echo "Recommended metadata images:"
echo "  /og-image-1200x630.png"
echo "  /twitter-card-1200x600.png"
echo
echo "Next step:"
echo "  Copy the contents of meta/nextjs-metadata-snippet.ts into your Next.js metadata setup."
