# congressional-cli

A CLI tool that pulls congressional bills from the [Congress.gov API](https://api.congress.gov/) and stores them as structured markdown files locally — ideal for use with AI agents.

## Installation

```bash
npm install -g congressional-cli
```

Then run the one-time setup wizard:

```bash
congressional setup
```

This prompts for your API key and an optional default output directory. Config is stored globally on your system (similar to AWS credentials):

| Platform | Config location                                 |
|----------|--------------------------------------------------|
| macOS    | `~/.config/congressional-cli/config.json`        |
| Linux    | `$XDG_CONFIG_HOME/congressional-cli/config.json` |
| Windows  | `%APPDATA%/congressional-cli/config.json`        |

Get an API key at [api.congress.gov/sign-up](https://api.congress.gov/sign-up/).

### Alternative configuration

```bash
# Pass directly as flags (overrides all other sources)
congressional --api-key YOUR_KEY list

# Or set as an environment variable
export CONGRESSIONAL_API_KEY=your_key
congressional list
```

**Resolution priority:** CLI flags > environment variables > global config file > defaults

## Commands

### Setup & config

```bash
congressional setup     # Interactive wizard to set API key & output directory
congressional config    # Show current configuration and resolution sources
```

### List bills

Browse recent congressional bills with optional filters:

```bash
congressional list                              # List recent bills
congressional list --congress 118               # Filter by congress
congressional list --congress 118 --type HR     # Filter by type
congressional list --limit 50                   # Adjust result count (max 250)
congressional list --from 2024-01-01T00:00:00Z  # Filter by update date
```

### Fetch a specific bill

Download a bill with its summaries, actions, and full text as a markdown file:

```bash
congressional fetch 118 HR 1        # Fetch House Bill 1 from 118th Congress
congressional fetch 118 S 1234      # Fetch Senate Bill 1234
congressional fetch 118 HJRES 7     # Fetch House Joint Resolution 7
```

### View bill text versions

List and view available text versions of a bill:

```bash
congressional text 118 HR 1             # List text versions
congressional text 118 HR 1 -v 2        # View a specific version
congressional text 118 HR 1 -v 1 -s     # Save text to file
```

### Latest

Fetch the most recently updated bills and save them as markdown:

```bash
congressional latest                           # Fetch 10 latest bills
congressional latest --limit 25                # Fetch 25 latest bills
congressional latest --congress 118            # Latest from 118th Congress
congressional latest --type HR --limit 5       # Latest 5 House bills
congressional latest --text                    # Also download full bill text (slower)
```

### Sync (batch download)

Download multiple bills at once:

```bash
congressional sync --congress 118 --limit 20    # Sync 20 bills from 118th Congress
congressional sync --type HR --limit 50          # Sync 50 House bills
congressional sync --from 2024-06-01T00:00:00Z   # Sync bills updated after a date
```

### List saved bills

View locally downloaded bill files:

```bash
congressional saved
```

### Global options

These flags can be passed to any command:

```bash
--api-key <key>     # Override API key for this invocation
--output-dir <path> # Override output directory for this invocation
```

## Bill Types

| Code     | Description                    |
|----------|--------------------------------|
| HR       | House Bill                     |
| S        | Senate Bill                    |
| HJRES    | House Joint Resolution         |
| SJRES    | Senate Joint Resolution        |
| HCONRES  | House Concurrent Resolution    |
| SCONRES  | Senate Concurrent Resolution   |
| HRES     | House Simple Resolution        |
| SRES     | Senate Simple Resolution       |

## Output

Bills are saved as markdown files in the output directory (default: `./bills`), organized by congress:

```
bills/
  118th-congress/
    118-HR-1.md
    118-S-1234.md
  117th-congress/
    117-HR-3076.md
```

Each file includes YAML frontmatter (for programmatic parsing) and formatted sections for title, sponsor, summaries, action timeline, and full text.

## Development

```bash
# Install dependencies
bun install

# Run locally (Bun auto-loads .env for API_KEY)
bun ./index.ts list --congress 118

# Run tests
bun test                    # All tests
bun test tests/unit         # Unit tests only
bun test tests/integration  # Integration tests only

# Build for npm
bun run build
```

## Publishing

```bash
npm login
npm publish
```

## Built With

- [Bun](https://bun.sh) - Development runtime and bundler
- [Node.js](https://nodejs.org/) - Production runtime (>=18)
- [Commander.js](https://github.com/tj/commander.js) - CLI framework
- [Congress.gov API](https://api.congress.gov/) - Legislative data
