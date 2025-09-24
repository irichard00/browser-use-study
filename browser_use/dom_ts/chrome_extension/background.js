/**
 * Chrome Extension Background Script
 * Uses chrome.debugger API for advanced DOM extraction
 */

import { ChromeHybridService } from '../dist/chrome/chrome_hybrid_service.js';

// Initialize the service
const domService = new ChromeHybridService({
	use_debugger_for_cross_origin: true,
	use_debugger_for_paint_order: true,
	use_debugger_for_closed_shadow: true,
	use_debugger_for_ax_tree: true,
	auto_attach: false, // We'll attach manually
});

// Handle messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	handleMessage(request, sender, sendResponse);
	return true; // Keep the message channel open for async response
});

async function handleMessage(request, sender, sendResponse) {
	try {
		switch (request.action) {
			case 'extractDOM':
				await handleExtractDOM(request, sendResponse);
				break;

			case 'getCapabilities':
				const capabilities = domService.getCapabilities();
				sendResponse({ success: true, capabilities });
				break;

			case 'cleanup':
				await domService.cleanup();
				sendResponse({ success: true });
				break;

			default:
				sendResponse({ success: false, error: 'Unknown action' });
		}
	} catch (error) {
		console.error('Background script error:', error);
		sendResponse({ success: false, error: error.message });
	}
}

async function handleExtractDOM(request, sendResponse) {
	try {
		// Get the active tab
		const [activeTab] = await chrome.tabs.query({
			active: true,
			currentWindow: true
		});

		if (!activeTab || !activeTab.id) {
			throw new Error('No active tab found');
		}

		console.log('Extracting DOM from tab:', activeTab.id, activeTab.url);

		// Check if we need debugger for this page
		const needsDebugger = await checkIfDebuggerNeeded(activeTab);

		if (needsDebugger) {
			console.log('Using Chrome Debugger API for extraction');

			// Attach debugger
			await chrome.debugger.attach({ tabId: activeTab.id }, '1.3');

			try {
				// Extract DOM using debugger
				const domState = await extractWithDebugger(activeTab.id);
				sendResponse({
					success: true,
					mode: 'debugger',
					dom: domState
				});
			} finally {
				// Always detach debugger
				await chrome.debugger.detach({ tabId: activeTab.id });
			}
		} else {
			console.log('Using content script for extraction');

			// Use content script injection
			const domState = await extractWithContentScript(activeTab.id);
			sendResponse({
				success: true,
				mode: 'content_script',
				dom: domState
			});
		}
	} catch (error) {
		console.error('DOM extraction failed:', error);
		sendResponse({
			success: false,
			error: error.message
		});
	}
}

async function checkIfDebuggerNeeded(tab) {
	// Check if the page has cross-origin iframes or other features
	try {
		const results = await chrome.scripting.executeScript({
			target: { tabId: tab.id },
			func: () => {
				let hasCrossOrigin = false;
				let hasClosedShadow = false;

				// Check for cross-origin iframes
				const iframes = document.querySelectorAll('iframe, frame');
				for (const iframe of iframes) {
					try {
						if (!iframe.contentDocument) {
							hasCrossOrigin = true;
							break;
						}
					} catch (e) {
						hasCrossOrigin = true;
						break;
					}
				}

				// Check for web components
				const customElements = document.querySelectorAll('*');
				for (const el of Array.from(customElements).slice(0, 100)) {
					if (el.tagName.includes('-')) {
						hasClosedShadow = true;
						break;
					}
				}

				return { hasCrossOrigin, hasClosedShadow };
			}
		});

		const analysis = results[0].result;
		return analysis.hasCrossOrigin || analysis.hasClosedShadow;
	} catch (error) {
		console.warn('Failed to analyze page:', error);
		return false;
	}
}

async function extractWithDebugger(tabId) {
	// Enable required domains
	await chrome.debugger.sendCommand({ tabId }, 'DOM.enable');
	await chrome.debugger.sendCommand({ tabId }, 'DOMSnapshot.enable');
	await chrome.debugger.sendCommand({ tabId }, 'Accessibility.enable');
	await chrome.debugger.sendCommand({ tabId }, 'Page.enable');

	// Capture snapshot with all information
	const snapshot = await chrome.debugger.sendCommand(
		{ tabId },
		'DOMSnapshot.captureSnapshot',
		{
			computedStyles: [
				'display', 'visibility', 'opacity',
				'overflow', 'overflow-x', 'overflow-y',
				'cursor', 'pointer-events', 'position',
				'background-color'
			],
			includePaintOrder: true,
			includeDOMRects: true,
			includeClientRects: true,
			includeBlendedBackgroundColors: false,
			includeTextColorOpacities: false
		}
	);

	// Get accessibility tree
	const axTree = await chrome.debugger.sendCommand(
		{ tabId },
		'Accessibility.getFullAXTree',
		{ depth: -1 }
	);

	// Get DOM tree
	const domTree = await chrome.debugger.sendCommand(
		{ tabId },
		'DOM.getDocument',
		{ depth: -1, pierce: true }
	);

	// Get layout metrics
	const layoutMetrics = await chrome.debugger.sendCommand(
		{ tabId },
		'Page.getLayoutMetrics'
	);

	return {
		snapshot,
		axTree,
		domTree,
		layoutMetrics,
		extractedAt: new Date().toISOString()
	};
}

async function extractWithContentScript(tabId) {
	// Inject and execute DOM extraction in content script
	const results = await chrome.scripting.executeScript({
		target: { tabId },
		func: async () => {
			// This runs in the page context
			// We'll use the browser DOM APIs here
			const extractDOM = () => {
				const serialize = (element, depth = 0, maxDepth = 100) => {
					if (depth > maxDepth) return null;

					const rect = element.getBoundingClientRect();
					const styles = window.getComputedStyle(element);

					const node = {
						tagName: element.tagName,
						attributes: {},
						children: [],
						text: element.textContent?.substring(0, 100),
						bounds: {
							x: rect.x,
							y: rect.y,
							width: rect.width,
							height: rect.height
						},
						isVisible: styles.display !== 'none' && styles.visibility !== 'hidden',
						isClickable: ['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(element.tagName)
					};

					// Copy attributes
					for (const attr of element.attributes) {
						node.attributes[attr.name] = attr.value;
					}

					// Process children
					for (const child of element.children) {
						const childNode = serialize(child, depth + 1, maxDepth);
						if (childNode) {
							node.children.push(childNode);
						}
					}

					return node;
				};

				return serialize(document.documentElement);
			};

			return extractDOM();
		}
	});

	return results[0].result;
}

// Handle debugger detach events
chrome.debugger.onDetach.addListener((source, reason) => {
	console.log('Debugger detached:', source, reason);
});

console.log('Background script loaded - Browser-Use DOM Extractor ready');