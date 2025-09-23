# MCP Module Code Summary

## Overview
The `browser_use/mcp/` directory provides Model Context Protocol (MCP) integration, enabling browser-use to both expose its capabilities as an MCP server and consume external MCP tools as browser automation actions. This module implements bidirectional MCP integration for extending browser automation capabilities with external services.

## Key Files and Their Purposes

### `server.py` (MCP Server Implementation)
- **Primary Component**: MCP server exposing browser-use capabilities to external MCP clients
- **Core Functionality**:
  - Exposes browser automation tools via MCP protocol for external consumption
  - Provides autonomous agent capabilities as MCP tools
  - Implements direct browser control tools (navigation, clicking, typing, etc.)
  - Offers content extraction and file system operations as MCP tools
- **Key Features**:
  - JSON-RPC protocol compliance for MCP communication
  - Logging configuration for MCP environment (stderr-only to avoid protocol interference)
  - Resource and tool discovery for MCP clients
  - Integration with Claude Desktop and other MCP-compatible clients
- **Usage Patterns**:
  - Standalone MCP server: `uvx browser-use --mcp`
  - Claude Desktop integration via MCP configuration
  - Custom MCP client integration

### `client.py` (MCP Client Integration)
- **Primary Component**: `MCPClient` class - connects to external MCP servers
- **Core Functionality**:
  - Discovers and connects to external MCP servers via stdio protocol
  - Dynamically registers MCP tools as browser-use actions
  - Handles MCP tool execution and result conversion
  - Manages MCP server lifecycle (connect, disconnect, error handling)
- **Key Methods**:
  - `connect()`: Establishes connection to MCP server and discovers tools
  - `register_to_tools()`: Registers discovered MCP tools as browser-use actions
  - `_convert_mcp_tool_to_action()`: Converts MCP tool schema to browser-use action
  - `_execute_mcp_tool()`: Executes MCP tools and converts results to ActionResult
- **Integration Points**:
  - Automatic tool discovery and registration
  - Telemetry integration for MCP usage tracking
  - Error handling and connection management

### `controller.py` (Legacy MCP Tool Wrapper)
- **Component**: `MCPToolWrapper` class - legacy wrapper for MCP tool integration
- **Functionality**:
  - Alternative integration approach for MCP tools
  - Registry-based tool registration
  - Stdio client management for MCP communication
- **Status**: Legacy component, superseded by `MCPClient` for most use cases

### `__main__.py` (MCP Server Entry Point)
- **Functionality**: Command-line entry point for running browser-use as an MCP server
- **Integration**: Connects with `uvx browser-use --mcp` command
- **Configuration**: Sets up proper environment for MCP server operation

## System Integration Architecture

### MCP Server Mode
- **Protocol Compliance**: Full JSON-RPC implementation for MCP communication
- **Tool Exposure**: Exposes browser automation capabilities as standardized MCP tools
- **Resource Management**: Provides access to browser resources and file system via MCP
- **Client Support**: Compatible with Claude Desktop, MCP clients, and custom integrations

### MCP Client Mode
- **Dynamic Discovery**: Automatically discovers available tools from MCP servers
- **Action Registration**: Converts MCP tools to browser-use actions seamlessly
- **Schema Translation**: Translates MCP tool schemas to Pydantic models for type safety
- **Execution Bridge**: Handles execution flow between browser-use and MCP servers

### Bidirectional Integration
- **Server + Client**: Can simultaneously serve browser-use tools and consume external MCP tools
- **Composable Workflows**: Enables complex automation combining browser actions with external services
- **Protocol Abstraction**: Hides MCP protocol complexity from browser automation logic

## Key Design Patterns

### Protocol Bridge Pattern
- **Schema Translation**: Converts between MCP JSON schemas and Pydantic models
- **Result Transformation**: Maps MCP results to browser-use ActionResult format
- **Error Mapping**: Translates MCP errors to browser-use error handling patterns

### Discovery and Registration
- **Dynamic Tool Discovery**: Runtime discovery of available MCP tools
- **Automatic Registration**: Seamless integration of external tools into action registry
- **Lifecycle Management**: Proper connection setup, maintenance, and cleanup

### Stdio Communication
- **Process Management**: Handles MCP server process lifecycle
- **Stream Management**: Manages stdin/stdout communication with MCP servers
- **Async Coordination**: Non-blocking communication with external MCP processes

### Logging Isolation
- **Protocol Compliance**: Ensures logging doesn't interfere with JSON-RPC communication
- **Debug Support**: Provides debugging capabilities while maintaining protocol compliance
- **Error Reporting**: Structured error reporting for MCP communication issues

## MCP Tool Categories

### Browser Automation Tools (Server Mode)
- **Navigation**: URL navigation, tab management, history operations
- **Interaction**: Element clicking, text input, form submission
- **Content Extraction**: Page content analysis and structured data extraction
- **File Operations**: Download management, file uploads, file system access
- **Agent Execution**: Full autonomous agent task execution

### External Tool Integration (Client Mode)
- **File System Tools**: External file system operations via MCP servers
- **Database Tools**: Database connectivity and query execution
- **API Tools**: External API integration and data fetching
- **Analysis Tools**: Data analysis and processing capabilities
- **Communication Tools**: Email, messaging, and notification services

## Configuration and Setup

### Server Configuration
```json
{
  "mcpServers": {
    "browser-use": {
      "command": "uvx",
      "args": ["browser-use[cli]", "--mcp"],
      "env": {
        "OPENAI_API_KEY": "sk-..."
      }
    }
  }
}
```

### Client Configuration
- Programmatic connection to external MCP servers
- Environment variable management for MCP server processes
- Tool discovery and registration configuration
- Error handling and retry policies

## Role in Overall Architecture

The MCP module serves as the **extensibility layer** for browser automation:

1. **External Integration**: Enables integration with external tools and services via MCP protocol
2. **Capability Extension**: Extends browser automation with file systems, databases, APIs, etc.
3. **Interoperability**: Provides standardized interface for tool composition and workflow building
4. **Service Exposure**: Makes browser automation capabilities available to external systems
5. **Protocol Compliance**: Ensures compatibility with MCP ecosystem and Claude Desktop
6. **Composable Automation**: Enables complex workflows combining browser actions with external tools

The MCP module bridges browser-use with the broader MCP ecosystem, enabling sophisticated automation workflows that combine web browsing with external data sources, APIs, and services through a standardized protocol interface.