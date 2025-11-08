import { Handler } from 'aws-lambda';
import axios from 'axios';

interface GraphQLReaderEvent {
  graphqlEndpoint: string;
  query: string;
  variables?: Record<string, any>;
  headers?: Record<string, string>;
}

interface GraphQLResponse {
  data?: any;
  errors?: Array<{
    message: string;
    locations?: Array<{ line: number; column: number }>;
    path?: string[];
  }>;
}

export const handler: Handler = async (event: GraphQLReaderEvent) => {
  console.log('GraphQL Reader Lambda invoked with event:', JSON.stringify(event, null, 2));

  const { graphqlEndpoint, query, variables = {}, headers = {} } = event;

  // Validate required parameters
  if (!graphqlEndpoint || !query) {
    throw new Error('Missing required parameters: graphqlEndpoint and query are required');
  }

  try {
    // Prepare GraphQL request
    const requestBody = {
      query,
      variables,
    };

    // Default headers for GraphQL
    const defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    // Merge with custom headers (custom headers take precedence)
    const finalHeaders = { ...defaultHeaders, ...headers };

    console.log('Sending GraphQL request to:', graphqlEndpoint);
    console.log('Query:', query);
    console.log('Variables:', JSON.stringify(variables, null, 2));

    // Make GraphQL request
    const response = await axios.post<GraphQLResponse>(
      graphqlEndpoint,
      requestBody,
      {
        headers: finalHeaders,
        timeout: 30000, // 30 second timeout
      }
    );

    console.log('GraphQL response status:', response.status);

    // Check for GraphQL errors
    if (response.data.errors && response.data.errors.length > 0) {
      console.error('GraphQL errors:', JSON.stringify(response.data.errors, null, 2));
      
      return {
        statusCode: 200, // HTTP was successful
        success: false,
        errors: response.data.errors,
        data: response.data.data || null,
        message: 'GraphQL query returned errors',
      };
    }

    // Success response
    return {
      statusCode: 200,
      success: true,
      data: response.data.data,
      message: 'GraphQL query executed successfully',
    };

  } catch (error: any) {
    console.error('Error executing GraphQL query:', error);

    // Handle different error types
    if (axios.isAxiosError(error)) {
      const statusCode = error.response?.status || 500;
      const errorMessage = error.response?.data?.message || error.message;

      return {
        statusCode,
        success: false,
        error: errorMessage,
        message: 'Failed to execute GraphQL query',
        details: {
          url: graphqlEndpoint,
          status: statusCode,
          responseData: error.response?.data,
        },
      };
    }

    // Generic error
    throw new Error(`GraphQL query failed: ${error.message}`);
  }
};
