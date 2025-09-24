/**
 * CDP Client - Chrome DevTools Protocol client for advanced DOM operations
 *
 * This module provides CDP access for features that cannot be achieved with browser APIs:
 * - Cross-origin iframe access
 * - Paint order and stacking contexts
 * - Complete accessibility tree
 * - Closed shadow DOM access
 */

import CDP from 'chrome-remote-interface';

export interface CDPSession {
	client: CDP.Client;
	sessionId?: string;
	targetId: string;
}

export interface CDPConnectionOptions {
	host?: string;
	port?: number;
	secure?: boolean;
	target?: string;
}

export class CDPClient {
	private client: CDP.Client | null = null;
	private sessions: Map<string, CDPSession> = new Map();
	private connectionOptions: CDPConnectionOptions;
	private isConnected: boolean = false;

	constructor(options: CDPConnectionOptions = {}) {
		this.connectionOptions = {
			host: options.host || 'localhost',
			port: options.port || 9222,
			secure: options.secure || false,
			target: options.target,
		};
	}

	/**
	 * Connect to Chrome DevTools Protocol
	 */
	async connect(): Promise<void> {
		if (this.isConnected) {
			return;
		}

		try {
			this.client = await CDP(this.connectionOptions);
			this.isConnected = true;

			// Enable required domains
			await Promise.all([
				this.client.DOM.enable(),
				this.client.DOMSnapshot.enable(),
				this.client.Accessibility.enable(),
				this.client.Page.enable(),
				this.client.Runtime.enable(),
			]);
		} catch (error) {
			throw new Error(`Failed to connect to CDP: ${error}`);
		}
	}

	/**
	 * Disconnect from CDP
	 */
	async disconnect(): Promise<void> {
		if (!this.isConnected || !this.client) {
			return;
		}

		await this.client.close();
		this.client = null;
		this.isConnected = false;
		this.sessions.clear();
	}

	/**
	 * Ensure we're connected
	 */
	private ensureConnected(): void {
		if (!this.isConnected || !this.client) {
			throw new Error('CDP client is not connected. Call connect() first.');
		}
	}

	/**
	 * Get or create a CDP session for a target
	 */
	async getOrCreateSession(targetId: string): Promise<CDPSession> {
		this.ensureConnected();

		if (this.sessions.has(targetId)) {
			return this.sessions.get(targetId)!;
		}

		// Attach to target
		const { sessionId } = await this.client!.Target.attachToTarget({
			targetId: targetId,
			flatten: true,
		});

		const session: CDPSession = {
			client: this.client!,
			sessionId: sessionId,
			targetId: targetId,
		};

		this.sessions.set(targetId, session);
		return session;
	}

	/**
	 * Get all targets (pages, iframes, etc.)
	 */
	async getTargets(): Promise<CDP.Target.TargetInfo[]> {
		this.ensureConnected();
		const { targetInfos } = await this.client!.Target.getTargets();
		return targetInfos;
	}

