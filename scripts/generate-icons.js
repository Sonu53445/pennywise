const fs = require('fs');
const path = require('path');

// Ensure directories exist
const iconsDir = path.join(__dirname, '..', 'public', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// 1x1 transparent PNG fallback byte structure
const minimalPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), minimalPng);
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), minimalPng);
fs.writeFileSync(path.join(__dirname, '..', 'public', 'icon.png'), minimalPng);

console.log('Icons created successfully');
