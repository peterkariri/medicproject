# Your own Jitsi server for the session room

The session room (`/workspace/<pairing>/call`) embeds a Jitsi video call. This
guide sets up a private Jitsi server that only people signed in to the platform
can use, and connects the app to it.

Commands marked **[Jitsi server]** run on the new server, **[App VPS]** on the
server that runs the website.

## 1. What you need

- **A separate server for Jitsi.** Ubuntu 22.04 or 24.04, with at least 2 CPUs and
  4 GB of memory. Don't install it on the app's VPS: Jitsi takes over ports 80
  and 443 and needs the memory. One-to-one calls connect the two people
  directly whenever their networks allow, so a small server copes with many
  pairs.
- **A subdomain,** such as `meet.globalhealthmentorships.org`. In your DNS
  provider, add an **A record** for it pointing to the Jitsi server's IP
  address. Wait until `ping meet.globalhealthmentorships.org` answers with that
  IP before going on. The certificate in step 3 needs it.
- **An email address** for the free Let's Encrypt certificate.

The rest of this guide uses `meet.globalhealthmentorships.org`. Replace it
with your own subdomain everywhere.

## 2. Prepare the server **[Jitsi server]**

```bash
sudo hostnamectl set-hostname meet.globalhealthmentorships.org
sudo apt update && sudo apt install -y gnupg2 curl apt-transport-https nginx-full lua5.2

# Firewall: web, video traffic, and SSH so you don't lock yourself out.
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 10000/udp
sudo ufw allow 3478/udp
sudo ufw allow 5349/tcp
sudo ufw enable
```

If your hosting provider also has a firewall in its control panel, open the
same ports there. **UDP 10000** is the one that most often gets missed: without
it, calls connect but there is no audio or video.

## 3. Install Jitsi **[Jitsi server]**

```bash
# Prosody (the chat server Jitsi uses)
sudo curl -sL https://prosody.im/files/prosody-debian-packages.key \
  -o /usr/share/keyrings/prosody-debian-packages.key
echo "deb [signed-by=/usr/share/keyrings/prosody-debian-packages.key] http://packages.prosody.im/debian $(lsb_release -sc) main" \
  | sudo tee /etc/apt/sources.list.d/prosody-debian-packages.list

# Jitsi
curl -sL https://download.jitsi.org/jitsi-key.gpg.key \
  | sudo sh -c 'gpg --dearmor > /usr/share/keyrings/jitsi-keyring.gpg'
echo "deb [signed-by=/usr/share/keyrings/jitsi-keyring.gpg] https://download.jitsi.org stable/" \
  | sudo tee /etc/apt/sources.list.d/jitsi-stable.list

sudo apt update
sudo apt install -y jitsi-meet
```

The installer asks two things:

1. **Hostname:** `meet.globalhealthmentorships.org`
2. **SSL certificate:** choose *Let's Encrypt certificates* and enter your
   email address.

Check it by opening `https://meet.globalhealthmentorships.org` in a browser.
The Jitsi start page should load with a valid padlock.

## 4. Allow only the platform's users (token sign-in) **[Jitsi server]**

As installed, anyone who finds the address can hold meetings on your server.
Token sign-in limits it to the platform: the app gives each mentor and SYP a
signed pass to their own pairing's room, valid for 4 hours.

First, make a long random secret and keep it somewhere safe:

```bash
openssl rand -hex 32
```

Then install token sign-in:

```bash
sudo apt install -y jitsi-meet-tokens
```

It asks for:

- **Application ID:** `ghmp`
- **Application secret:** the value from `openssl rand -hex 32`

Restart Jitsi:

```bash
sudo systemctl restart prosody jicofo jitsi-videobridge2
```

Now opening `https://meet.globalhealthmentorships.org/test` directly in a
browser should no longer let you start a meeting.

If the install complains about a missing Lua JWT library, run
`sudo apt install -y lua-inspect liblua5.2-dev luarocks && sudo luarocks install luajwtjitsi 3.0-0`
and then install `jitsi-meet-tokens` again.

## 5. Connect the app **[App VPS]**

Add these to `/var/www/medicproject/.env.production`, using the same
application ID and secret as in step 4:

```bash
JITSI_DOMAIN=meet.globalhealthmentorships.org
JITSI_APP_ID=ghmp
JITSI_APP_SECRET=the-secret-from-step-4
```

Then **redeploy**, either by pushing to `main` or by running "Deploy to VPS"
from GitHub Actions. A restart alone is not enough: the security headers that
allow the browser to load the Jitsi server are fixed when the app is built.

## 6. Check it

1. Sign in as a mentor and open a pairing's workspace, then **Join video call**.
   The notice about the public test server should be gone.
2. In another browser, or on a phone, sign in as that pairing's SYP and join
   from their workspace. You should see and hear each other.
3. Stay in the call together for more than 5 minutes, then both leave. The
   session room's **Recent calls** list shows the call as a *Session*. The
   pairing's "sessions held" and health score go up.

## If something goes wrong

| What you see | Likely cause |
|---|---|
| The call never loads in the app | `JITSI_DOMAIN` is set but the app wasn't rebuilt, or there's a typo in the domain. |
| "You have been disconnected" or an authentication error | `JITSI_APP_ID` or `JITSI_APP_SECRET` don't match what was entered in step 4. |
| You connect but have no audio or video | UDP port 10000 is closed, either in `ufw` or in the hosting provider's firewall. |
| Video works at home but not on hospital wifi | Some networks block UDP. Jitsi's built-in TURN server (TCP 5349, opened above) usually gets around this. |

Keep the server up to date with `sudo apt update && sudo apt upgrade`. Let's
Encrypt renews the certificate automatically.
