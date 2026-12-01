# RentOttawaWest admin setup

Admin URL: https://rentottawawest.ca/admin/

The Pages Function at functions/admin/index.js fails closed until all required production variables exist. It verifies the Access JWT signature, issuer, audience, expiry and authorized email on every request, including writes, and rejects alternate hostnames. Admin changes publish a non-force Git commit against the version loaded by the editor; Cloudflare's Git integration deploys the static pages.

## 1. Cloudflare Access
In Cloudflare Zero Trust, create a free self-hosted application restricted to rentottawawest.ca/admin and rentottawawest.ca/admin/* under the same application. Allow only the intended admin email. Enable One-time PIN as a login method. Never apply the policy to the entire rental website. Copy the application audience (AUD) and team domain.

## 2. GitHub token
Create a fine-grained personal access token with a reasonable expiration, selected repository adamyow/rentottawawest only, Contents: Read and write. Do not add account-wide permissions or commit the token. Renew the token before expiry.

## 3. Pages production settings
Add ACCESS_TEAM_DOMAIN (hostname only, e.g. team.cloudflareaccess.com), ACCESS_AUD (application audience), ADMIN_EMAIL (authorized login email), and GITHUB_CONTENT_TOKEN (encrypted secret) in Workers & Pages > rentottawawest > Settings > Variables and Secrets. Do not configure the token in preview environments. Redeploy.

## 4. Test
Check the public website anonymously. Open /admin/ in an incognito window and confirm Access requires authentication. Confirm an unauthorized email and pages.dev hostname cannot use the admin endpoint. Sign in with the authorized email. Load current property details. Publish an intentional edit and confirm GitHub commit and Cloudflare production deployment; check public pages and revert if needed. The editor currently manages 11 Khymer Court only and does not store tenant records. It supports replacing one existing photo per publish; adding new properties or gallery slots requires development. The repository remains the source of truth. Never enter tenant screening documents, financial records or secrets into public content.
