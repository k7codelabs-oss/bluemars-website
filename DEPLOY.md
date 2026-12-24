# Deploying to a test ("dummy") server

This guide puts the site live on a small Linux server with HTTPS in about 30 minutes. The same steps work for the final production server: only the domain changes.

**Architecture:** `Internet → Caddy (HTTPS, port 443) → Node.js app (127.0.0.1:3000) → SQLite file`

---

## 1. Get a server

Any Ubuntu 24.04 LTS virtual server works. The smallest size is enough (1 vCPU, 1 GB RAM, 25 GB disk):

| Provider | Plan | Approx. cost |
|---|---|---|
| Hetzner Cloud | CX22 | ~€4 / month |
| DigitalOcean | Basic Droplet | $6 / month |
| AWS Lightsail | 1 GB | $5 / month |
| Oracle Cloud | Always Free (Ampere) | free |

When you create it, choose **Ubuntu 24.04** and add your **SSH key** (not a password). Note the server's public IP, for example `203.0.113.10`.

**No domain yet?** Use the free wildcard DNS service sslip.io: `203-0-113-10.sslip.io` automatically points to `203.0.113.10`, and Caddy can get a real HTTPS certificate for it. Use that hostname everywhere this guide says `your-domain`.

**Have a domain?** Create an `A` record for `www` (and `@`) pointing to the server IP, then wait a few minutes for it to propagate.

---

## 2. Secure the server (run once)

```bash
ssh root@203.0.113.10

apt update && apt -y upgrade
apt -y install ufw unattended-upgrades fail2ban

# Firewall: only SSH and web traffic
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable

# Automatic security updates
dpkg-reconfigure -f noninteractive unattended-upgrades

# SSH: keys only, no passwords
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl restart ssh
```

---

## 3. Install Node.js 24 and Caddy

```bash
# Node.js 24 LTS (NodeSource)
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt -y install nodejs
node -v            # must print v24.x (v22.13+ also works)

# Caddy web server (official repository)
apt -y install debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt update && apt -y install caddy
```

---

## 4. Upload the code

Create an unprivileged user that will run the app:

```bash
useradd --system --create-home --home-dir /srv/bluemars --shell /usr/sbin/nologin bluemars
mkdir -p /srv/bluemars/app
```

**From your Windows PC** (PowerShell, in `D:\BlueMars`), package the project without local data and copy it:

```powershell
tar -czf $env:TEMP\bluemars.tgz --exclude=node_modules --exclude=storage --exclude=.env --exclude=.github --exclude="public/uploads/projects/*" --exclude="public/uploads/backgrounds/*" -C D:\BlueMars .
scp $env:TEMP\bluemars.tgz root@203.0.113.10:/tmp/
```

Back on the server:

```bash
tar -xzf /tmp/bluemars.tgz -C /srv/bluemars/app
cd /srv/bluemars/app
npm ci --omit=dev
chown -R bluemars:bluemars /srv/bluemars
```

> Using Git instead? Push the project to a **private** repository and `git clone` it into `/srv/bluemars/app`. `.gitignore` already excludes the database, uploads and `.env`.

---

## 5. Configure

```bash
cd /srv/bluemars/app
cp .env.example .env
SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=$SECRET|; s|^SITE_URL=.*|SITE_URL=https://your-domain|" .env
nano .env        # check the values; add SMTP_* settings for email alerts (optional)
chown bluemars:bluemars .env && chmod 600 .env
```

Required values in `.env`:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `SITE_URL` | `https://your-domain` (no trailing slash) |
| `SESSION_SECRET` | 64+ random characters (generated above) |
| `TRUST_PROXY` | `1` (Caddy sits in front) |
| `PORT` | `3000` |

Create the admin account (choose a strong password):

```bash
sudo -u bluemars node --env-file=.env --disable-warning=ExperimentalWarning scripts/create-admin.js you@company.com 'A-Strong-Password-2026'
```

The first start creates the database and loads the Blue Mars content and sample projects.

---

## 6. Run the app as a service

