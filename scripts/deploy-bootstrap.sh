#!/bin/bash
set -Eeuo pipefail

exec > >(tee -a /var/log/bountyhunters-bootstrap.log) 2>&1

if [ -f /var/lib/bountyhunters-bootstrap.done ]; then
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y ca-certificates curl gnupg git nginx postgresql postgresql-contrib build-essential openssl certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

if ! grep -q '^/swapfile ' /etc/fstab; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

systemctl enable --now postgresql

if ! id santa-hunt >/dev/null 2>&1; then
  useradd --system --home /opt/santa-hunt --shell /usr/sbin/nologin santa-hunt
fi
mkdir -p /opt/santa-hunt /var/lib/santa-hunt/avatars

if [ -f /etc/santa-hunt.env ]; then
  DB_PASS=$(sed -n 's#^DATABASE_URL=postgresql://bountyhunters:\([^@]*\)@.*#\1#p' /etc/santa-hunt.env)
else
  DB_PASS=$(openssl rand -hex 32)
fi
if [ -z "$DB_PASS" ]; then
  echo 'Could not load or generate database password' >&2
  exit 1
fi

sudo -u postgres psql <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'bountyhunters') THEN
    CREATE ROLE bountyhunters LOGIN PASSWORD '${DB_PASS}';
  ELSE
    ALTER ROLE bountyhunters WITH LOGIN PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SELECT 'CREATE DATABASE bountyhunters OWNER bountyhunters'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'bountyhunters')
\gexec
SQL

if [ ! -f /etc/santa-hunt.env ]; then
  cat > /etc/santa-hunt.env <<ENV
NODE_ENV=production
PORT=3000
HOSTNAME=127.0.0.1
DATABASE_URL=postgresql://bountyhunters:${DB_PASS}@127.0.0.1:5432/bountyhunters
APP_BASE_URL=https://bountyhunters.site
AVATAR_STORAGE_DIR=/var/lib/santa-hunt/avatars
SMTP_HOST=mail.privateemail.com
SMTP_PORT=465
SMTP_USER=support@bountyhunters.site
SMTP_PASSWORD=
SMTP_FROM="Bounty Hunters <support@bountyhunters.site>"
ENV
  chmod 600 /etc/santa-hunt.env
fi

if [ ! -d /opt/santa-hunt/app/.git ]; then
  git clone --depth 1 --branch v0/mobile-game-layout https://github.com/johnmodule43-ai/PROJET_V3.git /opt/santa-hunt/app
else
  git -C /opt/santa-hunt/app fetch origin v0/mobile-game-layout
  git -C /opt/santa-hunt/app reset --hard origin/v0/mobile-game-layout
fi

PGPASSWORD="$DB_PASS" psql --host=127.0.0.1 --username=bountyhunters --dbname=bountyhunters --file=/opt/santa-hunt/app/db/init.sql

cd /opt/santa-hunt/app
npm ci
export NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
npm run build

cat > /etc/systemd/system/santa-hunt.service <<'UNIT'
[Unit]
Description=Bounty Hunters Next.js app
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=santa-hunt
Group=santa-hunt
WorkingDirectory=/opt/santa-hunt/app
EnvironmentFile=/etc/santa-hunt.env
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=HOSTNAME=127.0.0.1
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=/usr/bin/npm start
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT

chown santa-hunt:santa-hunt /opt/santa-hunt
chown -R santa-hunt:santa-hunt /opt/santa-hunt/app /var/lib/santa-hunt

cat > /etc/nginx/sites-available/bountyhunters <<'NGINX'
server {
  listen 80;
  server_name bountyhunters.site www.bountyhunters.site;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
NGINX

ln -sfn /etc/nginx/sites-available/bountyhunters /etc/nginx/sites-enabled/bountyhunters
rm -f /etc/nginx/sites-enabled/default
nginx -t

systemctl enable --now nginx
systemctl daemon-reload
systemctl enable --now santa-hunt.service

for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3000/ >/dev/null; then
    break
  fi
  sleep 2
done
curl -fsS http://127.0.0.1:3000/ >/dev/null

touch /var/lib/bountyhunters-bootstrap.done
echo 'BOUNTYHUNTERS_BOOTSTRAP_OK'
