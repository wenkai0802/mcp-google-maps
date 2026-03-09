# Google Maps MCP Server (Node.js)

A Model Context Protocol (MCP) server that provides AI agents with access to Google Maps functionalities, such as searching for place details and calculating distances/travel times. 

Originally written in Go, this server has been ported to Node.js.

## Prerequisites

1.  **Node.js**: Ensure you have Node.js (v18+) installed. 
2.  **Google Maps API Key**: You need a valid Google Maps API Key with the following APIs enabled in your Google Cloud Console:
    *   Places API
    *   Distance Matrix API

## Installation

1.  Open a terminal in this directory.
2.  Install the necessary dependencies:

    ```bash
    npm install
    ```

## Usage & Configuration

This server communicates over standard input/output (stdio) as defined by the MCP specification. It requires the `GOOGLE_MAPS_API_KEY` environment variable to be set.

### Running Manually

To test if it starts up correctly, you can run:

```bash
# Windows (Command Prompt)
set GOOGLE_MAPS_API_KEY=your_api_key_here
npm start

# Windows (PowerShell)
$env:GOOGLE_MAPS_API_KEY="your_api_key_here"
npm start

# Mac/Linux
GOOGLE_MAPS_API_KEY=your_api_key_here npm start
```

### Configuring in your AI IDE (e.g., Cursor, Claude Desktop, Windsurf)

To attach this to an MCP client, you need to configure the client to run this Node.js script and pass the environment variable.

**Example Configuration (Cursor / Claude Desktop JSON structure):**

```json
{
  "mcpServers": {
    "google-maps": {
      "command": "node",
      "args": [
        "c:/Users/WenKaiONG/BIPO-Learning/MCP Servers/MCP Google route/index.js"
      ],
      "env": {
        "GOOGLE_MAPS_API_KEY": "your_api_key_here"
      }
    }
  }
}
```
*(Note: Adjust the absolute path in `args` depending on where this folder is located if moving it).*

## Available Tools

The server currently provides the following tools to the AI:

*   **`get_place_details`**: 
    *   *Description*: Queries Google Maps for a specific place and retrieves details like formatted address, rating, and top user reviews.
    *   *Arguments*: `query` (string) - The name or address to search for.
*   **`get_distance_and_time`**:
    *   *Description*: Calculates the point-to-point distance and estimated travel time between locations.
    *   *Arguments*: 
        *   `origins` (list of strings) - Starting locations.
        *   `destinations` (list of strings) - Ending locations.
        *   `mode` (string, optional) - Travel mode (`driving`, `walking`, `bicycling`, or `transit`). Default is `driving`.