	/**
	 * Get DOM tree via CDP
	 */
	async getDOMTree(targetId?: string): Promise<any> {
		this.ensureConnected();

		const params: any = {
			depth: -1,
			pierce: true, // Include shadow DOM
		};

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				// Use session-specific call
				return await this.client!.send('DOM.getDocument', params, session.sessionId);
			}
		}

		return await this.client!.DOM.getDocument(params);
	}

	/**
	 * Get accessibility tree via CDP
	 */
	async getAccessibilityTree(targetId?: string): Promise<any> {
		this.ensureConnected();

		const params = {
			depth: -1,
			frameId: undefined,
		};

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				return await this.client!.send('Accessibility.getFullAXTree', params, session.sessionId);
			}
		}

		return await this.client!.Accessibility.getFullAXTree(params);
	}

	/**
	 * Capture DOM snapshot with layout information
	 */
	async captureSnapshot(
		computedStyles: string[],
		includePaintOrder: boolean = true,
		targetId?: string
	): Promise<any> {
		this.ensureConnected();

		const params = {
			computedStyles: computedStyles,
			includePaintOrder: includePaintOrder,
			includeDOMRects: true,
			includeClientRects: true,
			includeBlendedBackgroundColors: false,
			includeTextColorOpacities: false,
		};

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				return await this.client!.send('DOMSnapshot.captureSnapshot', params, session.sessionId);
			}
		}

		return await this.client!.DOMSnapshot.captureSnapshot(params);
	}

	/**
	 * Get layout metrics (viewport, scroll info, etc.)
	 */
	async getLayoutMetrics(targetId?: string): Promise<any> {
		this.ensureConnected();

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				return await this.client!.send('Page.getLayoutMetrics', {}, session.sessionId);
			}
		}

		return await this.client!.Page.getLayoutMetrics();
	}

	/**
	 * Execute JavaScript in the page context
	 */
	async evaluate(expression: string, targetId?: string): Promise<any> {
		this.ensureConnected();

		const params = {
			expression: expression,
			returnByValue: true,
		};

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				return await this.client!.send('Runtime.evaluate', params, session.sessionId);
			}
		}

		return await this.client!.Runtime.evaluate(params);
	}

	/**
	 * Get all frames in the page
	 */
	async getAllFrames(): Promise<any> {
		this.ensureConnected();
		return await this.client!.Page.getFrameTree();
	}

	/**
	 * Check if we can access cross-origin content
	 */
	async canAccessCrossOrigin(): Promise<boolean> {
		// CDP can always access cross-origin content
		return this.isConnected;
	}

	/**
	 * Get the current target ID
	 */
	async getCurrentTargetId(): Promise<string | null> {
		this.ensureConnected();

		const targets = await this.getTargets();
		const pageTarget = targets.find(t => t.type === 'page' && t.attached);
		return pageTarget ? pageTarget.targetId : null;
	}

	/**
	 * Click an element via CDP
	 */
	async clickElement(x: number, y: number, targetId?: string): Promise<void> {
		this.ensureConnected();

		const params = {
			type: 'mousePressed',
			x: x,
			y: y,
			button: 'left',
			clickCount: 1,
		};

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				await this.client!.send('Input.dispatchMouseEvent', params, session.sessionId);
				await this.client!.send('Input.dispatchMouseEvent',
					{ ...params, type: 'mouseReleased' },
					session.sessionId
				);
				return;
			}
		}

		await this.client!.Input.dispatchMouseEvent(params);
		await this.client!.Input.dispatchMouseEvent({ ...params, type: 'mouseReleased' });
	}

	/**
	 * Type text via CDP
	 */
	async typeText(text: string, targetId?: string): Promise<void> {
		this.ensureConnected();

		for (const char of text) {
			const params = {
				type: 'char',
				text: char,
			};

			if (targetId) {
				const session = await this.getOrCreateSession(targetId);
				if (session.sessionId) {
					await this.client!.send('Input.dispatchKeyEvent', params, session.sessionId);
					continue;
				}
			}

			await this.client!.Input.dispatchKeyEvent(params);
		}
	}

	/**
	 * Scroll element via CDP
	 */
	async scrollElement(x: number, y: number, deltaX: number, deltaY: number, targetId?: string): Promise<void> {
		this.ensureConnected();

		const params = {
			type: 'mouseWheel',
			x: x,
			y: y,
			deltaX: deltaX,
			deltaY: deltaY,
		};

		if (targetId) {
			const session = await this.getOrCreateSession(targetId);
			if (session.sessionId) {
				await this.client!.send('Input.dispatchMouseEvent', params, session.sessionId);
				return;
			}
		}

		await this.client!.Input.dispatchMouseEvent(params);
	}

	/**
	 * Get node information for a backend node ID
	 */
	async getNodeInfo(backendNodeId: number): Promise<any> {
		this.ensureConnected();
		return await this.client!.DOM.describeNode({ backendNodeId });
	}

	/**
	 * Get box model for a node
	 */
	async getBoxModel(backendNodeId: number): Promise<any> {
		this.ensureConnected();
		return await this.client!.DOM.getBoxModel({ backendNodeId });
	}
}