```bash
cp deploy/bluemars.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now bluemars
systemctl status bluemars          # should be "active (running)"
curl -sI http://127.0.0.1:3000 | head -1     # HTTP/1.1 200 OK
```

It starts on boot and restarts automatically if it crashes. To see the logs: `journalctl -u bluemars -f`

---

## 7. Turn on HTTPS

```bash
cp deploy/Caddyfile /etc/caddy/Caddyfile
nano /etc/caddy/Caddyfile        # replace www.example.com / example.com with your hostname(s)
mkdir -p /var/log/caddy && chown caddy:caddy /var/log/caddy
systemctl reload caddy
```

With sslip.io, keep only the first site block and delete the `example.com { redir … }` block.

Open `https://your-domain`. The certificate is issued on the first request and renews automatically.

---

## 8. Verify (go-live checklist)

- [ ] `https://your-domain` loads, and the splash shows on the first visit
- [ ] `http://` redirects to `https://`
- [ ] Sign in at `/admin`, then **change the password** under *My account*
- [ ] *Site settings*: add the real phone number, address, notification email and social links
- [ ] *Projects*: replace the sample projects with real ones as they become available
- [ ] Submit the contact form, and confirm the enquiry appears in the admin panel (and email, if SMTP is set)
- [ ] Post a test job, apply with a PDF, download the resume, then delete both
- [ ] Security headers: <https://securityheaders.com> should grade **A+**
- [ ] TLS: <https://www.ssllabs.com/ssltest/> should grade **A**
- [ ] Speed: <https://pagespeed.web.dev> (aim for 90+ on mobile)
- [ ] Submit `https://your-domain/sitemap.xml` in Google Search Console (production only)

> For a test server you may not want Google to index it. Put a password on the whole site by adding `basic_auth { demo <hash> }` inside the Caddy site block (create the hash with `caddy hash-password`).

---

## 9. Backups

```bash
cp deploy/backup.sh /usr/local/bin/bluemars-backup && chmod +x /usr/local/bin/bluemars-backup
mkdir -p /srv/bluemars/backups && chown bluemars:bluemars /srv/bluemars/backups
echo "30 2 * * * bluemars /usr/local/bin/bluemars-backup" > /etc/cron.d/bluemars-backup
sudo -u bluemars /usr/local/bin/bluemars-backup     # test it once
```

This keeps 14 days of database snapshots, uploads and resumes in `/srv/bluemars/backups`. Copy them off the server too, for example with your provider's snapshot feature or `rsync` to another machine.

**Restore:** stop the app, copy `app-<date>.db` to `storage/database/app.db`, extract `files-<date>.tar.gz` into `/srv/bluemars/app`, run `chown -R bluemars:bluemars /srv/bluemars`, then start the app.

---

## 10. Updating the site

```bash
# upload the new tgz as in step 4, then:
cd /srv/bluemars/app
cp -a . ../app-previous          # quick rollback copy (code only; data is untouched)
tar -xzf /tmp/bluemars.tgz -C /srv/bluemars/app
npm ci --omit=dev
chown -R bluemars:bluemars /srv/bluemars
systemctl restart bluemars
```

Database changes are applied automatically on start (migrations). Run `npm test` on your PC before every upload.

**Rollback:** `systemctl stop bluemars`, swap the `app` and `app-previous` folders back (keeping `storage/` and `public/uploads/`), then `systemctl start bluemars`.

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Admin login keeps returning to the login page | The site was opened over plain `http://`, so secure cookies are refused. Use `https://`, and check that `TRUST_PROXY=1` is set. |
| "Your session expired or the form was tampered with" | The page was open for a long time or cookies are blocked. Reload the page and resubmit. |
| `413` when uploading images | More than 60 MB in one upload. Upload fewer images at once, or raise `max_size` in the Caddyfile. |
| `EACCES` in `journalctl -u bluemars` | Run `chown -R bluemars:bluemars /srv/bluemars`. |
| Caddy shows a certificate error | DNS doesn't point to this server yet, or port 80/443 is blocked in the provider's firewall. |
| Site is down | `systemctl status bluemars`, `journalctl -u bluemars -n 100`, `systemctl status caddy` |
