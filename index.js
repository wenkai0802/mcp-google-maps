#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { Client } from "@googlemaps/google-maps-services-js";

// 1. Check for API key
const apiKey = process.env.GOOGLE_MAPS_API_KEY;
if (!apiKey) {
  console.error("Error: GOOGLE_MAPS_API_KEY environment variable is not set.");
  process.exit(1);
}

// 2. Initialize Google Maps Client
const client = new Client({});

// 3. Initialize MCP Server
const server = new Server(
  {
    name: "Google Maps MCP Server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// 4. Register Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_place_details",
        description:
          "Queries Google Maps for a specific place and retrieves its details, including the address, rating, and user reviews.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "The name or address of the place to search for.",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "get_distance_and_time",
        description:
          "Calculates the point-to-point distance and estimated travel time between locations.",
        inputSchema: {
          type: "object",
          properties: {
            origins: {
              type: "array",
              items: {
                type: "string",
              },
              description: "Starting locations (addresses or coordinates).",
            },
            destinations: {
              type: "array",
              items: {
                type: "string",
              },
              description: "Ending locations (addresses or coordinates).",
            },
            mode: {
              type: "string",
              description:
                "Travel mode (driving, walking, bicycling, transit). Default is driving.",
            },
          },
          required: ["origins", "destinations"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "get_place_details") {
    const query = args.query;
    if (typeof query !== "string") {
      throw new Error("query must be a string");
    }

    try {
      // 1. Text Search to find the Place ID
      const searchResp = await client.textSearch({
        params: {
          query: query,
          key: apiKey,
        },
      });

      if (!searchResp.data.results || searchResp.data.results.length === 0) {
        return {
          content: [
            { type: "text", text: "No places found for the given query." },
          ],
        };
      }

      // Take the best match (first result)
      const bestMatch = searchResp.data.results[0];
      const placeID = bestMatch.place_id;

      // 2. Fetch Place Details including Reviews
      const detailsResp = await client.placeDetails({
        params: {
          place_id: placeID,
          fields: [
            "name",
            "formatted_address",
            "rating",
            "user_ratings_total",
            "review",
          ],
          key: apiKey,
        },
      });

      const details = detailsResp.data.result;

      // 3. Format Response
      let responseText = `Name: ${details.name}\nAddress: ${
        details.formatted_address
      }\nRating: ${
        details.rating ? details.rating.toFixed(1) : "N/A"
      } (${details.user_ratings_total || 0} reviews)\n`;

      if (details.reviews && details.reviews.length > 0) {
        responseText += "\nTop Reviews:\n";
        for (let i = 0; i < Math.min(3, details.reviews.length); i++) {
          const review = details.reviews[i];
          responseText += `- ${review.author_name} (Rating: ${review.rating}): ${review.text}\n`;
        }
      }

      return {
        content: [{ type: "text", text: responseText }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error: failed to search for place or get details: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  } else if (name === "get_distance_and_time") {
    const origins = args.origins;
    const destinations = args.destinations;
    const modeStr = args.mode || "driving";

    if (!Array.isArray(origins) || origins.length === 0) {
      throw new Error("origins must be a non-empty list of strings");
    }
    if (!Array.isArray(destinations) || destinations.length === 0) {
      throw new Error("destinations must be a non-empty list of strings");
    }

    try {
      const resp = await client.distancematrix({
        params: {
          origins: origins,
          destinations: destinations,
          mode: modeStr,
          key: apiKey,
        },
      });

      let responseText = "";
      const {
        origin_addresses: originAddresses,
        destination_addresses: destinationAddresses,
        rows,
      } = resp.data;

      for (let i = 0; i < originAddresses.length; i++) {
        const originAddr = originAddresses[i];
        for (let j = 0; j < destinationAddresses.length; j++) {
          const destAddr = destinationAddresses[j];
          const element = rows[i].elements[j];

          if (element.status === "OK") {
            const distanceText = element.distance ? element.distance.text : "N/A";
            const durationText = element.duration ? element.duration.text : "N/A";
            responseText += `From: ${originAddr}\nTo: ${destAddr}\nDistance: ${distanceText}\nDuration: ${durationText}\n\n`;
          } else {
            responseText += `From: ${originAddr}\nTo: ${destAddr}\nStatus: ${element.status}\n\n`;
          }
        }
      }

      if (responseText === "") {
        responseText = "No distance information could be retrieved.";
      }

      return {
        content: [{ type: "text", text: responseText.trim() }],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error: failed to get distance matrix: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }

  throw new Error("Tool not found");
});

// 5. Start Stdio Server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Google Maps MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
