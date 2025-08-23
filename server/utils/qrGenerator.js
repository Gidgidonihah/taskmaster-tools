const QRCode = require('qrcode');

// Generate QR code as data URL
async function generateQRDataURL(text, options = {}) {
  try {
    const qrOptions = {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      quality: 0.92,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      width: 256,
      ...options
    };

    const dataURL = await QRCode.toDataURL(text, qrOptions);
    return dataURL;
  } catch (error) {
    console.error('Error generating QR code:', error);
    throw new Error('Failed to generate QR code');
  }
}

// Generate QR code as Buffer
async function generateQRBuffer(text, options = {}) {
  try {
    const qrOptions = {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      quality: 0.92,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      width: 256,
      ...options
    };

    const buffer = await QRCode.toBuffer(text, qrOptions);
    return buffer;
  } catch (error) {
    console.error('Error generating QR buffer:', error);
    throw new Error('Failed to generate QR code buffer');
  }
}

// Generate QR code and save to file
async function generateQRFile(text, filepath, options = {}) {
  try {
    const qrOptions = {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      quality: 0.92,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      width: 256,
      ...options
    };

    await QRCode.toFile(filepath, text, qrOptions);
    return filepath;
  } catch (error) {
    console.error('Error generating QR file:', error);
    throw new Error('Failed to generate QR code file');
  }
}

// Generate QR code as SVG string
async function generateQRSVG(text, options = {}) {
  try {
    const qrOptions = {
      errorCorrectionLevel: 'M',
      type: 'svg',
      width: 256,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      },
      ...options
    };

    const svg = await QRCode.toString(text, qrOptions);
    return svg;
  } catch (error) {
    console.error('Error generating QR SVG:', error);
    throw new Error('Failed to generate QR code SVG');
  }
}

// Generate QR code for game URL
async function generateGameQR(gameId, baseUrl, options = {}) {
  const gameUrl = `${baseUrl}/scoreboard/${gameId}`;
  return generateQRDataURL(gameUrl, options);
}

// Generate multiple QR codes
async function generateBatchQR(items, options = {}) {
  const results = [];
  
  for (const item of items) {
    try {
      const qr = await generateQRDataURL(item.text || item, options);
      results.push({
        success: true,
        text: item.text || item,
        qr
      });
    } catch (error) {
      results.push({
        success: false,
        text: item.text || item,
        error: error.message
      });
    }
  }
  
  return results;
}

// Generate QR code with logo
async function generateQRWithLogo(text, logoPath, options = {}) {
  try {
    // This is a simplified version - for a real implementation,
    // you'd need to use sharp or another image library to composite
    // the logo onto the QR code
    const qrBuffer = await generateQRBuffer(text, options);
    
    // TODO: Add logo compositing logic here
    // For now, just return the QR without logo
    
    return qrBuffer;
  } catch (error) {
    console.error('Error generating QR with logo:', error);
    throw new Error('Failed to generate QR code with logo');
  }
}

module.exports = {
  generateQRDataURL,
  generateQRBuffer,
  generateQRFile,
  generateQRSVG,
  generateGameQR,
  generateBatchQR,
  generateQRWithLogo
};
