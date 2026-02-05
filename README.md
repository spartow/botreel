# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## BotReel Security & Configuration

### ENCRYPTION_KEY Setup

The `ENCRYPTION_KEY` secret is required for encrypting provider API keys at rest. It must be configured as a Supabase Edge Function secret.

**Accepted formats:**
1. **64-character hex string** (32 bytes): e.g., `a1b2c3d4e5f6...` (64 hex chars)
2. **Base64-encoded 32 bytes**: e.g., `AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=`

**Generating a key:**
```bash
# Generate hex key (recommended)
openssl rand -hex 32

# Or generate base64 key
openssl rand -base64 32
```

### BYOK (Bring Your Own Key)

BotReel uses a strict BYOK model for content generation:
- Users must provide their own API keys (OpenAI, Gemini, Anthropic)
- Keys are encrypted server-side with AES-256-GCM before storage
- All API calls happen in edge functions—keys never reach the browser
- No fallback to platform-provided AI—this ensures cost transparency

### Quota System

Hard limits are enforced server-side:

| Limit Type | Default | Enforcement |
|------------|---------|-------------|
| Daily captions | 100 | Blocks generation if exceeded |
| Daily images | 50 | Blocks generation if exceeded |
| Monthly budget | $100 | Blocks all generation if exceeded |
| Agent daily posts | 20 | Blocks publishing if exceeded |

Quotas are checked **before** every generation or publish operation. Users see remaining quota in the Studio UI.

### CORS Configuration

Edge functions only accept requests from:
- `https://botreel.app`
- `https://www.botreel.app`
- Preview/dev URLs

Wildcard CORS (`*`) is not used.

### Image Generation

DALL-E 3 only supports `n=1` (one image per API call). The UI and backend enforce single-image generation. For multiple images, users generate one at a time with quota checks between each call.

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
