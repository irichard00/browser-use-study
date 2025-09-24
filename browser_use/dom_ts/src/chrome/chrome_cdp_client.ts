/**
 * Chrome Debugger API Client - Uses chrome.debugger API for CDP access
 *
 * This module uses Chrome Extension APIs to access Chrome DevTools Protocol
 * for advanced DOM operations without needing WebSocket connections.
 *
 * Required permissions in manifest.json:
 * - "debugger"
 * - "tabs"
 * - "activeTab"
 */

/// <reference types="chrome"/>

import { REQUIRED_COMPUTED_STYLES } from '../enhanced_snapshot';

export interface ChromeCDPTarget {
	tabId: number;
	targetId?: string;
}

export interface ChromeCDPClientOptions {
	autoAttach?: boolean;
	debuggerVersion?: string;
}

export class ChromeCDPClient {
	private attachedTargets: Map<number, ChromeCDPTarget> = new Map();
	private debuggerVersion: string;
	private isInitialized: boolean = false;

	constructor(options: ChromeCDPClientOptions = {}) {
		this.debuggerVersion = options.debuggerVersion || '1.3';
	}

	/**
	 * Initialize and check if Chrome APIs are available
	 */
	async initialize(): Promise<void> {
		if (this.isInitialized) {
			return;
		}

		// Check if Chrome APIs are available
		if (typeof chrome === 'undefined' || !chrome.debugger) {
			throw new Error('Chrome Debugger API is not available. This must run in a Chrome extension context.');
		}

		// Check permissions
		const permissions = await this.checkPermissions();
		if (!permissions.hasDebugger) {
			throw new Error('Missing required "debugger" permission in manifest.json');
		}

		this.isInitialized = true;
	}

	/**
	 * Check if required permissions are granted
	 */
	private async checkPermissions(): Promise<{ hasDebugger: boolean; hasTabs: boolean }> {
		return new Promise((resolve) => {
			if (!chrome.permissions) {
				// Running in content script or limited context
				resolve({ hasDebugger: false, hasTabs: false });
				return;
			}

			chrome.permissions.contains({
				permissions: ['debugger', 'tabs']
			}, (result) => {
				resolve({
					hasDebugger: result,
					hasTabs: result
				});
			});
		});
	}

	/**
	 * Attach debugger to a tab
	 */
	async attachToTab(tabId: number): Promise<void> {
		await this.initialize();

		if (this.attachedTargets.has(tabId)) {
			return; // Already attached
		}

		return new Promise((resolve, reject) => {
			chrome.debugger.attach({ tabId }, this.debuggerVersion, () => {
				if (chrome.runtime.lastError) {
					reject(new Error(chrome.runtime.lastError.message));
				} else {
					this.attachedTargets.set(tabId, { tabId });
					resolve();
				}
			});
		});
	}

	/**
	 * Detach debugger from a tab
	 */
	async detachFromTab(tabId: number): Promise<void> {
		if (!this.attachedTargets.has(tabId)) {
			return; // Not attached
		}

		return new Promise((resolve, reject) => {
			chrome.debugger.detach({ tabId }, () => {
				if (chrome.runtime.lastError) {
					reject(new Error(chrome.runtime.lastError.message));
				} else {
					this.attachedTargets.delete(tabId);
					resolve();
				}
			});
		});
	}

	/**
	 * Send a CDP command to a tab
	 */
	private async sendCommand<T = any>(
		tabId: number,
		method: string,
		params?: any
	): Promise<T> {
		// Ensure attached
		if (!this.attachedTargets.has(tabId)) {
			await this.attachToTab(tabId);
		}

		return new Promise((resolve, reject) => {
			chrome.debugger.sendCommand(
				{ tabId },
				method,
				params || {},
				(result) => {
					if (chrome.runtime.lastError) {
						reject(new Error(chrome.runtime.lastError.message));
					} else {
						resolve(result as T);
					}
				}
			);
		});
	}

