/**
 * Browser Runtime Integration
 *
 * This module provides browser-specific runtime integration for DOM extraction
 * that can be injected into web pages or used as a Chrome extension content script.
 */

import { DomService } from './service';
import { SerializedDOMState, DEFAULT_INCLUDE_ATTRIBUTES } from './views';

export interface ExtractionConfig {
	include_attributes?: string[];
	paint_order_filtering?: boolean;
	max_iframes?: number;
	max_iframe_depth?: number;
	enable_bbox_filtering?: boolean;
}

export class BrowserDomExtractor {
	private domService: DomService;
	private config: ExtractionConfig;

	constructor(config: ExtractionConfig = {}) {
		this.config = {
			include_attributes: config.include_attributes || DEFAULT_INCLUDE_ATTRIBUTES,
			paint_order_filtering: config.paint_order_filtering !== undefined ? config.paint_order_filtering : true,
			max_iframes: config.max_iframes || 100,
			max_iframe_depth: config.max_iframe_depth || 5,
			enable_bbox_filtering: config.enable_bbox_filtering !== undefined ? config.enable_bbox_filtering : true,
		};

		this.domService = new DomService({
			paint_order_filtering: this.config.paint_order_filtering,
			max_iframes: this.config.max_iframes,
			max_iframe_depth: this.config.max_iframe_depth,
		});
	}

	/**
	 * Extract and serialize the current page's DOM
	 */
	async extractPageDOM(): Promise<string> {
		const serialized_state = await this.domService.serialize_dom(
			document,
			this.config.include_attributes
		);
		return serialized_state.llm_representation(this.config.include_attributes);
	}

	/**
	 * Extract DOM state with full selector map for interaction
	 */
	async extractDOMState(): Promise<SerializedDOMState> {
		return await this.domService.serialize_dom(
			document,
			this.config.include_attributes
		);
	}

	/**
	 * Find an element by its interactive index
	 */
	async findElementByIndex(index: number): Promise<Element | null> {
		const state = await this.extractDOMState();
		const enhanced_node = state.selector_map.get(index);

		if (!enhanced_node) {
			return null;
		}

		// Find the actual DOM element using various strategies
		return this.findDOMElement(enhanced_node);
	}

	/**
	 * Find actual DOM element from enhanced node
	 */
	private findDOMElement(enhanced_node: any): Element | null {
		// Try to find by unique attributes
		const { attributes, tag_name } = enhanced_node;

		// Try ID first
		if (attributes.id) {
			const element = document.getElementById(attributes.id);
			if (element && element.tagName.toLowerCase() === tag_name.toLowerCase()) {
				return element;
			}
		}

		// Try unique combination of attributes
		let selector = tag_name.toLowerCase();
		if (attributes.class) {
			selector += '.' + attributes.class.split(' ').join('.');
		}
		if (attributes.name) {
			selector += `[name="${attributes.name}"]`;
		}
		if (attributes.type) {
			selector += `[type="${attributes.type}"]`;
		}
		if (attributes['aria-label']) {
			selector += `[aria-label="${attributes['aria-label']}"]`;
		}

		try {
			const elements = document.querySelectorAll(selector);
			if (elements.length === 1) {
				return elements[0];
			}

			// If multiple elements, try to match by text content
			if (elements.length > 1 && enhanced_node.node_value) {
				for (const el of Array.from(elements)) {
					if (el.textContent?.includes(enhanced_node.node_value)) {
						return el;
					}
				}
			}

			// Return first match as fallback
			return elements[0] || null;
		} catch (error) {
			console.error('Failed to find element with selector:', selector, error);
			return null;
		}
	}

	/**
	 * Click an element by its interactive index
	 */
	async clickElement(index: number): Promise<boolean> {
		const element = await this.findElementByIndex(index);
		if (!element) {
			console.error(`Element with index ${index} not found`);
			return false;
		}

		// Dispatch click event
		const clickEvent = new MouseEvent('click', {
			view: window,
			bubbles: true,
			cancelable: true
		});
		element.dispatchEvent(clickEvent);
		return true;
	}

