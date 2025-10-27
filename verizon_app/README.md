# Verizon ChatGPT App

A ChatGPT app showcasing Verizon mobile service components built with the Apps SDK and MCP (Model Context Protocol). This app demonstrates how to build a complete mobile carrier assistant using widget-backed tools.

## Overview

The Verizon app provides four interactive widgets for ChatGPT:

- **Mobile Plans** – Browse and compare Verizon wireless plans
- **Store Locations** – Find nearby Verizon retail stores
- **Phone Catalog** – Browse available phones with specs and pricing
- **Network Coverage** – Check 5G and 4G coverage maps

Each widget is served by an MCP server that returns both structured data and UI templates, allowing ChatGPT to display rich, interactive Verizon interfaces directly in the conversation.

## Architecture

- **Frontend**: React components with TypeScript and Tailwind CSS
- **Backend**: Python MCP server using FastMCP
- **Build**: Vite bundler that outputs standalone HTML/JS/CSS bundles
- **Protocol**: MCP (Model Context Protocol) for tool integration

## Project Structure

```
verizon_app/
├── src/                          # React component sources
│   ├── verizon-plans/            # Mobile plans widget
│   ├── verizon-stores/           # Store locator widget
│   ├── verizon-phones/           # Phone catalog widget
│   └── verizon-coverage/         # Coverage map widget
├── assets/                        # Generated build outputs
├── verizon_server_python/         # Python MCP server
│   ├── main.py                   # FastMCP server implementation
│   ├── data/                     # Mock data modules
│   │   ├── plans.py              # Plan data
│   │   ├── stores.py             # Store data
│   │   └── phones.py             # Phone data
│   └── requirements.txt          # Python dependencies
├── build-all.mts                 # Vite build orchestrator
├── vite.config.ts                # Vite configuration
├── package.json                  # Node dependencies
└── tsconfig.json                 # TypeScript configuration
```

## Prerequisites

- Node.js 18+
- pnpm (recommended) or npm
- Python 3.10+
- OpenAI Apps SDK access (for ChatGPT integration)

## Installation

1. **Install Node dependencies:**

```bash
cd verizon_app
pnpm install
```

2. **Create Python virtual environment and install dependencies:**

```bash
python -m venv verizon_server_python/.venv
source verizon_server_python/.venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r verizon_server_python/requirements.txt
```

## Building the Widgets

Build the React components into standalone assets:

```bash
pnpm run build
```

This generates versioned `.html`, `.js`, and `.css` files in the `assets/` directory. The build script:
- Processes all React components in `src/`
- Bundles CSS into standalone stylesheets
- Creates HTML wrappers with the correct asset paths
- Generates a hash-based versioning scheme

## Development Mode

To iterate on components locally with hot reload:

```bash
pnpm run dev
```

This starts the Vite dev server with automatic reloading.

## Serving Static Assets (Optional)

Preview the generated bundles without the MCP server:

```bash
pnpm run serve
```

Assets are available at `http://localhost:4444` with CORS enabled.

## Running the MCP Server

Start the Python MCP server:

```bash
# Activate virtual environment if not already active
source verizon_server_python/.venv/bin/activate

# Run the server
uvicorn verizon_server_python.main:app --port 8000
```

The server exposes four tools that return widget-backed responses:
- `show_verizon_plans` – Displays available mobile plans
- `find_verizon_stores` – Shows nearby store locations
- `browse_verizon_phones` – Lists phones in the catalog
- `check_verizon_coverage` – Displays network coverage information

### Server Configuration

Set the `BASE_URL` environment variable to control where static assets are served from:

```bash
export BASE_URL=https://your-server.com
uvicorn verizon_server_python.main:app --port 8000
```

This is useful when deploying to production—the server will generate HTML that references assets from your hosted URL.

## Testing in ChatGPT

### Enable Developer Mode

1. Go to ChatGPT Settings > Developer mode
2. Navigate to Connectors

### Add Local Server (Development)

Use [ngrok](https://ngrok.com/) to expose your local server:

```bash
# After starting the MCP server
ngrok http 8000
```

Add the connector in ChatGPT:
- **URL**: `https://<your-ngrok-id>.ngrok-free.dev/mcp`
- **Name**: Verizon

### Use the App

Once added, select the Verizon connector from the "More" menu in ChatGPT and ask questions like:
- "What Verizon plans are available?"
- "Show me Verizon stores near San Francisco"
- "What phones does Verizon sell?"
- "Check my network coverage area"

## Customization

### Updating Data

Edit the data modules in `verizon_server_python/data/`:
- `plans.py` – Update plan details and pricing
- `stores.py` – Modify store locations and hours
- `phones.py` – Change available phones and specs

### Adding New Widgets

1. Create a new component in `src/` (e.g., `src/verizon-services/`)
2. Follow the existing pattern with `index.tsx` and `index.css`
3. Add the widget to `build-all.mts` targets array
4. Update the server in `verizon_server_python/main.py` to register the new widget

### Styling

Components use Tailwind CSS classes. Customize styles in:
- `src/index.css` – Global styles
- Component-specific `index.css` files

The Verizon theme uses:
- Primary color: `#cd040b` (Verizon red)
- Background: White and light grays
- Typography: System fonts

## Widget Components

### Verizon Plans

Displays mobile plan cards with:
- Monthly pricing
- Data allowance
- Feature lists
- Popular plan highlighting

### Verizon Stores

Store locator showing:
- Store addresses
- Contact information
- Hours of operation
- Available services
- Distance from user

### Verizon Phones

Product catalog featuring:
- Phone models with images
- Pricing (full and monthly)
- Technical specifications
- Available colors
- Stock status

### Verizon Coverage

Coverage map visualization showing:
- 5G and 4G coverage areas
- Network performance indicators
- Interactive map interface


