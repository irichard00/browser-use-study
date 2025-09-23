# Actor Module Code Summary

## Overview
The `browser_use/actor/` directory provides low-level, direct browser interaction capabilities through Chrome DevTools Protocol (CDP). This module offers fine-grained control over browser elements, mouse operations, and page-level interactions, serving as the foundational layer for programmatic browser control.

## Key Files and Their Purposes

### `page.py` (Page-Level Operations)
- **Primary Component**: `Page` class - represents a browser tab or iframe for direct manipulation
- **Core Functionality**:
  - CDP session management for specific browser targets
  - Page-level operations (reload, navigation, screenshot capture)
  - Session initialization and domain enabling for CDP operations
  - Integration with DOM service for content extraction and manipulation
  - Mouse and element interaction coordination
- **Key Methods**:
  - `_ensure_session()`: Establishes CDP session and enables necessary domains
  - `reload()`: Page refresh functionality
  - `get_element()`: Element factory method for DOM element operations
  - `mouse` property: Access to mouse interaction interface
- **Session Management**:
  - Automatic CDP session attachment to browser targets
  - Domain enabling (Page, DOM, Runtime, Network) for full functionality
  - Session ID management for target-specific operations

### `element.py` (Element-Level Operations)
- **Primary Component**: `Element` class - direct DOM element manipulation
- **Core Functionality**:
  - Element identification using Backend Node IDs for reliable targeting
  - Direct element interaction (clicking, typing, attribute retrieval)
  - Bounding box calculation and element positioning
  - Element state inspection and modification
  - Modifier key support for complex interactions
- **Key Methods**:
  - `click()`: Advanced clicking with modifier keys and click count support
  - `_get_node_id()`: Converts backend node ID to DOM node ID for CDP operations
  - `_get_remote_object_id()`: Retrieves remote object ID for JavaScript evaluation
  - Bounding box and position calculation methods
- **Data Models**:
  - `ElementInfo`: Complete element information including attributes and geometry
  - `BoundingBox`: Element positioning and size data
  - `Position`: 2D coordinate representation

### `mouse.py` (Mouse Operations)
- **Primary Component**: `Mouse` class - low-level mouse interaction
- **Core Functionality**:
  - Precise coordinate-based mouse operations
  - Mouse button control (left, right, middle) with multi-click support
  - Mouse press and release events for complex interaction patterns
  - Scroll gesture synthesis for page navigation
  - Modifier key integration for advanced interactions
- **Key Methods**:
  - `click()`: Coordinate-based clicking with button and count specification
  - `down()`/`up()`: Separate mouse press and release for drag operations
  - Mouse movement and gesture synthesis
- **Advanced Features**:
  - Support for different mouse buttons and click counts
  - Modifier key combinations for shortcuts
  - Precise coordinate targeting for pixel-perfect interactions

## System Integration Architecture

### CDP Integration Layer
- **Direct CDP Access**: Utilizes `cdp-use` for typed CDP protocol communication
- **Session Management**: Handles CDP session lifecycle for multi-target operations
- **Domain Coordination**: Enables necessary CDP domains (DOM, Page, Input, etc.)
- **Target Isolation**: Separate sessions for different browser targets (tabs, iframes)

### Browser Session Coordination
- **Session Sharing**: Integrates with `BrowserSession` for connection management
- **Event Coordination**: Works with browser watchdog services through shared session
- **State Synchronization**: Maintains consistency with higher-level browser state
- **Resource Management**: Efficient CDP session reuse and cleanup

### DOM Service Integration
- **Element Resolution**: Converts between different element identification schemes
- **State Querying**: Accesses element attributes, properties, and computed styles
- **Tree Navigation**: DOM tree traversal and element relationship querying
- **Content Extraction**: Text content and structured data extraction from elements

## Key Design Patterns

### Command Pattern
- **Operation Encapsulation**: Each action (click, type, scroll) is encapsulated as a command
- **Parameter Validation**: Type-safe parameter handling for CDP operations
- **Error Handling**: Consistent error handling across all actor operations
- **Async Coordination**: Proper async/await patterns for CDP communication

### Factory Pattern
- **Element Creation**: Page factory methods for creating Element instances
- **Mouse Interface**: Page-level mouse interface creation and management
- **Session Management**: Automatic session creation when needed
- **Resource Initialization**: Lazy initialization of expensive resources

### Adapter Pattern
- **CDP Abstraction**: Adapts raw CDP protocol to higher-level Python interfaces
- **Coordinate Translation**: Converts between different coordinate systems
- **Event Translation**: Maps CDP events to Python method calls
- **Type Safety**: Provides typed interfaces over raw CDP JSON

### State Management
- **Session Caching**: Efficient CDP session reuse across operations
- **Element Caching**: Maintains element references for repeated operations
- **Connection Pooling**: Shared CDP connections across actor instances

## Low-Level Operation Categories

### Element Targeting
- **Backend Node ID**: Primary element identification using stable backend IDs
- **DOM Node ID**: Translation to frontend node IDs for CDP operations
- **Remote Object ID**: JavaScript object references for script execution
- **Coordinate Targeting**: Pixel-perfect element positioning

### Mouse Interactions
- **Click Operations**: Single and multi-click with modifier key support
- **Drag Operations**: Mouse press, move, and release for drag-and-drop
- **Scroll Operations**: Gesture synthesis for page and element scrolling
- **Hover Operations**: Mouse movement for hover state activation

### Page Operations
- **Navigation Control**: Direct page navigation and history management
- **Content Capture**: Screenshot and content extraction capabilities
- **State Inspection**: Page load state and document readiness checking
- **Frame Management**: Iframe and nested frame interaction support

### Element Operations
- **Attribute Access**: Reading and writing element attributes and properties
- **Content Manipulation**: Text content modification and form field interaction
- **Style Information**: Computed style and layout information access
- **Event Simulation**: Synthetic event dispatch for complex interactions

## Advanced Features

### Multi-Target Support
- **Tab Management**: Separate actor instances for different browser tabs
- **Iframe Support**: Nested frame interaction with separate CDP sessions
- **Popup Handling**: Cross-origin popup window interaction capabilities
- **Context Isolation**: Isolated execution contexts for security and reliability

### Precision Control
- **Pixel-Perfect Targeting**: Exact coordinate-based interactions
- **Timing Control**: Precise timing for mouse and keyboard events
- **Event Sequencing**: Complex interaction sequences with proper ordering
- **State Verification**: Element state validation before and after operations

### Error Recovery
- **Element Staleness**: Handling of dynamic DOM changes and element recreation
- **Session Recovery**: Automatic session reestablishment on connection loss
- **Retry Logic**: Built-in retry mechanisms for transient CDP errors
- **Graceful Degradation**: Fallback strategies when advanced features unavailable

## Role in Overall Architecture

The Actor module serves as the **direct manipulation layer** for browser automation:

1. **Low-Level Control**: Provides precise, programmatic control over browser elements and interactions
2. **CDP Foundation**: Forms the foundation for higher-level automation by wrapping CDP operations
3. **Element Targeting**: Enables reliable element identification and interaction in dynamic web applications
4. **Performance Optimization**: Direct CDP access minimizes overhead for repetitive operations
5. **Platform Abstraction**: Abstracts browser differences through consistent CDP interface
6. **Integration Bridge**: Connects high-level agent decisions with low-level browser operations

The Actor module enables sophisticated browser automation by providing the precise, low-level control necessary for reliable interaction with complex web applications, while maintaining the type safety and error handling required for production automation systems.