#!/bin/bash
# SimpleLogin Forward - Build Script
# Packages the extension into an XPI file

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Output file name
XPI_FILE="simple-login-forward-thunderbird.xpi"

echo -e "${YELLOW}Building SimpleLogin Forward extension...${NC}"

# Check if required files exist
if [ ! -f "manifest.json" ]; then
  echo -e "${RED}Error: manifest.json not found!${NC}"
  exit 1
fi

# Remove old XPI file
if [ -f "$XPI_FILE" ]; then
  echo "Removing old $XPI_FILE..."
  rm -f "$XPI_FILE"
fi

# Create XPI file
echo "Creating $XPI_FILE..."
zip -r "$XPI_FILE" \
  manifest.json \
  background.js \
  api/simplelogin.js \
  composePopup/composePopup.html \
  composePopup/composePopup.css \
  composePopup/composePopup.js \
  options/options.html \
  options/options.css \
  options/options.js \
  icons/icon16.png \
  icons/icon32.png \
  icons/icon48.png \
  README.md \
  -x "*.git*" \
  -x "*.DS_Store*" \
  -x "build.sh" \
  -x "build.bat" \
  > /dev/null

# Check if build was successful
if [ -f "$XPI_FILE" ]; then
  FILE_SIZE=$(ls -lh "$XPI_FILE" | awk '{print $5}')
  echo -e "${GREEN}Build successful!${NC}"
  echo "Created: $XPI_FILE ($FILE_SIZE)"
  echo ""
  echo "Install in Thunderbird:"
  echo "  Tools > Add-ons and Themes > Gear icon > Install Add-on From File..."
else
  echo -e "${RED}Build failed!${NC}"
  exit 1
fi
