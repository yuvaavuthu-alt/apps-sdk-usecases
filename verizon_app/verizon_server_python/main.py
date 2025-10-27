"""Verizon app MCP server implemented with the Python FastMCP helper.

The server exposes widget-backed tools that render Verizon UI components for
mobile plans, store locations, phones, and coverage maps. Each handler returns
the HTML shell via an MCP resource and echoes the input data as structured
content so the ChatGPT client can hydrate the widget."""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

import mcp.types as types
from mcp.server.fastmcp import FastMCP
from pydantic import BaseModel, ConfigDict, Field, ValidationError

# Import data
from .data import plans, stores, phones


@dataclass(frozen=True)
class VerizonWidget:
    identifier: str
    title: str
    template_uri: str
    invoking: str
    invoked: str
    html: str
    response_text: str


ASSETS_DIR = Path(__file__).resolve().parent.parent / "assets"


@lru_cache(maxsize=None)
def _load_widget_html(component_name: str) -> str:
    html_path = ASSETS_DIR / f"{component_name}.html"
    if html_path.exists():
        return html_path.read_text(encoding="utf8")

    fallback_candidates = sorted(ASSETS_DIR.glob(f"{component_name}-*.html"))
    if fallback_candidates:
        return fallback_candidates[-1].read_text(encoding="utf8")

    raise FileNotFoundError(
        f'Widget HTML for "{component_name}" not found in {ASSETS_DIR}. '
        "Run `pnpm run build` to generate the assets before starting the server."
    )


widgets: List[VerizonWidget] = [
    VerizonWidget(
        identifier="verizon-plans",
        title="Show Mobile Plans",
        template_uri="ui://widget/verizon-plans.html",
        invoking="Loading mobile plans",
        invoked="Mobile plans loaded",
        html=_load_widget_html("verizon-plans"),
        response_text="Here are the available Verizon mobile plans.",
    ),
    VerizonWidget(
        identifier="verizon-stores",
        title="Find Store Locations",
        template_uri="ui://widget/verizon-stores.html",
        invoking="Finding nearby stores",
        invoked="Store locations found",
        html=_load_widget_html("verizon-stores"),
        response_text="Found Verizon store locations near you.",
    ),
    VerizonWidget(
        identifier="verizon-phones",
        title="Browse Phones",
        template_uri="ui://widget/verizon-phones.html",
        invoking="Loading phone catalog",
        invoked="Phone catalog loaded",
        html=_load_widget_html("verizon-phones"),
        response_text="Here are the latest Verizon phones.",
    ),
    VerizonWidget(
        identifier="verizon-coverage",
        title="Check Coverage",
        template_uri="ui://widget/verizon-coverage.html",
        invoking="Checking network coverage",
        invoked="Coverage information loaded",
        html=_load_widget_html("verizon-coverage"),
        response_text="Network coverage information for your location.",
    ),
]


MIME_TYPE = "text/html+skybridge"


WIDGETS_BY_ID: Dict[str, VerizonWidget] = {
    widget.identifier: widget for widget in widgets
}
WIDGETS_BY_URI: Dict[str, VerizonWidget] = {
    widget.template_uri: widget for widget in widgets
}


# Input schemas for each tool
class PlansInput(BaseModel):
    """Schema for mobile plans tool."""

    location: str = Field(
        default="your area",
        description="User's location (city, state, or zip code)",
    )

    model_config = ConfigDict(populate_by_name=True, extra="forbid")


class StoresInput(BaseModel):
    """Schema for store locations tool."""

    zip_code: str | None = Field(
        None,
        alias="zipCode",
        description="ZIP code to search near",
    )
    city: str | None = Field(
        None,
        description="City name to search in",
    )
    limit: int = Field(
        default=5,
        description="Maximum number of stores to return",
    )

    model_config = ConfigDict(populate_by_name=True, extra="forbid")


class PhonesInput(BaseModel):
    """Schema for phones tool."""

    category: str = Field(
        default="All Phones",
        description="Phone category",
    )
    manufacturer: str | None = Field(
        None,
        description="Filter by manufacturer (e.g., 'Apple', 'Samsung', 'Google')",
    )
    max_price: int | None = Field(
        None,
        alias="maxPrice",
        description="Maximum price in dollars",
    )

    model_config = ConfigDict(populate_by_name=True, extra="forbid")


