const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

// In-memory OTP storage: phone -> { otp, expiresAt, createdAt }
const activeOtps = new Map();

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // -------------------------------------------------------------------------
  // REST API: Send 6-Digit OTP (10-minute validity)
  // -------------------------------------------------------------------------
  if (req.method === 'POST' && pathname === '/api/send-otp') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        const phone = (data.phone || '').trim();
        if (!phone) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'Phone number is required' }));
          return;
        }

        const now = Date.now();
        const expiresAt = now + 10 * 60 * 1000; // 10 minutes
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        activeOtps.set(phone, { otp, expiresAt, createdAt: now });
        console.log(`[SMS Gateway] Dispatched 6-digit OTP ${otp} to ${phone} (Valid for 10 mins)`);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          phone,
          otp,
          expiresInSeconds: 600,
          expiresAt,
          message: `SMS dispatched to ${phone}. Valid for 10 minutes.`
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid request payload' }));
      }
    });
    return;
  }

  // -------------------------------------------------------------------------
  // REST API: Validate 6-Digit OTP (10-Minute Expiry Check)
  // -------------------------------------------------------------------------
  if (req.method === 'POST' && pathname === '/api/verify-otp') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        const phone = (data.phone || '').trim();
        const enteredOtp = (data.otp || '').trim();

        const record = activeOtps.get(phone);
        if (!record) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'No active OTP found for this number. Please request a new code.'
          }));
          return;
        }

        // Strict 10-minute expiration check
        if (Date.now() > record.expiresAt) {
          activeOtps.delete(phone);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            expired: true,
            error: 'OTP has expired (valid for 10 minutes only). Please click Resend OTP to get a new code.'
          }));
          return;
        }

        // Code match
        if (record.otp !== enteredOtp) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: false,
            error: 'Incorrect 6-digit OTP. Please check the code and try again.'
          }));
          return;
        }

        activeOtps.delete(phone);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: 'OTP verified successfully',
          user: {
            name: 'Priya Sharma',
            phone: phone,
            email: 'priya.sharma@example.com',
            provider: 'Mobile OTP'
          }
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid request payload' }));
      }
    });
    return;
  }

  // -------------------------------------------------------------------------
  // Static File Serving
  // -------------------------------------------------------------------------
  const safeSuffix = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
  let filePath = path.join(__dirname, safeSuffix === '/' || safeSuffix === '\\' ? 'ecommerce.html' : safeSuffix);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
