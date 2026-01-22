/**
 * Simple script to create placeholder icons for development
 * Run in browser console or Node.js with canvas package
 *
 * For production, use proper icon design tools.
 */

const sizes = [16, 48, 128];

function createIconDataURL(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#1a3a52');
  gradient.addColorStop(1, '#0d2233');

  // Rounded rectangle
  const radius = size * 0.15;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Mahjong tile symbol
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${size * 0.6}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('麻', size / 2, size / 2 + size * 0.05);

  return canvas.toDataURL('image/png');
}

// In browser, run this to get data URLs:
// sizes.forEach(s => console.log(`${s}x${s}:`, createIconDataURL(s)));

// For development, we'll use simple colored squares
console.log('To create icons, run this in a browser console:');
console.log('');
console.log(`
const sizes = [16, 48, 128];

sizes.forEach(size => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#1a3a52';
  ctx.fillRect(0, 0, size, size);

  // Border
  ctx.strokeStyle = '#4a90d9';
  ctx.lineWidth = Math.max(1, size / 16);
  ctx.strokeRect(2, 2, size - 4, size - 4);

  // Text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold ' + (size * 0.5) + 'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M', size / 2, size / 2);

  // Download
  const link = document.createElement('a');
  link.download = 'icon' + size + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
});
`);