class CoverageInput(BaseModel):
    """Schema for coverage tool."""

    location: str = Field(
        ...,
        description="Location to check coverage for",
    )
    zip_code: str | None = Field(
        None,
        alias="zipCode",
        description="ZIP code for more precise coverage data",
    )

    model_config = ConfigDict(populate_by_name=True, extra="forbid")


mcp = FastMCP(
    name="verizon-app",
    stateless_http=True,
)


# Tool input schemas
PLANS_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "location": {
            "type": "string",
            "description": "User's location (city, state, or zip code)",
            "default": "your area",
        }
    },
    "additionalProperties": False,
}

STORES_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "zipCode": {
            "type": "string",
            "description": "ZIP code to search near",
        },
        "city": {
            "type": "string",
            "description": "City name to search in",
        },
        "limit": {
            "type": "integer",
            "description": "Maximum number of stores to return",
            "default": 5,
        },
    },
    "additionalProperties": False,
}

PHONES_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "category": {
            "type": "string",
            "description": "Phone category",
            "default": "All Phones",
        },
        "manufacturer": {
            "type": "string",
            "description": "Filter by manufacturer (e.g., 'Apple', 'Samsung', 'Google')",
        },
        "maxPrice": {
            "type": "integer",
            "description": "Maximum price in dollars",
        },
    },
    "additionalProperties": False,
}

COVERAGE_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "location": {
            "type": "string",
            "description": "Location to check coverage for",
        },
        "zipCode": {
            "type": "string",
            "description": "ZIP code for more precise coverage data",
        },
    },
    "required": ["location"],
    "additionalProperties": False,
}


def _resource_description(widget: VerizonWidget) -> str:
    return f"{widget.title} widget markup"


def _tool_meta(widget: VerizonWidget) -> Dict[str, Any]:
    return {
        "openai/outputTemplate": widget.template_uri,
        "openai/toolInvocation/invoking": widget.invoking,
        "openai/toolInvocation/invoked": widget.invoked,
        "openai/widgetAccessible": True,
        "openai/resultCanProduceWidget": True,
    }


# def _embedded_widget_resource(widget: VerizonWidget) -> types.EmbeddedResource:
#     return types.EmbeddedResource(
#         type="resource",
#         resource=types.TextResourceContents(
#             uri=widget.template_uri,
#             mimeType=MIME_TYPE,
#             text=widget.html,
#             title=widget.title,
#         ),
#     )
def _embedded_widget_resource(widget: VerizonWidget, structured_content: dict) -> types.EmbeddedResource:
    # Get the HTML template
    html = widget.html
    
    # Inject the structured content into the HTML
    import json
    
    # Create a script tag with the data
    data_script = f"""
    <script>
        window.__{widget.identifier.upper().replace('-', '_')}_DATA__ = {json.dumps(structured_content)};
    </script>
    """
    
    # Insert the data script before the closing body tag
    html = html.replace("</body>", f"{data_script}</body>")
    
    return types.EmbeddedResource(
        type="resource",
        resource=types.TextResourceContents(
            uri=widget.template_uri,
            mimeType=MIME_TYPE,
            text=html,
            title=widget.title,
        ),
    )


@mcp._mcp_server.list_tools()
async def _list_tools() -> List[types.Tool]:
    tool_schemas = {
        "verizon-plans": PLANS_SCHEMA,
        "verizon-stores": STORES_SCHEMA,
        "verizon-phones": PHONES_SCHEMA,
        "verizon-coverage": COVERAGE_SCHEMA,
    }
    
    return [
        types.Tool(
            name=widget.identifier,
            title=widget.title,
            description=widget.title,
            inputSchema=deepcopy(tool_schemas[widget.identifier]),
            _meta=_tool_meta(widget),
            annotations={
                "destructiveHint": False,
                "openWorldHint": False,
                "readOnlyHint": True,
            },
        )
        for widget in widgets
    ]


@mcp._mcp_server.list_resources()
async def _list_resources() -> List[types.Resource]:
    return [
        types.Resource(
            name=widget.title,
            title=widget.title,
            uri=widget.template_uri,
            description=_resource_description(widget),
            mimeType=MIME_TYPE,
            _meta=_tool_meta(widget),
        )
        for widget in widgets
    ]


