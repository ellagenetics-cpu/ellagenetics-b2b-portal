import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SELFDECODE_API_BASE_URL = Deno.env.get("SELFDECODE_API_BASE_URL") || "";
const SELFDECODE_CLIENT_ID = Deno.env.get("SELFDECODE_CLIENT_ID") || "";
const SELFDECODE_CLIENT_SECRET = Deno.env.get("SELFDECODE_CLIENT_SECRET") || "";
const SELFDECODE_ENV_DOMAIN = Deno.env.get("SELFDECODE_ENV") || "qa-b2b.";

console.log('Edge function environment:', {
  hasApiBaseUrl: !!SELFDECODE_API_BASE_URL,
  apiBaseUrl: SELFDECODE_API_BASE_URL,
  hasClientId: !!SELFDECODE_CLIENT_ID,
  clientId: SELFDECODE_CLIENT_ID,
  hasClientSecret: !!SELFDECODE_CLIENT_SECRET,
  envDomain: SELFDECODE_ENV_DOMAIN,
});

let cachedToken: string | null = null;
let tokenExpiry: number | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && tokenExpiry && Date.now() < tokenExpiry) {
    console.log('Using cached access token');
    return cachedToken;
  }

  console.log('Fetching new access token from:', `https://${SELFDECODE_ENV_DOMAIN}selfdecode.com/service/health-analysis/accounts/user/openid/token/`);

  const authUrl = `https://${SELFDECODE_ENV_DOMAIN}selfdecode.com/service/health-analysis/accounts/user/openid/token/`;

  const params = new URLSearchParams({
    client_id: SELFDECODE_CLIENT_ID,
    client_secret: SELFDECODE_CLIENT_SECRET,
    grant_type: "client_credentials",
  });

  const response = await fetch(authUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Accept-Encoding": "gzip, deflate, br",
      "User-Agent": "Ella-Genetics-Integration/1.0",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Token fetch failed:', {
      status: response.status,
      statusText: response.statusText,
      body: errorText,
    });
    throw new Error(`Failed to get access token: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  cachedToken = data.access_token;

  tokenExpiry = Date.now() + (1.9 * 24 * 60 * 60 * 1000);

  console.log('Access token obtained successfully');
  return cachedToken;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
    "Accept-Encoding": "gzip, deflate, br",
    "User-Agent": "Ella-Genetics-Integration/1.0",
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log('SelfDecode proxy request:', {
      method: req.method,
      url: req.url,
    });

    const url = new URL(req.url);
    const action = url.searchParams.get("action");

    let bodyData = null;
    if (req.method === "POST" || req.method === "PUT") {
      const text = await req.text();
      if (text) {
        bodyData = JSON.parse(text);
      }
    }

    console.log('SelfDecode action:', { action, bodyData });

    let targetUrl = SELFDECODE_API_BASE_URL;
    let method = "GET";
    let body = null;

    switch (action) {
      case "profile_create":
        targetUrl = `${SELFDECODE_API_BASE_URL}/profile/`;
        method = "POST";

        const cleanedData = Object.fromEntries(
          Object.entries(bodyData || {}).filter(([_, v]) => v !== undefined && v !== null && v !== '')
        );
        console.log('Profile data being sent to SelfDecode API:', cleanedData);
        body = JSON.stringify(cleanedData);
        break;
      case "profile_list":
        targetUrl = `${SELFDECODE_API_BASE_URL}/profile/`;
        if (bodyData) {
          const params = new URLSearchParams();
          Object.entries(bodyData).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
              params.append(key, String(value));
            }
          });
          if (params.toString()) {
            targetUrl += `?${params.toString()}`;
          }
        }
        method = "GET";
        break;
      case "profile_get":
        targetUrl = `${SELFDECODE_API_BASE_URL}/profile/${bodyData?.id}/`;
        method = "GET";
        break;
      case "profile_update":
        targetUrl = `${SELFDECODE_API_BASE_URL}/profile/${bodyData?.id}/`;
        method = "PUT";
        body = JSON.stringify(bodyData?.data || {});
        break;
      case "profile_destroy":
        targetUrl = `${SELFDECODE_API_BASE_URL}/profile/${bodyData?.id}/`;
        method = "DELETE";
        break;
      case "upload_create":
        targetUrl = `${SELFDECODE_API_BASE_URL}/upload/`;
        method = "POST";
        body = JSON.stringify(bodyData);
        break;
      case "upload_get":
        targetUrl = `${SELFDECODE_API_BASE_URL}/upload/${bodyData?.id}/`;
        method = "GET";
        break;
      case "upload_file_create":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file/upload-file/`;
        method = "POST";
        break;
      case "genome_file_download":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file/download/profile/${bodyData?.profile_id}/`;
        method = "GET";
        break;
      case "full_genome_download":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file/full-genome-download/profile/${bodyData?.profile_id}/`;
        method = "GET";
        break;
      case "genome_file_job_list":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file-job/`;
        if (bodyData?.profile_ids) {
          const params = new URLSearchParams();
          bodyData.profile_ids.forEach((id: string) => {
            params.append('profile_id', id);
          });
          targetUrl += `?${params.toString()}`;
        }
        method = "GET";
        break;
      case "genome_file_job_get":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file-job/${bodyData?.id}/`;
        method = "GET";
        break;
      case "genome_file_job_create":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file-job/`;
        method = "POST";
        body = JSON.stringify(bodyData);
        break;
      case "genome_file_list":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file/`;
        if (bodyData) {
          const params = new URLSearchParams();
          Object.entries(bodyData).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== '') {
              if (Array.isArray(value)) {
                value.forEach((v) => params.append(key, String(v)));
              } else {
                params.append(key, String(value));
              }
            }
          });
          if (params.toString()) {
            targetUrl += `?${params.toString()}`;
          }
        }
        method = "GET";
        break;
      case "genome_file_get":
        targetUrl = `${SELFDECODE_API_BASE_URL}/genome-file/${bodyData?.id}/`;
        method = "GET";
        break;
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    console.log('Fetching:', { targetUrl, method });

    const authHeaders = await getAuthHeaders();
    const response = await fetch(targetUrl, {
      method,
      headers: authHeaders,
      body: body || undefined,
    });

    const responseData = await response.text();

    console.log('SelfDecode response:', {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      headers: Object.fromEntries(response.headers.entries()),
      body: responseData,
    });

    let jsonData;
    try {
      jsonData = JSON.parse(responseData);
    } catch {
      jsonData = { raw: responseData };
    }

    if (!response.ok) {
      console.error('SelfDecode API error - Full details:', {
        status: response.status,
        statusText: response.statusText,
        data: jsonData,
        requestUrl: targetUrl,
        requestMethod: method,
        requestBody: body,
      });
    }

    return new Response(
      JSON.stringify({
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        data: jsonData,
      }),
      {
        status: response.ok ? 200 : 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("Error in SelfDecode proxy:", error);

    return new Response(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined,
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