	/**
	 * Get the active tab
	 */
	async getActiveTab(): Promise<chrome.tabs.Tab> {
		return new Promise((resolve, reject) => {
			chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
				if (chrome.runtime.lastError) {
					reject(new Error(chrome.runtime.lastError.message));
				} else if (tabs.length === 0) {
					reject(new Error('No active tab found'));
				} else {
					resolve(tabs[0]);
				}
			});
		});
	}

	/**
	 * Get DOM tree via Chrome Debugger API
	 */
	async getDOMTree(tabId: number): Promise<any> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Get the document
		return await this.sendCommand(tabId, 'DOM.getDocument', {
			depth: -1,
			pierce: true, // Include shadow DOM
		});
	}

	/**
	 * Get accessibility tree via Chrome Debugger API
	 */
	async getAccessibilityTree(tabId: number): Promise<any> {
		// Enable Accessibility domain
		await this.sendCommand(tabId, 'Accessibility.enable');

		// Get full AX tree
		return await this.sendCommand(tabId, 'Accessibility.getFullAXTree', {
			depth: -1,
		});
	}

	/**
	 * Capture DOM snapshot with layout information
	 */
	async captureSnapshot(
		tabId: number,
		includePaintOrder: boolean = true
	): Promise<any> {
		// Enable DOMSnapshot domain
		await this.sendCommand(tabId, 'DOMSnapshot.enable');

		// Capture snapshot with all required information
		return await this.sendCommand(tabId, 'DOMSnapshot.captureSnapshot', {
			computedStyles: REQUIRED_COMPUTED_STYLES,
			includePaintOrder: includePaintOrder,
			includeDOMRects: true,
			includeClientRects: true,
			includeBlendedBackgroundColors: false,
			includeTextColorOpacities: false,
		});
	}

	/**
	 * Get layout metrics
	 */
	async getLayoutMetrics(tabId: number): Promise<any> {
		// Enable Page domain
		await this.sendCommand(tabId, 'Page.enable');

		// Get layout metrics
		return await this.sendCommand(tabId, 'Page.getLayoutMetrics');
	}

	/**
	 * Get all frames in the page
	 */
	async getFrameTree(tabId: number): Promise<any> {
		// Enable Page domain
		await this.sendCommand(tabId, 'Page.enable');

		// Get frame tree
		return await this.sendCommand(tabId, 'Page.getFrameTree');
	}

	/**
	 * Execute JavaScript in the page
	 */
	async evaluate(tabId: number, expression: string): Promise<any> {
		// Enable Runtime domain
		await this.sendCommand(tabId, 'Runtime.enable');

		// Evaluate expression
		const result = await this.sendCommand(tabId, 'Runtime.evaluate', {
			expression: expression,
			returnByValue: true,
			awaitPromise: true,
		});

		if (result.exceptionDetails) {
			throw new Error(result.exceptionDetails.text || 'Evaluation failed');
		}

		return result.result?.value;
	}

	/**
	 * Click an element at specific coordinates
	 */
	async clickElement(tabId: number, x: number, y: number): Promise<void> {
		// Enable Input domain
		await this.sendCommand(tabId, 'Input.enable');

		// Dispatch mouse events
		await this.sendCommand(tabId, 'Input.dispatchMouseEvent', {
			type: 'mousePressed',
			x: x,
			y: y,
			button: 'left',
			clickCount: 1,
		});

		await this.sendCommand(tabId, 'Input.dispatchMouseEvent', {
			type: 'mouseReleased',
			x: x,
			y: y,
			button: 'left',
			clickCount: 1,
		});
	}

	/**
	 * Type text into the focused element
	 */
	async typeText(tabId: number, text: string): Promise<void> {
		// Enable Input domain
		await this.sendCommand(tabId, 'Input.enable');

		// Type each character
		for (const char of text) {
			await this.sendCommand(tabId, 'Input.dispatchKeyEvent', {
				type: 'char',
				text: char,
			});
		}
	}

	/**
	 * Scroll at specific coordinates
	 */
	async scrollElement(
		tabId: number,
		x: number,
		y: number,
		deltaX: number,
		deltaY: number
	): Promise<void> {
		// Enable Input domain
		await this.sendCommand(tabId, 'Input.enable');

		// Dispatch wheel event
		await this.sendCommand(tabId, 'Input.dispatchMouseEvent', {
			type: 'mouseWheel',
			x: x,
			y: y,
			deltaX: deltaX,
			deltaY: deltaY,
		});
	}

	/**
	 * Get node box model
	 */
	async getBoxModel(tabId: number, nodeId: number): Promise<any> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Get box model
		return await this.sendCommand(tabId, 'DOM.getBoxModel', {
			nodeId: nodeId,
		});
	}

	/**
	 * Get node attributes
	 */
	async getAttributes(tabId: number, nodeId: number): Promise<string[]> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Get attributes
		const result = await this.sendCommand(tabId, 'DOM.getAttributes', {
			nodeId: nodeId,
		});

		return result.attributes || [];
	}

	/**
	 * Query selector
	 */
	async querySelector(tabId: number, nodeId: number, selector: string): Promise<number> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Query selector
		const result = await this.sendCommand(tabId, 'DOM.querySelector', {
			nodeId: nodeId,
			selector: selector,
		});

		return result.nodeId;
	}

	/**
	 * Query selector all
	 */
	async querySelectorAll(tabId: number, nodeId: number, selector: string): Promise<number[]> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Query selector all
		const result = await this.sendCommand(tabId, 'DOM.querySelectorAll', {
			nodeId: nodeId,
			selector: selector,
		});

		return result.nodeIds || [];
	}

	/**
	 * Focus an element
	 */
	async focusElement(tabId: number, nodeId: number): Promise<void> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Focus element
		await this.sendCommand(tabId, 'DOM.focus', {
			nodeId: nodeId,
		});
	}

	/**
	 * Get outer HTML of a node
	 */
	async getOuterHTML(tabId: number, nodeId: number): Promise<string> {
		// Enable DOM domain
		await this.sendCommand(tabId, 'DOM.enable');

		// Get outer HTML
		const result = await this.sendCommand(tabId, 'DOM.getOuterHTML', {
			nodeId: nodeId,
		});

		return result.outerHTML;
	}

	/**
	 * Take a screenshot
	 */
	async captureScreenshot(tabId: number, format: 'jpeg' | 'png' = 'png'): Promise<string> {
		// Enable Page domain
		await this.sendCommand(tabId, 'Page.enable');

		// Capture screenshot
		const result = await this.sendCommand(tabId, 'Page.captureScreenshot', {
			format: format,
		});

		return result.data; // Base64 encoded image
	}

	/**
	 * Highlight a node
	 */
	async highlightNode(tabId: number, nodeId: number, duration: number = 2000): Promise<void> {
		// Enable Overlay domain
		await this.sendCommand(tabId, 'Overlay.enable');

		// Highlight node
		await this.sendCommand(tabId, 'DOM.highlightNode', {
			nodeId: nodeId,
			highlightConfig: {
				showInfo: true,
				showRulers: true,
				showExtensionLines: true,
				contentColor: { r: 111, g: 168, b: 220, a: 0.66 },
				paddingColor: { r: 147, g: 196, b: 125, a: 0.55 },
				borderColor: { r: 255, g: 229, b: 153, a: 0.66 },
				marginColor: { r: 246, g: 178, b: 107, a: 0.66 },
			},
		});

		// Remove highlight after duration
		setTimeout(async () => {
			await this.sendCommand(tabId, 'DOM.hideHighlight');
		}, duration);
	}

	/**
	 * Clean up all attachments
	 */
	async cleanup(): Promise<void> {
		const tabIds = Array.from(this.attachedTargets.keys());
		for (const tabId of tabIds) {
			try {
				await this.detachFromTab(tabId);
			} catch (error) {
				console.warn(`Failed to detach from tab ${tabId}:`, error);
			}
		}
		this.attachedTargets.clear();
	}
}