@mcp._mcp_server.list_resource_templates()
async def _list_resource_templates() -> List[types.ResourceTemplate]:
    return [
        types.ResourceTemplate(
            name=widget.title,
            title=widget.title,
            uriTemplate=widget.template_uri,
            description=_resource_description(widget),
            mimeType=MIME_TYPE,
            _meta=_tool_meta(widget),
        )
        for widget in widgets
    ]


async def _handle_read_resource(req: types.ReadResourceRequest) -> types.ServerResult:
    widget = WIDGETS_BY_URI.get(str(req.params.uri))
    if widget is None:
        return types.ServerResult(
            types.ReadResourceResult(
                contents=[],
                _meta={"error": f"Unknown resource: {req.params.uri}"},
            )
        )

    contents = [
        types.TextResourceContents(
            uri=widget.template_uri,
            mimeType=MIME_TYPE,
            text=widget.html,
            _meta=_tool_meta(widget),
        )
    ]

    return types.ServerResult(types.ReadResourceResult(contents=contents))


# async def _call_tool_request(req: types.CallToolRequest) -> types.ServerResult:
#     widget = WIDGETS_BY_ID.get(req.params.name)
#     if widget is None:
#         return types.ServerResult(
#             types.CallToolResult(
#                 content=[
#                     types.TextContent(
#                         type="text",
#                         text=f"Unknown tool: {req.params.name}",
#                     )
#                 ],
#                 isError=True,
#             )
#         )

#     arguments = req.params.arguments or {}
    
#     # Parse and validate input based on tool type
#     try:
#         if widget.identifier == "verizon-plans":
#             payload = PlansInput.model_validate(arguments)
#             structured_content = {"location": payload.location, "plans": plans.MOBILE_PLANS}
            
#         elif widget.identifier == "verizon-stores":
#             payload = StoresInput.model_validate(arguments)
#             location_query = payload.zip_code or payload.city or "your area"
#             filtered_stores = stores.STORE_LOCATIONS[:payload.limit]
#             structured_content = {
#                 "location": location_query,
#                 "stores": filtered_stores,
#             }
            
#         elif widget.identifier == "verizon-phones":
#             payload = PhonesInput.model_validate(arguments)
#             filtered_phones = phones.PHONE_CATALOG.copy()
            
#             if payload.manufacturer:
#                 filtered_phones = [
#                     p for p in filtered_phones
#                     if p["manufacturer"].lower() == payload.manufacturer.lower()
#                 ]
            
#             if payload.max_price:
#                 filtered_phones = [p for p in filtered_phones if p["price"] <= payload.max_price]
            
#             structured_content = {
#                 "category": payload.category,
#                 "phones": filtered_phones,
#             }
            
#         elif widget.identifier == "verizon-coverage":
#             payload = CoverageInput.model_validate(arguments)
#             structured_content = {
#                 "location": payload.location,
#                 "zipCode": payload.zip_code,
#                 "data": {
#                     "location": payload.location,
#                     "network": "5G Ultra Wideband",
#                     "signalStrength": 4,
#                     "speed5G": True,
#                     "downloadSpeed": "2.5 Gbps",
#                     "uploadSpeed": "250 Mbps",
#                     "coverage": [
#                         {"type": "5G Ultra Wideband", "quality": "excellent"},
#                         {"type": "5G Nationwide", "quality": "excellent"},
#                         {"type": "4G LTE", "quality": "excellent"},
#                         {"type": "Indoor Coverage", "quality": "good"},
#                     ],
#                 },
#             }
#         else:
#             structured_content = {}
            
#     except ValidationError as exc:
#         return types.ServerResult(
#             types.CallToolResult(
#                 content=[
#                     types.TextContent(
#                         type="text",
#                         text=f"Input validation error: {exc.errors()}",
#                     )
#                 ],
#                 isError=True,
#             )
#         )