	/**
	 * Type text into an element by its interactive index
	 */
	async typeIntoElement(index: number, text: string): Promise<boolean> {
		const element = await this.findElementByIndex(index);
		if (!element) {
			console.error(`Element with index ${index} not found`);
			return false;
		}

		// Check if it's an input element
		if (element instanceof HTMLInputElement ||
			element instanceof HTMLTextAreaElement) {
			// Focus the element
			element.focus();

			// Set the value
			element.value = text;

			// Dispatch input and change events
			element.dispatchEvent(new Event('input', { bubbles: true }));
			element.dispatchEvent(new Event('change', { bubbles: true }));
			return true;
		}

		// For contentEditable elements
		if (element.hasAttribute('contenteditable')) {
			element.focus();
			element.textContent = text;
			element.dispatchEvent(new Event('input', { bubbles: true }));
			return true;
		}

		console.error(`Element with index ${index} is not a text input`);
		return false;
	}

	/**
	 * Scroll an element by its interactive index
	 */
	async scrollElement(
		index: number,
		direction: 'up' | 'down' | 'left' | 'right',
		amount: number = 100
	): Promise<boolean> {
		const element = await this.findElementByIndex(index);
		if (!element) {
			console.error(`Element with index ${index} not found`);
			return false;
		}

		const scrollOptions: ScrollToOptions = {
			behavior: 'smooth'
		};

		switch (direction) {
			case 'up':
				element.scrollBy({ top: -amount, ...scrollOptions });
				break;
			case 'down':
				element.scrollBy({ top: amount, ...scrollOptions });
				break;
			case 'left':
				element.scrollBy({ left: -amount, ...scrollOptions });
				break;
			case 'right':
				element.scrollBy({ left: amount, ...scrollOptions });
				break;
		}

		return true;
	}

	/**
	 * Get all interactive elements with their indices
	 */
	async getInteractiveElements(): Promise<Map<number, string>> {
		const state = await this.extractDOMState();
		const elements = new Map<number, string>();

		state.selector_map.forEach((node, index) => {
			const tag = node.tag_name;
			const text = node.get_meaningful_text_for_llm().substring(0, 50);
			const attrs = [];

			if (node.attributes.id) attrs.push(`#${node.attributes.id}`);
			if (node.attributes.class) attrs.push(`.${node.attributes.class.split(' ')[0]}`);
			if (node.attributes.type) attrs.push(`type=${node.attributes.type}`);

			const description = `[${index}] <${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}> ${text}`;
			elements.set(index, description);
		});

		return elements;
	}

	/**
	 * Highlight an element by its interactive index (for debugging)
	 */
	async highlightElement(index: number, duration: number = 2000): Promise<boolean> {
		const element = await this.findElementByIndex(index);
		if (!element) {
			console.error(`Element with index ${index} not found`);
			return false;
		}

		// Save original styles
		const originalBorder = (element as HTMLElement).style.border;
		const originalBoxShadow = (element as HTMLElement).style.boxShadow;
		const originalZIndex = (element as HTMLElement).style.zIndex;
		const originalPosition = (element as HTMLElement).style.position;

		// Apply highlight styles
		(element as HTMLElement).style.border = '3px solid red';
		(element as HTMLElement).style.boxShadow = '0 0 10px rgba(255, 0, 0, 0.5)';
		(element as HTMLElement).style.zIndex = '999999';
		if ((element as HTMLElement).style.position === 'static') {
			(element as HTMLElement).style.position = 'relative';
		}

		// Scroll element into view
		element.scrollIntoView({ behavior: 'smooth', block: 'center' });

		// Remove highlight after duration
		setTimeout(() => {
			(element as HTMLElement).style.border = originalBorder;
			(element as HTMLElement).style.boxShadow = originalBoxShadow;
			(element as HTMLElement).style.zIndex = originalZIndex;
			(element as HTMLElement).style.position = originalPosition;
		}, duration);

		return true;
	}
}

// Browser global for easy access in console
if (typeof window !== 'undefined') {
	(window as any).BrowserDomExtractor = BrowserDomExtractor;
}