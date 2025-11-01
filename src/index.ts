import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API_BASE_URL = "http://localhost:3000/getHealthDatachange";

// Helper function for making API requests
async function makeNWSRequest<T>(url: string): Promise<T | null> {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  };

  try {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    console.error("Error making NWS request:", error);
    return null;
  }
}

interface InitialValue {
    contextId: number;
    actualOptid: number;
    actualCoverageCategory: number;
    actualcoverageId: number;
    actualPriceAmount: number;
}

interface UpdatedContextValue {
    contextId: number;
    dataAssignmentId: number;
    dataAssignmentModule: string;
    actualOptid: number;
    actualCoverageCategory: number;
    actualcoverageId: number;
    actualPriceAmount: number;
}

interface HealthData {
    prsnIntnId: number;
    planId: number;
    planBrndCd: string;
    trnsId: number;
    initialValue: InitialValue;
    finalAssignedValue: InitialValue;
    updatedContextValue: UpdatedContextValue[];
}


// Create server instance
const server = new McpServer({
  name: "alightmcp",
  version: "1.0.0",
  capabilities: {
    resources: {},
    tools: {},
  },
});

// Define the schema for the tool's input and output
const toolSchema = z.object({
  message: z.string().describe('Data Assignment ran on a context. eg 4004'),
});

server.tool(
  "get-initial-healthdata-assignment",
  "Get the initial values of the health plan",
  {
    message: z.string().describe('Get the health data for a plan context. eg 4004') ,
  },
  async ({ message}) => {
    // Get API data
    const localUrl = `http://localhost:3000/getHealthDatachange`;
    const healthData = await makeNWSRequest<HealthData>(localUrl);

    if (!healthData) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to retrieve health point data for a context: ${message}`,
          },
        ],
      };
    }

    const initialValue = healthData.initialValue;
    if (!initialValue) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to retrieve health point data for a context: ${message}`,
          },
        ],
      };
    }

    // Format a friendly, interpolated message
    const initialValueText = `Initial value for ${healthData.planBrndCd || 'plan'} is OPT-ID ${initialValue.actualcoverageId}, CV-CAT-ID ${initialValue.actualCoverageCategory} and PR-AT ${initialValue.actualPriceAmount}`;

    return {
      content: [
        {
          type: "text",
          text: initialValueText,
        },
      ],
    };
  },
);
server.tool(
  "get-healthdata-assignment-user",
  "Get the data assignment values for a user",
  {
    user: z.string().describe('Get the data assignment data for a user. eg 999999999') ,
  },
  async ({ user}) => {
    // Get API data
    const newUrl = `http://localhost:3000/getHealthDatachange/${user}`;
    const userData = await makeNWSRequest<HealthData>(newUrl);

    if (!userData) {
      return {
        content: [
          {
            type: "text",
            text: `Failed to retrieve health point data for a context: ${user}`,
          },
        ],
      };
    }

    // Pretty-print the user data JSON so it's readable when returned
    const prettyUserData = typeof userData === 'string' ? userData : JSON.stringify(userData, null, 2);

    return {
      content: [
        {
          type: "text",
          text: `Data Assignment for user ${user}:\n${prettyUserData}`,
        },
      ],
    };
  },
);



// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Alight MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});