#     # widget_resource = _embedded_widget_resource(widget)
#     widget_resource = _embedded_widget_resource(widget, structured_content)
#     meta: Dict[str, Any] = {
#         "openai.com/widget": widget_resource.model_dump(mode="json"),
#         "openai/outputTemplate": widget.template_uri,
#         "openai/toolInvocation/invoking": widget.invoking,
#         "openai/toolInvocation/invoked": widget.invoked,
#         "openai/widgetAccessible": True,
#         "openai/resultCanProduceWidget": True,
#     }

#     return types.ServerResult(
#         types.CallToolResult(
#             content=[
#                 types.TextContent(
#                     type="text",
#                     text=widget.response_text,
#                 )
#             ],
#             structuredContent=structured_content,
#             _meta=meta,
#         )
#     )
async def _call_tool_request(req: types.CallToolRequest) -> types.ServerResult:
    widget = WIDGETS_BY_ID.get(req.params.name)
    if widget is None:
        return types.ServerResult(
            types.CallToolResult(
                content=[
                    types.TextContent(
                        type="text",
                        text=f"Unknown tool: {req.params.name}",
                    )
                ],
                isError=True,
            )
        )

    arguments = req.params.arguments or {}
    
    # Parse and validate input based on tool type
    try:
        if widget.identifier == "verizon-plans":
            payload = PlansInput.model_validate(arguments)
            structured_content = {"location": payload.location, "plans": plans.MOBILE_PLANS}
            
        elif widget.identifier == "verizon-stores":
            payload = StoresInput.model_validate(arguments)
            location_query = payload.zip_code or payload.city or "your area"
            filtered_stores = stores.STORE_LOCATIONS[:payload.limit]
            structured_content = {
                "location": location_query,
                "stores": filtered_stores,
            }
            
        elif widget.identifier == "verizon-phones":
            payload = PhonesInput.model_validate(arguments)
            filtered_phones = phones.PHONE_CATALOG.copy()
            
            if payload.manufacturer:
                filtered_phones = [
                    p for p in filtered_phones
                    if p["manufacturer"].lower() == payload.manufacturer.lower()
                ]
            
            if payload.max_price:
                filtered_phones = [p for p in filtered_phones if p["price"] <= payload.max_price]
            
            structured_content = {
                "category": payload.category,
                "phones": filtered_phones,
            }
            
        elif widget.identifier == "verizon-coverage":
            payload = CoverageInput.model_validate(arguments)
            structured_content = {
                "location": payload.location,
                "zipCode": payload.zip_code,
                "data": {
                    "location": payload.location,
                    "network": "5G Ultra Wideband",
                    "signalStrength": 4,
                    "speed5G": True,
                    "downloadSpeed": "2.5 Gbps",
                    "uploadSpeed": "250 Mbps",
                    "coverage": [
                        {"type": "5G Ultra Wideband", "quality": "excellent"},
                        {"type": "5G Nationwide", "quality": "excellent"},
                        {"type": "4G LTE", "quality": "excellent"},
                        {"type": "Indoor Coverage", "quality": "good"},
                    ],
                },
            }
        else:
            structured_content = {}
            
    except ValidationError as exc:
        return types.ServerResult(
            types.CallToolResult(
                content=[
                    types.TextContent(
                        type="text",
                        text=f"Input validation error: {exc.errors()}",
                    )
                ],
                isError=True,
            )
        )

    # Pass structured_content to the function
    widget_resource = _embedded_widget_resource(widget, structured_content)
    meta: Dict[str, Any] = {
        "openai.com/widget": widget_resource.model_dump(mode="json"),
        "openai/outputTemplate": widget.template_uri,
        "openai/toolInvocation/invoking": widget.invoking,
        "openai/toolInvocation/invoked": widget.invoked,
        "openai/widgetAccessible": True,
        "openai/resultCanProduceWidget": True,
    }

    return types.ServerResult(
        types.CallToolResult(
            content=[
                types.TextContent(
                    type="text",
                    text=widget.response_text,
                )
            ],
            structuredContent=structured_content,
            _meta=meta,
        )
    )


mcp._mcp_server.request_handlers[types.CallToolRequest] = _call_tool_request
mcp._mcp_server.request_handlers[types.ReadResourceRequest] = _handle_read_resource


app = mcp.streamable_http_app()

try:
    from starlette.middleware.cors import CORSMiddleware

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
        allow_credentials=False,
    )
except Exception:
    pass


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000)
