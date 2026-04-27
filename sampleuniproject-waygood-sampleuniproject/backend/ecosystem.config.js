// ecosystem.config.js
// ─────────────────────────────────────────────────────────────
// PM2 Process Manager Configuration
// ─────────────────────────────────────────────────────────────
//
// LINUX DEPLOYMENT WITH PM2 + NGINX
// ──────────────────────────────────
//
// 1. INSTALL PM2 GLOBALLY
//    npm install -g pm2
//
// 2. START APPLICATION
//    pm2 start ecosystem.config.js --env production
//
// 3. SAVE PROCESS LIST (survive reboots)
//    pm2 save
//    pm2 startup   # generates systemd startup command – run it!
//
// 4. MONITOR
//    pm2 status            # process list
//    pm2 logs              # all logs
//    pm2 monit             # dashboard
//
// 5. RELOAD ZERO-DOWNTIME
//    pm2 reload ecosystem.config.js --env production
//
// NGINX REVERSE PROXY CONFIG (save to /etc/nginx/sites-available/course-compass)
// ───────────────────────────────────────────────────────────────────────────────
// server {
//     listen 80;
//     server_name api.yourdomain.com;
//
//     # Redirect HTTP → HTTPS
//     return 301 https://$host$request_uri;
// }
//
// server {
//     listen 443 ssl http2;
//     server_name api.yourdomain.com;
//
//     ssl_certificate     /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
//     ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;
//
//     # Security headers
//     add_header X-Frame-Options "SAMEORIGIN" always;
//     add_header X-Content-Type-Options "nosniff" always;
//
//     # Rate limiting at Nginx level
//     limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
//     limit_req zone=api burst=20 nodelay;
//
//     location / {
//         proxy_pass         http://localhost:5000;
//         proxy_http_version 1.1;
//         proxy_set_header   Upgrade $http_upgrade;
//         proxy_set_header   Connection 'upgrade';
//         proxy_set_header   Host $host;
//         proxy_set_header   X-Real-IP $remote_addr;
//         proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
//         proxy_set_header   X-Forwarded-Proto $scheme;
//         proxy_cache_bypass $http_upgrade;
//
//         # Timeouts
//         proxy_connect_timeout  60s;
//         proxy_read_timeout     60s;
//         proxy_send_timeout     60s;
//     }
//
//     # Serve uploaded files directly via Nginx (optional)
//     location /uploads/ {
//         alias /var/www/course-compass/backend/uploads/;
//         expires 1d;
//     }
// }
//
// ENABLE: sudo ln -s /etc/nginx/sites-available/course-compass /etc/nginx/sites-enabled/
// TEST:   sudo nginx -t && sudo systemctl reload nginx
// TLS:    sudo certbot --nginx -d api.yourdomain.com
//
// ENVIRONMENT VARIABLES
// ─────────────────────
// Never hardcode secrets here. Use a .env file or system env:
//   sudo nano /etc/environment   # system-wide
//   pm2 set <key> <value>        # PM2 key-value store
// ─────────────────────────────────────────────────────────────

module.exports = {
  apps: [
    {
      name: 'course-compass-backend',
      script: 'server.js',
      cwd: '/var/www/course-compass/backend', // adjust to your server path

      // ── Cluster mode: one worker per CPU core ───────────────
      instances: 'max',          // or a specific number e.g. 4
      exec_mode: 'cluster',      // enables load balancing

      // ── Auto-restart settings ───────────────────────────────
      autorestart: true,
      watch: false,              // don't watch in production
      max_restarts: 10,
      min_uptime: '5s',

      // ── Memory threshold for auto-restart ───────────────────
      max_memory_restart: '500M',

      // ── Log paths ───────────────────────────────────────────
      output: '/var/log/course-compass/out.log',
      error:  '/var/log/course-compass/error.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',

      // ── Environment: development ────────────────────────────
      env: {
        NODE_ENV: 'development',
        PORT: 5000,
        GEMINI_MOCK: 'true',
      },

      // ── Environment: production ─────────────────────────────
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
        GEMINI_MOCK: 'false',
        // All other secrets are read from system environment
        // DO NOT put secrets here – use /etc/environment or
        // a secret manager (AWS SSM, HashiCorp Vault, etc.)
      },
    },
  ],
};
