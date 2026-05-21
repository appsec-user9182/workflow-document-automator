const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Deterministic PNG generator in pure Node.js (no external dependencies)
function createPng(width, height, color) {
  // Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeInt32BE(width, 0);
  ihdrData.writeInt32BE(height, 4);
  ihdrData[8] = 8; // Bit depth: 8
  ihdrData[9] = 6; // Color type: 6 (RGBA)
  ihdrData[10] = 0; // Compression
  ihdrData[11] = 0; // Filter
  ihdrData[12] = 0; // Interlace
  const ihdr = createChunk('IHDR', ihdrData);

  // Raw pixel data with filter byte '0' before each scanline
  const scanlineLength = width * 4 + 1;
  const rawData = Buffer.alloc(height * scanlineLength);

  for (let y = 0; y < height; y++) {
    rawData[y * scanlineLength] = 0; // Filter type 0
    for (let x = 0; x < width; x++) {
      const idx = y * scanlineLength + 1 + x * 4;

      // Draw a professional icon: a rounded square with a red dot in the middle
      const centerX = width / 2;
      const centerY = height / 2;
      const distToCenter = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

      // Outer boundary ring check
      const radiusOuter = width * 0.45;
      const radiusInner = width * 0.18;

      if (distToCenter <= radiusInner) {
        // Red Recording Dot in center
        rawData[idx] = 239;     // R
        rawData[idx + 1] = 68;  // G
        rawData[idx + 2] = 68;  // B
        rawData[idx + 3] = 255; // A
      } else if (distToCenter <= radiusOuter) {
        // Sleek Indigo-Gray ring
        rawData[idx] = 79;      // R
        rawData[idx + 1] = 70;  // G
        rawData[idx + 2] = 229; // B
        rawData[idx + 3] = 255; // A
      } else {
        // Transparent corner background
        rawData[idx] = 0;
        rawData[idx + 1] = 0;
        rawData[idx + 2] = 0;
        rawData[idx + 3] = 0;
      }
    }
  }

  // Compress raw pixels into IDAT chunk
  const idatData = zlib.deflateSync(rawData);
  const idat = createChunk('IDAT', idatData);

  // IEND chunk
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function createChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeInt32BE(data.length, 0);

  const typeBuf = Buffer.from(type, 'ascii');
  const typeAndData = Buffer.concat([typeBuf, data]);

  const crc = Buffer.alloc(4);
  crc.writeInt32BE(crc32(typeAndData), 0);

  return Buffer.concat([len, typeAndData, crc]);
}

// CRC32 table & calculator
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    if (c & 1) {
      c = 0xedb88320 ^ (c >>> 1);
    } else {
      c = c >>> 1;
    }
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Write the files to the output directory
const iconsDir = path.join(__dirname, '..', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

[16, 48, 128].forEach(size => {
  const imgBuffer = createPng(size, size);
  const filePath = path.join(iconsDir, `icon-${size}.png`);
  fs.writeFileSync(filePath, imgBuffer);
  console.log(`Successfully generated visual icon: ${filePath}`);
});
