# Chrome Web Store review checklist

**Official policy hub:** [Chrome Web Store Program Policies](https://developer.chrome.com/docs/webstore/program-policies/policies)

Practical pre-submit checklist aligned with Google's published [Chrome Web Store developer program policies](https://developer.chrome.com/docs/webstore/program-policies/policies). This is guidance for extension authors — not an official Google document.

Use with `cws`:

```bash
cws materials check
cws checklist
cws preflight
cws scan
cws reject-help <keyword>
```

## Single purpose / narrow use case

- The extension should solve **one clear user problem** that matches the name and description.
- Avoid bundling unrelated tools (downloader + VPN + ad blocker in one listing).
- If the dashboard rejects for “single purpose”, narrow scope or split into separate extensions.

**Policy:** [Quality guidelines](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines)

## Minimum permissions

- Request only permissions required for the stated functionality.
- Prefer **`activeTab`** over broad `<all_urls>` when interaction is user-gesture driven.
- Document each permission in `store/permissions.md` and the Developer Dashboard justification fields.
- Run `cws permissions` and `cws permissions --diff` before each release.
- Run `cws dashboard-fill` to copy single-purpose text, permission justifications, privacy summary, and reviewer notes into the Developer Dashboard.

**Policy:** [Permissions](https://developer.chrome.com/docs/webstore/program-policies/permissions)

## No remote code (Manifest V3)

- All executable logic must ship inside the uploaded package.
- Do not `eval()` remote strings, load external JS at runtime, or use WASM to fetch and run remote code.
- Remote **configuration** (JSON) is generally OK; remote **code** is not.
- Run `cws scan` for common heuristics.

**Policy:** [Remote code](https://developer.chrome.com/docs/webstore/program-policies/remote-code)

## User data & privacy policy URL

- If you collect, transmit, or handle user data, provide an accurate **privacy policy URL** (HTTPS).
- Complete the **Privacy practices** section in the Developer Dashboard so it matches your policy and the built extension.
- Host the policy on a stable public URL; verify with `cws materials check` when `privacyPolicyUrl` is set in `cws.config.json`.

**Policy:** [User data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)

## Trademark & branding in listing assets

- Do **not** use third-party logos or trade dress in icons or screenshots without permission.
- Factual descriptions such as “for YouTube” or “works on GitHub” are generally acceptable; claiming to be **official** is not.
- Use a distinctive name and icon that does not impersonate another product.
- Screenshots should show **your** extension UI, not stock marketing from another brand.

**Policy:** [Trademark](https://developer.chrome.com/docs/webstore/program-policies/trademark)

## Transparent extension icons (best practice)

Chrome toolbar, extensions management, and store surfaces expect **PNG with alpha**:

| Size | Role |
|------|------|
| 128×128 | Required store / install icon |
| 48×48 | `chrome://extensions` |
| 32×32 | Windows / high-DPI UI |
| 16×16 | Favicon / context menus |

**Do:**

- Export **RGBA PNG** with transparent padding around the mark (especially 128×128).
- Regenerate all sizes from one transparent master.

**Avoid:**

- Solid white/colored squares filling the entire canvas (app-tile look).
- RGB PNG or JPEG for manifest icons.

**Validate:**

```bash
cws materials check   # icons-transparency item
cws materials generate --icons --from ./brand.png --force
```

**Reference:** [Store listing images — icons](https://developer.chrome.com/docs/webstore/images#icons)

## Misleading functionality / impersonation

- Listing text, screenshots, and behavior must match the uploaded build.
- No fake system dialogs, forced navigation, or “your PC is infected” patterns.
- Do not mimic Chrome, Google, or other products in name, icon, or UI chrome.

**Policies:**

- [Deceptive installation tactics](https://developer.chrome.com/docs/webstore/program-policies/deceptive-installation-tactics)
- [Impersonation & intellectual property](https://developer.chrome.com/docs/webstore/program-policies/impersonation-and-intellectual-property)

## Quick command map

| Concern | Command |
|---------|---------|
| Icon sizes + transparency | `cws materials check` |
| Full readiness | `cws preflight` |
| Policy-oriented manual items | `cws checklist` |
| Static code heuristics | `cws scan` |
| Rejection lookup | `cws reject-help trademark` |
| Policy map | `cws policies list` |
| Dashboard paste fields | `cws dashboard-fill` |

## Official policy hub

- [Program policies hub](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [Program policies index](https://developer.chrome.com/docs/webstore/program-policies)
- [Publishing guide](https://developer.chrome.com/docs/webstore/publish)
