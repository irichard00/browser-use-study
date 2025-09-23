# Tokens Module Code Summary

## Overview
The `browser_use/tokens/` directory provides comprehensive token usage tracking and cost calculation for LLM interactions during browser automation. This module automatically monitors token consumption across different LLM providers, calculates associated costs, and provides detailed usage analytics for optimization and budgeting purposes.

## Key Files and Their Purposes

### `service.py` (Core Token Tracking Service)
- **Primary Component**: `TokenCost` class - central token usage and cost tracking service
- **Core Functionality**:
  - Automatic token usage tracking by wrapping LLM instances
  - Real-time cost calculation using LiteLLM pricing data
  - Comprehensive usage history and analytics
  - Pricing data caching with automatic updates
  - Detailed logging with token breakdown and cost analysis
- **Key Methods**:
  - `register_llm()`: Wraps LLM instances to automatically track token usage
  - `calculate_cost()`: Calculates costs based on token usage and current pricing
  - `get_usage_summary()`: Comprehensive usage analytics across models and time periods
  - `log_usage_summary()`: Formatted logging with color-coded token and cost breakdowns
- **Pricing Integration**:
  - Fetches pricing data from LiteLLM GitHub repository
  - Caches pricing data locally with timestamp validation
  - Supports provider-specific pricing models (input/output tokens, cache costs)
  - Automatic pricing data refresh with fallback handling

### `views.py` (Data Models and Usage Tracking)
- **Core Models**:
  - `TokenUsageEntry`: Individual token usage record with timestamp and model information
  - `TokenCostCalculated`: Detailed cost breakdown including cache optimization costs
  - `ModelPricing`: Pricing information per model (input/output costs, cache rates)
  - `UsageSummary`: Comprehensive usage and cost summary across models and time periods
  - `ModelUsageStats`: Per-model statistics including averages and total costs
- **Cache Optimization Support**:
  - Tracks cached token usage for providers that support it (Anthropic)
  - Separates cache creation costs from cache read costs
  - Calculates savings from message caching strategies

## System Integration Architecture

### LLM Provider Integration
- **Automatic Wrapping**: Transparently wraps LLM `ainvoke` methods to track usage
- **Provider Agnostic**: Works with all LLM providers (OpenAI, Anthropic, Google, etc.)
- **Non-Intrusive**: Maintains original LLM behavior while adding tracking
- **Instance Management**: Tracks individual LLM instances to avoid double-registration

### Pricing Data Management
- **External Data Source**: Fetches current pricing from LiteLLM's curated pricing database
- **Local Caching**: Caches pricing data locally with configurable TTL (1 day default)
- **Automatic Updates**: Refreshes pricing data when cache expires
- **Fallback Handling**: Graceful degradation when pricing data unavailable
- **Multiple Cache Files**: Maintains multiple cache files with timestamp-based naming

### Usage Analytics and Reporting
- **Real-Time Tracking**: Immediate token usage recording after each LLM call
- **Historical Analysis**: Comprehensive usage history with filtering capabilities
- **Cost Breakdown**: Detailed cost analysis including cache optimization savings
- **Multi-Model Support**: Aggregated analytics across different LLM providers
- **Time-Based Filtering**: Usage analysis for specific time periods

## Key Design Patterns

### Decorator Pattern
- **LLM Wrapping**: Transparently enhances LLM instances with usage tracking
- **Original Behavior Preservation**: Maintains all original LLM functionality
- **Async Support**: Properly handles async LLM method calls
- **Type Safety**: Preserves type information for wrapped methods

### Observer Pattern
- **Usage Recording**: Automatically captures token usage without explicit calls
- **Event-Driven Logging**: Asynchronous logging of usage statistics
- **Non-Blocking Tracking**: Usage tracking doesn't impact LLM call performance

### Cache Management
- **Timestamp-Based Validation**: Automatic cache invalidation based on age
- **Multiple Cache Strategy**: Maintains multiple cache files for redundancy
- **Lazy Loading**: Loads pricing data only when cost calculation is enabled
- **Background Refresh**: Non-blocking pricing data updates

### Cost Calculation Strategy
- **Provider-Specific Pricing**: Handles different pricing models across LLM providers
- **Cache Optimization**: Accounts for cached token costs (Anthropic's message caching)
- **Granular Breakdown**: Separates input, output, and cache-related costs
- **Real-Time Calculation**: On-the-fly cost calculation using current pricing data

## Token Usage Categories

### Input Token Tracking
- **New Tokens**: Fresh tokens processed for the first time
- **Cached Tokens**: Previously cached tokens (significant cost savings)
- **Cache Creation**: Tokens used to create new cache entries
- **Total Input**: Comprehensive input token accounting

### Output Token Tracking
- **Completion Tokens**: Tokens generated by the LLM
- **Structured Output**: Tokens used for structured data generation
- **Tool Calling**: Tokens for function/tool calling operations

### Cost Categories
- **Input Costs**: Variable costs based on input token types
- **Output Costs**: Generation costs for model outputs
- **Cache Costs**: Specialized pricing for cached content
- **Total Costs**: Comprehensive cost accounting per interaction

## Advanced Features

### Cache Optimization Analysis
- **Cache Hit Tracking**: Monitors effectiveness of message caching strategies
- **Cost Savings Calculation**: Quantifies savings from cache utilization
- **Cache Strategy Optimization**: Insights for improving cache hit rates
- **Provider Comparison**: Cache efficiency across different providers

### Usage Analytics
- **Per-Model Statistics**: Detailed breakdown by LLM model
- **Time-Based Analysis**: Usage patterns over different time periods
- **Cost Trends**: Historical cost analysis and trend identification
- **Performance Metrics**: Average tokens per call and efficiency metrics

### Logging and Visualization
- **Color-Coded Logging**: Visual token usage and cost breakdown
- **Emoji Indicators**: Clear visual separation of token types (🆕 new, 💾 cached, etc.)
- **Formatted Output**: Human-readable usage summaries
- **Debug Integration**: Detailed logging for troubleshooting and optimization

## Configuration Options

### Cost Tracking Control
- **Environment Variable**: `BROWSER_USE_CALCULATE_COST=true` for automatic cost tracking
- **Runtime Configuration**: Enable/disable cost calculation programmatically
- **Selective Tracking**: Choose which models to track for cost analysis

### Cache Management
- **Cache Duration**: Configurable pricing data cache lifetime
- **Cache Location**: XDG-compliant cache directory placement
- **Cache Cleanup**: Automatic cleanup of old cache files
- **Manual Refresh**: Force refresh of pricing data when needed

## Role in Overall Architecture

The Tokens module serves as the **cost management and analytics layer** for browser automation:

1. **Cost Visibility**: Provides clear visibility into LLM usage costs during automation
2. **Budget Management**: Enables cost tracking and budget control for automation projects
3. **Optimization Insights**: Identifies opportunities for cost optimization through usage analysis
4. **Provider Comparison**: Enables informed decisions about LLM provider selection
5. **Performance Monitoring**: Tracks token efficiency and model performance
6. **Cache Strategy**: Optimizes costs through intelligent message caching strategies

The Tokens module ensures that browser automation projects can be run with full cost transparency and optimization, providing the data needed for efficient resource management and budget planning in production automation workflows.