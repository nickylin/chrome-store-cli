# Getting Chrome Web Store API Credentials

This guide helps you obtain the values required by `cws upload` / `cws publish`:

| Config key / Env var | Description |
|---|---|
| `extensionId` / `CWS_EXTENSION_ID` | Your item ID from the Developer Dashboard |
| `publisherId` / `CWS_PUBLISHER_ID` | Your publisher / developer account ID (API v2) |
| `clientId` / `CWS_CLIENT_ID` | Google Cloud OAuth client ID |
| `clientSecret` / `CWS_CLIENT_SECRET` | Google Cloud OAuth client secret |
| `refreshToken` / `CWS_REFRESH_TOKEN` | Long-lived OAuth refresh token |

> Prefer environment variables over committing secrets into `cws.config.json`.

## 1. Create / open a Chrome Web Store developer account

1. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)
2. Pay the one-time registration fee if you have not already
3. Note your **extension ID** from an existing item (or create a draft item first)
4. Note your **publisher ID** from the dashboard URL  
   Example: `https://chrome.google.com/webstore/devconsole/<PUBLISHER_ID>/...`

## 2. Enable the Chrome Web Store API

1. Open [Google Cloud Console](https://console.cloud.google.com/)
2. Create or select a project
3. Go to **APIs & Services → Library**
4. Search for **Chrome Web Store API** and enable it

## 3. Create OAuth credentials

1. Go to **APIs & Services → Credentials**
2. Configure the **OAuth consent screen** (External is fine for personal use)
3. Create credentials → **OAuth client ID**
4. Application type: **Desktop app**
5. Copy the **Client ID** and **Client Secret**

## 4. Obtain a refresh token

The easiest community-maintained flow is documented here:

- https://github.com/fregante/chrome-webstore-upload-keys

High-level steps:

1. Authorize the OAuth client with the Chrome Web Store scope
2. Exchange the authorization code for a refresh token
3. Store the refresh token securely

Recommended scope (confirm against current Google docs):

```
https://www.googleapis.com/auth/chromewebstore
```

## 5. Configure chrome-store-cli

**Option A — environment variables (recommended)**

```bash
export CWS_EXTENSION_ID="your-extension-id"
export CWS_PUBLISHER_ID="your-publisher-id"
export CWS_CLIENT_ID="....apps.googleusercontent.com"
export CWS_CLIENT_SECRET="****"
export CWS_REFRESH_TOKEN="****"
```

**Option B — config file**

```bash
cws init
cws config set extensionId your-extension-id
cws config set publisherId your-publisher-id
# Prefer env vars for secrets
```

## 6. Verify

```bash
cws doctor
cws checklist
```

## Firefox Add-ons (AMO)

| Config key / Env var | Description |
|---|---|
| `firefox.addonId` / `CWS_FIREFOX_ADDON_ID` | Addon GUID or slug |
| `firefox.apiKey` / `CWS_FIREFOX_API_KEY` | AMO JWT issuer (`user:…`) |
| `firefox.apiSecret` / `CWS_FIREFOX_API_SECRET` | AMO JWT secret |

1. Create an account on [addons.mozilla.org](https://addons.mozilla.org)
2. Generate API credentials in AMO developer tools
3. Test with `cws firefox upload --dry-run` then a real upload

Docs: https://addons.mozilla.org/developers/

## Microsoft Edge Add-ons

| Config key / Env var | Description |
|---|---|
| `edge.productId` / `CWS_EDGE_PRODUCT_ID` | Edge product ID |
| `edge.clientId` / `CWS_EDGE_CLIENT_ID` | Azure AD app client ID |
| `edge.clientSecret` / `CWS_EDGE_CLIENT_SECRET` | Azure AD client secret |
| `edge.tenantId` / `CWS_EDGE_TENANT_ID` | Azure tenant (builds token URL) |
| `edge.accessTokenUrl` / `CWS_EDGE_ACCESS_TOKEN_URL` | Optional explicit token URL |

1. Register the extension in [Partner Center](https://partner.microsoft.com/dashboard)
2. Create an Azure AD application with access to the Edge publishing API
3. Test with `cws edge upload --dry-run`

Docs: https://learn.microsoft.com/microsoft-edge/extensions-chromium/publish/api/using-addons-api

## Security tips

- Never commit `clientSecret`, `refreshToken`, or store API secrets to git
- Prefer environment variables / CI secrets
- For local encryption of secret files, use OS keychain, `age`, or `sops`
- Rotate credentials if they leak
- Limit who can access cloud projects / AMO keys / Azure apps

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `invalid_grant` | Refresh token revoked/expired — regenerate |
| `403 Forbidden` | Wrong account / API not enabled / insufficient scope |
| `404 Not Found` | Wrong `extensionId` / `publisherId` / `addonId` / `productId` |
| Upload OK, publish fails | Listing fields incomplete in the dashboard |
| Firefox JWT errors | Wrong apiKey/apiSecret clock skew |

---

This is an unofficial tool and is not affiliated with, endorsed by, or sponsored by Google, Mozilla, or Microsoft.
